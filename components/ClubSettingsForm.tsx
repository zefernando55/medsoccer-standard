'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Upload, Save, Building2, Loader2, Image as ImageIcon } from 'lucide-react'
import Image from 'next/image'

export default function ClubSettingsForm() {
    const supabase = createClient()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [clubName, setClubName] = useState('')
    const [logoUrl, setLogoUrl] = useState<string | null>(null)
    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)

    useEffect(() => {
        fetchSettings()
    }, [])

    const fetchSettings = async () => {
        try {
            const { data, error } = await supabase
                .from('club_settings')
                .select('*')
                .limit(1)
                .maybeSingle()

            if (error) throw error

            if (data) {
                setClubName(data.club_name)
                setLogoUrl(data.club_logo_url)
            }
        } catch (error) {
            console.error('Error fetching club settings:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return

        const file = e.target.files[0]
        setLogoFile(file)
        setPreviewUrl(URL.createObjectURL(file))
    }

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaving(true)

        try {
            let newLogoUrl = logoUrl

            // 1. Upload Logo if changed
            if (logoFile) {
                const fileExt = logoFile.name.split('.').pop()
                const fileName = `club-logo-${Math.random()}.${fileExt}`
                const { error: uploadError, data } = await supabase.storage
                    .from('images') // Ensure 'images' bucket exists, or use 'avatars'
                    .upload(`${fileName}`, logoFile)

                if (uploadError) throw uploadError

                // Get Public URL
                const { data: { publicUrl } } = supabase.storage
                    .from('images')
                    .getPublicUrl(fileName)

                newLogoUrl = publicUrl
            }

            // 2. Update Database
            const { error: updateError } = await supabase
                .from('club_settings')
                .update({
                    club_name: clubName,
                    club_logo_url: newLogoUrl,
                    updated_at: new Date().toISOString()
                })
                .gt('id', '00000000-0000-0000-0000-000000000000') // Placeholder condition to update all (should only be one)

            if (updateError) throw updateError

            // Ideally, trigger a global refresh or context update here
            window.location.reload() // Simple way to refresh Sidebar for now

        } catch (error) {
            console.error('Error saving settings:', error)
            alert('Error al guardar los ajustes.')
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            </div>
        )
    }

    return (
        <form onSubmit={handleSave} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-slate-100 dark:border-zinc-800 p-8 max-w-2xl">
            <div className="flex items-center gap-3 mb-8 border-b border-gray-100 dark:border-zinc-800 pb-6">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                    <Building2 className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Identidad del Club</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Personaliza el nombre y el escudo que aparecerán en la aplicación.</p>
                </div>
            </div>

            <div className="space-y-8">
                {/* Logo Upload */}
                <div className="flex flex-col md:flex-row gap-8 items-start">
                    <div className="relative group shrink-0">
                        <div className="w-32 h-32 rounded-2xl bg-slate-50 dark:bg-zinc-800 border-2 border-dashed border-slate-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden transition-all hover:border-blue-500">
                            {previewUrl || logoUrl ? (
                                <Image
                                    src={previewUrl || logoUrl || ''}
                                    alt="Club Logo"
                                    fill
                                    className="object-contain p-2"
                                />
                            ) : (
                                <ImageIcon className="w-10 h-10 text-slate-300" />
                            )}
                        </div>
                        <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl text-white font-medium text-sm">
                            <Upload className="w-4 h-4 mr-2" />
                            Cambiar
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleLogoChange}
                            />
                        </label>
                    </div>

                    <div className="flex-1 space-y-4 w-full">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Nombre del Club *
                            </label>
                            <input
                                type="text"
                                value={clubName}
                                onChange={(e) => setClubName(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
                                placeholder="Ej. Real Madrid CF"
                                required
                            />
                            <p className="text-xs text-gray-400 mt-2">
                                Este nombre se mostrará en la cabecera del menú lateral.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end pt-6 border-t border-gray-100 dark:border-zinc-800">
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-blue-900/20 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                    >
                        {saving ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Guardando...
                            </>
                        ) : (
                            <>
                                <Save className="w-5 h-5" />
                                Guardar Cambios
                            </>
                        )}
                    </button>
                </div>
            </div>
        </form>
    )
}
