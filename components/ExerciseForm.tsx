'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Link as LinkIcon, Image as ImageIcon } from 'lucide-react'
import ImageUploader from '@/components/shared/ImageUploader'
import { useMethodology } from '@/hooks/useMethodology'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface ExerciseFormProps {
    onSuccess: () => void
    onCancel: () => void
    readOnly?: boolean
    initialData?: any // Optional data for editing
}

export default function ExerciseForm({ onSuccess, onCancel, initialData, readOnly = false }: ExerciseFormProps) {
    const [loading, setLoading] = useState(false)
    const { exerciseTypes, getTranslatedName } = useMethodology()
    const [formData, setFormData] = useState({
        name: '',
        type: '',
        subtype: '',
        media_url: '',
        material: '',
        description: ''
    })

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || '',
                type: initialData.type || '',
                subtype: initialData.subtype || '',
                media_url: initialData.media_url || '',
                material: initialData.material || '',
                description: initialData.description || ''
            })
        } else if (exerciseTypes.length > 0 && !formData.type) {
            setFormData(prev => ({
                ...prev,
                type: exerciseTypes[0].type_es,
                subtype: exerciseTypes[0].subtype_es || ''
            }))
        }
    }, [initialData, exerciseTypes])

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
                if (!organizationId) throw new Error('No organization found')
                const { error } = await supabase.from('exercises').insert({ ...formData, organization_id: organizationId })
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
                        value={`${formData.type}${formData.subtype ? `:${formData.subtype}` : ''}`}
                        onChange={e => {
                            const [type, subtype] = e.target.value.split(':')
                            setFormData({ ...formData, type, subtype: subtype || '' })
                        }}
                        className="input"
                        disabled={readOnly}
                    >
                        {exerciseTypes.map((et) => (
                            <option key={et.id} value={`${et.type_es}${et.subtype_es ? `:${et.subtype_es}` : ''}`}>
                                {getTranslatedName(et, 'type')}{et.subtype_es ? ` - ${getTranslatedName(et, 'subtype')}` : ''}
                            </option>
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
