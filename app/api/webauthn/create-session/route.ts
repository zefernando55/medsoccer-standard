import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Creates a Supabase session for a user after successful WebAuthn authentication
 * This endpoint should only be called after WebAuthn verification succeeds
 */
export async function POST(request: NextRequest) {
    try {
        const { userId } = await request.json()

        console.log('🔐 Creating session for user:', userId)

        if (!userId) {
            return NextResponse.json(
                { error: 'userId is required' },
                { status: 400 }
            )
        }

        const supabase = createAdminClient()

        // Get user details
        const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId)

        if (userError || !user) {
            console.error('❌ User not found:', userError)
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 }
            )
        }

        if (!user.email) {
            return NextResponse.json(
                { error: 'User email not found' },
                { status: 400 }
            )
        }

        console.log('👤 User found:', user.email)

        // Generate a magic link (OTP) for the user
        const { data: otpData, error: otpError } = await supabase.auth.admin.generateLink({
            type: 'magiclink',
            email: user.email,
            options: {
                redirectTo: `${process.env.NEXT_PUBLIC_ORIGIN || 'http://localhost:3000'}/`
            }
        })

        if (otpError || !otpData) {
            console.error('❌ Error generating magic link:', otpError)
            return NextResponse.json(
                { error: 'Failed to generate session' },
                { status: 500 }
            )
        }

        console.log('✅ Magic link generated')

        // Extract the token from the magic link
        const url = new URL(otpData.properties.action_link)
        const token = url.searchParams.get('token')
        const type = url.searchParams.get('type')

        if (!token || !type) {
            console.error('❌ Invalid magic link format')
            return NextResponse.json(
                { error: 'Invalid session format' },
                { status: 500 }
            )
        }

        console.log('✅ Session created successfully')

        // Return the token and type for the client to verify
        return NextResponse.json({
            token,
            type,
            email: user.email
        })

    } catch (error: any) {
        console.error('❌ Error creating session:', error)
        return NextResponse.json(
            { error: 'Failed to create session', details: error.message },
            { status: 500 }
        )
    }
}
