import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    // ⚠️ MODO EMERGENCIA: Bypass total para evitar 504 Gateway Timeout por lentitud de DB
    return NextResponse.next()
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - manifest.json (manifest file)
         * - images/png/jpg... (assets)
         */
        '/((?!_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
