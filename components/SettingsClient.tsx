'use client'

import { useI18n } from '@/lib/i18n/I18nContext'
import Link from 'next/link'
import { Settings as SettingsIcon, Layers, Users, Share2 } from 'lucide-react'
import OrganizationProfileForm from './settings/OrganizationProfileForm'
import MethodologySettingsForm from './MethodologySettingsForm'
import OrganizationSelector from './settings/OrganizationSelector'
import IntegrationsTab from './settings/IntegrationsTab'
import StaffTab from './settings/StaffTab'

interface SettingsClientProps {
    currentTab: string
    canManage: boolean
}

export default function SettingsClient({ currentTab, canManage }: SettingsClientProps) {
    const { t } = useI18n()

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">{t('settings.title')}</h1>
                <p className="text-gray-500 dark:text-gray-400 mt-1">{t('settings.club.subtitle' as any) || 'Configura la identidad del club, metodología y gestión de acceso.'}</p>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-zinc-800 mb-8 overflow-x-auto">
                <Link
                    href="/settings?tab=general"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'general' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <SettingsIcon className="w-4 h-4" />
                    {t('settings.general.title')}
                </Link>
                <Link
                    href="/settings?tab=methodology"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'methodology' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <Layers className="w-4 h-4" />
                    {t('settings.methodology.title' as any) || 'Metodología'}
                </Link>
                <Link
                    href="/settings?tab=staff"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'staff' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <Users className="w-4 h-4" />
                    {t('settings.staff.title')}
                </Link>
                <Link
                    href="/settings?tab=integrations"
                    className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-sm transition-all whitespace-nowrap ${currentTab === 'integrations' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                >
                    <Share2 className="w-4 h-4" />
                    {t('settings.integrations.title')}
                </Link>
            </div>

            {/* Tab Content */}
            {canManage ? (
                <>
                    {currentTab === 'general' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-8">
                                <OrganizationProfileForm />
                            </div>
                            <div className="bg-gray-50 dark:bg-zinc-900 border border-dashed border-gray-200 dark:border-zinc-800 rounded-2xl p-8 flex flex-col items-center justify-center text-center h-fit">
                                <div className="w-16 h-16 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 text-gray-400">
                                    <SettingsIcon className="w-8 h-8" />
                                </div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white">{t('settings.system_settings' as any) || 'Ajustes del Sistema'}</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs mx-auto mt-2">
                                    {t('settings.system_settings_desc' as any) || 'Las configuraciones avanzadas del tenant se gestionarán desde esta sección.'}
                                </p>
                            </div>
                        </div>
                    )}

                    {currentTab === 'methodology' && (
                        <MethodologySettingsForm />
                    )}

                    {currentTab === 'integrations' && (
                        <IntegrationsTab />
                    )}

                    {currentTab === 'staff' && (
                        <StaffTab />
                    )}
                </>
            ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-900/50 p-6 rounded-xl">
                    <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200 mb-2">{t('common.restricted_access' as any) || 'Acceso Restringido'}</h3>
                    <p className="text-yellow-700 dark:text-yellow-300">{t('common.admin_only' as any) || 'Solo los administradores pueden modificar la configuración global del club.'}</p>
                </div>
            )}
        </div>
    )
}
