'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, Search, User, Check, AlertCircle, Loader2, Edit3, List } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface ExternalUser {
    user_id: string
    name: string
}

interface Player {
    id: string
    name: string
    organization_id?: string
}

export default function UniversalMappingModal({
    players,
    platform,
    title,
    apiUrl,
    onClose
}: {
    players: Player[]
    platform: string
    title: string
    apiUrl: string
    onClose: () => void
}) {
    const [externalUsers, setExternalUsers] = useState<ExternalUser[]>([])
    const [mappings, setMappings] = useState<Record<string, string>>({}) // player_id -> external_id
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [searchTerm, setSearchTerm] = useState('')
    const [manualMode, setManualMode] = useState<Record<string, boolean>>({}) // player_id -> isManual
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
            // 1. Fetch External Users
            const res = await fetch(`${apiUrl}?v=${Date.now()}`)
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}))
                // We show the error but don't block the UI, as manual entry is still possible
                setError(errorData.error || `Error del servidor: ${res.status}`)
            } else {
                const data = await res.json()
                setExternalUsers(data.users || [])
            }

            // 2. Fetch current mappings
            const { data: mappingData, error: mappingError } = await supabase
                .from('player_external_mapping')
                .select('player_id, external_id')
                .eq('platform_name', platform.toLowerCase())

            if (mappingError) throw mappingError

            const mappingObj: Record<string, string> = {}
            mappingData?.forEach(m => {
                mappingObj[m.player_id] = m.external_id
            })
            setMappings(mappingObj)

        } catch (err: any) {
            console.error(`Error fetching ${platform} mapping data:`, err)
            // Error here is more serious, but we still allow manual entry
            setError(err.message || 'Error al cargar mapeos existentes')
        } finally {
            setLoading(false)
        }
    }

    async function handleSaveMapping(playerId: string, externalId: string) {
        setSaving(true)
        try {
            if (!externalId) {
                await supabase
                    .from('player_external_mapping')
                    .delete()
                    .eq('player_id', playerId)
                    .eq('platform_name', platform.toLowerCase())

                const newMappings = { ...mappings }
                delete newMappings[playerId]
                setMappings(newMappings)
            } else {
                const player = players.find(p => p.id === playerId)
                const targetOrgId = player?.organization_id || organizationId

                await supabase
                    .from('player_external_mapping')
                    .upsert({
                        player_id: playerId,
                        platform_name: platform.toLowerCase(),
                        external_id: externalId.trim(),
                        organization_id: targetOrgId,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'player_id,platform_name' })

                setMappings({ ...mappings, [playerId]: externalId.trim() })
            }
        } catch (err: any) {
            console.error('Error saving mapping:', err)
            alert('Error al guardar: ' + err.message)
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
                            Mapeo {title} ({players.length})
                        </h2>
                        <p className="text-xs text-muted-foreground mt-1">Vincula IDs externos con tus jugadores de Medsoccer</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="p-6 border-b border-border bg-muted/20 flex gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="text"
                            placeholder="Buscar jugador..."
                            className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-bold"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <Loader2 className="w-10 h-10 text-primary animate-spin" />
                            <p className="text-sm font-bold text-muted-foreground">Cargando datos...</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {filteredPlayers.length === 0 ? (
                                <div className="col-span-full py-10 text-center text-muted-foreground italic">
                                    No se encontraron jugadores
                                </div>
                            ) : filteredPlayers.map(player => {
                                const mappedId = mappings[player.id]
                                const isManual = manualMode[player.id] || (mappedId && !externalUsers.some(u => u.user_id === mappedId))

                                return (
                                    <div key={player.id} className="p-4 rounded-2xl border border-border bg-muted/10 flex flex-col gap-3">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest leading-none mb-1">Jugador</p>
                                                <p className="font-bold text-foreground">{player.name}</p>
                                            </div>
                                            <button
                                                onClick={() => setManualMode({ ...manualMode, [player.id]: !isManual })}
                                                className={`p-2 rounded-lg transition-all ${isManual ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
                                                title={isManual ? "Cambiar a lista" : "Entrada manual"}
                                            >
                                                {isManual ? <List size={14} /> : <Edit3 size={14} />}
                                            </button>
                                        </div>

                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">ID Externo</p>

                                            {isManual ? (
                                                <div className="flex gap-2">
                                                    <input
                                                        type="text"
                                                        defaultValue={mappedId || ''}
                                                        placeholder="Pega el ID largo aquí..."
                                                        className="flex-1 bg-card border border-border rounded-xl px-3 py-2 text-sm font-mono focus:ring-2 focus:ring-primary outline-none"
                                                        onBlur={(e) => handleSaveMapping(player.id, e.target.value)}
                                                    />
                                                    {mappedId && <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl"><Check size={14} /></div>}
                                                </div>
                                            ) : (
                                                <select
                                                    className={`w-full text-sm rounded-xl px-3 py-2 border transition-all ${mappedId ? 'border-emerald-200 bg-emerald-50/20' : 'border-border bg-card'}`}
                                                    value={mappedId || ''}
                                                    onChange={(e) => handleSaveMapping(player.id, e.target.value)}
                                                    disabled={saving}
                                                >
                                                    <option value="">-- No vinculado --</option>
                                                    {externalUsers.map(user => (
                                                        <option key={user.user_id} value={user.user_id}>
                                                            {user.name} ({user.user_id})
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {error && !loading && externalUsers.length === 0 && (
                        <div className="mt-8 p-6 bg-amber-500/5 border border-amber-500/20 rounded-2xl flex items-center gap-4 text-amber-700">
                            <AlertCircle className="shrink-0" />
                            <div>
                                <p className="text-sm font-bold">Aviso del servidor: {error}</p>
                                <p className="text-xs opacity-80">No se pudieron cargar los perfiles automáticos. Puedes usar el botón <Edit3 className="inline w-3 h-3" /> para introducir los IDs manualmente.</p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-8 border-t border-border bg-muted/10 flex justify-end">
                    <button
                        onClick={onClose}
                        className="bg-primary text-white px-8 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    )
}
