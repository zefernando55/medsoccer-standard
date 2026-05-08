'use client'

import { useState, useMemo, useEffect } from 'react'
import { Plus, Search, Filter, Dumbbell, PlayCircle, Image as ImageIcon, X, Edit2, Trash2, PieChart as PieChartIcon, BarChart as BarChartIcon, Activity } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts'
import ExerciseForm from './ExerciseForm'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import ExerciseImage from './ExerciseImage'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useMethodology } from '@/hooks/useMethodology'

interface ExerciseLibraryClientProps {
    exercises: any[]
    sessions: any[]
    methodologyData?: any
}

export default function ExerciseLibraryClient({ exercises, sessions, methodologyData }: ExerciseLibraryClientProps) {
    const { t } = useI18n()
    const { exerciseTypes, getTranslatedName } = useMethodology(methodologyData)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingExercise, setEditingExercise] = useState<any>(null)
    const [search, setSearch] = useState('')
    const [typeFilter, setTypeFilter] = useState('')
    const [materialFilter, setMaterialFilter] = useState('')
    const [tagFilter, setTagFilter] = useState('')
    const [visibleCount, setVisibleCount] = useState(24)

    const { can } = usePermissions()
    const canCreate = can('exercises', 'create')
    const canUpdate = can('exercises', 'update')
    const canDelete = can('exercises', 'delete')

    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    // Reset visible count when filters change
    useEffect(() => {
        setVisibleCount(24)
    }, [search, typeFilter, materialFilter, tagFilter])

    // Body scroll lock
    useEffect(() => {
        if (isModalOpen) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = 'unset'
        }
        return () => {
            document.body.style.overflow = 'unset'
        }
    }, [isModalOpen])

    const supabase = createClient()
    const router = useRouter()

    const stats = useMemo(() => {
        // 1. Total Exercises
        const total = exercises.length

        // 2. Exercises by Type (Pie Chart)
        const countsByType: { [name: string]: number } = {}
        exercises.forEach(ex => {
            const type = getTranslatedName(exerciseTypes.find(et => et.type_es === ex.type), 'type') || ex.type || t('common.other') || 'Otro'
            countsByType[type] = (countsByType[type] || 0) + 1
        })
        const pieData = Object.entries(countsByType).map(([name, value]) => ({ name, value }))

        // 3. Most used (Bar Chart)
        const usageCounts: { [name: string]: number } = {}
        try {
            sessions.forEach(s => {
                const sessExs = Array.isArray(s.exercises) ? s.exercises : (typeof s.exercises === 'string' ? JSON.parse(s.exercises) : [])
                if (Array.isArray(sessExs)) {
                    sessExs.forEach((e: any) => {
                        if (e && e.name) {
                            usageCounts[e.name] = (usageCounts[e.name] || 0) + 1
                        }
                    })
                }
            })
        } catch (err) {
            console.error('Error parsing exercise usage:', err)
        }
        const barData = Object.entries(usageCounts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6)

        // HSL Semantic Colors for Charts
        const COLORS = ['#3b82f6', '#10b981', '#a855f7', '#f59e0b', '#ef4444', '#06b6d4'];

        return { total, pieData, barData, COLORS }
    }, [exercises, sessions, exerciseTypes, t])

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

    const existingTags = useMemo(() => {
        const s = new Set<string>()
        exercises.forEach((ex: any) => {
            if (Array.isArray(ex.tags)) {
                ex.tags.forEach((t: string) => s.add(t))
            }
        })
        return Array.from(s).sort()
    }, [exercises])

    const filteredExercises = exercises.filter(ex => {
        const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase()) ||
            (ex.description && ex.description.toLowerCase().includes(search.toLowerCase()))
        const [filterType, filterSubtype] = typeFilter.split(':')

        const exerciseType = (ex.type || '').trim().toLowerCase()
        const exerciseSubtype = (ex.subtype || '').trim().toLowerCase()
        const targetType = (filterType || '').trim().toLowerCase()
        const targetSubtype = (filterSubtype || '').trim().toLowerCase()

        // Mapping for legacy/translated types/subtypes
        const commonMappings: { [key: string]: string[] } = {
            'fuerza': ['fuerza', 'strength'],
            'strength': ['fuerza', 'strength'],
            'movilidad': ['movilidad', 'mobility'],
            'mobility': ['movilidad', 'mobility'],
            'propiocepción': ['propiocepción', 'propiocepcion', 'proprioception'],
            'propiocepcion': ['propiocepción', 'propiocepcion', 'propiocepción'],
            'proprioception': ['propiocepción', 'propiocepcion', 'proprioception'],
            'técnica': ['técnica', 'tecnica', 'technical'],
            'tecnica': ['técnica', 'tecnica', 'technical'],
            'technical': ['técnica', 'tecnica', 'technical'],
            'cardio': ['cardio'],
            'estructural': ['estructural', 'structural'],
            'structural': ['estructural', 'structural'],
            'funcional': ['funcional', 'functional'],
            'functional': ['funcional', 'functional']
        }

        const typeMatches = exerciseType === targetType || (commonMappings[targetType] || []).includes(exerciseType)
        const subtypeMatches = !targetSubtype || exerciseSubtype === targetSubtype || (commonMappings[targetSubtype] || []).includes(exerciseSubtype)

        const matchesType = !targetType || (typeMatches && subtypeMatches)
        const matchesMaterial = materialFilter ? (ex.material && ex.material.toLowerCase().includes(materialFilter)) : true
        const matchesTag = tagFilter ? (Array.isArray(ex.tags) && ex.tags.includes(tagFilter)) : true

        return matchesSearch && matchesType && matchesMaterial && matchesTag
    })

    const exercisesToShow = useMemo(() => {
        return filteredExercises.slice(0, visibleCount)
    }, [filteredExercises, visibleCount])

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

    const getTypeLabel = (type: string, subtype?: string) => {
        const found = exerciseTypes.find(et => et.type_es === type && (et.subtype_es === subtype || (!et.subtype_es && !subtype)))
        if (found) {
            return getTranslatedName(found, 'type') + (found.subtype_es ? ` - ${getTranslatedName(found, 'subtype')}` : '')
        }
        return subtype ? `${type} - ${subtype}` : type
    }

    const getTypeColor = (type: string) => {
        // HSL Semantic Colors for Dark Mode Compatibility
        const colors = [
            'bg-blue-100 dark:bg-primary/20 text-primary dark:text-blue-300',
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
        <>
            <div className="space-y-6 pb-12">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">{t('library.title')}</h1>
                        <p className="text-muted-foreground mt-1">{t('library.subtitle')}</p>
                    </div>
                    {canCreate && (
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="bg-primary hover:bg-primary text-white px-6 py-2.5 rounded-xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center gap-2 shrink-0"
                        >
                            <Plus className="w-5 h-5" />
                            {t('library.new_btn')}
                        </button>
                    )}
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Total Exercises */}
                    <div className="bg-card rounded-2xl p-6 relative overflow-hidden border border-border flex flex-col justify-between h-[260px] transition-shadow duration-200 hover:shadow-md">
                        <div className="relative z-10 flex justify-between items-start">
                            <div className="p-3.5 rounded-2xl bg-primary/10 text-primary shadow-sm">
                                <Activity className="h-6 w-6" />
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] opacity-60 italic">
                                    {t('library.total_exercises') || 'Total Ejercicios'}
                                </p>
                                <p className="text-[9px] font-bold text-muted-foreground/30 mt-1 uppercase tracking-widest leading-relaxed">
                                    {t('library.subtitle')}
                                </p>
                            </div>
                        </div>

                        <div className="relative z-10 mt-auto">
                            <h3 className="text-8xl font-black tracking-tighter text-foreground leading-none">
                                {stats.total}
                            </h3>
                        </div>
                    </div>

                    {/* Distribution Pie Chart */}
                    <div className="bg-card rounded-2xl flex flex-col p-6 border border-border transition-shadow duration-200 hover:shadow-md h-[260px]">
                        <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-4 flex items-center gap-2 opacity-80">
                            <PieChartIcon className="w-4 h-4 text-primary/60" />
                            {t('library.dist_by_type') || 'Distribución por Tipo'}
                        </h3>
                        <div className="flex-1 min-h-0 flex flex-row items-center gap-4">
                            <div className="flex-[1.5] h-full relative">
                                {mounted && (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <defs>
                                                {stats.pieData.map((_, index) => (
                                                    <linearGradient key={`pie-grad-${index}`} id={`pie-grad-${index}`} x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="0%" stopColor={stats.COLORS[index % stats.COLORS.length]} stopOpacity={1} />
                                                        <stop offset="100%" stopColor={stats.COLORS[index % stats.COLORS.length]} stopOpacity={0.6} />
                                                    </linearGradient>
                                                ))}
                                            </defs>
                                            <Pie
                                                data={stats.pieData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="65%"
                                                outerRadius="95%"
                                                paddingAngle={6}
                                                cornerRadius={20}
                                                dataKey="value"
                                                stroke="none"
                                            >
                                                {stats.pieData.map((_, index) => (
                                                    <Cell key={`cell-${index}`} fill={`url(#pie-grad-${index})`} className="outline-none hover:opacity-80 transition-opacity" />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                offset={20}
                                                content={({ active, payload }) => {
                                                    if (active && payload && payload.length) {
                                                        return (
                                                            <div className="bg-background border border-border p-3 rounded-2xl shadow-xl pointer-events-none">
                                                                <p className="text-[10px] font-black text-muted-foreground uppercase mb-1 tracking-[0.2em]">{payload[0].name}</p>
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-2 h-2 rounded-full shadow-sm" style={{ backgroundColor: payload[0].payload.fill?.split('(')[1]?.split(')')[0] || stats.COLORS[0] }} />
                                                                    <p className="text-lg font-black tracking-tight text-foreground">
                                                                        {payload[0].value}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        )
                                                    }
                                                    return null
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                )}
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                                    <span className="block text-3xl font-black text-foreground tracking-tighter leading-none">{stats.total}</span>
                                </div>
                            </div>

                            {/* Vertical Custom Legend */}
                            <div className="flex-1 flex flex-col gap-y-2 justify-center max-h-full overflow-y-auto no-scrollbar pr-2">
                                {[...stats.pieData].sort((a, b) => b.value - a.value).map((entry, index) => {
                                    // Find original index for color
                                    const colorIndex = stats.pieData.findIndex(item => item.name === entry.name);
                                    return (
                                        <div key={`leg-${index}`} className="flex items-center gap-2 cursor-default">
                                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: stats.COLORS[colorIndex % stats.COLORS.length] }} />
                                            <div className="flex flex-col min-w-0">
                                                <span className="text-[8px] font-black text-muted-foreground/70 uppercase tracking-widest truncate">{entry.name}</span>
                                                <span className="text-[7px] font-bold text-muted-foreground/30">{entry.value} {t('load.exercises' as any)}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Top Used Bar Chart */}
                    <div className="bg-card rounded-2xl flex flex-col p-6 border border-border transition-shadow duration-200 hover:shadow-md h-[260px]">
                        <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-6 flex items-center gap-2 opacity-80">
                            <BarChartIcon className="w-4 h-4 text-primary/60" />
                            {t('library.top_used') || 'Más Utilizados'}
                        </h3>
                        <div className="flex-1 min-h-0">
                            {mounted && (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={stats.barData} layout="vertical" margin={{ left: -20, right: 20 }}>
                                        <defs>
                                            <linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0">
                                                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.6} />
                                                <stop offset="100%" stopColor="#3b82f6" stopOpacity={1} />
                                            </linearGradient>
                                        </defs>
                                        <XAxis type="number" hide />
                                        <YAxis
                                            dataKey="name"
                                            type="category"
                                            width={100}
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fontSize: 10, fill: 'hsl(var(--foreground))', fontWeight: 800 }}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'transparent' }}
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="bg-background border border-border p-3 rounded-2xl shadow-2xl pointer-events-none">
                                                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">{payload[0].payload.name}</p>
                                                            <p className="text-lg font-black text-primary flex items-center gap-2">
                                                                {payload[0].value}
                                                                <span className="text-[10px] font-bold text-muted-foreground uppercase">{t('common.uses' as any)}</span>
                                                            </p>
                                                        </div>
                                                    )
                                                }
                                                return null
                                            }}
                                        />
                                        <Bar dataKey="value" fill="url(#barGrad)" radius={[0, 20, 20, 0]} barSize={20} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                </div>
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
                            className="input w-auto min-w-[200px] bg-background/50 font-bold"
                            value={typeFilter}
                            onChange={e => setTypeFilter(e.target.value)}
                        >
                            <option value="">{t('library.all_types')}</option>
                            {exerciseTypes.map(et => (
                                <option key={et.id} value={`${et.type_es}${et.subtype_es ? `:${et.subtype_es}` : ''}`}>
                                    {getTranslatedName(et, 'type')}{et.subtype_es ? ` - ${getTranslatedName(et, 'subtype')}` : ''}
                                </option>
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

                        <select
                            className="input w-auto min-w-[140px]"
                            value={tagFilter}
                            onChange={e => setTagFilter(e.target.value)}
                        >
                            <option value="">Todas las etiquetas</option>
                            {existingTags.map(tag => (
                                <option key={tag} value={tag}>{tag}</option>
                            ))}
                        </select>

                        {(typeFilter || materialFilter || tagFilter || search) && (
                            <button
                                onClick={() => { setSearch(''); setTypeFilter(''); setMaterialFilter(''); setTagFilter('') }}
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
                    {exercisesToShow.map(ex => (
                        <div key={ex.id} className="group bg-card rounded-2xl border border-border overflow-hidden transition-shadow duration-200 hover:shadow-md relative">
                            {/* Action Buttons (Hover) */}
                            <div className="absolute top-2 left-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                <button
                                    onClick={() => openEditModal(ex)}
                                    className="p-1.5 bg-background border border-border rounded-full text-foreground/50 hover:text-primary shadow-sm"
                                    title={canUpdate ? t('common.edit') : "Ver Detalles"}
                                >
                                    {canUpdate ? <Edit2 className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
                                </button>
                                {canDelete && (
                                    <button
                                        onClick={() => handleDelete(ex.id)}
                                        className="p-1.5 bg-background border border-border rounded-full text-rose-500 hover:text-rose-600 shadow-sm"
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
                                        {getTypeLabel(ex.type, ex.subtype)}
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

                {/* Load More Button */}
                {filteredExercises.length > visibleCount && (
                    <div className="flex justify-center pt-8">
                        <button
                            onClick={() => setVisibleCount(prev => prev + 24)}
                            className="bg-card hover:bg-muted text-foreground px-8 py-3 rounded-xl border border-border transition-all font-bold flex items-center gap-2 shadow-sm"
                        >
                            <Plus className="w-5 h-5" />
                            {t('common.load_more') || 'Cargar más'}
                        </button>
                    </div>
                )}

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
            </div>

            {/* Modal - Moved outside the animated container */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-10 sm:items-center sm:pt-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden border border-border">
                        <div className="p-4 border-b border-border flex justify-between items-center bg-card sticky top-0 z-10 shrink-0">
                            <h2 className="text-lg font-bold text-foreground">
                                {editingExercise ? (canUpdate ? t('library.edit_modal_title') : t('library.detail_modal_title')) : t('library.create_modal_title')}
                            </h2>
                            <button onClick={closeModal} className="text-muted-foreground hover:text-foreground">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto custom-scrollbar">
                            <ExerciseForm
                                onSuccess={closeModal}
                                onCancel={closeModal}
                                initialData={editingExercise}
                                readOnly={!canUpdate}
                                existingTags={existingTags}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
