import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        const supabaseClient = createClient(supabaseUrl, supabaseKey)

        // 1. Get VALD Credentials
        const { data: config } = await supabaseClient
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            return new Response(JSON.stringify({ error: 'Config not found' }), { status: 404 })
        }

        const { client_id, client_secret, tenant_id, region } = config.credentials

        // 2. Authenticate with VALD (Identity Server)
        const authUrl = `https://security.valdperformance.com/connect/token`
        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: client_id,
                client_secret: client_secret
            })
        })

        const authData = await authResponse.json()
        if (!authData.access_token) {
            throw new Error(`Failed to get VALD access token: ${JSON.stringify(authData)}`)
        }

        const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }
        const lastSync = config.last_sync_at ? new Date(config.last_sync_at).toISOString() : ''

        // 3. Fetch from different VALD systems
        // Note: Using prd-euw as default based on user info, but can be adapted by region if needed
        const results = {
            dynamo: [],
            forceframe: [],
            forcedecks: []
        }

        // Dynamo
        const dynamoUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests`
        const dRes = await fetch(dynamoUrl, { headers })
        if (dRes.ok) results.dynamo = await dRes.json()

        // ForceFrame
        const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${lastSync}`
        const ffRes = await fetch(ffUrl, { headers })
        if (ffRes.ok) results.forceframe = await ffRes.json()

        // ForceDecks
        const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?teamId=${tenant_id}&modifiedFromUtc=${lastSync}`
        const fdRes = await fetch(fdUrl, { headers })
        if (fdRes.ok) results.forcedecks = await fdRes.json()

        // 4. Update last_sync_at
        await supabaseClient
            .from('integrations_config')
            .update({ last_sync_at: new Date().toISOString() })
            .eq('platform', 'vald')

        return new Response(JSON.stringify({
            success: true,
            summary: {
                dynamo: results.dynamo.length || 0,
                forceframe: results.forceframe.length || 0,
                forcedecks: results.forcedecks.length || 0
            }
        }), {
            headers: { "Content-Type": "application/json" }
        })
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }
})
