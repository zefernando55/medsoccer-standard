import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ExerciseLibraryClient from '@/components/ExerciseLibraryClient'

export default async function LibraryPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const { data: exercises } = await supabase
        .from('exercises')
        .select('*')
        .order('name')

    return (
        <ExerciseLibraryClient exercises={exercises || []} />
    )
}
