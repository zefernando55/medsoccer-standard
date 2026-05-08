'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Link as LinkIcon, Image as ImageIcon, X } from 'lucide-react'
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
    existingTags?: string[]
}

export default function ExerciseForm({ onSuccess, onCancel, initialData, readOnly = false, existingTags = [] }: ExerciseFormProps) {
    const [loading, setLoading] = useState(false)
    const { exerciseTypes, getTranslatedName } = useMethodology()
    const [formData, setFormData] = useState({
        name: '',
        type: '',
        subtype: '',
        media_url: '',
        material: '',
        description: '',
        tactical_board_data: null as any,
        tags: [] as string[]
    })
    const [tagInput, setTagInput] = useState('')
    const [showTagSuggestions, setShowTagSuggestions] = useState(false)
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
                tactical_board_data: initialData.tactical_board_data || null,
                tags: Array.isArray(initialData.tags) ? initialData.tags : []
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

            <div className="relative">
                <label className="label block">Etiquetas (Opcional, Enter para añadir)</label>
                <div className={`min-h-[40px] w-full bg-background border border-border rounded-xl p-2 flex flex-wrap gap-2 items-center ${!readOnly ? 'focus-within:ring-2 focus-within:ring-primary/20' : ''} ${readOnly ? 'opacity-70 cursor-not-allowed' : ''}`}>
                    {formData.tags.map(tag => (
                        <span key={tag} className="bg-primary/10 text-primary px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1">
                            {tag}
                            {!readOnly && (
                                <button type="button" onClick={() => setFormData(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tag) }))} className="hover:text-red-500 transition-colors"><X className="w-3 h-3" /></button>
                            )}
                        </span>
                    ))}
                    {!readOnly && (
                        <input
                            type="text"
                            value={tagInput}
                            onChange={e => { setTagInput(e.target.value); setShowTagSuggestions(true); }}
                            onKeyDown={e => {
                                if (e.key === 'Enter' || e.key === ',') {
                                    e.preventDefault()
                                    const newTag = tagInput.trim().toLowerCase()
                                    if (newTag && !formData.tags.includes(newTag)) {
                                        setFormData(prev => ({ ...prev, tags: [...prev.tags, newTag] }))
                                    }
                                    setTagInput('')
                                }
                            }}
                            onFocus={() => setShowTagSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowTagSuggestions(false), 200)}
                            className="flex-1 bg-transparent outline-none text-sm min-w-[120px]"
                            placeholder="Ej. isquios, fuerza..."
                        />
                    )}
                </div>
                {showTagSuggestions && !readOnly && existingTags.filter((t: string) => t.toLowerCase().includes(tagInput.toLowerCase()) && !formData.tags.includes(t)).length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-lg max-h-40 overflow-y-auto custom-scrollbar">
                        {existingTags.filter((t: string) => t.toLowerCase().includes(tagInput.toLowerCase()) && !formData.tags.includes(t)).map((tag: string) => (
                            <button
                                key={tag}
                                type="button"
                                onClick={() => {
                                    setFormData(prev => ({ ...prev, tags: [...prev.tags, tag] }))
                                    setTagInput('')
                                    setShowTagSuggestions(false)
                                }}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                )}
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
