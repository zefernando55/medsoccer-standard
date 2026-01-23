import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Activity, Shield, ArrowRight } from 'lucide-react'

export default async function ImportGPSPage() {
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
            <div className="p-8 text-center text-gray-500">
                No tienes permisos para acceder a esta sección.
            </div>
        )
    }

    return (
        <div className="p-8 max-w-4xl mx-auto space-y-8 animate-fade-in">
            <div className="mb-12">
                <h1 className="text-4xl font-black text-foreground tracking-tight">Centro de Importación</h1>
                <p className="text-muted-foreground mt-2 text-lg">Centraliza todos los datos de rendimiento de tu equipo.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link
                    href="/import/gps"
                    className="group bg-card hover:bg-blue-600/5 border border-border hover:border-blue-500/50 rounded-[2.5rem] p-10 transition-all shadow-xl hover:shadow-blue-500/10"
                >
                    <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <Activity size={32} />
                    </div>
                    <h3 className="text-2xl font-black mb-2">Carga Externa (GPS)</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                        Importa datos de Catapult, StatsSports o GPEXE. Distancias, velocidades y cargas mecánicas.
                    </p>
                    <div className="flex items-center gap-2 text-blue-600 font-black text-sm uppercase tracking-widest">
                        Abrir Importador <ArrowRight size={16} />
                    </div>
                </Link>

                <Link
                    href="/import/vald"
                    className="group bg-card hover:bg-indigo-600/5 border border-border hover:border-indigo-500/50 rounded-[2.5rem] p-10 transition-all shadow-xl hover:shadow-indigo-500/10"
                >
                    <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                        <Shield size={32} />
                    </div>
                    <h3 className="text-2xl font-black mb-2">VALD Performance</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                        Sincroniza ForceFrame, DynaMo y ForceDecks. Asimetrías, picos de fuerza y ROM.
                    </p>
                    <div className="flex items-center gap-2 text-indigo-600 font-black text-sm uppercase tracking-widest">
                        Abrir Sincronizador <ArrowRight size={16} />
                    </div>
                </Link>
            </div>
        </div>
    )
}
