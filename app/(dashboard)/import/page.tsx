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

    // 1. Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    // 2. Role Check
    const allowedRoles = ['admin', 'owner', 'fisio', 'readaptador', 'preparador', 'superadmin']
    const isMainUser = user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com'
    const canManage = isMainUser || allowedRoles.includes(profile?.role || '')

    if (!canManage) {
        return (
            <div className="p-8 text-center text-gray-500">
                No tienes permisos para acceder a esta sección.
            </div>
        )
    }

    // 3. Plan Check (New Feature Gating)
    const { data: org } = await supabase
        .from('organizations')
        .select('subscription_plan, name')
        .eq('id', profile?.current_organization_id)
        .single()

    const isProfessional = org?.subscription_plan === 'professional' || org?.subscription_plan === 'enterprise' || isMainUser

    if (!isProfessional) {
        return (
            <div className="p-8 flex items-center justify-center min-h-[60vh]">
                <div className="bg-card border-2 border-primary/20 p-10 rounded-[3rem] shadow-2xl max-w-md text-center space-y-6">
                    <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto text-primary">
                        <Shield className="w-8 h-8" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black uppercase tracking-tight">Plan Profesional Requerido</h2>
                        <p className="text-muted-foreground mt-2">
                            El Centro de Importación y las integraciones API (Catapult, VALD) solo están disponibles para organizaciones con el <span className="text-primary font-bold">Plan Profesional</span>.
                        </p>
                    </div>
                    <div className="pt-4">
                        <Link href="/settings" className="btn btn-primary px-8 py-3 rounded-xl font-bold">
                            Gestionar Suscripción
                        </Link>
                    </div>
                </div>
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
