'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

interface TreatmentFormProps {
    activeInjuries?: any[]
    staffList?: any[]
    onSuccess?: () => void
    initialDate?: string
    initialData?: any
    readOnly?: boolean
}

const BODY_ZONES = [
    'Cabeza', 'Cuello', 'Hombro', 'Brazo', 'Codo', 'Antebrazo', 'Muñeca', 'Mano',
    'Pecho', 'Abdomen', 'Espalda Alta', 'Espalda Baja', 'Cadera',
    'Muslo', 'Isquiotibiales', 'Cuádriceps', 'Aductores',
    'Rodilla', 'Gemelo', 'Tobillo', 'Pie'
]

const TECHNIQUES = [
    'Masaje deportivo', 'Masaje transverso profundo', 'Drenaje linfático manual',
    'Electroterapia TENS', 'Electroterapia EMS', 'Ultrasonido terapéutico',
    'Crioterapia', 'Termoterapia', 'Movilizaciones pasivas', 'Movilizaciones activas',
    'Estiramientos asistidos', 'Vendaje funcional', 'Kinesiotaping', 'Punción seca',
    'Terapia manual'
]

export default function TreatmentForm({ activeInjuries = [], staffList = [], onSuccess, initialDate, initialData, readOnly = false }: TreatmentFormProps) {
    const [players, setPlayers] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        player_id: '',
        staff_id: '',
        technique: '',
        body_zone: '',
        treatment_date: new Date().toISOString().split('T')[0],
        treatment_time: '10:00',
        duration: 30,
        intensity: 'media',
        notes: '',
        treatment_type: 'preventivo', // Default
        injury_id: null as string | null
    })

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        loadPlayers()
    }, [])

    // Load Initial Data or Date
    useEffect(() => {
        if (initialData) {
            setFormData({
                player_id: initialData.player_id || '',
                staff_id: initialData.staff_id || '',
                technique: initialData.technique || '',
                body_zone: initialData.body_zone || '',
                treatment_date: initialData.treatment_date ? initialData.treatment_date.split('T')[0] : new Date().toISOString().split('T')[0],
                treatment_time: initialData.treatment_time || '10:00',
                duration: initialData.duration || 30,
                intensity: initialData.intensity || 'media',
                notes: initialData.notes || '',
                treatment_type: initialData.treatment_type || 'preventivo',
                injury_id: initialData.injury_id || null
            })
        } else if (initialDate) {
            setFormData(prev => ({ ...prev, treatment_date: initialDate }))
        }
    }, [initialData, initialDate])

    const loadPlayers = async () => {
        const { data } = await supabase
            .from('players')
            .select('id, name, number')
            .is('deleted_at', null)
            .order('name')
        setPlayers(data || [])
    }

    // Filter injuries for selected player
    const playerInjuries = activeInjuries.filter(i => i.player_id === formData.player_id)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()

            const payload = {
                ...formData,
                // Usar el staff seleccionado como fisio responsable, o el usuario actual como fallback
                fisio_id: formData.staff_id || user!.id,
                staff_id: formData.staff_id || null,
                // Ensure injury_id is null if type is preventivo (clean up)
                injury_id: formData.treatment_type === 'lesion' ? formData.injury_id : null
            }

            let error;

            if (initialData?.id) {
                // Update
                const { error: updateError } = await supabase.from('treatments').update(payload).eq('id', initialData.id)
                error = updateError
            } else {
                // Insert
                const { error: insertError } = await supabase.from('treatments').insert(payload)
                error = insertError
            }

            if (error) throw error

            const now = new Date()
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
            setFormData({
                player_id: '',
                staff_id: '',
                technique: '',
                body_zone: '',
                treatment_date: today,
                treatment_time: '10:00',
                duration: 30,
                intensity: 'media',
                notes: '',
                treatment_type: 'preventivo',
                injury_id: null
            })

            router.refresh()
            if (onSuccess) onSuccess()
            else alert(initialData ? 'Tratamiento actualizado' : 'Tratamiento registrado correctamente')

        } catch (error: any) {
            alert('Error al guardar: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async () => {
        if (!initialData?.id) return
        if (!confirm('¿Estás seguro de que quieres eliminar este tratamiento? Esta acción no se puede deshacer.')) return

        setLoading(true)
        try {
            const { error } = await supabase.from('treatments').delete().eq('id', initialData.id)
            if (error) throw error

            router.refresh()
            if (onSuccess) onSuccess()
        } catch (error: any) {
            alert('Error al eliminar: ' + error.message)
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <fieldset disabled={readOnly} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {/* 1. Player */}
                    <div>
                        <label className="label">Jugador *</label>
                        <select
                            value={formData.player_id || ''}
                            onChange={(e) => setFormData({ ...formData, player_id: e.target.value, injury_id: null })}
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

                    {/* Staff Selection */}
                    <div>
                        <label className="label">Fisioterapeuta</label>
                        <select
                            value={formData.staff_id || ''}
                            onChange={(e) => setFormData({ ...formData, staff_id: e.target.value })}
                            className="input"
                        >
                            <option value="">-- Seleccionar Profesional --</option>
                            {staffList.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.first_name} {s.last_name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* 2. Treatment Type */}
                    <div>
                        <label className="label">Tipo de Tratamiento *</label>
                        <select
                            value={formData.treatment_type || 'preventivo'}
                            onChange={(e) => setFormData({ ...formData, treatment_type: e.target.value, injury_id: null })}
                            className="input"
                            required
                        >
                            <option value="preventivo">Preventivo</option>
                            <option value="lesion">Tratamiento de Lesión</option>
                        </select>
                    </div>

                    {/* 3. Injury Link (Conditional) */}
                    {formData.treatment_type === 'lesion' && (
                        <div className="md:col-span-2 bg-red-50 p-4 rounded-xl border border-red-100 animate-fade-in">
                            <label className="label text-red-800">Seleccionar Lesión Activa *</label>
                            <select
                                value={formData.injury_id || ''}
                                onChange={(e) => setFormData({ ...formData, injury_id: e.target.value })}
                                className="input border-red-200 focus:ring-red-500/20 focus:border-red-500"
                                required
                            >
                                <option value="">-- Vincular a una lesión --</option>
                                {playerInjuries.map((injury) => (
                                    <option key={injury.id} value={injury.id}>
                                        {injury.diagnosis} ({new Date(injury.injury_date).toLocaleDateString('es-ES')})
                                    </option>
                                ))}
                            </select>
                            {playerInjuries.length === 0 && formData.player_id && (
                                <p className="text-xs text-red-500 mt-1">Este jugador no tiene lesiones activas registradas.</p>
                            )}
                        </div>
                    )}

                    {/* Technique */}
                    <div>
                        <label className="label">Técnica *</label>
                        <select
                            value={formData.technique || ''}
                            onChange={(e) => setFormData({ ...formData, technique: e.target.value })}
                            className="input"
                            required
                        >
                            <option value="">Seleccionar técnica</option>
                            {TECHNIQUES.map((tech) => (
                                <option key={tech} value={tech}>{tech}</option>
                            ))}
                        </select>
                    </div>

                    {/* Body Zone */}
                    <div>
                        <label className="label">Zona Corporal *</label>
                        <select
                            value={formData.body_zone || ''}
                            onChange={(e) => setFormData({ ...formData, body_zone: e.target.value })}
                            className="input"
                            required
                        >
                            <option value="">Seleccionar zona</option>
                            {BODY_ZONES.map((zone) => (
                                <option key={zone} value={zone}>{zone}</option>
                            ))}
                        </select>
                    </div>

                    {/* Date */}
                    <div>
                        <label className="label">Fecha *</label>
                        <input
                            type="date"
                            value={formData.treatment_date}
                            onChange={(e) => setFormData({ ...formData, treatment_date: e.target.value })}
                            className="input"
                            required
                        />
                    </div>

                    {/* Time */}
                    <div>
                        <label className="label">Hora *</label>
                        <input
                            type="time"
                            value={formData.treatment_time}
                            onChange={(e) => setFormData({ ...formData, treatment_time: e.target.value })}
                            className="input"
                            required
                        />
                    </div>

                    {/* Duration */}
                    <div>
                        <label className="label">Duración (min)</label>
                        <input
                            type="number"
                            value={formData.duration}
                            onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                            className="input"
                            min="5"
                            step="5"
                        />
                    </div>

                    {/* Intensity */}
                    <div>
                        <label className="label">Intensidad</label>
                        <select
                            value={formData.intensity || 'media'}
                            onChange={(e) => setFormData({ ...formData, intensity: e.target.value })}
                            className="input"
                        >
                            <option value="baja">Baja</option>
                            <option value="media">Media</option>
                            <option value="alta">Alta</option>
                        </select>
                    </div>
                </div>

                {/* Notes */}
                <div>
                    <label className="label">Notas</label>
                    <textarea
                        value={formData.notes || ''}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        className="input min-h-[100px]"
                        placeholder="Observaciones..."
                    />
                </div>
            </fieldset>

            {!readOnly && (
                <div className="flex justify-between items-center pt-4">
                    {initialData?.id ? (
                        <button
                            type="button"
                            onClick={handleDelete}
                            className="btn bg-red-50 text-red-600 hover:bg-red-100 border-red-200"
                            disabled={loading}
                        >
                            {loading ? '...' : 'Eliminar Tratamiento'}
                        </button>
                    ) : (
                        <div /> /* Spacer */
                    )}

                    <button type="submit" disabled={loading} className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 h-14 rounded-2xl transition-all shadow-blue-900/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg">
                        {loading ? 'Guardando...' : (initialData ? 'Guardar Cambios' : 'Registrar Tratamiento')}
                    </button>
                </div>
            )}
        </form>
    )
}
