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

        const rpID = process.env.NEXT_PUBLIC_RP_ID || 'localhost'

        const opts: GenerateAuthenticationOptionsOpts = {
            rpID,
            timeout: 60000,
            userVerification: 'required',
            allowCredentials: credentials.map(cred => ({
                id: cred.credential_id, // Already base64 string from DB
                transports: ['internal', 'hybrid'] as AuthenticatorTransportFuture[],
            })),
        }

        const options = await generateAuthenticationOptions(opts)

        // Store challenge in DB instead of memory Map for serverless support
        const challengeId = `auth_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

        const { error: insertError } = await supabase
            .from('webauthn_challenges')
            .insert({
                id: challengeId,
                challenge: options.challenge
            })

        if (insertError) {
            console.error('❌ Error saving challenge to DB:', insertError)
            throw new Error('Failed to store challenge')
        }

        console.log('✅ Authentication options generated and stored in DB, challengeId:', challengeId)

        return NextResponse.json({ ...options, challengeId })
    } catch (error: any) {
        console.error('❌ Error generating authentication options:', error)
        return NextResponse.json(
            { error: 'Failed to generate authentication options', details: error.message },
            { status: 500 }
        )
    }
}
