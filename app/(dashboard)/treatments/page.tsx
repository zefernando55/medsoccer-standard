import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import TreatmentsPageClient from '@/components/TreatmentsPageClient'

export default async function TreatmentsPage() {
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

    const canManage = profile?.role === 'admin' || profile?.role === 'fisio'

    // Get treatments with player info AND staff info
    const { data: treatments } = await supabase
        .from('treatments')
        .select(`
      *,
      player:players(id, name, number),
      fisio:profiles!treatments_fisio_id_fkey(full_name),
      staff:staff(id, first_name, last_name)
    `)
        .is('deleted_at', null)
        .order('treatment_date', { ascending: false })
        .order('treatment_time', { ascending: false })
        .limit(200)

    // Get active injuries for the form linkage
    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('id, diagnosis, player_id, injury_date')
        .is('actual_recovery_date', null)
        .order('injury_date', { ascending: false })

    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('name')

    return (
        <TreatmentsPageClient
            treatments={treatments || []}
            activeInjuries={activeInjuries || []}
            players={players || []}
        />
    )
}
