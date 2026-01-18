'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ChevronLeft, Save, User } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'

export default function EditPlayerPage() {
    const params = useParams()
    const router = useRouter()
    const supabase = createClient()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [formData, setFormData] = useState({
        name: '',
        number: '',
        position: 'Defensa',
        status: 'disponible',
        date_of_birth: '',
        height: '',
        weight: '',
        photo_url: '',
    })

    useEffect(() => {
        const fetchPlayer = async () => {
            // Ensure params.id is available (it might be undefined initially in some edge cases)
            const playerId = params?.id as string
            if (!playerId) return

            const { data, error } = await supabase
                .from('players')
                .select('*')
                .eq('id', playerId)
                .single()

            if (error) {
                setError('Error al cargar jugador')
                setLoading(false)
                return
            }

            if (data) {
                setFormData({
                    name: data.name || '',
                    number: data.number ? String(data.number) : '',
                    position: data.position || 'Defensa',
                    status: data.status || 'disponible',
                    date_of_birth: data.date_of_birth || '',
                    height: data.height ? String(data.height) : '',
                    weight: data.weight ? String(data.weight) : '',
                    photo_url: data.photo_url || '',
                })
            }
            setLoading(false)
        }

        fetchPlayer()
    }, [params?.id])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaving(true)
        setError(null)

        try {
            const { error: updateError } = await supabase
                .from('players')
                .update({
                    name: formData.name,
                    number: formData.number ? parseInt(formData.number) : null,
                    position: formData.position,
                    status: formData.status,
                    date_of_birth: formData.date_of_birth || null,
                    height: formData.height ? parseFloat(formData.height) : null,
                    weight: formData.weight ? parseFloat(formData.weight) : null,
                    photo_url: formData.photo_url || null,
                })
                .eq('id', params.id)

            if (updateError) throw updateError

            router.push(`/players/${params.id}`)
            router.refresh()
        } catch (err: any) {
            setError(err.message)
            setSaving(false)
        }
    }

    const statusOptions = [
        { value: 'disponible', label: '🟢 Disponible' },
        { value: 'return_to_performance', label: '🟢 Return to Performance' },
        { value: 'return_to_play', label: '🟢 Return to Play' },
        { value: 'alta_competitiva', label: '🟢 Alta Competitiva' },
        { value: 'return_to_training', label: '🟡 Return to Training' },
        { value: 'on_field_recovery', label: '🟡 On Field Recovery' },
        { value: 'rehabilitacion', label: '🔴 Rehabilitación' },
        { value: 'lesionado', label: '🔴 Lesionado (Baja General)' },
    ]

    if (loading) return <div className="p-8 text-center">Cargando datos...</div>

    return (
        <div className="max-w-2xl mx-auto space-y-6 animate-fade-in p-4 pb-20">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Link href={`/players/${params.id}`} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <ChevronLeft className="w-5 h-5 text-text-secondary" />
                </Link>
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">Editar Jugador</h1>
                    <p className="text-text-secondary text-sm">Modificar datos de la ficha</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="card space-y-6">

                {/* Photo URL Mock Input */}
                <div className="flex items-center gap-6">
                    <div className="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center border-2 border-dashed border-gray-300 overflow-hidden relative group">
                        {formData.photo_url ? (
                            <Image src={formData.photo_url} alt="Preview" width={96} height={96} className="object-cover w-full h-full" />
                        ) : (
                            <User className="w-8 h-8 text-gray-400" />
                        )}
                    </div>
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-text-primary mb-1">URL de Foto</label>
                        <div className="flex gap-2">
                            <input
                                type="url"
                                name="photo_url"
                                placeholder="https://ejemplo.com/foto.jpg"
                                className="input flex-1"
                                value={formData.photo_url}
                                onChange={handleChange}
                            />
                        </div>
                        <p className="text-xs text-text-secondary mt-1">Usa una URL pública (ej. de Google Images, Imgur, etc.)</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Name */}
                    <div className="md:col-span-2">
                        <label className="label">Nombre Completo *</label>
                        <input
                            required
                            type="text"
                            name="name"
                            className="input"
                            placeholder="Ej. Lionel Messi"
                            value={formData.name}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Number & Position */}
                    <div>
                        <label className="label">Dorsal</label>
                        <input
                            type="number"
                            name="number"
                            className="input"
                            placeholder="10"
                            value={formData.number}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">Posición</label>
                        <select
                            name="position"
                            className="input"
                            value={formData.position}
                            onChange={handleChange}
                        >
                            <option>Portero</option>
                            <option>Defensa</option>
                            <option>Mediocentro</option>
                            <option>Delantero</option>
                        </select>
                    </div>

                    {/* Status */}
                    <div className="md:col-span-2">
                        <label className="label">Estado Actual *</label>
                        <select
                            name="status"
                            className="input"
                            value={formData.status}
                            onChange={handleChange}
                        >
                            {statusOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Physical Stats */}
                    <div>
                        <label className="label">Altura (cm)</label>
                        <input
                            type="number"
                            name="height"
                            className="input"
                            placeholder="180"
                            value={formData.height}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">Peso (kg)</label>
                        <input
                            type="number"
                            name="weight"
                            className="input"
                            placeholder="75"
                            value={formData.weight}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">Fecha Nacimiento</label>
                        <input
                            type="date"
                            name="date_of_birth"
                            className="input"
                            value={formData.date_of_birth}
                            onChange={handleChange}
                        />
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm flex items-center gap-2">
                        <span className="font-bold">Error:</span> {error}
                    </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                    <Link href={`/players/${params.id}`} className="btn btn-ghost">
                        Cancelar
                    </Link>
                    <button
                        type="submit"
                        disabled={saving}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-blue-900/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg flex items-center gap-2"
                    >
                        {saving ? 'Guardando...' : (
                            <>
                                <Save className="w-5 h-5" />
                                Guardar Cambios
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    )
}
