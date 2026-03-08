import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Parche para evitar el error de Supabase en Vercel Edge
if (typeof process === 'undefined') {
    (globalThis as any).process = { env: {}, version: 'v20.0.0', versions: { node: '20.0.0' } };
}

export async function middleware(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet: any[]) {
                    cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const {
        data: { user },
    } = await supabase.auth.getUser()

    // 1. Unauthenticated users -> /login
    if (!user &&
        !request.nextUrl.pathname.startsWith('/login') &&
        !request.nextUrl.pathname.startsWith('/register') &&
        !request.nextUrl.pathname.startsWith('/setup-password') &&
        !request.nextUrl.pathname.startsWith('/forgot-password') &&
        !request.nextUrl.pathname.startsWith('/privacy') &&
        !request.nextUrl.pathname.startsWith('/terms') &&
        !request.nextUrl.pathname.startsWith('/share/')
    ) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    // 2. Authenticated users but NOT verified 2FA -> /verify-2fa
    if (user &&
        !request.nextUrl.pathname.startsWith('/verify-2fa') &&
        !request.nextUrl.pathname.startsWith('/security') &&
        !request.nextUrl.pathname.startsWith('/settings/security') &&
        !request.nextUrl.pathname.startsWith('/share/') &&
        !request.nextUrl.pathname.startsWith('/api/')
    ) {
        // Check Supabase Native MFA status
        const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

        // Check Custom 2FA/WebAuthn cookie
        const isCustomVerified = request.cookies.get('2fa_verified')?.value === 'true'

        const isNativeMFARequired = mfaData?.nextLevel === 'aal2' && mfaData?.currentLevel !== 'aal2'

        // If they have native MFA configured but haven't used it, OR if we rely on the custom cookie 
        // We only enforce if they are on a dashboard route
        const isDashboardRoute = !request.nextUrl.pathname.startsWith('/login') &&
            !request.nextUrl.pathname.startsWith('/register')

        if (isDashboardRoute) {
            // Note: We don't know for sure if they *need* custom 2FA without checking DB, 
            // but if we redirect to /verify-2fa, that page can decide and redirect back if not needed.
            // This is safer to prevent flashes.
            if (isNativeMFARequired || !isCustomVerified) {
                // Before redirecting, we should check if they actually have ANY custom 2FA enabled
                // But since we can't easily check DB here without impact, we redirect once
                // /verify-2fa will set the cookie and send them back if no 2FA is active.

                // Allow them to go to settings to setup 2FA if they don't have it
                const url = request.nextUrl.clone()
                url.pathname = '/verify-2fa'
                // Preserve the original destination
                url.searchParams.set('next', request.nextUrl.pathname)
                return NextResponse.redirect(url)
            }
        }
    }

    if (user && (request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/register'))) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        return NextResponse.redirect(url)
    }

    return supabaseResponse
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|pdf)$).*)',
    ],
}
