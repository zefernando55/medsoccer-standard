'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Key, ShieldCheck, RefreshCw, AlertCircle, Save, CheckCircle2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface IntegrationConfig {
    id?: string
    platform: string
    credentials: any
    sync_enabled: boolean
    last_sync_at: string | null
}

export default function APIConnectionsManager() {
    const { t } = useI18n()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(true)
    const [configs, setConfigs] = useState<IntegrationConfig[]>([])
    const [saving, setSaving] = useState<string | null>(null)
    const [syncing, setSyncing] = useState<string | null>(null)
    const [syncResults, setSyncResults] = useState<any>(null)

    useEffect(() => {
        fetchConfigs()
    }, [])

    const fetchConfigs = async () => {
        const { data } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('organization_id', organizationId)

        if (data) {
            setConfigs(data)
        }
        setLoading(false)
    }

    const handleSync = async (platform: string) => {
        setSyncing(platform)
        setSyncResults(null)
        try {
            const response = await fetch(`/api/sync/${platform}`, {
                method: 'POST'
            })
            const data = await response.json()

            setSyncResults(data)
            await fetchConfigs()
            alert(t('settings.integrations.api_connections.success', { platform: platform.toUpperCase() }))
        } catch (error: any) {
            console.error(`Error syncing ${platform}:`, error)
            alert(t('settings.integrations.api_connections.sync_failed') + `: ${error.message}`)
        } finally {
            setSyncing(null)
        }
    }

    const handleSave = async (platform: string, credentials: any) => {
        setSaving(platform)
        try {
            const existing = configs.find(c => c.platform === platform)

            if (existing) {
                const { error } = await supabase
                    .from('integrations_config')
                    .update({ credentials, updated_at: new Date().toISOString() })
                    .eq('platform', platform)
                if (error) throw error
            } else {
                const { error } = await supabase
                    .from('integrations_config')
                    .insert({ platform, credentials, sync_enabled: true, organization_id: organizationId })
                if (error) throw error
            }

            await fetchConfigs()
            alert(t('settings.integrations.api_connections.success', { platform: platform.toUpperCase() }))
        } catch (error: any) {
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setSaving(null)
        }
    }

    if (loading) return <div className="p-12 text-center animate-pulse text-muted-foreground font-bold">{t('settings.integrations.api_connections.loading')}</div>

    const valdConfig = configs.find(c => c.platform === 'vald')?.credentials || { client_id: '', client_secret: '', tenant_id: '', region: 'eu' }
    const catapultConfig = configs.find(c => c.platform === 'catapult')?.credentials || { api_token: '', region_prefix: 'eu' }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12 animate-fade-in">
            {/* VALD Connection */}
            <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                    <Key size={100} className="text-indigo-500" />
                </div>

                <div className="flex items-center gap-4 mb-6">
                    <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-2xl">
                        <ShieldCheck size={28} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-foreground tracking-tight uppercase">{t('settings.integrations.api_connections.vald_title')}</h3>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">{t('settings.integrations.api_connections.vald_desc')}</p>
                    </div>
                </div>

                <div className="space-y-4 relative z-10">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.client_id')}</label>
                            <input
                                type="text"
                                defaultValue={valdConfig.client_id}
                                id="vald_client_id"
                                placeholder={t('settings.integrations.api_connections.client_id') + '...'}
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Tenant ID</label>
                            <input
                                type="text"
                                defaultValue={valdConfig.tenant_id}
                                id="vald_tenant_id"
                                placeholder="UUID del Tenant..."
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.client_secret')}</label>
                        <input
                            type="password"
                            defaultValue={valdConfig.client_secret}
                            id="vald_client_secret"
                            placeholder="••••••••••••••••"
                            className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.region')}</label>
                            <select id="vald_region" defaultValue={valdConfig.region} className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs font-bold outline-none cursor-pointer">
                                <option value="eu">Europe (EU)</option>
                                <option value="us">United States (US)</option>
                                <option value="au">Australia (AU)</option>
                            </select>
                        </div>
                        <div className="flex items-end">
                            <button
                                onClick={() => {
                                    const client_id = (document.getElementById('vald_client_id') as HTMLInputElement).value
                                    const client_secret = (document.getElementById('vald_client_secret') as HTMLInputElement).value
                                    const tenant_id = (document.getElementById('vald_tenant_id') as HTMLInputElement).value
                                    const region = (document.getElementById('vald_region') as HTMLSelectElement).value
                                    handleSave('vald', { client_id, client_secret, tenant_id, region })
                                }}
                                disabled={saving === 'vald'}
                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50"
                            >
                                {saving === 'vald' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                {t('settings.integrations.api_connections.save_vald')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Catapult Connection */}
            <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                    <Key size={100} className="text-orange-500" />
                </div>

                <div className="flex items-center gap-4 mb-6">
                    <div className="p-3 bg-orange-500/10 text-orange-500 rounded-2xl">
                        <ShieldCheck size={28} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-foreground tracking-tight uppercase">{t('settings.integrations.api_connections.catapult_title')}</h3>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">{t('settings.integrations.api_connections.catapult_desc')}</p>
                    </div>
                </div>

                <div className="space-y-4 relative z-10">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.api_token')}</label>
                        <textarea
                            id="cat_api_token"
                            defaultValue={catapultConfig.api_token}
                            placeholder="Introduce tu OpenField Token..."
                            className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-orange-500 outline-none transition-all h-24 resize-none"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.prefix')}</label>
                            <input
                                id="cat_region"
                                type="text"
                                defaultValue={catapultConfig.region_prefix}
                                placeholder="ej: us, au, eu..."
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                            />
                        </div>
                        <div className="flex items-end">
                            <button
                                onClick={() => {
                                    const api_token = (document.getElementById('cat_api_token') as HTMLTextAreaElement).value
                                    const region_prefix = (document.getElementById('cat_region') as HTMLInputElement).value
                                    handleSave('catapult', { api_token, region_prefix })
                                }}
                                disabled={saving === 'catapult'}
                                className="w-full bg-orange-600 hover:bg-orange-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50"
                            >
                                {saving === 'catapult' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                {t('settings.integrations.api_connections.save_catapult')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sync Status / Info Line */}
            <div className="md:col-span-2 space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4 bg-primary/5 border border-primary/20 p-6 rounded-3xl">
                    <div className="flex items-center gap-4 flex-1">
                        <div className="p-3 bg-primary/10 text-primary rounded-2xl animate-pulse">
                            <RefreshCw size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-black text-primary tracking-tight uppercase">{t('settings.integrations.api_connections.sync_centralized')}</p>
                            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{t('settings.integrations.api_connections.sync_desc')}</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={() => handleSync('vald')}
                            disabled={!!syncing}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            {syncing === 'vald' ? <RefreshCw className="animate-spin" size={14} /> : <RefreshCw size={14} />}
                            Sync VALD Hub
                        </button>
                        <button
                            onClick={() => handleSync('catapult')}
                            disabled={!!syncing}
                            className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            {syncing === 'catapult' ? <RefreshCw className="animate-spin" size={14} /> : <RefreshCw size={14} />}
                            Sync Catapult
                        </button>
                    </div>
                </div>

                {syncResults && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl animate-in zoom-in-95 duration-300">
                        <div className="flex items-center gap-3">
                            <CheckCircle2 className="text-emerald-500" size={20} />
                            <div>
                                <p className="text-sm font-black text-emerald-700 uppercase">{t('settings.integrations.api_connections.sync_results')}</p>
                                <div className="mt-2 grid grid-cols-2 gap-4">
                                    <div className="bg-white/50 p-3 rounded-xl border border-emerald-500/20">
                                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Registros Actualizados</p>
                                        <p className="text-2xl font-black text-emerald-700">
                                            {syncResults.summary?.sessions_processed ??
                                                syncResults.summary?.forceframe_found ??
                                                syncResults.summary?.activities_found ?? 0}
                                        </p>
                                    </div>
                                    <div className="bg-white/50 p-3 rounded-xl border border-emerald-500/20">
                                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Desde la fecha</p>
                                        <p className="text-sm font-bold text-emerald-700">
                                            {syncResults.summary?.sync_start_date?.split('T')[0] || '--'}
                                        </p>
                                    </div>
                                </div>
                                <pre className="text-[9px] font-mono mt-3 text-emerald-600/70 overflow-x-auto">
                                    {JSON.stringify(syncResults.summary || syncResults, null, 2)}
                                </pre>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-4 bg-muted/30 border border-border p-4 rounded-2xl">
                    <AlertCircle className="text-muted-foreground" size={20} />
                    <div className="flex-1">
                        <p className="text-xs font-bold text-foreground tracking-tight">{t('settings.integrations.api_connections.autosync_active')}</p>
                        <p className="text-[10px] text-muted-foreground">{t('settings.integrations.api_connections.autosync_schedule')}</p>
                    </div>
                    <div className="flex gap-2">
                        {configs.map(c => (
                            <div key={c.platform} className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-600 rounded-full border border-emerald-500/20">
                                <CheckCircle2 size={12} />
                                <span className="text-[9px] font-black uppercase tracking-widest">{c.platform}</span>
                                <span className="text-[9px] opacity-70">
                                    {c.last_sync_at ? new Date(c.last_sync_at).toLocaleDateString() : t('settings.integrations.api_connections.pending')}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}
