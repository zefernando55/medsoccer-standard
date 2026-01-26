import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
    try {
        const supabase = createRouteHandlerClient({ cookies })

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Disable 2FA
        const { error: updateError } = await supabase
            .from('user_2fa')
            .update({
                enabled: false,
                secret: null,
                backup_codes: null,
                verified_at: null
            })
            .eq('user_id', user.id)

        if (updateError) {
            console.error('Error disabling 2FA:', updateError)
            return NextResponse.json({ error: 'Failed to disable 2FA' }, { status: 500 })
        }

        // Log the action
        await supabase.from('audit_logs').insert({
            user_id: user.id,
            profile_id: user.id,
            action: 'disable_2fa',
            resource_type: 'security',
            resource_id: user.id,
            details: { message: '2FA disabled' }
        })

        return NextResponse.json({ success: true })

    } catch (error) {
        console.error('Error disabling 2FA:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
