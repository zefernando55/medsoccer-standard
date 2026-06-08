import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

/**
 * GET /api/integrations/statsports/users
 * Returns the list of athletes from the STATSports Pro Series API
 * for the current organization. Used by UniversalMappingModal.
 */
export async function GET() {
    try {
        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

        // Get org
        const { data: profile } = await supabase
            .from('profiles')
            .select('current_organization_id')
            .eq('id', user.id)
            .single()

        const orgId = profile?.current_organization_id
        if (!orgId) return NextResponse.json({ error: 'Sin organización' }, { status: 400 })

        // Get STATSports config for this org
        const { data: config } = await supabase
            .from('integrations_config')
            .select('credentials')
            .eq('platform', 'statsports')
            .eq('organization_id', orgId)
            .maybeSingle()

        if (!config?.credentials?.api_key) {
            return NextResponse.json({ error: 'No hay API Key de STATSports configurada. Guarda la clave primero.' }, { status: 400 })
        }

        const apiKey = config.credentials.api_key as string
        const baseUrl = 'https://statsportsproseries.com/thirdpartyapi/api/thirdPartyData'

        // Get a recent session date to fetch player list
        // Try today, then go back up to 30 days to find a session with players
        const dates: string[] = []
        for (let i = 0; i < 14; i++) {
            const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
            const dateStr = d.toISOString().split('T')[0]
            if (dateStr) {
                dates.push(dateStr)
            }
        }

        let athletes: { user_id: string; name: string }[] = []

        for (const date of dates) {
            const res = await fetch(`${baseUrl}/getPlayerDetails`, {
                method: 'POST',
                headers: {
                    'X-Api-Key': apiKey,
                    'api-version': '7',
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ thirdPartyApiId: apiKey, sessionDate: date })
            })

            if (!res.ok) continue
            const text = await res.text()
            if (!text || text.trim() === '' || text.startsWith('"')) continue

            try {
                const players = JSON.parse(text) as any[]
                if (Array.isArray(players) && players.length > 0) {
                    // Map to ExternalUser format expected by UniversalMappingModal
                    // external_id = "lastname_firstname" (normalized, same as sync script)
                    athletes = players.map(p => ({
                        user_id: `${(p.lastName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()}_${(p.firstName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()}`,
                        name: `${p.firstName} ${p.lastName}`
                    }))
                    break
                }
            } catch {
                continue
            }
        }

        return NextResponse.json({ users: athletes })
    } catch (error: any) {
        console.error('[STATSports users] Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
