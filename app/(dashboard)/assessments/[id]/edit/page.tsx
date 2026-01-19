import { createClient } from '@/lib/supabase/server'
import AssessmentForm from '@/components/AssessmentForm'
import { notFound } from 'next/navigation'

export default async function EditAssessmentPage(props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params
    const { id } = params

    const supabase = await createClient()

    const { data: assessment } = await supabase
        .from('assessments')
        .select('*')
        .eq('id', id)
        .single()

    if (!assessment) {
        notFound()
    }

    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .is('deleted_at', null)
        .order('name')

    return (
        <div className="max-w-7xl mx-auto pb-12">
            <h1 className="text-3xl font-bold mb-8 text-gray-900 px-4 md:px-0">Editar Valoración</h1>
            <AssessmentForm
                players={players || []}
                initialData={assessment}
                isEditing={true}
            />
        </div>
    )
}
