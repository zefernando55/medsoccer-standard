import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { LayoutDashboard, Users, Shield, ArrowLeft } from 'lucide-react'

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
            <nav className="bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
                <div className="flex items-center gap-4">
                    <Link href="/" className="p-2 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition-colors text-slate-500">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div className="h-8 w-px bg-slate-200 dark:bg-zinc-800 mx-2" />
                    <div className="flex items-center gap-3">
                        <div className="bg-white p-1 rounded-lg border border-slate-200 w-10 h-10">
                            <img src="/logo.png" alt="MedSoccer Pro" className="w-full h-full object-contain" />
                        </div>
                        <div>
                            <h1 className="font-black text-lg text-slate-900 dark:text-white leading-none">SuperAdmin</h1>
                            <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">MedSoccer Pro</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-6">
                    <Link href="/admin/organizations" className="text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-2">
                        <LayoutDashboard className="w-4 h-4" />
                        Organizaciones
                    </Link>
                    <Link href="/admin/users" className="text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Usuarios Globales
                    </Link>
                    <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-700 dark:text-indigo-400 font-bold text-xs ring-4 ring-indigo-50 dark:ring-indigo-950">
                        SA
                    </div>
                </div>
            </nav>

            <main className="p-8 max-w-7xl mx-auto">
                {children}
            </main>
        </div>
    )
}
