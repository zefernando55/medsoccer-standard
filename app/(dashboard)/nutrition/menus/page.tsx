export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import MenusClient from './MenusClient'

export default async function MenusPage() {
    const supabase = await createClient()

    // Get current user + organization
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    const { data: profile } = await supabase
        .from('profiles')
        .select('current_organization_id')
        .eq('id', user.id)
        .single()

    const organizationId = profile?.current_organization_id
    if (!organizationId) return null

    // Only menus belonging to THIS organization
    const { data: menus } = await supabase
        .from('weekly_menus')
        .select('*')
        .eq('organization_id', organizationId)
        .order('week_start_date', { ascending: false })

    return (
        <MenusClient
            initialMenus={menus || []}
        />
    )
}
