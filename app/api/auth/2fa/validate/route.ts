import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'

export async function POST(request: Request) {
    try {
        const supabase = await createClient()
        const { code } = await request.json()

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Get the user's secret from DB
        const { data: twoFactorData } = await supabase
            .from('user_2fa')
            .select('secret, enabled')
            .eq('user_id', user.id)
            .single()

        if (!twoFactorData || !twoFactorData.enabled || !twoFactorData.secret) {
            return NextResponse.json({ error: '2FA not enabled' }, { status: 400 })
        }

        // Verify the TOTP code
        const verified = speakeasy.totp.verify({
            secret: twoFactorData.secret,
            encoding: 'base32',
            token: code,
            window: 2 // Allow 2 time steps before/after for clock drift
        })

        if (!verified) {
            return NextResponse.json({ error: 'Invalid code' }, { status: 400 })
        }

        // Log the successful login verification
        await supabase.from('audit_logs').insert({
            user_id: user.id,
            profile_id: user.id,
            action: 'login_2fa_success',
            resource_type: 'security',
            details: { message: '2FA verification during login via app' },
            ip_address: request.headers.get('x-forwarded-for') || 'unknown',
            user_agent: request.headers.get('user-agent')
        })

        const response = NextResponse.json({ success: true })

        // Set a cookie that we can check in SecurityEnforcer
        // We use a non-httpOnly cookie so the client component can read it easily
        // but it's still safer than just localStorage
        response.cookies.set('2fa_verified', 'true', {
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 28800 // 8 hours — matches client-side cookie in verify-2fa/page.tsx
        })

        return response

    } catch (error) {
        console.error('Error validating 2FA:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
