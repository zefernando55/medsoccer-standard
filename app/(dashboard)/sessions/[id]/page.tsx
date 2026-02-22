import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import EditSessionClient from './EditSessionClient'

export default async function SessionDetailPage(props: any) {
    const params = await props.params
    const { id } = params
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Superadmin fallback
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase
            .from('organizations')
            .select('id')
            .limit(1)
            .single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No se ha seleccionado ninguna organización.</div>
    }

    // Fetch Session
    const { data: session } = await supabase
        .from('sessions')
        .select('*')
        .eq('id', id)
        .eq('organization_id', organizationId)
        .single()

    if (!session) {
        notFound()
    }

    // Fetch Context Data
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url, status')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    const { data: activeInjuries } = await supabase
        .from('injuries')
        .select('*')
        .eq('organization_id', organizationId)
        .order('injury_date', { ascending: false })

    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    const { data: staff } = await supabase
        .from('staff')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('active', true)
        .order('first_name')

    // Fetch GPS Data linked to this session
    let externalLoad = null

    if (session.session_type === 'readaptation') {
        const { data: linkedLoadArray } = await supabase
            .from('external_load')
            .select('*')
            .eq('session_id', id)
            .order('start_time', { ascending: false })
            .limit(1)

        if (linkedLoadArray && linkedLoadArray.length > 0) {
            externalLoad = linkedLoadArray[0]
        } else {
            const sessionDate = session.session_date.split('T')[0]
            const { data: dateLoadArray } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', session.player_id)
                .eq('date', sessionDate)
                .order('start_time', { ascending: false })
                .limit(1)

            if (dateLoadArray && dateLoadArray.length > 0) {
                externalLoad = dateLoadArray[0]
            }
        }
    }

    // Fetch Today's Wellness
    const today = new Date().toLocaleDateString('en-CA')
    const { data: wellness } = await supabase
        .from('wellness_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('log_date', today)

    return (
        <EditSessionClient
            session={session}
            players={players || []}
            activeInjuries={activeInjuries || []}
            exercises={exercises || []}
            staff={staff || []}
            externalLoad={externalLoad}
            wellness={wellness || []}
        />
    )
}
