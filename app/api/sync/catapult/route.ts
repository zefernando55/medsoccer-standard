import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
    try {
        const supabase = await createClient()

        // 1. Get Catapult Credentials
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'Catapult config not found' }, { status: 404 })
        }

        const { api_token } = config.credentials

        // 2. Fetch data from Catapult Connect API v6 (EU Hub)
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

        // Fetch Athletes
        const athletesRes = await fetch(`${catapultUrl}/athletes`, {
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Accept': 'application/json'
            }
        })

        if (!athletesRes.ok) {
            const errBody = await athletesRes.text()
            throw new Error(`Catapult API Error (Athletes): ${athletesRes.status} - ${errBody}`)
        }

        const athletes = await athletesRes.json()

        // Fetch Activities
        const lastSync = config.last_sync_at ? new Date(config.last_sync_at).toISOString().split('T')[0] : '2025-01-01'
        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${lastSync}&limit=50`, {
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Accept': 'application/json'
            }
        })

        if (!activitiesRes.ok) {
            const errBody = await activitiesRes.text()
            throw new Error(`Catapult API Error (Activities): ${activitiesRes.status} - ${errBody}`)
        }

        const activities = await activitiesRes.json()

        // 3. Update last_sync_at
        await supabase
            .from('integrations_config')
            .update({ last_sync_at: new Date().toISOString() })
            .eq('platform', 'catapult')

        return NextResponse.json({
            success: true,
            summary: {
                athletes_found: athletes.length || 0,
                activities_found: activities.length || 0
            }
        })
    } catch (error: any) {
        console.error('Sync Catapult Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
