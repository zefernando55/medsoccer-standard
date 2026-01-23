import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ImportVALDClient from '@/components/ImportVALDClient'

export default async function ImportVALDPage() {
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

    const canManage = profile?.role === 'admin' || profile?.role === 'fisio' || profile?.role === 'readaptador'

    if (!canManage) {
        return (
            <div className="p-8 text-center text-gray-500 font-bold">
                No tienes permisos para acceder a la importación de VALD.
            </div>
        )
    }

    return <ImportVALDClient />
}
