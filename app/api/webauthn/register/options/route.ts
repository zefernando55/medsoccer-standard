import { NextRequest, NextResponse } from 'next/server'
import { generateRegistrationOptions } from '@simplewebauthn/server'
import type { GenerateRegistrationOptionsOpts } from '@simplewebauthn/server'
import { createAdminClient } from '@/lib/supabase/admin'

import { registrationChallenges as challenges } from '@/lib/webauthn-challenges'

export async function POST(request: NextRequest) {
    try {
        const { userId, userEmail } = await request.json()

        console.log('📡 WebAuthn Register Options - Received:', { userId, userEmail })

        if (!userId || !userEmail) {
            console.error('❌ Missing userId or userEmail')
            return NextResponse.json(
                { error: 'userId and userEmail are required' },
                { status: 400 }
            )
        }

        const supabase = createAdminClient()

        const rpName = 'MedSoccer Pro'

        // Detect rpID and origin from request
        const host = request.headers.get('host') || 'localhost'
        const domain = host.split(':')[0]
        const rpID = process.env.NEXT_PUBLIC_RP_ID || domain

        const proto = request.headers.get('x-forwarded-proto') || 'http'
        const origin = process.env.NEXT_PUBLIC_ORIGIN || `${proto}://${host}`

        console.log('🔧 WebAuthn Config detected:', { rpName, rpID, origin })

        // Convert string userId to Uint8Array for SimpleWebAuthn
        const userID = new TextEncoder().encode(userId)

        const opts: GenerateRegistrationOptionsOpts = {
            rpName,
            rpID,
            userID,
            userName: userEmail,
            userDisplayName: userEmail,
            timeout: 60000,
            attestationType: 'none',
            authenticatorSelection: {
                authenticatorAttachment: 'platform', // Prefer built-in authenticators (Face ID, Touch ID, Windows Hello)
                userVerification: 'required',
                residentKey: 'preferred',
            },
            supportedAlgorithmIDs: [-7, -257], // ES256 and RS256
        }

        console.log('🛠️ Generating options with opts:', JSON.stringify(opts, null, 2))

        const options = await generateRegistrationOptions(opts)

        console.log('✅ Options generated successfully')

        // Store challenge in DB instead of memory Map
        const { error: insertError } = await supabase
            .from('webauthn_challenges')
            .upsert({
                id: userId,
                challenge: options.challenge,
                user_id: userId
            })

        if (insertError) {
            console.error('❌ Error saving registration challenge to DB:', insertError)
            throw new Error('Failed to store challenge')
        }

        return NextResponse.json(options)
    } catch (error: any) {
        console.error('❌ Error generating registration options:', error)
        return NextResponse.json(
            { error: 'Failed to generate registration options', details: error.message },
            { status: 500 }
        )
    }
}
