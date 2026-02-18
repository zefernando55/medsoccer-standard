import { NextRequest, NextResponse } from 'next/server'
import { verifyRegistrationResponse } from '@simplewebauthn/server'
import type { VerifyRegistrationResponseOpts } from '@simplewebauthn/server'
import { createClient } from '@/lib/supabase/server'

import { registrationChallenges as challenges } from '@/lib/webauthn-challenges'

export async function POST(request: NextRequest) {
    try {
        const { credential, userId, deviceName } = await request.json()

        console.log('📝 WebAuthn Register Verify - Received:', { userId, deviceName, hasCredential: !!credential })

        if (!credential || !userId) {
            return NextResponse.json(
                { error: 'credential and userId are required' },
                { status: 400 }
            )
        }

        // Get stored challenge
        const expectedChallenge = challenges.get(userId)
        if (!expectedChallenge) {
            console.error('❌ Challenge not found for user:', userId)
            return NextResponse.json(
                { error: 'Challenge not found or expired' },
                { status: 400 }
            )
        }

        const rpID = process.env.NEXT_PUBLIC_RP_ID || 'localhost'
        const origin = process.env.NEXT_PUBLIC_ORIGIN || `http://localhost:3000`

        console.log('🔐 Verifying with:', { rpID, origin })

        const opts: VerifyRegistrationResponseOpts = {
            response: credential,
            expectedChallenge,
            expectedOrigin: origin,
            expectedRPID: rpID,
            requireUserVerification: true,
        }

        const verification = await verifyRegistrationResponse(opts)

        console.log('✅ Verification result:', { verified: verification.verified })

        if (!verification.verified || !verification.registrationInfo) {
            return NextResponse.json(
                { error: 'Verification failed' },
                { status: 400 }
            )
        }

        // Extract credential data from registrationInfo
        const { credential: credentialData } = verification.registrationInfo
        const credentialID = credentialData.id
        const credentialPublicKey = credentialData.publicKey
        const counter = credentialData.counter

        console.log('💾 Saving credential to database...')

        // Save credential to database
        const supabase = await createClient()

        // credentialID from simplewebauthn is already a Base64URL string
        // publicKey is a Uint8Array - convert to base64url for storage
        const publicKeyBase64 = Buffer.from(credentialPublicKey).toString('base64url')

        const { error } = await supabase
            .from('webauthn_credentials')
            .insert({
                user_id: userId,
                credential_id: credentialID,  // Already Base64URL from simplewebauthn
                public_key: publicKeyBase64,
                counter,
                device_name: deviceName || 'Dispositivo Web',
                transports: credential.response.transports || []
            })

        if (error) {
            console.error('❌ Database error:', error)
            return NextResponse.json(
                { error: 'Failed to save credential' },
                { status: 500 }
            )
        }

        // Clean up challenge
        challenges.delete(userId)

        console.log('✅ WebAuthn credential registered successfully')

        return NextResponse.json({ verified: true })
    } catch (error: any) {
        console.error('❌ Error verifying registration:', error)
        return NextResponse.json(
            { error: 'Failed to verify registration' },
            { status: 500 }
        )
    }
}
