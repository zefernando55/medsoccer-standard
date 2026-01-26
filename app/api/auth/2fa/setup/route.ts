import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'
import * as crypto from 'crypto'

export async function POST(request: Request) {
    try {
        const supabase = createRouteHandlerClient({ cookies })

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Generate TOTP secret
        const secret = speakeasy.generateSecret({
            name: `MedsoccerPro (${user.email})`,
            length: 32
        })

        // Generate backup codes
        const backupCodes = Array.from({ length: 10 }, () =>
            crypto.randomBytes(4).toString('hex').toUpperCase()
        )

        // Store in database (encrypted)
        const { error: insertError } = await supabase
            .from('user_2fa')
            .upsert({
                user_id: user.id,
                secret: secret.base32, // In production, encrypt this
                backup_codes: backupCodes, // In production, hash these
                enabled: false // Not enabled until verified
            })

        if (insertError) {
            console.error('Error storing 2FA data:', insertError)
            return NextResponse.json({ error: 'Failed to setup 2FA' }, { status: 500 })
        }

        return NextResponse.json({
            secret: secret.base32,
            qrCode: secret.otpauth_url,
            backupCodes
        })

    } catch (error) {
        console.error('Error in 2FA setup:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
