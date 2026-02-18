import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AdminNav } from './components/AdminNav'

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()

    // 1. Check Auth. Use getUser for security.
    const { data: { user }, error } = await supabase.auth.getUser()

    if (error || !user) {
        redirect('/login')
    }

    // 2. Check Role (Admin Only)
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com'

    if (!isAdmin) {
        redirect('/') // Redirect unauthorized users to regular dashboard
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 font-sans">
            <AdminNav />

            <main className="p-8 max-w-7xl mx-auto">
                {children}
            </main>
        </div>
    )
}
