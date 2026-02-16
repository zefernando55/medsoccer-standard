'use client'

import { useState, useMemo } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { Scale, TrendingUp, CheckCircle2, Edit2, X, User, UploadCloud } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import ImportBodyCompositionModal from '@/components/ImportBodyCompositionModal'

interface Props {
    bodyComposition: any[]
    players: any[]
}

export default function BodyCompositionClient({
    bodyComposition,
    players,
}: Props) {
    const { t } = useI18n()
    const router = useRouter()
    const supabase = createClient()
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [editingBodyId, setEditingBodyId] = useState<string | null>(null)
    const [editBodyValues, setEditBodyValues] = useState<any>({})
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)

    const startEditingBody = (item: any) => {
        setEditingBodyId(item.id)
        setEditBodyValues({
            faulkner_fat_percent: item.faulkner_fat_percent,
            skinfold_sum: item.skinfold_sum,
            weight: item.weight
        })
    }

    const cancelEditingBody = () => {
        setEditingBodyId(null)
        setEditBodyValues({})
    }

    const saveBodyEdit = async (id: string) => {
        try {
            const { error } = await supabase
                .from('body_composition')
                .update(editBodyValues)
                .eq('id', id)

            if (error) throw error
            setEditingBodyId(null)
            router.refresh()
        } catch (error) {
            console.error('Error updating body composition:', error)
            alert('Error al actualizar')
        }
    }

    const filteredBodyData = useMemo(() => {
        let data = bodyComposition
        if (selectedPlayerId) {
            data = data.filter(d => d.player_id === selectedPlayerId)
        }
        return data.sort((a, b) => new Date(b.assessment_date).getTime() - new Date(a.assessment_date).getTime())
    }, [bodyComposition, selectedPlayerId])

    const bodyChartsData = useMemo(() => {
        const sorted = [...filteredBodyData].sort((a, b) => new Date(a.assessment_date).getTime() - new Date(b.assessment_date).getTime())
        const monthlyData: any = {}

        sorted.forEach(d => {
            if (!d.assessment_date) return
            const key = d.assessment_date.substring(0, 7) // YYYY-MM
            if (!monthlyData[key]) monthlyData[key] = { date: key, faulkner: [], sum: [], weight: [] }
            if (d.faulkner_fat_percent) monthlyData[key].faulkner.push(Number(d.faulkner_fat_percent))
            if (d.skinfold_sum) monthlyData[key].sum.push(Number(d.skinfold_sum))
            if (d.weight) monthlyData[key].weight.push(Number(d.weight))
        })

        return Object.keys(monthlyData).map(key => {
            const d = monthlyData[key]
            const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
            return {
                name: format(new Date(key + '-01'), 'MMM yy', { locale: es }),
                faulkner: Number(avg(d.faulkner).toFixed(2)),
                sum: Number(avg(d.sum).toFixed(1)),
                dateStr: key
            }
        }).sort((a, b) => a.dateStr.localeCompare(b.dateStr))

    }, [filteredBodyData])

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Player Filter */}
            <div className="bg-card p-4 rounded-[32px] border border-border shadow-soft overflow-hidden">
                <div className="flex items-center gap-4 overflow-x-auto pb-2 no-scrollbar scroll-smooth">
                    <button
                        onClick={() => setSelectedPlayerId(null)}
                        className={`flex flex-col items-center gap-2 min-w-[70px] transition-all ${!selectedPlayerId ? 'scale-110' : 'opacity-50 hover:opacity-100'}`}
                    >
                        <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center bg-muted/50 ${!selectedPlayerId ? 'border-primary ring-4 ring-primary/10' : 'border-transparent'}`}>
                            <User className={`w-6 h-6 ${!selectedPlayerId ? 'text-primary' : 'text-muted-foreground'}`} />
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${!selectedPlayerId ? 'text-primary' : 'text-muted-foreground'}`}>Todos</span>
                    </button>

                    {players.map(player => {
                        const isSelected = selectedPlayerId === player.id
                        return (
                            <button
                                key={player.id}
                                onClick={() => setSelectedPlayerId(player.id)}
                                className={`flex flex-col items-center gap-2 min-w-[70px] transition-all relative ${isSelected ? 'scale-110' : 'opacity-50 hover:opacity-100'}`}
                            >
                                <div className={`w-14 h-14 rounded-full border-2 overflow-hidden bg-muted flex items-center justify-center ${isSelected ? 'border-primary ring-4 ring-primary/10' : 'border-transparent'}`}>
                                    {player.photo_url ? (
                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-sm font-bold text-muted-foreground">{player.number || player.name.charAt(0)}</span>
                                    )}
                                </div>
                                <span className={`text-[10px] font-black uppercase tracking-tight truncate max-w-[65px] ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                                    {player.name.split(' ')[0]}
                                </span>
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="card bg-card p-6 rounded-[2rem] border border-border shadow-soft h-[300px]">
                    <h3 className="font-bold text-foreground mb-4 flex items-center gap-2 uppercase text-xs tracking-widest">
                        <TrendingUp className="w-4 h-4 text-emerald-500" />
                        % Graso (Faulkner) - Media Mensual
                    </h3>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bodyChartsData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ borderRadius: '12px' }} />
                            <Bar dataKey="faulkner" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="card bg-card p-6 rounded-[2rem] border border-border shadow-soft h-[300px]">
                    <h3 className="font-bold text-foreground mb-4 flex items-center gap-2 uppercase text-xs tracking-widest">
                        <TrendingUp className="w-4 h-4 text-blue-500" />
                        Sumatoria de Pliegues (mm) - Media Mensual
                    </h3>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bodyChartsData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ borderRadius: '12px' }} />
                            <Bar dataKey="sum" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Editable List */}
            <div className="card bg-card border border-border rounded-[2rem] overflow-hidden shadow-soft">
                <div className="p-6 border-b border-border bg-muted/20 flex justify-between items-center">
                    <h3 className="font-black text-lg">Registros de Composición Corporal</h3>
                    <button
                        onClick={() => setIsImportModalOpen(true)}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-700 transition-colors shadow-lg flex items-center gap-2"
                    >
                        <UploadCloud size={16} /> Importar datos
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs uppercase bg-muted/50 text-muted-foreground font-bold">
                            <tr>
                                <th className="px-6 py-4">Fecha</th>
                                <th className="px-6 py-4">Jugador</th>
                                <th className="px-6 py-4 text-center">Peso (kg)</th>
                                <th className="px-6 py-4 text-center">% Grasa (Faulkner)</th>
                                <th className="px-6 py-4 text-center">Sum. Pliegues (mm)</th>
                                <th className="px-6 py-4 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredBodyData.map((item) => {
                                const isEditing = editingBodyId === item.id
                                const player = players.find(p => p.id === item.player_id)
                                return (
                                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                                        <td className="px-6 py-4 font-medium">{item.assessment_date ? new Date(item.assessment_date).toLocaleDateString() : '-'}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-muted overflow-hidden">
                                                    {player?.photo_url ? <img src={player.photo_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[10px] font-bold">{player?.name.charAt(0)}</div>}
                                                </div>
                                                <span className="font-bold">{player?.name || 'Desconocido'}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-20 p-1 border rounded text-center bg-background"
                                                    value={editBodyValues.weight || ''}
                                                    onChange={e => setEditBodyValues({ ...editBodyValues, weight: e.target.value })}
                                                />
                                            ) : (
                                                <span className="font-mono font-bold">{item.weight || '-'}</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-20 p-1 border rounded text-center bg-background"
                                                    value={editBodyValues.faulkner_fat_percent || ''}
                                                    onChange={e => setEditBodyValues({ ...editBodyValues, faulkner_fat_percent: e.target.value })}
                                                />
                                            ) : (
                                                <span className={`font-mono font-bold px-2 py-1 rounded-lg ${Number(item.faulkner_fat_percent) < 10 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100'}`}>
                                                    {item.faulkner_fat_percent ? `${Number(item.faulkner_fat_percent).toFixed(1)}%` : '-'}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-20 p-1 border rounded text-center bg-background"
                                                    value={editBodyValues.skinfold_sum || ''}
                                                    onChange={e => setEditBodyValues({ ...editBodyValues, skinfold_sum: e.target.value })}
                                                />
                                            ) : (
                                                <span className="font-mono font-bold">{item.skinfold_sum || '-'}</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {isEditing ? (
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => saveBodyEdit(item.id)} className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600"><CheckCircle2 size={16} /></button>
                                                    <button onClick={cancelEditingBody} className="p-1.5 bg-rose-500 text-white rounded-lg hover:bg-rose-600"><X size={16} /></button>
                                                </div>
                                            ) : (
                                                <button onClick={() => startEditingBody(item)} className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-primary transition-colors">
                                                    <Edit2 size={16} />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                    {filteredBodyData.length === 0 && <div className="p-8 text-center text-muted-foreground">No hay registros</div>}
                </div>
            </div>

            <ImportBodyCompositionModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                players={players}
                onSuccess={() => router.refresh()}
            />
        </div>
    )
}
