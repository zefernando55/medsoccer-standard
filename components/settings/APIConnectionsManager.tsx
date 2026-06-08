'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Key, ShieldCheck, RefreshCw, AlertCircle, Save, CheckCircle2, Droplet, User, Trash2, Upload, Activity } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import MX3MappingModal from '@/app/(dashboard)/nutrition/hydration/MX3MappingModal'
import HydrationCsvModal from '@/app/(dashboard)/nutrition/hydration/HydrationCsvModal'
import UniversalMappingModal from './UniversalMappingModal'
import { syncVALDPerformance } from '@/app/actions/vald-sync'

interface IntegrationConfig {
    id?: string
    platform: string
    credentials: any
    sync_enabled: boolean
    last_sync_at: string | null
}

export default function APIConnectionsManager({ players = [] }: { players?: any[] }) {
    const { t } = useI18n()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(true)
    const [configs, setConfigs] = useState<IntegrationConfig[]>([])
    const [saving, setSaving] = useState<string | null>(null)
    const [syncing, setSyncing] = useState<string | null>(null)
    const [syncResults, setSyncResults] = useState<any>(null)
    const [isMappingModalOpen, setIsMappingModalOpen] = useState(false)
    const [isCsvModalOpen, setIsCsvModalOpen] = useState(false)
    const [isValdMappingOpen, setIsValdMappingOpen] = useState(false)
    const [isCatapultMappingOpen, setIsCatapultMappingOpen] = useState(false)
    const [isStatSportsMappingOpen, setIsStatSportsMappingOpen] = useState(false)

    useEffect(() => {
        if (organizationId) {
            fetchConfigs()
        }
    }, [organizationId])

    const fetchConfigs = async () => {
        if (!organizationId) return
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
            if (platform === 'vald') {
                const res = await syncVALDPerformance(organizationId!)
                if (res.success) {
                    setSyncResults(res)
                    await fetchConfigs()
                    alert(res.message || 'Sincronización de VALD completada.')
                } else {
                    throw new Error(res.error || 'Error al sincronizar VALD')
                }
                return
            }

            const url = platform === 'mx3'
                ? '/api/integrations/mx3/sync'
                : `/api/sync/${platform}`

            const response = await fetch(url, {
                method: 'POST'
            })

            // Check if response is JSON
            const contentType = response.headers.get('content-type')
            if (!response.ok) {
                const text = await response.text()
                let errorMsg = `Error ${response.status}`
                try {
                    const errorData = JSON.parse(text)
                    errorMsg = errorData.error || errorData.message || errorMsg
                } catch {
                    errorMsg = text || errorMsg
                }
                throw new Error(errorMsg)
            }

            if (!contentType || !contentType.includes('application/json')) {
                const text = await response.text()
                console.error('Non-JSON response received:', text)
                throw new Error('La respuesta del servidor no es un JSON válido')
            }

            const data = await response.json()

            setSyncResults(data)
            await fetchConfigs()

            if (platform === 'mx3' && data.syncedCount === 0 && data.totalFound > 0) {
                alert(`Atención: Se encontraron ${data.totalFound} mediciones en MX3, pero no están vinculadas a tus jugadores.\n\nPor favor, usa el botón "Mapeo" en la tarjeta de MX3.`)
            } else {
                alert(t('settings.integrations.api_connections.success', { platform: platform.toUpperCase() }))
            }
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
            const { error } = await supabase
                .from('integrations_config')
                .upsert({
                    platform,
                    credentials,
                    organization_id: organizationId,
                    sync_enabled: true,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'platform,organization_id'
                })

            if (error) throw error

            await fetchConfigs()
            alert(t('settings.integrations.api_connections.success', { platform: platform.toUpperCase() }))
        } catch (error: any) {
            console.error('Error saving config:', error)
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setSaving(null)
        }
    }

    if (loading) return <div className="p-12 text-center animate-pulse text-muted-foreground font-bold">{t('settings.integrations.api_connections.loading')}</div>

    const valdConfig = configs.find(c => c.platform === 'vald')?.credentials || { client_id: '', client_secret: '', tenant_id: '', region: 'eu' }
    const catapultConfig = configs.find(c => c.platform === 'catapult')?.credentials || { api_token: '', region_prefix: 'eu' }
    const mx3Config = configs.find(c => c.platform === 'mx3')?.credentials || { api_token: '', base_url: 'https://api.mx3.app/v1' }
    const statSportsConfig = configs.find(c => c.platform === 'statsports')?.credentials || { api_key: '', api_version: '7' }

    return (
        <div className="space-y-8 mb-12 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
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

                    <div className="space-y-4 relative z-10 font-mono">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.client_id')}</label>
                            <input
                                type="text"
                                defaultValue={valdConfig.client_id}
                                id="vald_client_id"
                                placeholder={t('settings.integrations.api_connections.client_id') + '...'}
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Tenant ID</label>
                            <input
                                type="text"
                                defaultValue={valdConfig.tenant_id}
                                id="vald_tenant_id"
                                placeholder="UUID del Tenant..."
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.api_connections.client_secret')}</label>
                            <input
                                type="password"
                                defaultValue={valdConfig.client_secret}
                                id="vald_client_secret"
                                placeholder="••••••••••••••••"
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1 font-sans">{t('settings.integrations.api_connections.region')}</label>
                                <select id="vald_region" defaultValue={valdConfig.region} className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs font-bold outline-none cursor-pointer font-sans">
                                    <option value="eu">Europe (EU)</option>
                                    <option value="us">United States (US)</option>
                                    <option value="au">Australia (AU)</option>
                                </select>
                            </div>
                            <div className="flex items-end gap-2">
                                <button
                                    onClick={() => {
                                        const client_id = (document.getElementById('vald_client_id') as HTMLInputElement).value
                                        const client_secret = (document.getElementById('vald_client_secret') as HTMLInputElement).value
                                        const tenant_id = (document.getElementById('vald_tenant_id') as HTMLInputElement).value
                                        const region = (document.getElementById('vald_region') as HTMLSelectElement).value
                                        handleSave('vald', { client_id, client_secret, tenant_id, region })
                                    }}
                                    disabled={saving === 'vald'}
                                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50 font-sans"
                                >
                                    {saving === 'vald' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                    {t('settings.integrations.api_connections.save_vald')}
                                </button>
                                <button
                                    onClick={() => setIsValdMappingOpen(true)}
                                    className="p-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl border border-slate-200 transition-all hover:translate-y-[-2px]"
                                    title="Mapear Atletas VALD"
                                >
                                    <User size={14} />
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
                            <div className="flex items-end gap-2">
                                <button
                                    onClick={() => {
                                        const api_token = (document.getElementById('cat_api_token') as HTMLTextAreaElement).value
                                        const region_prefix = (document.getElementById('cat_region') as HTMLInputElement).value
                                        handleSave('catapult', { api_token, region_prefix })
                                    }}
                                    disabled={saving === 'catapult'}
                                    className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50"
                                >
                                    {saving === 'catapult' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                    {t('settings.integrations.api_connections.save_catapult')}
                                </button>
                                <button
                                    onClick={() => setIsCatapultMappingOpen(true)}
                                    className="p-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl border border-slate-200 transition-all hover:translate-y-[-2px]"
                                    title="Mapear Atletas Catapult"
                                >
                                    <User size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* MX3 Connection */}
                <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                        <Droplet size={100} className="text-blue-500" />
                    </div>

                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl">
                            <ShieldCheck size={28} />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-foreground tracking-tight uppercase">MX3 Hydration</h3>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Configuración de API y portal de hidratación</p>
                        </div>
                    </div>

                    <div className="space-y-4 relative z-10">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Portal API Key</label>
                            <input
                                id="mx3_api_token"
                                type="password"
                                defaultValue={mx3Config.api_token}
                                placeholder="Introduce tu MX3 Portal Key..."
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all font-mono"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Base URL (Opcional)</label>
                            <input
                                id="mx3_base_url"
                                type="text"
                                defaultValue={mx3Config.base_url}
                                placeholder="https://api.mx3.app/v1"
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all font-mono"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => {
                                    const api_token = (document.getElementById('mx3_api_token') as HTMLInputElement).value
                                    const base_url = (document.getElementById('mx3_base_url') as HTMLInputElement).value
                                    handleSave('mx3', { api_token, base_url })
                                }}
                                disabled={saving === 'mx3'}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50"
                            >
                                {saving === 'mx3' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                Guardar MX3
                            </button>
                            <button
                                onClick={() => setIsMappingModalOpen(true)}
                                className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 border border-slate-200 transition-all hover:translate-y-[-2px]"
                            >
                                <User size={14} />
                                Mapeo
                            </button>
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={() => setIsCsvModalOpen(true)}
                                className="flex-1 bg-emerald-50 text-emerald-600 py-3 rounded-xl font-black uppercase tracking-widest text-[9px] border border-emerald-100 flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all shadow-sm"
                            >
                                <Upload size={12} />
                                Importar CSV
                            </button>
                            <button
                                onClick={async () => {
                                    if (confirm('¿Borrar todos los vínculos de MX3?')) {
                                        setSaving('mx3_reset')
                                        try {
                                            await fetch('/api/integrations/mx3/reset-mappings', { method: 'POST' })
                                            alert('Vínculos borrados')
                                        } finally { setSaving(null) }
                                    }
                                }}
                                className="flex-1 bg-red-50 text-red-600 py-3 rounded-xl font-black uppercase tracking-widest text-[9px] border border-red-100 flex items-center justify-center gap-2 hover:bg-red-100 transition-all shadow-sm"
                            >
                                <Trash2 size={12} />
                                Reset Mapeo
                            </button>
                        </div>
                    </div>
                </div>

                {/* STATSports Connection */}
                <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                        <Activity size={100} className="text-emerald-500" />
                    </div>

                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-2xl">
                            <Activity size={28} />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-foreground tracking-tight uppercase">STATSports GPS</h3>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Carga externa · Pro Series API v7</p>
                        </div>
                    </div>

                    <div className="space-y-4 relative z-10">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">API Key (Sonra)</label>
                            <input
                                id="ss_api_key"
                                type="password"
                                defaultValue={statSportsConfig.api_key}
                                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Versión API</label>
                            <select
                                id="ss_api_version"
                                defaultValue={statSportsConfig.api_version || '7'}
                                className="w-full bg-muted/50 border border-border rounded-xl p-3 text-xs font-bold outline-none cursor-pointer"
                            >
                                <option value="7">v7 (Recomendada)</option>
                                <option value="6">v6</option>
                                <option value="5">v5</option>
                            </select>
                        </div>
                        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3">
                            <p className="text-[10px] font-bold text-emerald-700 leading-relaxed">
                                💡 Obtén tu API Key en Sonra → Share Data → Third-Party API
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <button
                                onClick={() => {
                                    const api_key = (document.getElementById('ss_api_key') as HTMLInputElement).value
                                    const api_version = (document.getElementById('ss_api_version') as HTMLSelectElement).value
                                    handleSave('statsports', {
                                        api_key,
                                        api_version,
                                        base_url: 'https://statsportsproseries.com/thirdpartyapi/api/thirdPartyData'
                                    })
                                }}
                                disabled={saving === 'statsports'}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-[10px] py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-50"
                            >
                                {saving === 'statsports' ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
                                Guardar
                            </button>
                            <button
                                onClick={() => setIsStatSportsMappingOpen(true)}
                                className="p-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl border border-slate-200 transition-all hover:translate-y-[-2px] flex items-center justify-center gap-2 font-black uppercase tracking-widest text-[10px]"
                                title="Mapear Atletas STATSports"
                            >
                                <User size={14} />
                                Mapeo
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sync Central Bar */}
            <div className="space-y-4">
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

                    <div className="flex flex-wrap gap-3">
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
                        <button
                            onClick={() => handleSync('mx3')}
                            disabled={!!syncing}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            {syncing === 'mx3' ? <RefreshCw className="animate-spin" size={14} /> : <Droplet size={14} />}
                            Sync MX3
                        </button>
                        <button
                            onClick={() => handleSync('statsports')}
                            disabled={!!syncing}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            {syncing === 'statsports' ? <RefreshCw className="animate-spin" size={14} /> : <Activity size={14} />}
                            Sync STATSports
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
                                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Registros Guardados</p>
                                        <p className="text-2xl font-black text-emerald-700">
                                            {syncResults.syncedCount ??
                                                syncResults.summary?.records_updated ??
                                                syncResults.summary?.total_saved ??
                                                syncResults.saved ?? 0}
                                        </p>
                                    </div>
                                    <div className="bg-white/50 p-3 rounded-xl border border-emerald-500/20">
                                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Actividades / Bloques</p>
                                        <p className="text-2xl font-black text-emerald-700">
                                            {syncResults.totalFound ??
                                                syncResults.summary?.activities_found ??
                                                ((syncResults.syncedCount || syncResults.saved) ?? 0)}
                                        </p>
                                    </div>
                                </div>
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

            {isMappingModalOpen && (
                <MX3MappingModal
                    players={players}
                    onClose={() => setIsMappingModalOpen(false)}
                />
            )}
            {isCsvModalOpen && (
                <HydrationCsvModal
                    players={players}
                    organizationId={organizationId || ''}
                    supabase={supabase}
                    onClose={() => setIsCsvModalOpen(false)}
                    onSuccess={() => alert('Datos importados correctamente')}
                />
            )}
            {isValdMappingOpen && (
                <UniversalMappingModal
                    players={players}
                    platform="vald"
                    title="VALD Hub"
                    apiUrl="/api/integrations/vald/users"
                    onClose={() => setIsValdMappingOpen(false)}
                />
            )}
            {isCatapultMappingOpen && (
                <UniversalMappingModal
                    players={players}
                    platform="catapult"
                    title="Catapult"
                    apiUrl="/api/integrations/catapult/users"
                    onClose={() => setIsCatapultMappingOpen(false)}
                />
            )}
            {isStatSportsMappingOpen && (
                <UniversalMappingModal
                    players={players}
                    platform="statsports"
                    title="STATSports GPS"
                    apiUrl="/api/integrations/statsports/users"
                    onClose={() => setIsStatSportsMappingOpen(false)}
                />
            )}
        </div>
    )
}
