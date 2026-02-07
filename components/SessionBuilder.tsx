'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface Exercise {
    name: string
    sets: number
    reps: string
    rest: string
}

const MICROCYCLES = [
    'Fase 1: Movilidad',
    'Fase 2: Fortalecimiento',
    'Fase 3: Cardio y Resistencia',
    'Fase 4: Vuelta al Juego',
    'Mantenimiento',
]

export default function SessionBuilder() {
    const { organizationId } = useOrganizationId()
    const [players, setPlayers] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [exercises, setExercises] = useState<Exercise[]>([
        { name: '', sets: 3, reps: '10', rest: '60s' },
    ])
    const [formData, setFormData] = useState({
        player_id: '',
        session_date: new Date().toISOString().split('T')[0],
        microcycle: 'Fase 1: Movilidad',
    })

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        loadPlayers()
    }, [])

    const loadPlayers = async () => {
        const { data } = await supabase
            .from('players')
            .select('id, name, number')
            .is('deleted_at', null)
            .order('name')

        setPlayers(data || [])
    }

    const addExercise = () => {
        setExercises([...exercises, { name: '', sets: 3, reps: '10', rest: '60s' }])
    }

    const removeExercise = (index: number) => {
        if (exercises.length > 1) {
            setExercises(exercises.filter((_, i) => i !== index))
        }
    }

    const updateExercise = (index: number, field: keyof Exercise, value: any) => {
        const newExercises = [...exercises]
        newExercises[index] = { ...newExercises[index], [field]: value }
        setExercises(newExercises)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const {
                data: { user },
            } = await supabase.auth.getUser()

            if (!organizationId) throw new Error('No organization found')
            const { error } = await supabase.from('rehab_sessions').insert({
                ...formData,
                exercises: exercises,
                assigned_by: user!.id,
                organization_id: organizationId
            })

            if (error) throw error

            // Reset form
            setFormData({
                player_id: '',
                session_date: new Date().toISOString().split('T')[0],
                microcycle: 'Fase 1: Movilidad',
            })
            setExercises([{ name: '', sets: 3, reps: '10', rest: '60s' }])

            router.refresh()
            alert('Sesión creada correctamente')
        } catch (error: any) {
            alert('Error al crear sesión: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="label">Jugador *</label>
                    <select
                        value={formData.player_id}
                        onChange={(e) => setFormData({ ...formData, player_id: e.target.value })}
                        className="input"
                        required
                    >
                        <option value="">Seleccionar jugador</option>
                        {players.map((player) => (
                            <option key={player.id} value={player.id}>
                                {player.name} #{player.number || '—'}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="label">Fecha *</label>
                    <input
                        type="date"
                        value={formData.session_date}
                        onChange={(e) => setFormData({ ...formData, session_date: e.target.value })}
                        className="input"
                        required
                    />
                </div>

                <div>
                    <label className="label">Microciclo *</label>
                    <select
                        value={formData.microcycle}
                        onChange={(e) => setFormData({ ...formData, microcycle: e.target.value })}
                        className="input"
                        required
                    >
                        {MICROCYCLES.map((cycle) => (
                            <option key={cycle} value={cycle}>
                                {cycle}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Exercises */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <label className="label mb-0">Ejercicios</label>
                    <button
                        type="button"
                        onClick={addExercise}
                        className="btn btn-secondary text-sm flex items-center gap-1"
                    >
                        <Plus className="h-4 w-4" />
                        Añadir Ejercicio
                    </button>
                </div>

                <div className="space-y-3">
                    {exercises.map((exercise, idx) => (
                        <div
                            key={idx}
                            className="grid grid-cols-12 gap-3 p-4 border border-gray-200 rounded-lg bg-surface"
                        >
                            <div className="col-span-12 md:col-span-5">
                                <input
                                    type="text"
                                    placeholder="Nombre del ejercicio"
                                    value={exercise.name}
                                    onChange={(e) => updateExercise(idx, 'name', e.target.value)}
                                    className="input"
                                    required
                                />
                            </div>

                            <div className="col-span-4 md:col-span-2">
                                <input
                                    type="number"
                                    placeholder="Series"
                                    value={exercise.sets}
                                    onChange={(e) => updateExercise(idx, 'sets', parseInt(e.target.value))}
                                    className="input"
                                    min="1"
                                    required
                                />
                            </div>

                            <div className="col-span-4 md:col-span-2">
                                <input
                                    type="text"
                                    placeholder="Reps"
                                    value={exercise.reps}
                                    onChange={(e) => updateExercise(idx, 'reps', e.target.value)}
                                    className="input"
                                    required
                                />
                            </div>

                            <div className="col-span-3 md:col-span-2">
                                <input
                                    type="text"
                                    placeholder="Descanso"
                                    value={exercise.rest}
                                    onChange={(e) => updateExercise(idx, 'rest', e.target.value)}
                                    className="input"
                                    required
                                />
                            </div>

                            <div className="col-span-1 md:col-span-1 flex items-center">
                                <button
                                    type="button"
                                    onClick={() => removeExercise(idx)}
                                    className="p-2 hover:bg-danger/10 rounded-lg text-text-secondary hover:text-danger transition-colors w-full"
                                    disabled={exercises.length === 1}
                                >
                                    <Trash2 className="h-4 w-4 mx-auto" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                <p className="text-xs text-text-secondary mt-2">
                    Tip: En "Reps" puedes usar números (10, 12) o tiempo (30s, 2min)
                </p>
            </div>

            {/* Submit */}
            <div className="flex justify-end">
                <button type="submit" disabled={loading} className="btn btn-primary disabled:opacity-50">
                    {loading ? 'Creando...' : 'Crear Sesión'}
                </button>
            </div>
        </form>
    )
}
