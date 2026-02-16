import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
    const supabase = await createClient()

    try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { data: profile } = await supabase.from('profiles').select('current_organization_id').eq('id', user.id).single()
        const organizationId = profile?.current_organization_id
        if (!organizationId) return NextResponse.json({ error: 'No organization active' }, { status: 400 })

        const { data: config } = await supabase
            .from('integrations_config')
            .select('credentials')
            .eq('platform', 'mx3')
            .eq('organization_id', organizationId)
            .single()

        if (!config || !config.credentials) return NextResponse.json({ error: 'MX3 not configured' }, { status: 400 })

        const { api_token, base_url } = config.credentials
        const cleanBase = base_url.endsWith('/') ? base_url.slice(0, -1) : base_url

        const servers = [
            `${cleanBase}/measurements?key=${api_token}&limit=1000`,
            `https://api-apse2.mx3.app/v1/measurements?key=${api_token}&limit=1000`
        ]

        const userMap = new Map()

        for (const url of servers) {
            try {
                const res = await fetch(url, { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
                if (res.ok) {
                    const d = await res.json()
                    const items = d.data || d.measurements || (Array.isArray(d) ? d : [])

                    items.forEach((m: any) => {
                        const id = m.user?.user_id || m.user_id || m.userId || m.id
                        if (!id) return

                        const first = m.user?.name_first || m.user_first_name || ''
                        const last = m.user?.name_last || m.user_last_name || ''
                        const name = m.user_name || m.userName || m.Name || (first || last ? `${first} ${last}`.trim() : null) || `Usuario ${id}`

                        userMap.set(id, { user_id: id, name })
                    })
                }
            } catch (e) { }
        }

        return NextResponse.json({ users: Array.from(userMap.values()) }, {
            headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' }
        })
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
