import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
    try {
        const supabase = await createClient()

        // 1. Get credentials
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'Catapult configuration not found' }, { status: 404 })
        }

        const { api_token, region_prefix } = config.credentials
        const region = region_prefix || 'eu'
        const catapultUrl = `https://connect-${region}.catapultsports.com/api/v6/athletes`

        // 2. Fetch Athletes
        const res = await fetch(catapultUrl, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })

        if (!res.ok) throw new Error(`Catapult API Error: ${res.status}`)

        const users = await res.json() as any[]

        return NextResponse.json({
            users: users.map((u: any) => ({
                user_id: u.id,
                name: u.name || `${u.first_name || ''} ${u.last_name || ''}`.trim()
            }))
        })

    } catch (error: any) {
        console.error('Catapult Users Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
