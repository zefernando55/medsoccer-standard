import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import StaffPageClient from '@/components/StaffPageClient'

export const dynamic = 'force-dynamic'

export default async function StaffPage() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        redirect('/login')
    }

    const { data: staffList } = await supabase
        .from('staff')
        .select('*')
        .order('first_name', { ascending: true })

    return (
        <div className="p-8">
            <StaffPageClient staffList={staffList || []} />
        </div>
    )
}
