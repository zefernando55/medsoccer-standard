
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import InjuryDetailClient from '@/components/InjuryDetailClient'

export default async function InjuryDetailPage(props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params
    const { id } = params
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

    // Fetch injury with player info
    const { data: injury } = await supabase
        .from('injuries')
        .select(`
            *,
            player:players(id, name, number)
        `)
        .eq('id', id)
        .single()

    // Fetch linked sessions
    let { data: sessions, error: sessionsError } = await supabase
        .from('sessions')
        .select(`
            *,
            staff:staff_id(first_name, last_name)
        `)
        .eq('injury_id', id)
        .order('session_date', { ascending: false })

    if (sessionsError) {
        console.error('Error fetching sessions:', sessionsError)
        // Fallback to simple select if join fails
        const { data: simpleSessions } = await supabase
            .from('sessions')
            .select('*')
            .eq('injury_id', id)
            .order('session_date', { ascending: false })
        if (simpleSessions) {
            // @ts-ignore
            sessions = simpleSessions
        }
    }

    // Fetch linked treatments
    let { data: treatments, error: treatmentsError } = await supabase
        .from('treatments')
        .select(`
            *,
            staff:staff_id(first_name, last_name)
        `)
        .eq('injury_id', id)
        .order('treatment_date', { ascending: false })

    if (treatmentsError) {
        console.error('Error fetching treatments:', treatmentsError)
        // Fallback
        const { data: simpleTreatments } = await supabase
            .from('treatments')
            .select('*')
            .eq('injury_id', id)
            .order('treatment_date', { ascending: false })
        if (simpleTreatments) {
            // @ts-ignore
            treatments = simpleTreatments
        }
    }

    return (
        <InjuryDetailClient
            injury={injury}
            userRole={profile?.role || 'staff'}
            sessions={sessions || []}
            treatments={treatments || []}
        />
    )
}
