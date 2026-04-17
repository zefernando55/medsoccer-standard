import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    // 1. PERFORMANCE: Immediate exit for static assets
    if (
        pathname.startsWith('/_next') ||
        pathname.startsWith('/static') ||
        pathname.includes('favicon.ico') ||
        pathname.includes('.')
    ) {
        return NextResponse.next()
    }

    const publicRoutes = ['/login', '/register', '/setup-password', '/forgot-password', '/privacy', '/terms', '/share/']
    const isPublic = publicRoutes.some(r => pathname.startsWith(r))

    // 2. SUPABASE INITIALIZATION
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-pathname', pathname)

    let response = NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll: () => request.cookies.getAll(),
                setAll: (cookiesToSet: any[]) => {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    response = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            }
        }
    )

    // 3. AUTH CHECK
    if (!isPublic) {
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
            const url = request.nextUrl.clone()
            url.pathname = '/login'
            url.searchParams.set('next', pathname)
            return NextResponse.redirect(url)
        }

        // 🛡️ REGLA DE ORO DE SEGURIDAD (MFA Enforcement)
        // Redirigir a verificación si:
        // 1. El usuario está autenticado.
        // 2. No estamos ya en una página de seguridad/verificación.
        // 3. No tiene la cookie '2fa_verified' válida.
        const isVerifyPage = pathname.startsWith('/verify-2fa') || 
                            pathname.startsWith('/settings/security') ||
                            pathname.startsWith('/api/')
        
        // EXCEPCIÓN PARA CI/QA
        const isQAUser = user.email === 'qa.admin@atlantisfc.com' || (process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL && user.email === process.env.NEXT_PUBLIC_TEST_ADMIN_EMAIL)
        
        if (!isVerifyPage && !isQAUser) {
            const isVerified = request.cookies.get('2fa_verified')?.value === 'true'
            
            // Check Supabase native MFA status (AAL)
            // If the user already has AAL2 session, consider them verified as well.
            const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
            const isAAL2 = mfaData?.currentLevel === 'aal2'

            if (!isVerified && !isAAL2) {
                console.log('🛡️ Middleware: Acceso denegado. Redirigiendo a verificación 2FA.')
                const url = request.nextUrl.clone()
                url.pathname = '/verify-2fa'
                url.searchParams.set('next', pathname)
                return NextResponse.redirect(url)
            }
        }
    } else if (pathname === '/login' || pathname === '/register') {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            // Already logged in, if also verified go home, if not verified redirect to verify-2fa
            const isVerified = request.cookies.get('2fa_verified')?.value === 'true'
            const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
            const isAAL2 = mfaData?.currentLevel === 'aal2'

            if (isVerified || isAAL2) {
                return NextResponse.redirect(new URL('/', request.url))
            } else {
                return NextResponse.redirect(new URL('/verify-2fa', request.url))
            }
        }
    }

    return response
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
