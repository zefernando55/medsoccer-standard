'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Link as LinkIcon, Image as ImageIcon } from 'lucide-react'
import { EXERCISE_TYPES } from '@/lib/constants'
import ImageUploader from '@/components/shared/ImageUploader'

interface ExerciseFormProps {
    onSuccess: () => void
    onCancel: () => void
    readOnly?: boolean
    initialData?: any // Optional data for editing
}

export default function ExerciseForm({ onSuccess, onCancel, initialData, readOnly = false }: ExerciseFormProps) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        type: 'Movilidad',
        media_url: '',
        material: '',
        description: ''
    })

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || '',
                type: initialData.type || 'Movilidad',
                media_url: initialData.media_url || '',
                material: initialData.material || '',
                description: initialData.description || ''
            })
        }
    }, [initialData])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (readOnly) return

        setLoading(true)

        try {
            if (initialData?.id) {
                // Update
                const { error } = await supabase
                    .from('exercises')
                    .update(formData)
                    .eq('id', initialData.id)
                if (error) throw error
            } else {
                // Insert
                const { error } = await supabase.from('exercises').insert(formData)
                if (error) throw error
            }

            router.refresh()
            onSuccess()
        } catch (error: any) {
            alert('Error: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="label">Nombre del Ejercicio *</label>
                <input
                    type="text"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="input"
                    placeholder="Ej: Sentadilla Búlgara"
                    required
                    disabled={readOnly}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="label">Tipo *</label>
                    <select
                        value={formData.type}
                        onChange={e => setFormData({ ...formData, type: e.target.value })}
                        className="input"
                        disabled={readOnly}
                    >
                        {EXERCISE_TYPES.map((group, idx) => (
                            group.options ? (
                                <optgroup key={idx} label={group.label}>
                                    {group.options.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </optgroup>
                            ) : (
                                <option key={group.value} value={group.value}>{group.label}</option>
                            )
                        ))}
                        <option value="other">Otro</option>
                    </select>
                </div>
                <div>
                    <label className="label">Material</label>
                    <input
                        type="text"
                        value={formData.material}
                        onChange={e => setFormData({ ...formData, material: e.target.value })}
                        className="input"
                        placeholder="Ej: Mancuernas, TRX..."
                        disabled={readOnly}
                    />
                </div>
            </div>

            <div>
                <label className="label">Imagen / Video del Ejercicio</label>
                <div className="mt-2">
                    <ImageUploader
                        currentImage={formData.media_url}
                        onUploadComplete={(url) => setFormData({ ...formData, media_url: url })}
                        bucket="images"
                        path="exercises"
                        label="Subir Media"
                    />
                </div>
                <p className="text-[10px] text-muted-foreground mt-2">
                    Puedes subir una imagen (se comprimirá) o pegar una URL de video.
                </p>

                <div className="mt-4">
                    <label className="text-[10px] font-bold uppercase text-muted-foreground mb-1 block">O pegar URL externa</label>
                    <div className="relative">
                        <LinkIcon className="absolute left-3 top-2.5 text-muted-foreground w-4 h-4" />
                        <input
                            type="url"
                            value={formData.media_url}
                            onChange={e => setFormData({ ...formData, media_url: e.target.value })}
                            className="input pl-9 h-10 text-xs"
                            placeholder="https://youtube.com/..."
                            disabled={readOnly}
                        />
                    </div>
                </div>
            </div>

            <div>
                <label className="label">Descripción / Notas</label>
                <textarea
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="input min-h-[80px]"
                    placeholder="Detalles sobre la ejecución..."
                    disabled={readOnly}
                />
            </div>

            <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={onCancel} className="btn bg-muted text-muted-foreground hover:bg-muted/80">
                    {readOnly ? 'Cerrar' : 'Cancelar'}
                </button>
                {!readOnly && (
                    <button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3.5 h-12 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-sm">
                        {loading ? 'Guardando...' : initialData ? 'Actualizar' : 'Crear Ejercicio'}
                    </button>
                )}
            </div>
        </form>
    )
}
