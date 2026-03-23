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

        // 4. 2FA CHECK — Only enforce if cookie exists and is NOT valid.
        // The heavy role/MFA check stays in the layout/verify page where it belongs.
        // We only fast-block if we KNOW the user hasn't verified yet this session
        // AND they're not already on the verify/security page.
        const isVerifyPage = pathname.startsWith('/verify-2fa') || pathname.startsWith('/settings/security')
        if (!isVerifyPage) {
            const isVerified = request.cookies.get('2fa_verified')?.value === 'true'
            // Only redirect if cookie explicitly says NOT verified (value present but false)
            // If cookie is absent, let DashboardLayout handle the check
            // This avoids blocking users who haven't had a chance to go through verify yet
            const cookiePresent = request.cookies.has('2fa_verified')
            if (cookiePresent && !isVerified) {
                const url = request.nextUrl.clone()
                url.pathname = '/verify-2fa'
                url.searchParams.set('next', pathname)
                return NextResponse.redirect(url)
            }
        }
    } else if (pathname === '/login' || pathname === '/register') {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            return NextResponse.redirect(new URL('/', request.url))
        }
    }

    return response
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
