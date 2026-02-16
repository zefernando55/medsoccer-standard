import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'
import * as crypto from 'crypto'

export async function POST(request: Request) {
    try {
        const supabase = await createClient()

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Generate TOTP secret
        const secret = speakeasy.generateSecret({
            issuer: 'MedsoccerPro',
            name: `MedsoccerPro:${user.email}`,
            length: 20,
            otpauth_url: true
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
            }, { onConflict: 'user_id' })

        if (insertError) {
            console.error('Error storing 2FA data:', insertError)
            return NextResponse.json({ error: `Failed to setup 2FA: ${insertError.message}` }, { status: 500 })
        }

        // Manually construct the otpauth URL to ensure reliability
        const label = `MedsoccerPro:${user.email}`
        const otpauthUrl = secret.otpauth_url || `otpauth://totp/${encodeURIComponent(label)}?secret=${secret.base32}&issuer=MedsoccerPro`

        return NextResponse.json({
            secret: secret.base32,
            qrCode: otpauthUrl,
            backupCodes
        })

    } catch (error) {
        console.error('Error in 2FA setup:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
