'use client'

import { useState, useMemo } from 'react'
import { Plus, Search, Filter, Dumbbell, PlayCircle, Image as ImageIcon, X, Edit2, Trash2 } from 'lucide-react'
import ExerciseForm from './ExerciseForm'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import ExerciseImage from './ExerciseImage'
import { useI18n } from '@/lib/i18n/I18nContext'

interface ExerciseLibraryClientProps {
    exercises: any[]
}

import { EXERCISE_TYPES } from '@/lib/constants'
import { usePermissions } from '@/hooks/usePermissions'

export default function ExerciseLibraryClient({ exercises }: ExerciseLibraryClientProps) {
    const { t } = useI18n()
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingExercise, setEditingExercise] = useState<any>(null)
    const [search, setSearch] = useState('')
    const [typeFilter, setTypeFilter] = useState('')
    const [materialFilter, setMaterialFilter] = useState('')

    const { can } = usePermissions()
    const canCreate = can('exercises', 'create')
    const canUpdate = can('exercises', 'update')
    const canDelete = can('exercises', 'delete')

    const supabase = createClient()
    const router = useRouter()

    // Extract unique materials for filter dropdown
    const availableMaterials = useMemo(() => {
        const mats = new Set<string>()
        exercises.forEach(ex => {
            if (ex.material) {
                // Split by comma if user entered multiple
                ex.material.split(',').forEach((m: string) => mats.add(m.trim().toLowerCase()))
            }
        })
        return Array.from(mats).sort()
    }, [exercises])

    const filteredExercises = exercises.filter(ex => {
        const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase()) ||
            (ex.description && ex.description.toLowerCase().includes(search.toLowerCase()))
        const matchesType = typeFilter ? ex.type === typeFilter : true
        const matchesMaterial = materialFilter ? (ex.material && ex.material.toLowerCase().includes(materialFilter)) : true

        return matchesSearch && matchesType && matchesMaterial
    })

    const handleDelete = async (id: string) => {
        if (!confirm(t('library.confirm_delete'))) return

        const { error } = await supabase.from('exercises').delete().eq('id', id)
        if (error) {
            alert(t('library.delete_error') + ': ' + error.message)
        } else {
            router.refresh()
        }
    }

    const openEditModal = (exercise: any) => {
        setEditingExercise(exercise)
        setIsModalOpen(true)
    }

    const closeModal = () => {
        setIsModalOpen(false)
        setEditingExercise(null)
    }

    const getTypeLabel = (type: string) => {
        // Try to find in groups
        for (const group of EXERCISE_TYPES) {
            if (group.value === type) return group.label;
            if (group.options) {
                const found = group.options.find(opt => opt.value === type);
                if (found) return found.label;
            }
        }
        return type;
    }

    const getTypeColor = (type: string) => {
        // HSL Semantic Colors for Dark Mode Compatibility
        const colors = [
            'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300',
            'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
            'bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300',
            'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300',
            'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300',
            'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
        ]

        let hash = 0;
        for (let i = 0; i < type.length; i++) {
            hash = type.charCodeAt(i) + ((hash << 5) - hash);
        }

        return colors[Math.abs(hash) % colors.length];
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">{t('library.title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('library.subtitle')}</p>
                </div>
            </div>
            {canCreate && (
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-blue-900/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    {t('library.new_btn')}
                </button>

            )
            }

            {/* Filters Bar */}
            <div className="card bg-card border-border p-4 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative w-full md:w-1/3">
                    <Search className="absolute left-3 top-2.5 text-muted-foreground w-4 h-4" />
                    <input
                        type="text"
                        placeholder={t('library.search_placeholder')}
                        className="input pl-9 bg-background/50"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>

                <div className="flex gap-2 w-full md:w-2/3 overflow-x-auto pb-1 md:pb-0">
                    <select
                        className="input w-auto min-w-[140px] bg-background/50"
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value)}
                    >
                        <option value="">{t('library.all_types')}</option>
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
                    </select>

                    <select
                        className="input w-auto min-w-[140px]"
                        value={materialFilter}
                        onChange={e => setMaterialFilter(e.target.value)}
                    >
                        <option value="">{t('library.all_materials')}</option>
                        {availableMaterials.map(m => (
                            <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                        ))}
                    </select>

                    {(typeFilter || materialFilter || search) && (
                        <button
                            onClick={() => { setSearch(''); setTypeFilter(''); setMaterialFilter('') }}
                            className="btn bg-muted text-muted-foreground hover:text-foreground px-3"
                            title="Limpiar filtros"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredExercises.map(ex => (
                    <div key={ex.id} className="group bg-card rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 relative">
                        {/* Action Buttons (Hover) */}
                        <div className="absolute top-2 left-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                            <button
                                onClick={() => openEditModal(ex)}
                                className="p-1.5 bg-background/90 rounded-full text-blue-500 hover:text-blue-600 shadow-sm backdrop-blur-sm"
                                title={canUpdate ? t('common.edit') : "Ver Detalles"}
                            >
                                {canUpdate ? <Edit2 className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
                            </button>
                            {canDelete && (
                                <button
                                    onClick={() => handleDelete(ex.id)}
                                    className="p-1.5 bg-background/90 rounded-full text-rose-500 hover:text-rose-600 shadow-sm backdrop-blur-sm"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Media Preview Area */}
                        <div className="h-48 bg-muted/30 relative overflow-hidden flex items-center justify-center border-b border-border">
                            {ex.media_url ? (
                                ex.media_url.includes('youtube') || ex.media_url.includes('vimeo') ? (
                                    // Video Placeholder style
                                    <div className="text-center">
                                        <PlayCircle className="w-12 h-12 text-muted-foreground mx-auto mb-2 group-hover:text-primary transition-colors" />
                                        <span className="text-xs text-muted-foreground font-medium truncate max-w-[150px] block px-2">{ex.media_url}</span>
                                    </div>
                                ) : (
                                    <ExerciseImage src={ex.media_url} name={ex.name} />
                                )
                            ) : (
                                <div className="text-muted-foreground/30 flex flex-col items-center">
                                    <ImageIcon className="w-12 h-12 mb-2" />
                                    <span className="text-xs uppercase font-bold tracking-wider">{t('library.no_image')}</span>
                                </div>
                            )}

                            {/* Type Badge Overlay */}
                            <div className="absolute top-3 right-3 z-10">
                                <span className={`px-2 py-1 rounded-lg text-[10px] uppercase font-bold tracking-wider shadow-sm ${getTypeColor(ex.type)}`}>
                                    {getTypeLabel(ex.type)}
                                </span>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="p-4">
                            <h3 className="font-bold text-foreground text-lg mb-1 line-clamp-1" title={ex.name}>
                                {ex.name}
                            </h3>
                            {ex.material && (
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
                                    <Dumbbell className="w-3.5 h-3.5" />
                                    <span className="truncate">{ex.material}</span>
                                </div>
                            )}
                            {ex.description && (
                                <p className="text-xs text-muted-foreground/80 line-clamp-2 mb-3">
                                    {ex.description}
                                </p>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {
                filteredExercises.length === 0 && (
                    <div className="text-center py-20">
                        <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                            <Search className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <h3 className="text-foreground font-medium">{t('library.no_results')}</h3>
                        <p className="text-muted-foreground text-sm">{t('library.no_results_desc')}</p>
                    </div>
                )
            }

            {/* Modal */}
            {
                isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                        <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-border">
                            <div className="p-4 border-b border-border flex justify-between items-center bg-card sticky top-0 z-10">
                                <h2 className="text-lg font-bold text-foreground">
                                    {editingExercise ? (canUpdate ? t('library.edit_modal_title') : t('library.detail_modal_title')) : t('library.create_modal_title')}
                                </h2>
                                <button onClick={closeModal} className="text-muted-foreground hover:text-foreground">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="p-6">
                                <ExerciseForm
                                    onSuccess={closeModal}
                                    onCancel={closeModal}
                                    initialData={editingExercise}
                                    readOnly={!canUpdate}
                                />
                            </div>
                        </div>
                    </div>
                )
            }

        </div>
    )
}
