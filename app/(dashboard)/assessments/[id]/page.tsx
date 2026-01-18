import { createClient } from '@/lib/supabase/server'
import AssessmentDetailClient from '@/components/AssessmentDetailClient'
import { notFound } from 'next/navigation'

export default async function AssessmentDetailPage({ params }: { params: { id: string } }) {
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
        .eq('id', params.id)
        .single()

    if (!assessment) {
        notFound()
    }

    return (
        <AssessmentDetailClient assessment={assessment} />
    )
}
