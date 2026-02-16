import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SettingsClient from '@/components/SettingsClient'

export default async function SettingsPage(props: any) {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user role
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    const canManage = profile?.role === 'admin' || profile?.role === 'superadmin' || user.email === 'zefernando55@icloud.com' || user.email === 'zefernando55@gmail.com'
    const searchParams = await props.searchParams
    const currentTab = searchParams.tab || 'general'

    return (
        <SettingsClient currentTab={currentTab} canManage={canManage} />
    )
}
