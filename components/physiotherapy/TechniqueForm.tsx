'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import ImageUploader from '@/components/shared/ImageUploader'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useI18n } from '@/lib/i18n/I18nContext'

interface TechniqueFormProps {
    onSuccess: () => void
    onCancel: () => void
    initialData?: any
}

export default function TechniqueForm({ onSuccess, onCancel, initialData }: TechniqueFormProps) {
    const { t } = useI18n()
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        material: '',
        description: '',
        photo_url: ''
    })

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || '',
                material: initialData.material || '',
                description: initialData.description || '',
                photo_url: initialData.photo_url || ''
            })
        }
    }, [initialData])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const payload = { ...formData, organization_id: organizationId }

            if (initialData?.id) {
                const { error } = await supabase
                    .from('physio_techniques')
                    .update(payload)
                    .eq('id', initialData.id)
                if (error) throw error
            } else {
                if (!organizationId) throw new Error('No organization found')
                const { error } = await supabase.from('physio_techniques').insert(payload)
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
                <label className="label">{t('techniques.form.name') || 'Nombre de la Técnica'}</label>
                <input
                    type="text"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="input"
                    placeholder="Ej: Punción Seca"
                    required
                />
            </div>

            <div>
                <label className="label">{t('techniques.form.material') || 'Material'}</label>
                <input
                    type="text"
                    value={formData.material}
                    onChange={e => setFormData({ ...formData, material: e.target.value })}
                    className="input"
                    placeholder="Ej: Agujas, camilla..."
                />
            </div>

            <div>
                <label className="label">{t('techniques.form.photo') || 'Foto'}</label>
                <div className="mt-2">
                    <ImageUploader
                        currentImage={formData.photo_url}
                        onUploadComplete={(url) => setFormData({ ...formData, photo_url: url })}
                        bucket="images"
                        path="techniques"
                        label={t('techniques.form.upload_photo') || "Subir foto"}
                    />
                </div>
            </div>

            <div>
                <label className="label">{t('techniques.form.description') || 'Descripción'}</label>
                <textarea
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="input min-h-[80px]"
                    placeholder="Detalles sobre la técnica..."
                />
            </div>

            <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={onCancel} className="btn bg-muted text-muted-foreground hover:bg-muted/80">
                    {t('common.cancel') || 'Cancelar'}
                </button>
                <button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 text-white px-8 py-3.5 h-12 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-sm">
                    {loading ? (t('common.saving') || 'Guardando...') : (initialData ? (t('common.update') || 'Actualizar') : (t('techniques.form.save') || 'Guardar Técnica'))}
                </button>
            </div>
        </form>
    )
}
