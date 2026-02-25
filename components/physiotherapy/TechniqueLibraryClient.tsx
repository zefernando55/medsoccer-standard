'use client'

import { useState, useMemo, useEffect } from 'react'
import { Plus, Search, Filter, Activity, X, Edit2, Trash2, PieChart as PieChartIcon, BarChart as BarChartIcon, ImageIcon } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import TechniqueForm from './TechniqueForm'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import Image from 'next/image'

interface TechniqueLibraryClientProps {
    techniques: any[]
    usage: any[]
}

export default function TechniqueLibraryClient({ techniques, usage }: TechniqueLibraryClientProps) {
    const { t } = useI18n()
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingTechnique, setEditingTechnique] = useState<any>(null)
    const [search, setSearch] = useState('')
    const [materialFilter, setMaterialFilter] = useState('')

    const { can } = usePermissions()
    const canCreate = can('treatments', 'create') // Using treatments permission as proxy
    const canUpdate = can('treatments', 'update')
    const canDelete = can('treatments', 'delete')

    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const supabase = createClient()
    const router = useRouter()

    const stats = useMemo(() => {
        const total = techniques.length

        // Usage Counts (Techniques used in treatments)
        const usageCounts: { [name: string]: number } = {}
        usage.forEach(u => {
            const name = u.technique_name || 'Desconocida'
            usageCounts[name] = (usageCounts[name] || 0) + 1
        })

        const barData = Object.entries(usageCounts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6)

        // Top techniques pie chart (by usage)
        const pieData = barData.slice(0, 5)

        const COLORS = ['#3b82f6', '#10b981', '#a855f7', '#f59e0b', '#ef4444'];

        return { total, pieData, barData, COLORS }
    }, [techniques, usage])

    const availableMaterials = useMemo(() => {
        const mats = new Set<string>()
        techniques.forEach(tech => {
            if (tech.material) {
                tech.material.split(',').forEach((m: string) => mats.add(m.trim().toLowerCase()))
            }
        })
        return Array.from(mats).sort()
    }, [techniques])

    const filteredTechniques = techniques.filter(tech => {
        const matchesSearch = tech.name.toLowerCase().includes(search.toLowerCase()) ||
            (tech.description && tech.description.toLowerCase().includes(search.toLowerCase()))
        const matchesMaterial = materialFilter ? (tech.material && tech.material.toLowerCase().includes(materialFilter)) : true

        return matchesSearch && matchesMaterial
    })

    const handleDelete = async (id: string) => {
        if (!confirm(t('common.confirm_delete') || '¿Estás seguro?')) return

        const { error } = await supabase.from('physio_techniques').update({ deleted_at: new Date().toISOString() }).eq('id', id)
        if (error) {
            alert(t('common.error') + ': ' + error.message)
        } else {
            router.refresh()
        }
    }

    const openEditModal = (technique: any) => {
        setEditingTechnique(technique)
        setIsModalOpen(true)
    }

    const closeModal = () => {
        setIsModalOpen(false)
        setEditingTechnique(null)
    }

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">{t('techniques.title') || 'Biblioteca de Técnicas'}</h1>
                    <p className="text-muted-foreground mt-1">{t('techniques.subtitle') || 'Gestiona las técnicas de fisioterapia'}</p>
                </div>
                {canCreate && (
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="bg-primary hover:bg-primary text-white px-6 py-2.5 rounded-xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center gap-2 shrink-0"
                    >
                        <Plus className="w-5 h-5" />
                        {t('techniques.new_btn') || 'Nueva Técnica'}
                    </button>
                )}
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Techniques */}
                <div className="bg-card rounded-2xl p-6 border border-border flex flex-col justify-between h-[240px]">
                    <div className="flex justify-between items-start">
                        <div className="p-3.5 rounded-2xl bg-primary/10 text-primary shadow-sm">
                            <Activity className="h-6 w-6" />
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] opacity-60">
                                {t('techniques.total_count') || 'Total Técnicas'}
                            </p>
                        </div>
                    </div>
                    <div className="mt-auto">
                        <h3 className="text-7xl font-black tracking-tighter text-foreground leading-none">
                            {stats.total}
                        </h3>
                    </div>
                </div>

                {/* Most Used Pie */}
                <div className="bg-card rounded-2xl p-6 border border-border h-[240px]">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-4 flex items-center gap-2 opacity-80">
                        <PieChartIcon className="w-4 h-4 text-primary/60" />
                        {t('techniques.most_used') || 'Más Utilizadas'}
                    </h3>
                    <div className="h-[140px]">
                        {mounted && stats.pieData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={stats.pieData}
                                        innerRadius="60%"
                                        outerRadius="90%"
                                        paddingAngle={5}
                                        dataKey="value"
                                        stroke="none"
                                    >
                                        {stats.pieData.map((_, index) => (
                                            <Cell key={`cell-${index}`} fill={stats.COLORS[index % stats.COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-muted-foreground text-xs italic">
                                Sin datos de uso
                            </div>
                        )}
                    </div>
                </div>

                {/* Top Techniques Bar */}
                <div className="bg-card rounded-2xl p-6 border border-border h-[240px]">
                    <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.15em] mb-4 flex items-center gap-2 opacity-80">
                        <BarChartIcon className="w-4 h-4 text-primary/60" />
                        {t('techniques.usage_ranking') || 'Ranking de Uso'}
                    </h3>
                    <div className="h-[140px]">
                        {mounted && stats.barData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={stats.barData} layout="vertical">
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Bar dataKey="value" fill="#3b82f6" radius={[0, 10, 10, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-muted-foreground text-xs italic">
                                Sin datos de uso
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-card border border-border p-4 rounded-xl flex flex-col md:flex-row gap-4 items-center">
                <div className="relative w-full md:w-1/2">
                    <Search className="absolute left-3 top-2.5 text-muted-foreground w-4 h-4" />
                    <input
                        type="text"
                        placeholder={t('techniques.search_placeholder') || "Buscar técnica..."}
                        className="input pl-9 bg-background/50"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div className="flex gap-2 w-full md:w-1/2">
                    <select
                        className="input bg-background/50"
                        value={materialFilter}
                        onChange={e => setMaterialFilter(e.target.value)}
                    >
                        <option value="">{t('library.all_materials') || 'Todos los materiales'}</option>
                        {availableMaterials.map(m => (
                            <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredTechniques.map(tech => (
                    <div key={tech.id} className="group bg-card rounded-2xl border border-border overflow-hidden transition-shadow duration-200 hover:shadow-md relative">
                        <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                            <button onClick={() => openEditModal(tech)} className="p-1.5 bg-background border border-border rounded-full text-foreground/50 hover:text-primary shadow-sm">
                                <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDelete(tech.id)} className="p-1.5 bg-background border border-border rounded-full text-rose-500 hover:text-rose-600 shadow-sm">
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="h-48 bg-muted/30 relative overflow-hidden flex items-center justify-center border-b border-border">
                            {tech.photo_url ? (
                                <Image src={tech.photo_url} alt={tech.name} fill className="object-contain p-4" />
                            ) : (
                                <div className="text-muted-foreground/30 flex flex-col items-center">
                                    <ImageIcon className="w-12 h-12 mb-2" />
                                    <span className="text-[10px] uppercase font-bold tracking-wider">{t('library.no_image') || 'Sin Imagen'}</span>
                                </div>
                            )}
                        </div>

                        <div className="p-4">
                            <h3 className="font-bold text-foreground text-lg mb-1 truncate" title={tech.name}>{tech.name}</h3>
                            {tech.material && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary/40 shrink-0" />
                                    {tech.material}
                                </p>
                            )}
                        </div>
                    </div>
                ))}

                {filteredTechniques.length === 0 && (
                    <div className="col-span-full text-center py-20 text-muted-foreground">
                        <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p>{t('library.no_results') || 'No se encontraron resultados'}</p>
                    </div>
                )}
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden border border-border">
                        <div className="p-4 border-b border-border flex justify-between items-center shrink-0">
                            <h2 className="text-lg font-bold">
                                {editingTechnique ? (t('techniques.edit_title') || 'Editar Técnica') : (t('techniques.new_title') || 'Nueva Técnica')}
                            </h2>
                            <button onClick={closeModal} className="text-muted-foreground hover:text-foreground">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto custom-scrollbar">
                            <TechniqueForm
                                onCancel={closeModal}
                                onSuccess={closeModal}
                                initialData={editingTechnique}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
