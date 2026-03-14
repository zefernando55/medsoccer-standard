import { NextRequest, NextResponse } from 'next/server'
import { generateRegistrationOptions } from '@simplewebauthn/server'
import type { GenerateRegistrationOptionsOpts } from '@simplewebauthn/server'
import { createAdminClient } from '@/lib/supabase/admin'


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
        const rpID = process.env.NEXT_PUBLIC_RP_ID || domain || 'localhost'

        const proto = request.headers.get('x-forwarded-proto') || 'http'
        const origin = process.env.NEXT_PUBLIC_ORIGIN || `${proto}://${host}` || 'http://localhost:3000'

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
                userVerification: 'preferred',
            },
            supportedAlgorithmIDs: [-7, -257], // ES256 and RS256
        }

        console.log('🛠️ Generating options with opts:', JSON.stringify(opts, null, 2))

        const options = await generateRegistrationOptions(opts)

        console.log('✅ Options generated successfully')

        // Store challenge in a cookie instead of DB to avoid migration issues
        const response = NextResponse.json(options)

        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1')

        response.cookies.set('webauthn_registration_challenge', options.challenge, {
            httpOnly: true,
            secure: !isLocalhost, // Localhost might not be HTTPS
            sameSite: 'lax',
            maxAge: 300, // 5 minutes
            path: '/',
        })

        return response
    } catch (error: any) {
        console.error('❌ Error generating registration options:', error)
        return NextResponse.json(
            {
                error: 'Failed to generate registration options',
                details: error.message,
                env_check: {
                    has_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
                    has_service_key: !!process.env.SUPABASE_SERVICE_ROLE_KEY
                }
            },
            { status: 500 }
        )
    }
}
