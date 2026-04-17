'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, Search, User, Check, AlertCircle, Loader2 } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useI18n } from '@/lib/i18n/I18nContext'

interface MX3User {
    user_id: string
    name?: string
    name_first?: string
    name_last?: string
    first_name?: string
    last_name?: string
}

interface Player {
    id: string
    name: string
    organization_id?: string
}

interface Mapping {
    player_id: string
    external_id: string
}

export default function MX3MappingModal({
    players,
    onClose
}: {
    players: Player[]
    onClose: () => void
}) {
    const { t } = useI18n()
    const [mx3Users, setMx3Users] = useState<MX3User[]>([])
    const [mappings, setMappings] = useState<Record<string, string>>({}) // player_id -> external_id
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [searchTerm, setSearchTerm] = useState('')
    const { organizationId } = useOrganizationId()
    const supabase = createClient()

    useEffect(() => {
        if (organizationId) {
            fetchData()
        }
    }, [organizationId])

    async function fetchData() {
        if (!organizationId) return
        setLoading(true)
        setError(null)
        try {
            // 1. Fetch MX3 Users
            const res = await fetch(`/api/integrations/mx3/users?v=${Date.now()}`)
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}))
                throw new Error(errorData.error || `${t('nutrition.mx3.mapping_modal.unknown_error')}: ${res.status}`)
            }
            const data = await res.json()
            const users = data.users || []
            setMx3Users(users)

            // 2. Fetch current mappings
            let mappingQuery = supabase
                .from('player_external_mapping')
                .select('player_id, external_id, organization_id')
                .eq('platform_name', 'mx3')

            // If we have an organization ID, prioritize it, but allow seeing all if it's broad
            if (organizationId) {
                // We keep it broad for now to ensure all mappings show up in the list
                // RLS will handle the security
            }

            const { data: mappingData, error: mappingError } = await mappingQuery

            if (mappingError) throw mappingError

            const mappingObj: Record<string, string> = {}
            mappingData?.forEach(m => {
                mappingObj[m.player_id] = m.external_id
            })
            setMappings(mappingObj)

        } catch (err: any) {
            console.error('Error fetching mapping data:', err)
            setError(err.message || t('nutrition.mx3.mapping_modal.unknown_error'))
        } finally {
            setLoading(false)
        }
    }

    async function handleSaveMapping(playerId: string, externalId: string) {
        setSaving(true)
        try {
            if (!externalId) {
                // Remove mapping
                const { error } = await supabase
                    .from('player_external_mapping')
                    .delete()
                    .eq('player_id', playerId)
                    .eq('platform_name', 'mx3')

                if (error) throw error
                const newMappings = { ...mappings }
                delete newMappings[playerId]
                setMappings(newMappings)
            } else {
                // Upsert mapping
                // Use the player's own organization_id if available, fallback to current context
                const player = players.find(p => p.id === playerId)
                const targetOrgId = player?.organization_id || organizationId

                const { error } = await supabase
                    .from('player_external_mapping')
                    .upsert({
                        player_id: playerId,
                        platform_name: 'mx3',
                        external_id: externalId,
                        organization_id: targetOrgId,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'player_id,platform_name' })

                if (error) throw error
                setMappings({ ...mappings, [playerId]: externalId })
            }
        } catch (err: any) {
            console.error('Error saving mapping:', err)
            alert(`${t('nutrition.mx3.mapping_modal.save_error')}: ` + err.message)
        } finally {
            setSaving(false)
        }
    }

    const filteredPlayers = players.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    )

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-card w-full max-w-4xl rounded-[32px] shadow-2xl overflow-hidden border border-border flex flex-col max-h-[90vh]">
                <div className="p-8 border-b border-border bg-slate-500/5 flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                            <User className="w-6 h-6 text-slate-500" />
                            {t('nutrition.mx3.mapping_modal.title')} ({players.length})
                        </h2>
                        <p className="text-xs text-muted-foreground mt-1">{t('nutrition.mx3.mapping_modal.subtitle')}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="p-6 border-b border-border bg-muted/20">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="text"
                            placeholder={t('nutrition.mx3.mapping_modal.search')}
                            className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <Loader2 className="w-10 h-10 text-primary animate-spin" />
                            <p className="text-sm font-bold text-muted-foreground">{t('nutrition.mx3.mapping_modal.loading')}</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4 text-destructive">
                            <AlertCircle className="w-10 h-10" />
                            <p className="text-sm font-bold">{error}</p>
                            <button onClick={fetchData} className="btn btn-primary btn-sm">{t('common.retry' as any)}</button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {players.length === 0 ? (
                                <div className="col-span-full py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                                    <div className="bg-muted p-4 rounded-full">
                                        <User className="w-8 h-8 opacity-20" />
                                    </div>
                                    <div>
                                        <p className="font-bold text-foreground">{t('nutrition.mx3.mapping_modal.no_players_available')}</p>
                                        <p className="text-xs">{t('nutrition.mx3.mapping_modal.no_players_available_sub')}</p>
                                    </div>
                                </div>
                            ) : filteredPlayers.length === 0 ? (
                                <div className="col-span-full py-10 text-center text-muted-foreground italic">
                                    {t('nutrition.mx3.mapping_modal.no_players')}
                                </div>
                            ) : filteredPlayers.map(player => {
                                const mappedId = mappings[player.id]
                                const mx3User = mx3Users.find(u => u.user_id === mappedId)

                                return (
                                    <div key={player.id} className="p-4 rounded-2xl border border-border bg-muted/10 flex flex-col gap-3">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-xs font-black uppercase text-muted-foreground tracking-widest">{t('common.app_name' as any) || 'Medsoccer'}</p>
                                                <p className="font-bold text-foreground">{player.name}</p>
                                            </div>
                                            {mappedId && (
                                                <div className="bg-emerald-500/10 text-emerald-600 px-2 py-1 rounded-lg flex items-center gap-1">
                                                    <Check className="w-3 h-3" />
                                                    <span className="text-[10px] font-black uppercase">{t('nutrition.mx3.mapping_modal.linked')}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{t('nutrition.mx3.mapping_modal.profile_in_mx3')}</p>
                                            {mx3Users.length === 0 ? (
                                                <div className="text-[10px] text-amber-600 bg-amber-50 p-2 rounded-lg border border-amber-100 flex items-center gap-2">
                                                    <AlertCircle className="w-3 h-3" />
                                                    {t('nutrition.mx3.mapping_modal.no_api_profiles')}
                                                </div>
                                            ) : (
                                                <select
                                                    className={`w-full text-sm rounded-xl px-3 py-2 border transition-all ${mappedId ? 'border-emerald-200 bg-emerald-50/20' : 'border-border bg-card'}`}
                                                    value={mappedId || ''}
                                                    onChange={(e) => handleSaveMapping(player.id, e.target.value)}
                                                    disabled={saving}
                                                >
                                                    <option value="">{t('nutrition.mx3.mapping_modal.not_linked')}</option>
                                                    {(() => {
                                                        const normalize = (s: string) => (s || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[#\d]+/g, '').replace(/[^a-z]/g, '').trim();
                                                        const playerNorm = normalize(player.name);

                                                        // Sort users: suggested match first, then alphabetically
                                                        return [...mx3Users]
                                                            .sort((a, b) => {
                                                                const nameA = (a.name || `${a.name_first || ''} ${a.name_last || ''}`).trim();
                                                                const nameB = (b.name || `${b.name_first || ''} ${b.name_last || ''}`).trim();

                                                                const normA = normalize(nameA);
                                                                const normB = normalize(nameB);

                                                                const matchA = normA === playerNorm || normA.includes(playerNorm) || playerNorm.includes(normA);
                                                                const matchB = normB === playerNorm || normB.includes(playerNorm) || playerNorm.includes(normB);

                                                                if (matchA && !matchB) return -1;
                                                                if (!matchA && matchB) return 1;
                                                                return nameA.localeCompare(nameB);
                                                            })
                                                            .map(user => {
                                                                const displayName = user.name ||
                                                                    `${user.name_first || user.first_name || ''} ${user.name_last || user.last_name || ''}`.trim() ||
                                                                    t('nutrition.mx3.mapping_modal.unknown_name');

                                                                const userNorm = normalize(displayName);
                                                                const isSuggested = userNorm === playerNorm || userNorm.includes(playerNorm) || playerNorm.includes(userNorm);

                                                                return (
                                                                    <option key={user.user_id} value={user.user_id} className={isSuggested ? 'bg-emerald-50 font-bold' : ''}>
                                                                        {isSuggested ? '⭐ ' : ''}{displayName}
                                                                    </option>
                                                                );
                                                            });
                                                    })()}
                                                </select>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                <div className="p-8 border-t border-border bg-muted/10 flex justify-end">
                    <button
                        onClick={onClose}
                        className="bg-primary text-white px-8 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg"
                    >
                        {t('nutrition.mx3.mapping_modal.close')}
                    </button>
                </div>
            </div>
        </div>
    )
}
