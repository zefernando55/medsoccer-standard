import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST() {
    const supabase = await createClient()

    try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { data: profile } = await supabase.from('profiles').select('current_organization_id').eq('id', user.id).single()
        const organizationId = profile?.current_organization_id
        if (!organizationId) return NextResponse.json({ error: 'No organization active' }, { status: 400 })

        const { error } = await supabase
            .from('player_external_mapping')
            .delete()
            .eq('platform_name', 'mx3')
            .eq('organization_id', organizationId)

        if (error) throw error

        return NextResponse.json({ success: true, message: 'MX3 mappings reset successfully' })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
