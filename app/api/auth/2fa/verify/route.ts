import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'

export async function POST(request: Request) {
    try {
        const supabase = createRouteHandlerClient({ cookies })
        const { code, secret } = await request.json()

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Verify the TOTP code
        const verified = speakeasy.totp.verify({
            secret: secret,
            encoding: 'base32',
            token: code,
            window: 2 // Allow 2 time steps before/after for clock drift
        })

        if (!verified) {
            return NextResponse.json({ error: 'Invalid code' }, { status: 400 })
        }

        // Enable 2FA in database
        const { error: updateError } = await supabase
            .from('user_2fa')
            .update({
                enabled: true,
                verified_at: new Date().toISOString()
            })
            .eq('user_id', user.id)

        if (updateError) {
            console.error('Error enabling 2FA:', updateError)
            return NextResponse.json({ error: 'Failed to enable 2FA' }, { status: 500 })
        }

        // Log the action
        await supabase.from('audit_logs').insert({
            user_id: user.id,
            profile_id: user.id,
            action: 'enable_2fa',
            resource_type: 'security',
            resource_id: user.id,
            details: { message: '2FA enabled successfully' }
        })

        return NextResponse.json({ success: true })

    } catch (error) {
        console.error('Error verifying 2FA:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
