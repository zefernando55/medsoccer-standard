import { NextRequest, NextResponse } from 'next/server'
import { verifyRegistrationResponse } from '@simplewebauthn/server'
import type { VerifyRegistrationResponseOpts } from '@simplewebauthn/server'
import { createAdminClient } from '@/lib/supabase/admin'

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

        const supabase = createAdminClient()

        // Get stored challenge from Cookie instead of DB
        const cookieStore = request.cookies
        const expectedChallenge = cookieStore.get('webauthn_registration_challenge')?.value

        if (!expectedChallenge) {
            console.error('❌ Challenge not found in cookies')
            return NextResponse.json(
                { error: 'Challenge not found or expired' },
                { status: 400 }
            )
        }

        // Clean up challenge cookie
        const response = NextResponse.next() // Just to have a context to delete IF we weren't returning a custom one
        // But we are returning a custom one below, so we'll handle it in the return.

        // Detect rpID and origin from request
        const host = request.headers.get('host') || 'localhost'
        const domain = host.split(':')[0]
        const rpID = process.env.NEXT_PUBLIC_RP_ID || domain || 'localhost'

        const proto = request.headers.get('x-forwarded-proto') || 'http'
        const origin = process.env.NEXT_PUBLIC_ORIGIN || `${proto}://${host}` || 'http://localhost:3000'

        console.log(`🔐 Verifying registration with: rpID=${rpID}, origin=${origin}`)

        const opts: VerifyRegistrationResponseOpts = {
            response: credential,
            expectedChallenge,
            expectedOrigin: origin,
            expectedRPID: rpID,
            requireUserVerification: false,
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

        console.log('✅ WebAuthn credential registered successfully')

        const verifyRes = NextResponse.json({ verified: true })
        verifyRes.cookies.set('webauthn_registration_challenge', '', { maxAge: 0 })
        return verifyRes
    } catch (error: any) {
        console.error('❌ Error verifying registration:', error)
        return NextResponse.json(
            { error: 'Failed to verify registration', details: error.message },
            { status: 500 }
        )
    }
}
