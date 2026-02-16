'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Activity, Check, Trash2, Loader2, Calendar, ClipboardList } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

interface InjuryHistory {
    id: string
    injury_date: string
    diagnosis: string
    injury_type: string
    body_zone: string
    description: string | null
    is_external: boolean
    external_days_off: number | null
    competitive_discharge_date: string | null
}

interface Props {
    playerId: string
    organizationId: string
}

export default function InjuryHistoryPortal({ playerId, organizationId }: Props) {
    const supabase = createClient()
    const [history, setHistory] = useState<InjuryHistory[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newInjury, setNewInjury] = useState({
        injury_date: new Date().toISOString().split('T')[0],
        diagnosis: '',
        injury_type: 'Muscular',
        body_zone: '',
        external_days_off: '',
        description: ''
    })

    useEffect(() => {
        if (playerId) fetchHistory()
    }, [playerId])

    const fetchHistory = async () => {
        setLoading(true)
        // Fetch injuries:
        // 1. External injuries (pre-club)
        // 2. Internal injuries that are finished (have competitive_discharge_date)
        const { data, error } = await supabase
            .from('injuries')
            .select('*')
            .eq('player_id', playerId)
            .or('is_external.eq.true,competitive_discharge_date.not.is.null')
            .order('injury_date', { ascending: false })

        if (!error && data) setHistory(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newInjury.diagnosis) return
        if (!organizationId) {
            alert('Error: No se ha detectado la organización activa.')
            return
        }
        setSaving(true)

        try {
            const preparedData = {
                player_id: playerId,
                organization_id: organizationId,
                injury_date: newInjury.injury_date,
                diagnosis: newInjury.diagnosis,
                injury_type: newInjury.injury_type,
                body_zone: newInjury.body_zone,
                external_days_off: newInjury.external_days_off ? parseInt(newInjury.external_days_off) : null,
                description: newInjury.description,
                is_external: true,
                competitive_discharge_date: new Date().toISOString().split('T')[0], // Marking as completed
                severity: 'leve',
                mechanism_type: 'No contacto',
                activity_type: 'Actividad diaria'
            }

            console.log('Inserting injury history:', preparedData)

            const { error } = await supabase
                .from('injuries')
                .insert([preparedData])

            if (error) {
                console.error('Supabase error inserting injury:', error)
                alert(`Error al guardar: ${error.message} (Código: ${error.code})`)
            } else {
                await fetchHistory()
                setIsAdding(false)
                setNewInjury({
                    injury_date: new Date().toISOString().split('T')[0],
                    diagnosis: '',
                    injury_type: 'Muscular',
                    body_zone: '',
                    external_days_off: '',
                    description: ''
                })
                alert('Antecedente registrado correctamente')
            }
        } catch (err: any) {
            console.error('Unexpected error:', err)
            alert(`Error inesperado: ${err.message}`)
        } finally {
            setSaving(false)
        }
    }

    const calculateDaysOff = (item: InjuryHistory) => {
        if (item.is_external) return item.external_days_off || 0
        if (item.injury_date && item.competitive_discharge_date) {
            const start = new Date(item.injury_date)
            const end = new Date(item.competitive_discharge_date)
            return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
        }
        return 0
    }

    if (!playerId) return null

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[1rem] bg-rose-500/10 flex items-center justify-center">
                        <Activity className="w-5 h-5 text-rose-500" />
                    </div>
                    <div>
                        <h4 className="text-sm font-black text-foreground uppercase tracking-wider">Antecedentes Lesionales</h4>
                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Historial completo pre-club y finalizadas</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {isAdding ? 'Cancelar' : 'Nuevo Antecedente'}
                </button>
            </div>

            {isAdding && (
                <div className="p-8 bg-white border-2 border-rose-100 rounded-[2rem] space-y-6 animate-in slide-in-from-top-4 shadow-xl shadow-rose-500/5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Fecha de Lesión</label>
                            <input
                                type="date"
                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold shadow-inner focus:ring-4 focus:ring-rose-50 outline-none transition-all"
                                value={newInjury.injury_date}
                                onChange={e => setNewInjury(prev => ({ ...prev, injury_date: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Diagnóstico Principal</label>
                            <input
                                placeholder="Ej: Rotura Fibrilar Isquios..."
                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold shadow-inner focus:ring-4 focus:ring-rose-50 outline-none transition-all"
                                value={newInjury.diagnosis}
                                onChange={e => setNewInjury(prev => ({ ...prev, diagnosis: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Tipo de Lesión</label>
                            <select
                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold shadow-inner outline-none"
                                value={newInjury.injury_type}
                                onChange={e => setNewInjury(prev => ({ ...prev, injury_type: e.target.value }))}
                            >
                                <option value="Muscular">Muscular</option>
                                <option value="Ligamentosa">Ligamentosa</option>
                                <option value="Tendinosa">Tendinosa</option>
                                <option value="Articular">Articular</option>
                                <option value="Ósea">Ósea</option>
                                <option value="Otra">Otra</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Zona Afectada</label>
                            <input
                                placeholder="Ej: Cuádriceps Izq..."
                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold shadow-inner outline-none"
                                value={newInjury.body_zone}
                                onChange={e => setNewInjury(prev => ({ ...prev, body_zone: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Días de Baja</label>
                            <input
                                type="number"
                                placeholder="Ej: 21"
                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold shadow-inner outline-none"
                                value={newInjury.external_days_off}
                                onChange={e => setNewInjury(prev => ({ ...prev, external_days_off: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-muted-foreground uppercase pl-1 tracking-widest">Observaciones Adicionales</label>
                        <textarea
                            placeholder="Detalles sobre recaídas, tratamiento previo, etc..."
                            className="w-full h-24 bg-slate-50 border border-slate-100 rounded-xl p-4 text-sm font-bold shadow-inner outline-none resize-none"
                            value={newInjury.description}
                            onChange={e => setNewInjury(prev => ({ ...prev, description: e.target.value }))}
                        />
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newInjury.diagnosis}
                            className="px-8 py-3 bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-rose-600 transition-all flex items-center gap-2 shadow-xl shadow-rose-500/20 disabled:opacity-50"
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            Registrar Antecedente
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-3">
                {loading ? (
                    <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-rose-500/20" /></div>
                ) : history.length === 0 ? (
                    <div className="py-12 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-[2rem]">
                        <Activity className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground font-medium italic">Sin antecedentes lesionales registrados.</p>
                    </div>
                ) : (
                    <div className="overflow-hidden bg-white border border-slate-100 rounded-[2rem] shadow-sm">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-widest pl-6">Fecha</th>
                                    <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Diagnóstico / Tipo</th>
                                    <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Zona</th>
                                    <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">Baja</th>
                                    <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-widest pr-6">Obs.</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {history.map(item => (
                                    <tr key={item.id} className="group hover:bg-rose-50/30 transition-colors">
                                        <td className="p-4 pl-6">
                                            <div className="flex flex-col">
                                                <span className="text-xs font-black text-slate-700">{new Date(item.injury_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
                                                {item.is_external && <span className="text-[8px] font-black text-rose-500 uppercase tracking-tighter">PRE-CLUB</span>}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-black text-slate-800 tracking-tight leading-none mb-1">{item.diagnosis}</span>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{item.injury_type}</span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className="text-xs font-bold text-slate-600 uppercase tracking-tight">{item.body_zone || '-'}</span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="text-sm font-black text-rose-600">{calculateDaysOff(item)}</span>
                                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">DÍAS</span>
                                            </div>
                                        </td>
                                        <td className="p-4 pr-6">
                                            <div className="max-w-[150px] truncate text-[10px] font-medium text-slate-400 italic">
                                                {item.description || '-'}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    )
}
