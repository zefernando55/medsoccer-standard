
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Settings, RefreshCw, Check, AlertCircle, X, ChevronRight, Save } from 'lucide-react'

const APP_METRICS = [
    { id: 'total_distance', label: 'Distancia Total (m)' },
    { id: 'total_distance_min', label: 'Distancia/min (m/min)' },
    { id: 'max_speed', label: 'Velocidad Máxima (km/h)' },
    { id: 'hsr_total', label: 'SAI (HSR >21 km/h)' },
    { id: 'hsr_21_24', label: 'Banda 4 (21-24 km/h)' },
    { id: 'hsr_24_28', label: 'Banda 5 (24-28 km/h)' },
    { id: 'hsr_plus_28', label: 'Sprints (>28 km/h)' },
    { id: 'hsr_efforts', label: 'Esfuerzos HSR (n)' },
    { id: 'accelerations', label: 'Aceleraciones +3' },
    { id: 'decelerations', label: 'Deceleraciones +3' },
    { id: 'player_load', label: 'Player Load' },
    { id: 'hmld', label: 'HMLD' },
    { id: 'hr_max', label: 'FC Máx (bpm)' },
    { id: 'hr_max_percent', label: 'FC Máx (%)' },
    { id: 'red_zone', label: 'Zona Roja (min)' },
    { id: 'running_imbalance', label: 'Desbalance (%)' },
    // Goalkeeper Metrics
    { id: 'dive_count', label: 'GK: Dives Totales (n)' },
    { id: 'dive_left_count', label: 'GK: Dives Izquierda (n)' },
    { id: 'dive_center_count', label: 'GK: Dives Centro (n)' },
    { id: 'dive_right_count', label: 'GK: Dives Derecha (n)' },
    { id: 'dive_load_left', label: 'GK: Carga Dive Izq' },
    { id: 'dive_load_center', label: 'GK: Carga Dive Centro' },
    { id: 'dive_load_right', label: 'GK: Carga Dive Der' },
    { id: 'impact_dive_load_left_high', label: 'GK: Impacto Dive Izq (Alta)' },
    { id: 'impact_dive_load_right_high', label: 'GK: Impacto Dive Der (Alta)' },
    { id: 'total_jumps', label: 'GK: Saltos Totales' },
    { id: 'ima_jump_count_high', label: 'GK: Saltos IMA (H)' },
    { id: 'accel_b1_avg_efforts', label: 'GK: Media Accel B1' },
    { id: 'decel_b1_avg_efforts', label: 'GK: Media Decel B1' },
    { id: 'accel_decel_efforts', label: 'GK: Esfuerzos Accel + Decel' },
    { id: 'dive_load_min', label: 'GK: Carga Dive / min' },
    { id: 'avg_time_to_feet', label: 'GK: Tiempo a Pies (s)' },
]

export default function CatapultSyncManager() {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [syncing, setSyncing] = useState(false)
    const [params, setParams] = useState<any[]>([])
    const [mappings, setMappings] = useState<Record<string, string>>({})
    const [status, setStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null)

    const supabase = createClient()

    const fetchParams = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/sync/catapult/parameters')
            const data = await res.json()
            if (data.available_params) {
                // Sort params by name for easier selection
                const sorted = data.available_params.sort((a: any, b: any) => a.name.localeCompare(b.name))
                setParams(sorted)
                setMappings(data.current_mapping || {})
            }
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (isModalOpen) fetchParams()
    }, [isModalOpen])

    const saveMappings = async () => {
        setLoading(true)
        const { error } = await supabase
            .from('integrations_config')
            .update({ mappings, updated_at: new Date().toISOString() })
            .eq('platform', 'catapult')

        if (error) {
            setStatus({ type: 'error', msg: 'Error al guardar: ' + error.message })
        } else {
            setStatus({ type: 'success', msg: 'Correspondencias guardadas correctamente' })
            setTimeout(() => setStatus(null), 3000)
        }
        setLoading(false)
    }

    const runSync = async () => {
        setSyncing(true)
        try {
            const res = await fetch('/api/sync/catapult', { method: 'POST' })
            const data = await res.json()
            if (data.success) {
                alert(data.message || `Sincronización completada: ${data.summary.records_updated} registros actualizados.`)
            } else {
                alert('Error en la sincronización: ' + (data.error || 'Ocurrió un error inesperado'))
            }
        } catch (error: any) {
            alert('Error: ' + error.message)
        } finally {
            setSyncing(false)
        }
    }

    return (
        <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-xl">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 rounded-xl flex items-center justify-center">
                        <RefreshCw className={syncing ? 'animate-spin' : ''} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black">Catapult Cloud API</h3>
                        <p className="text-muted-foreground text-sm">Sincronización directa vía API</p>
                    </div>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="p-2 hover:bg-muted rounded-full transition-colors"
                    title="Configurar correspondencias"
                >
                    <Settings className="w-6 h-6 text-muted-foreground" />
                </button>
            </div>

            <div className="space-y-4">
                <button
                    onClick={runSync}
                    disabled={syncing}
                    className="w-full btn btn-primary py-4 rounded-2xl flex items-center justify-center gap-2 font-black uppercase tracking-widest text-sm shadow-lg shadow-primary/20"
                >
                    {syncing ? <RefreshCw className="animate-spin" /> : <RefreshCw />}
                    {syncing ? 'Sincronizando...' : 'Sincronizar Ahora'}
                </button>
                <p className="text-[10px] text-center text-muted-foreground uppercase font-bold tracking-tighter">
                    Se importarán las actividades de los últimos 3 días
                </p>
            </div>

            {/* MODAL CONFIGURACION MAPEO */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-card w-full max-w-4xl max-h-[90vh] rounded-[3rem] shadow-2xl border border-border flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="p-8 border-b border-border flex items-center justify-between bg-muted/30">
                            <div>
                                <h2 className="text-2xl font-black flex items-center gap-2">
                                    <Settings className="text-primary" />
                                    Correspondencia de Parámetros
                                </h2>
                                <p className="text-muted-foreground text-sm">Asocia las métricas de Catapult con Medsoccer Pro</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground">
                                <X />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                            {loading && params.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 gap-4">
                                    <RefreshCw className="w-10 h-10 text-primary animate-spin" />
                                    <p className="font-bold text-muted-foreground">Cargando parámetros de Catapult...</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {APP_METRICS.map(metric => (
                                        <div key={metric.id} className="flex flex-col p-4 bg-muted/20 rounded-2xl border border-border/50 hover:border-primary/20 transition-all group">
                                            <label className="text-[10px] font-black uppercase text-muted-foreground mb-2 group-hover:text-primary transition-colors">
                                                {metric.label}
                                            </label>
                                            <select
                                                className="bg-background border border-border rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-primary/20 outline-none appearance-none cursor-pointer"
                                                value={mappings[metric.id] || ''}
                                                onChange={(e) => setMappings({ ...mappings, [metric.id]: e.target.value })}
                                            >
                                                <option value="">-- No sincronizar --</option>
                                                {params.map(p => (
                                                    <option key={p.id} value={p.id}>{p.name}</option>
                                                ))}
                                                {/* Fallback for standard slugs too */}
                                                <optgroup label="Standard Slugs">
                                                    <option value="total_distance">total_distance</option>
                                                    <option value="athlete_max_velocity">athlete_max_velocity</option>
                                                    <option value="heart_rate_max_percent">heart_rate_max_percent</option>
                                                </optgroup>
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 border-t border-border bg-muted/30 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                {status?.type === 'success' && <div className="flex items-center gap-1 text-emerald-500 font-bold text-sm"><Check size={16} /> {status.msg}</div>}
                                {status?.type === 'error' && <div className="flex items-center gap-1 text-red-500 font-bold text-sm"><AlertCircle size={16} /> {status.msg}</div>}
                            </div>
                            <div className="flex gap-4">
                                <button onClick={() => setIsModalOpen(false)} className="px-6 py-3 rounded-xl font-bold text-muted-foreground hover:bg-muted transition-colors">Cancelar</button>
                                <button
                                    onClick={saveMappings}
                                    disabled={loading}
                                    className="btn btn-primary px-10 py-3 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all active:scale-95"
                                >
                                    <Save size={18} />
                                    {loading ? 'Guardando...' : 'Guardar Correspondencias'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
