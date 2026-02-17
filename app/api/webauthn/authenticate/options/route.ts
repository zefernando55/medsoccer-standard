import { NextRequest, NextResponse } from 'next/server'
import { generateAuthenticationOptions } from '@simplewebauthn/server'
import type { GenerateAuthenticationOptionsOpts, AuthenticatorTransportFuture } from '@simplewebauthn/server'
import { createClient } from '@/lib/supabase/server'

import { authenticationChallenges as authChallenges } from '@/lib/webauthn-challenges'

export async function POST(request: NextRequest) {
    try {
        console.log('🔐 WebAuthn Authentication Options requested')

        const supabase = await createClient()

        // Get all credentials (we'll let the browser choose which one to use)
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

        // Store challenge with a temporary ID (we'll match it later with the credential)
        const challengeId = `auth_${Date.now()}_${Math.random()}`
        authChallenges.set(challengeId, options.challenge)

        console.log('✅ Authentication options generated, challengeId:', challengeId)

        // Clean up old challenges
        setTimeout(() => authChallenges.delete(challengeId), 5 * 60 * 1000)

        return NextResponse.json({ ...options, challengeId })
    } catch (error: any) {
        console.error('❌ Error generating authentication options:', error)
        return NextResponse.json(
            { error: 'Failed to generate authentication options' },
            { status: 500 }
        )
    }
}
