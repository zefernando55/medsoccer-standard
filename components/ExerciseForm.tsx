'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Link as LinkIcon, Image as ImageIcon } from 'lucide-react'
import ImageUploader from '@/components/shared/ImageUploader'
import { useMethodology } from '@/hooks/useMethodology'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { PenTool } from 'lucide-react'
import TacticalBoardModal from '@/components/tactical-board/TacticalBoardModal'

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
        description: '',
        tactical_board_data: null as any
    })
    const [showTactical, setShowTactical] = useState(false)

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
                description: initialData.description || '',
                tactical_board_data: initialData.tactical_board_data || null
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
                <div className="flex flex-col gap-2 mt-4 max-w-sm">
                    <button
                        type="button"
                        onClick={() => setShowTactical(true)}
                        className="btn bg-slate-800 text-white hover:bg-slate-700 flex items-center justify-center gap-2"
                        disabled={readOnly}
                    >
                        <PenTool className="w-4 h-4" />
                        {formData.tactical_board_data ? 'Editar Diseño Táctico' : 'Dibujar Tarea Interactivamente'}
                    </button>
                    {formData.tactical_board_data && (
                        <p className="text-[10px] text-green-600 font-medium">✓ Diseño táctico guardado</p>
                    )}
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

            {/* Tactical Board Modal */}
            <TacticalBoardModal
                isOpen={showTactical}
                onClose={() => setShowTactical(false)}
                initialData={typeof formData.tactical_board_data === 'string' ? formData.tactical_board_data : JSON.stringify(formData.tactical_board_data || [])}
                onSave={async (dataStr, imageBase64) => {
                    // Start saving process
                    try {
                        // We could upload base64 image to Supabase Storage, but for now we can just store the base64 or let the user visualize it
                        // Or better, upload binary to supabase to get a real URI.
                        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
                        const buffer = Buffer.from(base64Data, 'base64');
                        const fileName = `tactical_${Date.now()}.png`;

                        const { data, error } = await supabase.storage
                            .from('images')
                            .upload(`exercises/${fileName}`, buffer, {
                                contentType: 'image/png'
                            });

                        if (error) throw error;

                        const { data: publicData } = supabase.storage.from('images').getPublicUrl(`exercises/${fileName}`);

                        setFormData({
                            ...formData,
                            tactical_board_data: JSON.parse(dataStr),
                            media_url: publicData.publicUrl
                        })
                        setShowTactical(false);
                    } catch (e: any) {
                        alert("Error guardando el diseño: " + e.message);
                    }
                }}
            />
        </form>
    )
}
