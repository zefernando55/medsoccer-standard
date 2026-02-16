export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import MenusClient from './MenusClient'

export default async function MenusPage() {
    const supabase = await createClient()

    const { data: menus } = await supabase
        .from('weekly_menus')
        .select('*')
        .order('week_start_date', { ascending: false })

    return (
        <MenusClient
            initialMenus={menus || []}
        />
    )
}
