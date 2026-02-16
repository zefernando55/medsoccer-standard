import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
    try {
        const supabase = await createClient()

        // 1. Get credentials
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'vald')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'VALD configuration not found' }, { status: 404 })
        }

        const { client_id, client_secret, tenant_id, region = 'eu' } = config.credentials

        // Map region to subdomain prefix
        const regionPrefixMap: Record<string, string> = {
            'eu': 'euw',
            'us': 'use',
            'au': 'aue'
        }
        const prefix = regionPrefixMap[region] || 'euw'

        // 2. Authenticate
        const authUrl = `https://security.valdperformance.com/connect/token`

        // Try authentication: FIRST without scope, then with scope if it fails
        let accessToken = null
        let lastAuthError = ''

        // Strategy A: No scope (Often works better for client_credentials)
        try {
            const authResponse = await fetch(authUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'client_credentials',
                    client_id: client_id,
                    client_secret: client_secret
                })
            })
            if (authResponse.ok) {
                const data = await authResponse.json()
                accessToken = data.access_token
            } else {
                lastAuthError = await authResponse.text()
            }
        } catch (e: any) {
            lastAuthError = e.message
        }

        // Strategy B: With scope=externalapi (User suggested this)
        if (!accessToken) {
            try {
                const authResponse = await fetch(authUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        grant_type: 'client_credentials',
                        client_id: client_id,
                        client_secret: client_secret,
                        scope: 'externalapi'
                    })
                })
                if (authResponse.ok) {
                    const data = await authResponse.json()
                    accessToken = data.access_token
                } else {
                    lastAuthError = await authResponse.text()
                }
            } catch (e: any) {
                lastAuthError = e.message
            }
        }

        if (!accessToken) {
            throw new Error(`VALD Auth Failed. Please check your Client ID and Secret. Details: ${lastAuthError}`)
        }

        const headers = { 'Authorization': `Bearer ${accessToken}`, 'Accept': 'application/json' }

        // 3. Try profiles endpoint directly
        const url = `https://prd-${prefix}-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`

        console.log(`[VALD Users] Fetching from: ${url}`)
        const res = await fetch(url, { headers })

        if (res.ok) {
            const data = await res.json()
            const rawProfiles = data.profiles || data.athletes || (Array.isArray(data) ? data : (data.data || []))

            return NextResponse.json({
                users: rawProfiles.map((u: any) => ({
                    user_id: u.id || u.profileId || u.athleteId,
                    name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Desconocido'
                }))
            })
        } else {
            // Try fallback to ForceDecks endpoint for athletes
            const fdUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com/profiles?tenantId=${tenant_id}`
            const res2 = await fetch(fdUrl, { headers })
            if (res2.ok) {
                const data = await res2.json()
                const rawProfiles = data.profiles || data.athletes || (Array.isArray(data) ? data : (data.data || []))
                return NextResponse.json({
                    users: rawProfiles.map((u: any) => ({
                        user_id: u.id || u.profileId || u.athleteId,
                        name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Desconocido'
                    }))
                })
            }
            throw new Error(`VALD API Profiles Error: ${res.status} at ${url}`)
        }

    } catch (error: any) {
        console.error('VALD Users Fatal Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
