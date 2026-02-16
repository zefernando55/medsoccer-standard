import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    try {
        const supabase = await createClient()

        // 1. Authenticate User
        const { data: { user }, error: authError } = await supabase.auth.getUser()

        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Gather Data

        // Profile
        const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single()

        // Active Sessions
        const { data: sessions } = await supabase
            .from('user_sessions')
            .select('*')
            .eq('user_id', user.id)

        // Security Settings (2FA)
        const { data: twoFactor } = await supabase
            .from('user_2fa')
            .select('enabled, verified_at, created_at, updated_at') // Exclude secret
            .eq('user_id', user.id)
            .single()

        // Recent Activity (Audit Logs)
        const { data: activity } = await supabase
            .from('audit_logs')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(100)

        // 3. Construct Export Object
        const exportData = {
            export_date: new Date().toISOString(),
            user_info: {
                id: user.id,
                email: user.email,
                created_at: user.created_at,
                last_sign_in: user.last_sign_in_at,
                app_metadata: user.app_metadata,
                user_metadata: user.user_metadata,
            },
            profile: profile,
            active_sessions: sessions,
            security_settings: {
                two_factor_auth: twoFactor || { enabled: false }
            },
            recent_activity: activity,
            compliance_note: "This export contains personal data associated with your account as per GDPR Article 20 (Right to Data Portability)."
        }

        // 4. Log the Export Action
        await supabase.from('audit_logs').insert({
            user_id: user.id,
            action: 'export_data',
            resource_type: 'user_data',
            details: { format: 'json' },
            ip_address: request.headers.get('x-forwarded-for') || 'unknown',
            user_agent: request.headers.get('user-agent')
        })

        // 5. Update Request Status (if a request record existed - optional, but good practice)
        // We assume the client might trigger this directly, but if we wanted to be strict we'd look for a pending request.
        // For now, immediate return is fine.

        return NextResponse.json(exportData)

    } catch (error: any) {
        console.error('Export error:', error)
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
    }
}
