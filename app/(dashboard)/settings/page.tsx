import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ClubSettingsForm from '@/components/ClubSettingsForm'
import MethodologySettingsForm from '@/components/MethodologySettingsForm'
import { Users, Settings as SettingsIcon, Layers } from 'lucide-react'
import Link from 'next/link'

export default async function SettingsPage(props: any) {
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

    const canManage = profile?.role === 'admin'
    const searchParams = await props.searchParams
    const currentTab = searchParams.tab || 'general'

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">Configuración</h1>
                <p className="text-gray-500 dark:text-gray-400 mt-1">Configura la identidad del club, metodología y gestión de acceso.</p>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-zinc-800 mb-8 overflow-x-auto">
                <Link
                    href="/settings?tab=general"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'general' ? 'border-blue-600 text-blue-600 bg-blue-50/50' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <SettingsIcon className="w-4 h-4" />
                    General
                </Link>
                <Link
                    href="/settings?tab=methodology"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'methodology' ? 'border-blue-600 text-blue-600 bg-blue-50/50' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <Layers className="w-4 h-4" />
                    Metodología
                </Link>
                <Link
                    href="/settings/staff"
                    className="flex items-center gap-2 px-6 py-3 border-b-2 border-transparent text-gray-500 hover:text-gray-900 font-bold text-sm transition-all whitespace-nowrap"
                >
                    <Users className="w-4 h-4" />
                    Personal
                </Link>
            </div>

            {/* Tab Content */}
            {canManage ? (
                <>
                    {currentTab === 'general' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <ClubSettingsForm />
                            <div className="bg-gray-50 dark:bg-zinc-900 border border-dashed border-gray-200 dark:border-zinc-800 rounded-2xl p-8 flex flex-col items-center justify-center text-center">
                                <div className="w-16 h-16 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 text-gray-400">
                                    <SettingsIcon className="w-8 h-8" />
                                </div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white">Ajustes del Sistema</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs mx-auto mt-2">
                                    Las configuraciones avanzadas del tenant se gestionarán desde esta sección.
                                </p>
                            </div>
                        </div>
                    )}

                    {currentTab === 'methodology' && (
                        <MethodologySettingsForm />
                    )}
                </>
            ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-900/50 p-6 rounded-xl">
                    <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200 mb-2">Acceso Restringido</h3>
                    <p className="text-yellow-700 dark:text-yellow-300">Solo los administradores pueden modificar la configuración global del club.</p>
                </div>
            )}
        </div>
    )
}
