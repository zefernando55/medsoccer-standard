import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import * as speakeasy from 'speakeasy'

export async function POST(request: Request) {
    try {
        const supabase = await createClient()
        const { code } = await request.json()
        const cleanCode = (code || '').replace(/\s/g, '')
        
        if (!cleanCode) {
            return NextResponse.json({ error: 'Código requerido' }, { status: 400 })
        }

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            console.error('🛡️ 2FA Validate: Unauthorized Access attempt')
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        console.log(`🛡️ 2FA Validate: Verificando código para usuario ${user.email}`)

        // 1. TRY NATIVE SUPABASE MFA FIRST
        // If the user has a native TOTP factor verified, try to challenge it.
        const { data: factors } = await supabase.auth.mfa.listFactors()
        const totpFactor = factors?.all.find(f => f.factor_type === 'totp' && f.status === 'verified')

        if (totpFactor) {
            console.log('🛡️ 2FA Validate: Encontrado factor TOTP nativo. Intentando verificación nativa...')
            try {
                const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                    factorId: totpFactor.id
                })

                if (!challengeError && challengeData) {
                    const { data: verifyData, error: verifyError } = await supabase.auth.mfa.verify({
                        factorId: totpFactor.id,
                        challengeId: challengeData.id,
                        code: cleanCode
                    })

                    if (!verifyError && verifyData) {
                        console.log('✅ 2FA Validate: Verificación nativa exitosa.')
                        return await createSuccessResponse(supabase, user, request, true)
                    }
                }
            } catch (e) {
                console.warn('⚠️ 2FA Validate: Falló el intento de verificación nativa, intentando custom...', e)
            }
        }

        // 2. FALLBACK TO CUSTOM user_2fa TABLE
        const { data: twoFactorData } = await supabase
            .from('user_2fa')
            .select('secret, enabled')
            .eq('user_id', user.id)
            .single()

        if (!twoFactorData || !twoFactorData.enabled || !twoFactorData.secret) {
            console.warn('⚠️ 2FA Validate: No se encontró secreto custom ni factor nativo verificado.')
            return NextResponse.json({ error: '2FA not enabled' }, { status: 400 })
        }

        // Verify the TOTP code with increased window for local clock drift
        const verified = speakeasy.totp.verify({
            secret: twoFactorData.secret,
            encoding: 'base32',
            token: cleanCode,
            window: 10 // Increased from 2 to 10 steps (5 mins) for local clock drift
        })

        if (!verified) {
            console.error('❌ 2FA Validate: Código inválido (custom)')
            return NextResponse.json({ error: 'Invalid code' }, { status: 400 })
        }

        console.log('✅ 2FA Validate: Verificación custom exitosa.')
        return await createSuccessResponse(supabase, user, request, false)

    } catch (error) {
        console.error('Error validating 2FA:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

// Helper to avoid code duplication
async function createSuccessResponse(supabase: any, user: any, request: Request, isNative: boolean) {
    
    // Log the successful login verification
    await supabase.from('audit_logs').insert({
        user_id: user.id,
        profile_id: user.id,
        action: isNative ? 'login_2fa_success_native' : 'login_2fa_success_custom',
        resource_type: 'security',
        details: { message: `2FA verification during login via ${isNative ? 'native MFA' : 'custom table'}` },
        ip_address: request.headers.get('x-forwarded-for') || 'unknown',
        user_agent: request.headers.get('user-agent')
    })

    const response = NextResponse.json({ success: true })

    // Set a cookie that we can check in SecurityEnforcer
    response.cookies.set('2fa_verified', 'true', {
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 28800 // 8 hours
    })

    return response
}

