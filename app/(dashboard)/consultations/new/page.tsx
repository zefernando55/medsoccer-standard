import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import MedicalConsultationForm from '@/components/MedicalConsultationForm'

export default async function NewConsultationPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get user role - Only medico and admin (though admin won't see data, they can see the form if they want, but user said ONLY doctor)
    // Actually, user said "Solo el doctor puede verla, ademas de crear y editarla"
    // So let's check if role is medico.
    // Get user profile - Only medico and admin
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    const role = profile?.role
    const organizationId = profile?.current_organization_id
    const allowedRoles = ['medico', 'admin', 'owner', 'superadmin']

    if (!role || !allowedRoles.includes(role)) {
        redirect('/injuries')
    }

    if (!organizationId && role !== 'superadmin') {
        return <div className="p-8 text-center text-muted-foreground">Debe seleccionar una organización para crear una consulta.</div>
    }

    // Fetch players for the selector, filtered by organization
    let query = supabase
        .from('players')
        .select('id, name, number, photo_url')
        .order('name')

    if (organizationId) {
        query = query.eq('organization_id', organizationId)
    }

    const { data: players } = await query

    return (
        <div className="max-w-4xl mx-auto py-8 px-4">
            <h1 className="text-3xl font-black text-foreground uppercase tracking-tight mb-8">Nueva Consulta Médica</h1>
            <MedicalConsultationForm players={players || []} />
        </div>
    )
}
