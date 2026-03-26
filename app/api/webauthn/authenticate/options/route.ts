import { NextRequest, NextResponse } from 'next/server'
import { generateAuthenticationOptions } from '@simplewebauthn/server'
import type { GenerateAuthenticationOptionsOpts, AuthenticatorTransportFuture } from '@simplewebauthn/server'
import { createAdminClient } from '@/lib/supabase/admin'

import { authenticationChallenges as authChallenges } from '@/lib/webauthn-challenges'

export async function POST(request: NextRequest) {
    try {
        console.log('🔐 WebAuthn Authentication Options requested')

        const supabase = createAdminClient()

        // Get all credentials (we'll let the browser choose which one to use)
        // Note: For privacy/performance, you might want to filter by email if provided,
        // or rely on discoverable credentials (empty allowCredentials).
        const { data: credentials, error } = await supabase
            .from('webauthn_credentials')
            .select('credential_id, user_id')

        if (error) {
            console.error('❌ Error fetching credentials:', error)
            throw error
        }

        if (!credentials || credentials.length === 0) {
            console.log('⚠️ No WebAuthn credentials found')
            return NextResponse.json(
                { error: 'No credentials found' },
                { status: 404 }
            )
        }

        console.log(`📋 Found ${credentials.length} WebAuthn credentials`)

        // Detect rpID from request host if not fixed in env
        const host = request.headers.get('host') || 'localhost'
        const domain = host.split(':')[0]
        const rpID = process.env.NEXT_PUBLIC_RP_ID || domain || 'localhost'

        console.log(`🔧 Using rpID: ${rpID} (detected from host: ${host})`)

        const opts: GenerateAuthenticationOptionsOpts = {
            rpID,
            timeout: 60000,
            userVerification: 'preferred', // Restore 'preferred' for maximum compatibility with Autofill/Chrome
            // Re-adding allowCredentials for compatibility with NON-resident keys.
            // This fixes "The string did not match the expected pattern" errors on some devices.
            allowCredentials: credentials.map(cred => ({
                id: cred.credential_id, // Already base64 string from DB
                transports: ['internal', 'hybrid'] as AuthenticatorTransportFuture[],
            })),
        }

        const options = await generateAuthenticationOptions(opts)

        console.log('✅ Authentication options generated')

        const response = NextResponse.json(options)

        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1')

        response.cookies.set('webauthn_auth_challenge', options.challenge, {
            httpOnly: true,
            secure: !isLocalhost,
            sameSite: 'lax',
            maxAge: 300, // 5 minutes
            path: '/',
        })

        return response
    } catch (error) {
        console.error('❌ Error generating authentication options:', error)
        const message = error instanceof Error ? error.message : 'Error desconocido'
        return NextResponse.json(
            {
                error: 'Failed to generate authentication options',
                details: message,
                env_check: {
                    has_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
                    has_service_key: !!process.env.SUPABASE_SERVICE_ROLE_KEY
                }
            },
            { status: 500 }
        )
    }
}
