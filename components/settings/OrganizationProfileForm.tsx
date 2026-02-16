'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Upload, Save, Building2, Loader2, Image as ImageIcon, Palette } from 'lucide-react'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

export default function OrganizationProfileForm() {
    const { t } = useI18n()
    const supabase = createClient()
    const { organization, loading: orgLoading } = useCurrentOrganization()

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [name, setName] = useState('')
    const [logoUrl, setLogoUrl] = useState<string | null>(null)
    const [primaryColor, setPrimaryColor] = useState('#0055FF')
    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)

    useEffect(() => {
        if (!orgLoading) {
            if (organization) {
                setName(organization.name)
                setLogoUrl(organization.logo_url)
                setPrimaryColor(organization.primary_color || '#0055FF')
            }
            setLoading(false)
        }
    }, [organization, orgLoading])

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return

        const file = e.target.files[0]
        setLogoFile(file)
        setPreviewUrl(URL.createObjectURL(file))
    }

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!organization) return

        setSaving(true)

        try {
            let newLogoUrl = logoUrl

            // 1. Upload Logo if changed
            if (logoFile) {
                const fileExt = logoFile.name.split('.').pop()
                const fileName = `org-logo-${organization.id}-${Math.random()}.${fileExt}`
                const { error: uploadError } = await supabase.storage
                    .from('images')
                    .upload(`${fileName}`, logoFile)

                if (uploadError) throw uploadError

                // Get Public URL
                const { data: { publicUrl } } = supabase.storage
                    .from('images')
                    .getPublicUrl(fileName)

                newLogoUrl = publicUrl
            }

            // 2. Update Organization
            const { data, error: updateError } = await supabase
                .from('organizations')
                .update({
                    name: name,
                    logo_url: newLogoUrl,
                    primary_color: primaryColor,
                    updated_at: new Date().toISOString()
                })
                .eq('id', organization.id)
                .select()

            if (updateError) throw updateError

            if (!data || data.length === 0) {
                throw new Error('No tienes permisos suficientes para editar este club o no se encontró el registro.')
            }

            // Exito
            alert(t('settings.club.success') || 'Configuración guardada correctamente')

            // Refresh to apply changes in Sidebar/etc.
            window.location.reload()

        } catch (error: any) {
            console.error('Error saving organization settings:', error)

            // Re-throw if it's an RLS error to show more details or handle locally
            const errorMessage = error?.message || t('settings.club.error')
            alert(`${t('settings.club.error')}: ${errorMessage}`)
        } finally {
            setSaving(false)
        }
    }

    if (loading || orgLoading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
            </div>
        )
    }

    return (
        <form onSubmit={handleSave} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-slate-100 dark:border-zinc-800 p-8 max-w-2xl">
            <div className="flex items-center gap-3 mb-8 border-b border-gray-100 dark:border-zinc-800 pb-6">
                <div className="p-3 bg-primary/5 dark:bg-blue-900/20 rounded-xl">
                    <Building2 className="w-6 h-6 text-primary dark:text-blue-400" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('settings.club.identity_title')}</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.club.identity_subtitle')}</p>
                </div>
            </div>

            <div className="space-y-8">
                {/* Logo Upload */}
                <div className="flex flex-col md:flex-row gap-8 items-start">
                    <div className="relative group shrink-0">
                        <div className="w-32 h-32 rounded-2xl bg-slate-50 dark:bg-zinc-800 border-2 border-dashed border-slate-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden transition-all hover:border-primary/50">
                            {previewUrl || logoUrl ? (
                                <Image
                                    src={previewUrl || logoUrl || ''}
                                    alt="Organization Logo"
                                    fill
                                    className="object-contain p-2"
                                />
                            ) : (
                                <ImageIcon className="w-10 h-10 text-slate-300" />
                            )}
                        </div>
                        <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl text-white font-medium text-sm">
                            <Upload className="w-4 h-4 mr-2" />
                            {t('settings.club.change_logo') || 'Cambiar Logo'}
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleLogoChange}
                            />
                        </label>
                    </div>

                    <div className="flex-1 space-y-6 w-full">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                {t('settings.organizations.name_label') || 'Nombre del Club'}
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all font-medium"
                                placeholder={t('settings.club.name_placeholder') || 'Ej. Real Madrid CF'}
                                required
                            />
                        </div>

                        {/* Color Picker Section */}
                        <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-800">
                            <div className="flex items-center gap-3 mb-4">
                                <Palette className="w-5 h-5 text-gray-400" />
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 dark:text-gray-300">
                                        {t('settings.club.color_label' as any) || 'Color Principal'}
                                    </label>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {t('settings.club.color_desc' as any) || 'Define el tono de los botones y elementos interactivos.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <input
                                    type="color"
                                    value={primaryColor}
                                    onChange={(e) => setPrimaryColor(e.target.value)}
                                    className="w-12 h-12 rounded-lg cursor-pointer border-none bg-transparent"
                                />
                                <input
                                    type="text"
                                    value={primaryColor.toUpperCase()}
                                    onChange={(e) => setPrimaryColor(e.target.value)}
                                    className="flex-1 px-4 py-2 text-sm font-mono rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 uppercase"
                                    placeholder="#0055FF"
                                />
                                <div
                                    className="w-8 h-8 rounded-full border border-white/20 shadow-sm"
                                    style={{ backgroundColor: primaryColor }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Live Preview Section */}
                <div className="mt-8 pt-8 border-t border-gray-100 dark:border-zinc-800">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-6 flex items-center gap-2">
                        <Palette className="w-4 h-4 text-primary" style={{ color: primaryColor }} />
                        Vista Previa de Marca
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* UI Preview */}
                        <div className="bg-slate-50 dark:bg-zinc-800/50 rounded-2xl p-6 border border-slate-100 dark:border-zinc-800">
                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-4">Interfaz de Usuario</p>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 p-3 bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-slate-100 dark:border-zinc-800">
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: primaryColor }}>
                                        {name.charAt(0) || 'M'}
                                    </div>
                                    <div className="flex-1">
                                        <div className="h-2 w-20 bg-slate-200 dark:bg-zinc-800 rounded mb-1" />
                                        <div className="h-1.5 w-12 bg-slate-100 dark:bg-zinc-800 rounded" />
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <div className="h-8 flex-1 rounded-lg flex items-center justify-center text-[10px] font-bold text-white shadow-sm" style={{ backgroundColor: primaryColor }}>
                                        Botón Principal
                                    </div>
                                    <div className="h-8 flex-1 rounded-lg border-2 flex items-center justify-center text-[10px] font-bold" style={{ borderColor: primaryColor, color: primaryColor }}>
                                        Secundario
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Report Preview */}
                        <div className="bg-slate-50 dark:bg-zinc-800/50 rounded-2xl p-6 border border-slate-100 dark:border-zinc-800">
                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-4">Reporte Médico (PDF)</p>
                            <div className="aspect-[4/3] bg-white rounded-lg shadow-sm p-4 border border-slate-200 flex flex-col gap-3">
                                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                                    {previewUrl || logoUrl ? (
                                        <img src={previewUrl || logoUrl || ''} className="h-6 object-contain" alt="Preview" />
                                    ) : (
                                        <div className="h-6 w-12 bg-slate-100 rounded" />
                                    )}
                                    <div className="h-3 w-16 rounded" style={{ backgroundColor: primaryColor }} />
                                </div>
                                <div className="flex gap-2 items-center">
                                    <div className="w-8 h-8 rounded-full border-2" style={{ borderColor: primaryColor }} />
                                    <div className="flex-1 space-y-1">
                                        <div className="h-2 w-full bg-slate-100 rounded" />
                                        <div className="h-1.5 w-3/4 bg-slate-50 rounded" style={{ backgroundColor: primaryColor + '20' }} />
                                    </div>
                                </div>
                                <div className="h-full w-full bg-slate-50/50 rounded flex items-center justify-center border border-dashed border-slate-200">
                                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: primaryColor }}>
                                        <ImageIcon className="w-6 h-6" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end pt-6 border-t border-gray-100 dark:border-zinc-800">
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-lg hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                        style={{ backgroundColor: primaryColor }}
                    >
                        {saving ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                {t('settings.club.saving') || 'Guardando...'}
                            </>
                        ) : (
                            <>
                                <Save className="w-5 h-5" />
                                {t('settings.club.save') || 'Guardar Configuración'}
                            </>
                        )}
                    </button>
                </div>
            </div>
        </form>
    )
}
