import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
    try {
        const supabase = await createClient()

        // 1. Get VALD Credentials
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'VALD config not found' }, { status: 404 })
        }

        const { client_id, client_secret, tenant_id } = config.credentials

        // 2. Authenticate with VALD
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

        // 3. Fetch from VALD Systems (EU Hub default)
        const results = {
            dynamo: [],
            forceframe: [],
            forcedecks: []
        }

        // Dynamo
        try {
            const dynamoUrl = `https://prd-euw-api-extdynamo.valdperformance.com/v2022q2/teams/${tenant_id}/tests`
            const dRes = await fetch(dynamoUrl, { headers })
            if (dRes.ok) results.dynamo = await dRes.json()
        } catch (e) { }

        // ForceFrame
        try {
            const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${lastSync || '2025-01-01T00:00:00Z'}`
            const ffRes = await fetch(ffUrl, { headers })
            if (ffRes.ok) results.forceframe = await ffRes.json()
        } catch (e) { }

        // ForceDecks
        try {
            const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?teamId=${tenant_id}&modifiedFromUtc=${lastSync || '2025-01-01T00:00:00Z'}`
            const fdRes = await fetch(fdUrl, { headers })
            if (fdRes.ok) results.forcedecks = await fdRes.json()
        } catch (e) { }

        // 4. Update last_sync_at
        await supabase
            .from('integrations_config')
            .update({ last_sync_at: new Date().toISOString() })
            .eq('platform', 'vald')

        return NextResponse.json({
            success: true,
            summary: {
                dynamo: results.dynamo.length || (Array.isArray(results.dynamo) ? 0 : 0),
                forceframe: results.forceframe.length || (Array.isArray(results.forceframe) ? 0 : 0),
                forcedecks: results.forcedecks.length || (Array.isArray(results.forcedecks) ? 0 : 0)
            }
        })
    } catch (error: any) {
        console.error('Sync VALD Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
