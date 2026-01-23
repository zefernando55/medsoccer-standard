import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        const supabaseClient = createClient(supabaseUrl, supabaseKey)

        // 1. Get Catapult Credentials
        const { data: config } = await supabaseClient
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) {
            return new Response(JSON.stringify({ error: 'Catapult config not found' }), { status: 404 })
        }

        const { api_token } = config.credentials

        // 2. Fetch data from Catapult Connect API v6 (EU Hub)
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`

        // Fetch Athletes to ensure we have mapping
        const athletesRes = await fetch(`${catapultUrl}/athletes`, {
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Accept': 'application/json'
            }
        })
        const athletes = await athletesRes.json()

        // Fetch Activities (using last_sync_at as reference)
        const lastSync = config.last_sync_at ? new Date(config.last_sync_at).toISOString().split('T')[0] : '2025-01-01'
        const activitiesRes = await fetch(`${catapultUrl}/activities?start_time=${lastSync}&limit=50`, {
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Accept': 'application/json'
            }
        })
        const activities = await activitiesRes.json()

        // 3. Update last_sync_at
        await supabaseClient
            .from('integrations_config')
            .update({ last_sync_at: new Date().toISOString() })
            .eq('platform', 'catapult')

        return new Response(JSON.stringify({
            success: true,
            summary: {
                athletes_found: athletes.length || 0,
                activities_found: activities.length || 0
            }
        }), {
            headers: { "Content-Type": "application/json" }
        })
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }
})
