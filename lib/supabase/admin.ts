import { createClient } from '@supabase/supabase-js'

/**
 * Supabase client with SERVICE_ROLE_KEY
 * ONLY use this in Server Actions or API routes.
 * NEVER expose this to the client.
 */
export function createAdminClient() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    )
}
