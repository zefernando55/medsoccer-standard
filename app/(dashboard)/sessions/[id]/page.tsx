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

    // Fetch ALL Context Data in Parallel (including GPS)
    const [
        { data: session },
        { data: players },
        { data: activeInjuries },
        { data: exercises },
        { data: staff },
        { data: wellness },
        { data: linkedLoadRes }
    ] = await Promise.all([
        supabase.from('sessions').select('*').eq('id', id).eq('organization_id', organizationId).single(),
        supabase.from('players').select('id, name, number, photo_url, status, position').eq('organization_id', organizationId).is('deleted_at', null).order('name'),
        supabase.from('injuries').select('*').eq('organization_id', organizationId).order('injury_date', { ascending: false }),
        supabase.from('exercises').select('id, name, type, subtype, photo_url, media_url, organization_id').eq('organization_id', organizationId).order('name'),
        supabase.from('staff').select('id, first_name, last_name, email, role').eq('organization_id', organizationId).eq('active', true).order('first_name'),
        supabase.from('wellness_logs').select('id, player_id, log_date, sleep_quality, stress_level, fatigue_level, pain_level, mood_level').eq('organization_id', organizationId).eq('log_date', new Date().toLocaleDateString('en-CA')),
        supabase.from('external_load').select('*').eq('session_id', id).order('start_time', { ascending: false }).limit(1)
    ])

    if (!session) {
        notFound()
    }

    // Fetch GPS Data fallback by date only if not found by session_id in the parallel call
    let externalLoad = linkedLoadRes && linkedLoadRes.length > 0 ? linkedLoadRes[0] : null

    if (!externalLoad && session.session_type === 'readaptation') {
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

    return (
        <EditSessionClient
            session={JSON.parse(JSON.stringify(session))}
            players={JSON.parse(JSON.stringify(players || []))}
            activeInjuries={JSON.parse(JSON.stringify(activeInjuries || []))}
            exercises={JSON.parse(JSON.stringify(exercises || []))}
            staff={JSON.parse(JSON.stringify(staff || []))}
            externalLoad={externalLoad ? JSON.parse(JSON.stringify(externalLoad)) : null}
            wellness={JSON.parse(JSON.stringify(wellness || []))}
        />
    )
}
