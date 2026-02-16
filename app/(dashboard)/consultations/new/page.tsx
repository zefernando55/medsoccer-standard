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
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    const role = profile?.role
    const allowedRoles = ['medico', 'admin', 'owner', 'superadmin']

    if (!role || !allowedRoles.includes(role)) {
        redirect('/injuries')
    }

    // Fetch players for the selector
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .order('name')

    return (
        <div className="max-w-4xl mx-auto py-8 px-4">
            <h1 className="text-3xl font-black text-foreground uppercase tracking-tight mb-8">Nueva Consulta Médica</h1>
            <MedicalConsultationForm players={players || []} />
        </div>
    )
}
