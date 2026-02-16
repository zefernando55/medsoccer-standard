'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Shield, Save, Search, User, ExternalLink, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface Player {
    id: string
    name: string
    number: number
    photo_url: string | null
}

interface Mapping {
    id: string
    player_id: string
    platform_name: string
    external_id: string
    external_name: string | null
}

interface ExternalMappingsManagerProps {
    players: Player[]
    initialMappings: Mapping[]
}

const PROVIDERS = [
    { id: 'VALD', name: 'VALD Performance Hub' },
    { id: 'Catapult', name: 'Catapult OpenField' },
    { id: 'StatsSports', name: 'StatsSports Sonra' },
    { id: 'GPEXE', name: 'GPEXE Cloud' }
]

export default function ExternalMappingsManager({ players, initialMappings }: ExternalMappingsManagerProps) {
    const { t } = useI18n()
    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()
    const [mappings, setMappings] = useState<Mapping[]>(initialMappings)
    const [searchTerm, setSearchTerm] = useState('')
    const [loading, setLoading] = useState(false)
    const [newMapping, setNewMapping] = useState({
        player_id: '',
        platform_name: 'vald',
        external_id: '',
        external_name: ''
    })

    const filteredPlayers = players.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.number.toString().includes(searchTerm)
    )

    const handleAddMapping = async () => {
        if (!newMapping.player_id || !newMapping.external_id) {
            alert(t('settings.integrations.mapping.error_fields' as any) || 'Por favor selecciona un jugador y proporciona el ID externo.')
            return
        }

        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('player_external_mapping')
                .upsert({
                    player_id: newMapping.player_id,
                    platform_name: newMapping.platform_name,
                    external_id: newMapping.external_id,
                    external_name: newMapping.external_name || null,
                    organization_id: organizationId
                }, { onConflict: 'player_id,platform_name' })
                .select()
                .single()

            if (error) throw error

            // Si ya existía, actualizamos el estado local en lugar de solo añadir
            const existingIndex = mappings.findIndex(m => m.player_id === newMapping.player_id && m.platform_name === newMapping.platform_name)
            if (existingIndex >= 0) {
                const updatedMappings = [...mappings]
                updatedMappings[existingIndex] = data
                setMappings(updatedMappings)
            } else {
                setMappings([...mappings, data])
            }

            setNewMapping({
                player_id: '',
                platform_name: 'vald',
                external_id: '',
                external_name: ''
            })
            alert(t('settings.integrations.mapping.success' as any) || 'Vinculación actualizada correctamente')
        } catch (error: any) {
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleDeleteMapping = async (id: string) => {
        if (!confirm(t('settings.integrations.mapping.delete_confirm'))) return

        setLoading(true)
        try {
            const { error } = await supabase
                .from('player_external_mapping')
                .delete()
                .eq('id', id)

            if (error) throw error

            setMappings(mappings.filter(m => m.id !== id))
        } catch (error: any) {
            alert(t('common.error') + ': ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div className="bg-card border border-border rounded-[2rem] p-8 shadow-xl overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Shield size={120} className="text-primary" />
                </div>

                <h2 className="text-2xl font-black mb-2 flex items-center gap-3">
                    <Shield className="text-primary" />
                    {t('settings.integrations.mapping.title')}
                </h2>
                <p className="text-muted-foreground mb-8 max-w-2xl">
                    {t('settings.integrations.mapping.desc')}
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 bg-muted/50 p-6 rounded-2xl border border-border/50 items-end">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.mapping.player_label')}</label>
                        <select
                            value={newMapping.player_id}
                            onChange={e => setNewMapping({ ...newMapping, player_id: e.target.value })}
                            className="w-full bg-background border border-border rounded-xl p-3 font-bold focus:ring-2 focus:ring-primary outline-none text-sm"
                        >
                            <option value="">{t('common.search')}</option>
                            {players.map(p => (
                                <option key={p.id} value={p.id}>#{p.number} - {p.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.mapping.platform_label')}</label>
                        <select
                            value={newMapping.platform_name}
                            onChange={e => setNewMapping({ ...newMapping, platform_name: e.target.value })}
                            className="w-full bg-background border border-border rounded-xl p-3 font-bold focus:ring-2 focus:ring-primary outline-none text-sm"
                        >
                            {PROVIDERS.map(pr => (
                                <option key={pr.id} value={pr.id.toLowerCase()}>{pr.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('settings.integrations.mapping.external_id_label')}</label>
                        <input
                            placeholder="Ej: VALD-4521 o Catapult-99"
                            value={newMapping.external_id}
                            onChange={e => setNewMapping({ ...newMapping, external_id: e.target.value })}
                            className="w-full bg-background border border-border rounded-xl p-3 font-bold focus:ring-2 focus:ring-primary outline-none text-sm"
                        />
                    </div>

                    <button
                        onClick={handleAddMapping}
                        disabled={loading || !newMapping.player_id || !newMapping.external_id}
                        className="bg-primary text-primary-foreground h-[46px] rounded-xl font-bold hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:grayscale"
                    >
                        <Save size={18} />
                        {t('settings.integrations.mapping.bind_btn')}
                    </button>
                </div>
            </div>

            <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                    <h3 className="text-lg font-black uppercase tracking-tight text-foreground/80 flex items-center gap-2">
                        {t('settings.integrations.mapping.active_links')}
                        <span className="bg-primary/20 text-primary text-[10px] px-2 py-0.5 rounded-full">{mappings.length}</span>
                    </h3>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                        <input
                            placeholder={t('settings.integrations.mapping.search_placeholder')}
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="pl-10 pr-4 py-2 bg-card border border-border rounded-full text-sm focus:ring-2 focus:ring-primary outline-none min-w-[240px]"
                        />
                    </div>
                </div>

                <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-lg">
                    <table className="w-full text-left">
                        <thead className="bg-muted/50 text-[10px] font-black uppercase tracking-widest text-muted-foreground border-b border-border">
                            <tr>
                                <th className="p-6">{t('settings.integrations.mapping.table_player')}</th>
                                <th className="p-6">{t('settings.integrations.mapping.table_platform')}</th>
                                <th className="p-6">{t('settings.integrations.mapping.table_external_id')}</th>
                                <th className="p-6 text-right">{t('settings.integrations.mapping.table_actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                            {mappings.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="p-12 text-center text-muted-foreground italic">
                                        {t('settings.integrations.mapping.empty')}
                                    </td>
                                </tr>
                            ) : (
                                mappings
                                    .filter(m => {
                                        const player = players.find(p => p.id === m.player_id)
                                        return player?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                            m.external_id.toLowerCase().includes(searchTerm.toLowerCase())
                                    })
                                    .map(m => {
                                        const player = players.find(p => p.id === m.player_id)
                                        return (
                                            <tr key={m.id} className="hover:bg-muted/30 transition-colors group">
                                                <td className="p-6">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-black overflow-hidden border border-primary/20">
                                                            {player?.photo_url ? (
                                                                <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                                            ) : (
                                                                player?.name.substring(0, 2).toUpperCase()
                                                            )}
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-sm">{player?.name || t('common.unknown')}</p>
                                                            <p className="text-[10px] text-muted-foreground uppercase font-black">{t('notifications.activity.number')} #{player?.number}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-6 text-sm font-medium">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${m.platform_name === 'vald' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' :
                                                        m.platform_name === 'catapult' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' :
                                                            'bg-blue-100 text-primary dark:bg-blue-900/40 dark:text-blue-300'
                                                        }`}>
                                                        {m.platform_name}
                                                    </span>
                                                </td>
                                                <td className="p-6 text-sm font-mono font-bold text-primary">
                                                    {m.external_id}
                                                </td>
                                                <td className="p-6 text-right">
                                                    <button
                                                        onClick={() => handleDeleteMapping(m.id)}
                                                        className="p-2 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
