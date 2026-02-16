'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Coffee, Check, Loader2, Cigarette, Beer, Moon, Utensils, Zap, MoreHorizontal } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Habit {
    id: string
    habit_type: string
    frequency: string | null
    quantity: string | null
    is_current: boolean
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

const HABIT_ICONS: Record<string, any> = {
    tabaco: Cigarette,
    alcohol: Beer,
    cafe: Coffee,
    sueno: Moon,
    dieta: Utensils,
    ejercicio: Zap,
    otro: MoreHorizontal
}

export default function HabitsPortal({ playerId, organizationId, consultationId }: Props) {
    const supabase = createClient()
    const [habits, setHabits] = useState<Habit[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newHabit, setNewHabit] = useState({
        habit_type: 'cafe',
        frequency: '',
        quantity: '',
        is_current: true
    })

    useEffect(() => {
        if (playerId) fetchHabits()
    }, [playerId])

    const fetchHabits = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_habits')
            .select('*')
            .eq('player_id', playerId)

        if (!error && data) setHabits(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        setSaving(true)
        const { error } = await supabase
            .from('player_habits')
            .insert([{
                ...newHabit,
                player_id: playerId,
                organization_id: organizationId,
                consultation_id: consultationId || null
            }])

        if (!error) {
            await fetchHabits()
            setIsAdding(false)
            setNewHabit({ habit_type: 'cafe', frequency: '', quantity: '', is_current: true })
        }
        setSaving(false)
    }

    if (!playerId) return null

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                        <Coffee className="w-4 h-4 text-emerald-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">Estilo de Vida y Hábitos</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? 'Cancelar' : 'Añadir'}
                </button>
            </div>

            {isAdding && (
                <div className="p-5 bg-white border-2 border-emerald-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">Tipo de Hábito</label>
                            <select
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newHabit.habit_type}
                                onChange={e => setNewHabit(prev => ({ ...prev, habit_type: e.target.value }))}
                            >
                                <option value="cafe">Café/Cafeína</option>
                                <option value="tabaco">Tabaco</option>
                                <option value="alcohol">Alcohol</option>
                                <option value="sueno">Sueño/Descanso</option>
                                <option value="dieta">Dieta</option>
                                <option value="ejercicio">Ejercicio Extra</option>
                                <option value="otro">Otro</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">Frecuencia / Cantidad</label>
                            <input
                                placeholder="Ej: 2 tazas/día, social..."
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newHabit.quantity}
                                onChange={e => setNewHabit(prev => ({ ...prev, quantity: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving}
                            className="px-6 py-2 bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-600 transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            Guardar Hábito
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {loading ? (
                    <div className="py-8 flex justify-center col-span-full"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground/30" /></div>
                ) : habits.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic col-span-full">No hay hábitos registrados.</div>
                ) : (
                    habits.map(habit => {
                        const Icon = HABIT_ICONS[habit.habit_type] || MoreHorizontal
                        return (
                            <div key={habit.id} className="flex items-center gap-3 p-3 bg-white border border-border rounded-2xl">
                                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                                    <Icon className="w-4 h-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-foreground capitalize">{habit.habit_type}</p>
                                    <p className="text-[10px] text-muted-foreground font-medium">{habit.quantity || 'Registrado'}</p>
                                </div>
                            </div>
                        )
                    })
                )}
            </div>
        </div>
    )
}
