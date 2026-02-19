import { NextRequest, NextResponse } from 'next/server'
import { verifyAuthenticationResponse } from '@simplewebauthn/server'
import type { VerifyAuthenticationResponseOpts, AuthenticatorTransportFuture } from '@simplewebauthn/server'
import { createAdminClient } from '@/lib/supabase/admin'

import { authenticationChallenges as authChallenges } from '@/lib/webauthn-challenges'

export async function POST(request: NextRequest) {
    try {
        const { credential, challengeId } = await request.json()

        console.log('🔐 WebAuthn Authentication Verify - Received:', { challengeId, hasCredential: !!credential })

        if (!credential || !challengeId) {
            return NextResponse.json(
                { error: 'credential and challengeId are required' },
                { status: 400 }
            )
        }

        const supabase = createAdminClient()

        // Get stored challenge from DB
        const { data: challengeData, error: challengeFetchError } = await supabase
            .from('webauthn_challenges')
            .select('challenge')
            .eq('id', challengeId)
            .single()

        if (challengeFetchError || !challengeData) {
            console.error('❌ Challenge not found in DB:', challengeId, challengeFetchError)
            return NextResponse.json(
                { error: 'Challenge not found or expired' },
                { status: 400 }
            )
        }

        const expectedChallenge = challengeData.challenge

        // Clean up challenge immediately
        await supabase.from('webauthn_challenges').delete().eq('id', challengeId)

        // Find the credential in database
        const credentialIdBase64 = credential.id // Already base64 from browser

        console.log('🔍 Looking for credential:', credentialIdBase64.substring(0, 20) + '...')

        const { data: dbCredential, error: fetchError } = await supabase
            .from('webauthn_credentials')
            .select('*')
            .eq('credential_id', credentialIdBase64)
            .single()

        if (fetchError || !dbCredential) {
            console.error('❌ Credential not found in DB:', fetchError)
            return NextResponse.json(
                { error: 'Credential not found' },
                { status: 404 }
            )
        }

        console.log('✅ Credential found for user:', dbCredential.user_id)

        // Detect rpID and origin from request
        const host = request.headers.get('host') || 'localhost'
        const domain = host.split(':')[0]
        const rpID = process.env.NEXT_PUBLIC_RP_ID || domain

        // Origin can be tricky in proxy/vercel scenarios
        const proto = request.headers.get('x-forwarded-proto') || 'http'
        const detectedOrigin = `${proto}://${host}`
        const origin = process.env.NEXT_PUBLIC_ORIGIN || detectedOrigin

        console.log(`🔧 Verification params - rpID: ${rpID}, origin: ${origin}`)

        const opts: VerifyAuthenticationResponseOpts = {
            response: credential,
            expectedChallenge,
            expectedOrigin: origin,
            expectedRPID: rpID,
            credential: {
                id: dbCredential.credential_id,
                publicKey: Buffer.from(dbCredential.public_key, 'base64url'),
                counter: dbCredential.counter,
                transports: dbCredential.transports as AuthenticatorTransportFuture[],
            },
            requireUserVerification: true,
        }

        console.log('🔐 Verifying authentication...')

        const verification = await verifyAuthenticationResponse(opts)

        console.log('✅ Verification result:', { verified: verification.verified })

        if (!verification.verified) {
            return NextResponse.json(
                { error: 'Verification failed' },
                { status: 400 }
            )
        }

        // Update counter
        const { authenticationInfo } = verification
        await supabase
            .from('webauthn_credentials')
            .update({
                counter: authenticationInfo.newCounter,
                last_used_at: new Date().toISOString()
            })
            .eq('id', dbCredential.id)

        console.log('✅ Counter updated')

        // Clean up challenge
        authChallenges.delete(challengeId)

        // Return user info for client to handle session
        // Note: In production, you'd create a proper session here
        console.log('✅ WebAuthn authentication successful for user:', dbCredential.user_id)

        return NextResponse.json({
            verified: true,
            userId: dbCredential.user_id
        })
    } catch (error: any) {
        console.error('❌ Error verifying authentication:', error)
        return NextResponse.json(
            { error: 'Failed to verify authentication', details: error.message },
            { status: 500 }
        )
    }
}
