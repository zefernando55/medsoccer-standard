import { createClient } from '@/lib/supabase/server'
import AssessmentDetailClient from '@/components/AssessmentDetailClient'
import { notFound } from 'next/navigation'

export default async function AssessmentDetailPage(props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await props.params
    const { id } = params
    const supabase = await createClient()

    const { data: assessment } = await supabase
        .from('assessments')
        .select(`
            *,
            players (
                name,
                number,
                photo_url
            )
        `)
        .eq('id', id)
        .single()

    if (!assessment) {
        notFound()
    }

    return (
        <AssessmentDetailClient assessment={assessment} />
    )
}
