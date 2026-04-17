'use client'

import { useState, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { createClient } from '@/lib/supabase/client'
import { Pill, Plus, Search, Trash2, Calendar, Clock, User, CheckCircle2, XCircle, Edit2, LayoutGrid, List, ChevronLeft, ChevronRight } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { format, startOfWeek, addDays, subWeeks, addWeeks } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'

const localeMap = {
    es: es,
    en: enUS,
    fr: fr,
    ru: ru
}

interface CatalogSupplement {
    id: string
    name: string
    type: string
    photo_url: string | null
}

interface SupplementItem {
    id: string
    supplement_name: string
    dosage: string
    type: string
    timing: string
}

interface Supplement {
    id: string
    player_id: string
    supplement_names: string[]
    type: string
    timing: string
    dosage: string
    start_date: string
    end_date: string | null
    notes: string | null
    days_of_week: number[]
    supplement_items?: SupplementItem[]
    group_id?: string | null
    player?: {
        name: string
        photo_url: string | null
    }
}

interface Player {
    id: string
    name: string
}

interface MethodologySupplementType {
    id: string
    name_es: string
    level: number
    parent_id: string | null
}

export default function SupplementsClient({
    initialSupplements,
    players,
    catalog: initialCatalog,
    methodologyTypes
}: {
    initialSupplements: Supplement[],
    players: Player[],
    catalog: CatalogSupplement[],
    methodologyTypes: MethodologySupplementType[]
}) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language as keyof typeof localeMap] || es
    const { organizationId } = useOrganizationId()
    const supabase = createClient()
    const [supplements, setSupplements] = useState<Supplement[]>(initialSupplements)
    const [catalog, setCatalog] = useState<CatalogSupplement[]>(initialCatalog)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
    const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null)
    const [searchTerm, setSearchTerm] = useState('')
    const [loading, setLoading] = useState(false)
    const [view, setView] = useState<'grid' | 'calendar' | 'catalog'>('calendar')
    const [mounted, setMounted] = useState(false)
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
    }, [])

    const defaultType = methodologyTypes.find(t => t.level === 1)?.name_es || 'energy'

    const [catalogFormData, setCatalogFormData] = useState({
        name: '',
        type: defaultType,
        photo_url: ''
    })

    const [formData, setFormData] = useState({
        player_ids: [] as string[],
        days_of_week: [] as number[],
        supplement_items: [] as SupplementItem[],
        start_date: format(new Date(), 'yyyy-MM-dd'),
        end_date: '',
        notes: ''
    })

    const filteredSupplements = supplements.filter(s =>
        (s.supplement_names || []).some(name => name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (s.player?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
    )

    const daysOfWeekLabels = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

    const addSupplementItem = () => {
        setFormData({
            ...formData,
            supplement_items: [
                ...formData.supplement_items,
                {
                    id: crypto.randomUUID(),
                    supplement_name: '',
                    dosage: '',
                    type: defaultType,
                    timing: 'pre'
                }
            ]
        })
    }

    const removeSupplementItem = (id: string) => {
        setFormData({
            ...formData,
            supplement_items: formData.supplement_items.filter(item => item.id !== id)
        })
        if (activeDropdown === id) setActiveDropdown(null)
    }

    const updateSupplementItem = (id: string, field: keyof SupplementItem, value: string) => {
        setFormData({
            ...formData,
            supplement_items: formData.supplement_items.map(item =>
                item.id === id ? { ...item, [field]: value } : item
            )
        })
        if (field === 'type') setActiveDropdown(null)
    }

    const toggleDay = (day: number) => {
        if (formData.days_of_week.includes(day)) {
            setFormData({ ...formData, days_of_week: formData.days_of_week.filter(d => d !== day) })
        } else {
            setFormData({ ...formData, days_of_week: [...formData.days_of_week, day].sort() })
        }
    }

    const togglePlayer = (playerId: string) => {
        if (formData.player_ids.includes(playerId)) {
            setFormData({ ...formData, player_ids: formData.player_ids.filter(id => id !== playerId) })
        } else {
            setFormData({ ...formData, player_ids: [...formData.player_ids, playerId] })
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        if (e) e.preventDefault()
        if (!organizationId) return

        if (formData.player_ids.length === 0) {
            alert(t('common.error_select_player' as any))
            return
        }

        if (formData.supplement_items.length === 0) {
            alert(t('nutrition.supplements.form.add_at_least_one_supplement' as any))
            return
        }

        setLoading(true)
        try {
            const isGroup = editingGroupId !== null;
            let updateAll = false;

            if (editingId && isGroup) {
                updateAll = window.confirm(t('nutrition.supplements.form.confirm_group_update' as any));
            }

            if (editingId && !updateAll && !isGroup) {
                const mainPlayerId = formData.player_ids[0]
                const otherPlayerIds = formData.player_ids.slice(1)

                const { error: guidelineError } = await supabase
                    .from('nutrition_supplements')
                    .update({
                        player_id: mainPlayerId,
                        supplement_names: formData.supplement_items.map(item => item.supplement_name),
                        name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                        start_date: formData.start_date,
                        end_date: formData.end_date || null,
                        notes: formData.notes,
                        days_of_week: formData.days_of_week,
                        group_id: null
                    })
                    .eq('id', editingId)

                if (guidelineError) throw guidelineError

                await supabase.from('nutrition_supplement_items').delete().eq('supplement_(guideline as any).id', editingId)

                const itemsToInsert = formData.supplement_items.map(item => ({
                    supplement_(guideline as any).id: editingId,
                    supplement_name: item.supplement_name,
                    dosage: item.dosage,
                    type: item.type,
                    timing: item.timing
                }))

                const { error: itemsError } = await supabase
                    .from('nutrition_supplement_items')
                    .insert(itemsToInsert)

                if (itemsError) throw itemsError

                for (const playerId of otherPlayerIds) {
                    const { data: newGuideline, error: newError } = await supabase
                        .from('nutrition_supplements')
                        .insert([{
                            player_id: playerId,
                            supplement_names: formData.supplement_items.map(item => item.supplement_name),
                            name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                            type: 'mixed',
                            timing: 'mixed',
                            dosage: 'See items',
                            start_date: formData.start_date,
                            end_date: formData.end_date || null,
                            notes: formData.notes,
                            days_of_week: formData.days_of_week,
                            organization_id: organizationId,
                            group_id: null
                        }])
                        .select('id' as any)
                        .single()

                    if (newError) throw newError

                    const extraItems = formData.supplement_items.map(item => ({
                        supplement_(guideline as any).id: (newGuideline as any).id,
                        supplement_name: item.supplement_name,
                        dosage: item.dosage,
                        type: item.type,
                        timing: item.timing
                    }))

                    await supabase.from('nutrition_supplement_items').insert(extraItems)
                }
            } else if (editingId && updateAll && editingGroupId) {
                await supabase.from('nutrition_supplements').delete().eq('group_id', editingGroupId)

                for (const playerId of formData.player_ids) {
                    const { data: guideline, error: guidelineError } = await supabase
                        .from('nutrition_supplements')
                        .insert([{
                            player_id: playerId,
                            supplement_names: formData.supplement_items.map(item => item.supplement_name),
                            name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                            type: 'mixed',
                            timing: 'mixed',
                            dosage: 'See items',
                            start_date: formData.start_date,
                            end_date: formData.end_date || null,
                            notes: formData.notes,
                            days_of_week: formData.days_of_week,
                            organization_id: organizationId,
                            group_id: editingGroupId
                        }])
                        .select('id' as any)
                        .single()

                    if (guidelineError) throw guidelineError

                    const itemsToInsert = formData.supplement_items.map(item => ({
                        supplement_(guideline as any).id: (guideline as any).id,
                        supplement_name: item.supplement_name,
                        dosage: item.dosage,
                        type: item.type,
                        timing: item.timing
                    }))
                    await supabase.from('nutrition_supplement_items').insert(itemsToInsert)
                }
            } else if (editingId && !updateAll && editingGroupId) {
                const mainPlayerId = formData.player_ids[0]
                const otherPlayerIds = formData.player_ids.slice(1)

                await supabase.from('nutrition_supplements').update({
                    player_id: mainPlayerId,
                    supplement_names: formData.supplement_items.map(item => item.supplement_name),
                    name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                    start_date: formData.start_date,
                    end_date: formData.end_date || null,
                    notes: formData.notes,
                    days_of_week: formData.days_of_week,
                    group_id: null
                }).eq('id', editingId)

                await supabase.from('nutrition_supplement_items').delete().eq('supplement_(guideline as any).id', editingId)

                const itemsToInsert = formData.supplement_items.map(item => ({
                    supplement_(guideline as any).id: editingId,
                    supplement_name: item.supplement_name,
                    dosage: item.dosage,
                    type: item.type,
                    timing: item.timing
                }))
                await supabase.from('nutrition_supplement_items').insert(itemsToInsert)

                for (const playerId of otherPlayerIds) {
                    const { data: guideline } = await supabase
                        .from('nutrition_supplements')
                        .insert([{
                            player_id: playerId,
                            supplement_names: formData.supplement_items.map(item => item.supplement_name),
                            name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                            type: 'mixed',
                            timing: 'mixed',
                            dosage: 'See items',
                            start_date: formData.start_date,
                            end_date: formData.end_date || null,
                            notes: formData.notes,
                            days_of_week: formData.days_of_week,
                            organization_id: organizationId,
                            group_id: null
                        }])
                        .select('id' as any)
                        .single()

                    if (guideline) {
                        const extraItems = formData.supplement_items.map(item => ({
                            supplement_(guideline as any).id: (guideline as any).id,
                            supplement_name: item.supplement_name,
                            dosage: item.dosage,
                            type: item.type,
                            timing: item.timing
                        }))
                        await supabase.from('nutrition_supplement_items').insert(extraItems)
                    }
                }
            } else {
                const newGroupId = crypto.randomUUID();
                for (const playerId of formData.player_ids) {
                    const { data: guideline, error: guidelineError } = await supabase
                        .from('nutrition_supplements')
                        .insert([{
                            player_id: playerId,
                            supplement_names: formData.supplement_items.map(item => item.supplement_name),
                            name_old: formData.supplement_items.map(item => item.supplement_name).join(', '),
                            type: 'mixed',
                            timing: 'mixed',
                            dosage: 'See items',
                            start_date: formData.start_date,
                            end_date: formData.end_date || null,
                            notes: formData.notes,
                            days_of_week: formData.days_of_week,
                            organization_id: organizationId,
                            group_id: formData.player_ids.length > 1 ? newGroupId : null
                        }])
                        .select('id' as any)
                        .single()

                    if (guidelineError) throw guidelineError

                    const itemsToInsert = formData.supplement_items.map(item => ({
                        supplement_(guideline as any).id: (guideline as any).id,
                        supplement_name: item.supplement_name,
                        dosage: item.dosage,
                        type: item.type,
                        timing: item.timing
                    }))

                    const { error: itemsError } = await supabase
                        .from('nutrition_supplement_items')
                        .insert(itemsToInsert)

                    if (itemsError) throw itemsError
                }
            }

            const { data: refreshedSupplements } = await supabase
                .from('nutrition_supplements')
                .select('*, player:players(name, photo_url), supplement_items:nutrition_supplement_items(*)' as any)
                .eq('organization_id', organizationId)
                .order('created_at', { ascending: false })

            if (refreshedSupplements) {
                setSupplements(refreshedSupplements)
            }

            setIsModalOpen(false)
            resetForm()
            setEditingId(null)
        } catch (err: any) {
            console.error('Error saving supplement:', err)
            alert(`${t('common.error_saving' as any)}: ${err?.message || t('common.unknown_error' as any)}`)
        } finally {
            setLoading(false)
        }
    }

    const handleCatalogSubmit = async (e: React.FormEvent) => {
        if (e) e.preventDefault()
        if (!organizationId) return

        setLoading(true)
        try {
            if (editingCatalogId) {
                const { data, error } = await supabase
                    .from('supplements')
                    .update({
                        name: catalogFormData.name,
                        type: catalogFormData.type,
                        photo_url: catalogFormData.photo_url || null
                    })
                    .eq('id', editingCatalogId)
                    .select()
                    .single()

                if (error) throw error
                setCatalog(catalog.map(s => s.id === editingCatalogId ? data : s))
            } else {
                const { data, error } = await supabase
                    .from('supplements')
                    .insert([{
                        ...catalogFormData,
                        photo_url: catalogFormData.photo_url || null,
                        organization_id: organizationId
                    }])
                    .select()
                    .single()

                if (error) throw error
                setCatalog([data, ...catalog])
            }

            setIsCatalogModalOpen(false)
            setEditingCatalogId(null)
            setCatalogFormData({ name: '', type: 'energy', photo_url: '' })
        } catch (err: any) {
            alert(`${t('common.error' as any)}: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    const resetForm = () => {
        setFormData({
            player_ids: [],
            days_of_week: [],
            supplement_items: [],
            start_date: format(new Date(), 'yyyy-MM-dd'),
            end_date: '',
            notes: ''
        })
        setEditingId(null)
        setEditingGroupId(null)
    }

    const handleEdit = (s: Supplement) => {
        setEditingId(s.id)

        let initialPlayerIds = [s.player_id]
        if (s.group_id) {
            const related = supplements.filter(sup => sup.group_id === s.group_id)
            if (related.length > 0) {
                initialPlayerIds = related.map(sup => sup.player_id)
            }
        }
        setEditingGroupId(s.group_id || null)

        setFormData({
            player_ids: initialPlayerIds,
            days_of_week: s.days_of_week || [],
            supplement_items: (s.supplement_items || []).map(item => ({
                id: item.id || crypto.randomUUID(),
                supplement_name: item.supplement_name,
                dosage: item.dosage,
                type: item.type,
                timing: item.timing
            })),
            start_date: s.start_date,
            end_date: s.end_date || '',
            notes: s.notes || ''
        })
        setIsModalOpen(true)
    }

    const handleEditCatalog = (s: CatalogSupplement) => {
        setEditingCatalogId(s.id)
        setCatalogFormData({
            name: s.name,
            type: s.type,
            photo_url: s.photo_url || ''
        })
        setIsCatalogModalOpen(true)
    }

    const handleDeleteCatalog = async (id: string) => {
        if (!confirm(t('nutrition.supplements.catalog_section.delete_confirm' as any))) return
        setLoading(true)
        try {
            const { error } = await supabase.from('supplements').delete().eq('id', id)
            if (error) throw error
            setCatalog(catalog.filter(s => s.id !== id))
        } catch (err: any) {
            console.error('Error deleting catalog item:', err)
            alert(`${t('common.error_deleting' as any)}: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm(t('nutrition.supplements.delete_confirm' as any))) return

        try {
            const { error } = await supabase.from('nutrition_supplements').delete().eq('id', id)
            if (error) throw error
            setSupplements(supplements.filter(s => s.id !== id))
        } catch (err) {
            console.error('Error deleting supplement:', err)
            alert(t('common.error_deleting' as any))
        }
    }

    return (
        <div className="space-y-6">
            {/* Header / Actions */}
            <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder={t('nutrition.supplements.search_placeholder' as any)}
                        className="w-full pl-10 pr-4 py-2 bg-muted/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex bg-muted p-1 rounded-xl border border-border">
                    <button
                        onClick={() => setView('grid')}
                        className={`p-2 rounded-lg transition-all ${view === 'grid' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                        title={t('common.view_grid' as any)}
                    >
                        <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setView('calendar')}
                        className={`p-2 rounded-lg transition-all ${view === 'calendar' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                        title={t('common.view_calendar' as any)}
                    >
                        <Calendar className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setView('catalog')}
                        className={`p-2 rounded-lg transition-all ${view === 'catalog' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                        title={t('common.view_list' as any)}
                    >
                        <List className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex gap-2">
                    {view === 'catalog' && (
                        <button
                            onClick={() => {
                                setEditingCatalogId(null)
                                setCatalogFormData({ name: '', type: 'energy', photo_url: '' })
                                setIsCatalogModalOpen(true)
                            }}
                            className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            {t('nutrition.supplements.new_catalog' as any)}
                        </button>
                    )}
                    <button
                        onClick={() => {
                            setEditingId(null)
                            resetForm()
                            setIsModalOpen(true)
                        }}
                        className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-sm"
                    >
                        <Plus className="w-4 h-4" />
                        {t('nutrition.new_supplement' as any)}
                    </button>
                </div>
            </div>

            {/* Content Area */}
            {view === 'calendar' ? (
                <SupplementsCalendar supplements={filteredSupplements} />
            ) : view === 'catalog' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {catalog.map(s => (
                        <div key={s.id} className="bg-card p-4 rounded-3xl border border-border shadow-sm group">
                            <div className="aspect-square bg-muted rounded-2xl mb-4 overflow-hidden relative">
                                {s.photo_url ? (
                                    <img src={s.photo_url} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                        <Pill className="w-12 h-12 opacity-10" />
                                    </div>
                                )}
                                <div className="absolute top-2 right-2 flex gap-1">
                                    <button
                                        onClick={() => handleEditCatalog(s)}
                                        className="p-2 bg-white/90 dark:bg-black/80 rounded-lg hover:text-primary shadow-sm border border-border/50 text-muted-foreground transition-colors"
                                        title={t('common.edit' as any)}
                                    >
                                        <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteCatalog(s.id)}
                                        className="p-2 bg-white/90 dark:bg-black/80 rounded-lg hover:text-destructive shadow-sm border border-border/50 text-muted-foreground transition-colors"
                                        title={t('common.delete' as any)}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                            <h4 className="font-bold text-foreground text-sm">{s.name}</h4>
                            <p className="text-[10px] font-bold text-primary uppercase tracking-widest">{s.type}</p>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredSupplements.length === 0 ? (
                        <div className="col-span-full text-center py-20 bg-muted/20 rounded-3xl border border-dashed border-border text-muted-foreground">
                            <Pill className="w-12 h-12 mx-auto mb-4 opacity-20" />
                            {t('nutrition.supplements.no_records' as any)}
                        </div>
                    ) : (
                        filteredSupplements.map((s) => (
                            <div key={s.id} className="bg-card p-6 rounded-3xl border border-border shadow-sm hover:shadow-md transition-all group relative">
                                <div className="absolute top-4 right-4 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={() => handleEdit(s)}
                                        className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                        title={t('common.edit' as any)}
                                    >
                                        <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(s.id)}
                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all"
                                        title={t('common.delete' as any)}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                        <User className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-foreground">{s.player?.name}</h4>
                                        <div className="flex gap-1 mt-1">
                                            {s.days_of_week?.map(day => (
                                                <span key={day} className="text-[8px] font-black bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                                                    {daysOfWeekLabels[day]}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="min-h-[40px]">
                                        <div className="flex flex-wrap gap-1.5 mb-1.5">
                                            {s.supplement_items?.map((item, i) => {
                                                const timing = (item.timing || '').toLowerCase();
                                                const colors = timing === 'pre' ? 'bg-emerald-500 text-white' :
                                                    timing === 'during' ? 'bg-white border border-slate-200 text-slate-800 shadow-sm' :
                                                        timing === 'post' ? 'bg-red-500 text-white' :
                                                            'bg-primary/10 text-primary border-primary/20';

                                                return (
                                                    <span key={i} className={`text-[9px] font-black px-2 py-0.5 rounded-lg border flex items-center gap-1 ${colors}`}>
                                                        <Pill className="w-2.5 h-2.5" />
                                                        {item.supplement_name}
                                                    </span>
                                                );
                                            })}
                                            {(!s.supplement_items || s.supplement_items.length === 0) && s.supplement_names?.map((name, i) => (
                                                <span key={i} className="text-[10px] font-black bg-primary/10 text-primary px-2 py-0.5 rounded-lg border border-primary/20 flex items-center gap-1.5">
                                                    <Pill className="w-3 h-3" />
                                                    {name}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 pt-2">
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground bg-muted px-2 py-1 rounded-lg">
                                            <Calendar className="w-3 h-3" />
                                            {mounted ? format(new Date(s.start_date), 'dd MMM', { locale: currentLocale }) : ''}
                                        </div>
                                    </div>

                                    {s.notes && (
                                        <p className="text-[10px] text-muted-foreground italic bg-muted/30 p-2 rounded-lg border border-border/50">
                                            "{s.notes}"
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card w-full max-w-4xl rounded-[32px] shadow-2xl overflow-hidden border border-border animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                        <div className="p-8 border-b border-border flex justify-between items-center bg-primary/5 shrink-0">
                            <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                                <Pill className="w-6 h-6 text-primary" />
                                {editingId ? t('nutrition.supplements.edit_pauta' as any) : t('nutrition.new_supplement' as any)}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                <XCircle className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
                            <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1">
                                {/* Player Selection */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                                        {t('nutrition.supplements.form.players_label' as any)}
                                    </label>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 bg-muted/20 rounded-xl border border-border">
                                        {players.map(p => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => togglePlayer(p.id)}
                                                className={`text-left px-3 py-2 rounded-lg text-xs font-bold transition-all border ${formData.player_ids.includes(p.id)
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-card border-border hover:border-primary/50'
                                                    }`}
                                            >
                                                {p.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Days of Week */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                                        {t('nutrition.supplements.form.days_label' as any)}
                                    </label>
                                    <div className="flex gap-2">
                                        {daysOfWeekLabels.map((label, index) => (
                                            <button
                                                key={index}
                                                type="button"
                                                onClick={() => toggleDay(index)}
                                                className={`flex-1 py-2 rounded-lg text-xs font-black transition-all border ${formData.days_of_week.includes(index)
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-card border-border hover:border-primary/50'
                                                    }`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Supplement Items */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                                            {t('nutrition.supplements.form.supplements_label' as any)}
                                        </label>
                                        <button
                                            type="button"
                                            onClick={addSupplementItem}
                                            className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                                        >
                                            <Plus className="w-3 h-3" />
                                            {t('nutrition.supplements.form.add_item' as any)}
                                        </button>
                                    </div>
                                    <div className="space-y-3">
                                        {formData.supplement_items.map((item, index) => {
                                            const selectedType = methodologyTypes.find(t => t.name_es === item.type);

                                            const availableSupplements = methodologyTypes.filter(t => {
                                                if (t.level !== 3) return false;
                                                if (!selectedType) return false;

                                                if (selectedType.level === 1) {
                                                    const subtypes = methodologyTypes.filter(st => st.parent_id === selectedType.id);
                                                    return subtypes.some(st => st.id === t.parent_id);
                                                } else if (selectedType.level === 2) {
                                                    return t.parent_id === selectedType.id;
                                                }
                                                return false;
                                            });

                                            return (
                                                <div key={item.id} className="bg-muted/30 p-4 rounded-xl border border-border space-y-3">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-xs font-bold text-muted-foreground">{t('nutrition.supplements.form.item_prefix' as any)} #{index + 1}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeSupplementItem(item.id)}
                                                            className="text-destructive hover:bg-destructive/10 p-1 rounded"
                                                            title={t('common.remove' as any)}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="col-span-2 relative">
                                                            <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t('common.name' as any)}</label>
                                                            <div className="relative">
                                                                <input
                                                                    required
                                                                    autoComplete="off"
                                                                    placeholder={t('nutrition.supplements.form.placeholder_search' as any)}
                                                                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm"
                                                                    value={item.supplement_name}
                                                                    onFocus={() => {
                                                                        setActiveDropdown(item.id);
                                                                    }}
                                                                    onBlur={() => {
                                                                        setTimeout(() => setActiveDropdown(null), 200);
                                                                    }}
                                                                    onChange={(e) => updateSupplementItem(item.id, 'supplement_name', e.target.value)}
                                                                />
                                                                {activeDropdown === item.id && (
                                                                    <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-xl max-h-72 overflow-y-auto p-1 animate-in fade-in zoom-in-95 duration-100">
                                                                        <div className="px-2 py-1.5 text-[10px] font-black uppercase text-muted-foreground border-b border-border/50 mb-1">
                                                                            {t('nutrition.supplements.form.suggestions' as any)}
                                                                        </div>

                                                                        {(() => {
                                                                            const searchTermLower = item.supplement_name.toLowerCase();
                                                                            const matchSet = new Set<string>();

                                                                            supplements.forEach(sup => sup.supplement_names?.forEach(name => {
                                                                                if (name.toLowerCase().startsWith(searchTermLower)) matchSet.add(name);
                                                                            }));

                                                                            catalog.forEach(cat => {
                                                                                if (cat.name.toLowerCase().startsWith(searchTermLower)) matchSet.add(cat.name);
                                                                            });

                                                                            methodologyTypes.forEach(m => {
                                                                                if (m.name_es.toLowerCase().startsWith(searchTermLower)) matchSet.add(m.name_es);
                                                                            });

                                                                            const matches = Array.from(matchSet).sort();

                                                                            if (matches.length === 0) {
                                                                                return (
                                                                                    <div className="px-3 py-4 text-xs text-muted-foreground text-center italic">
                                                                                        {t('nutrition.supplements.form.no_suggestions' as any)}
                                                                                    </div>
                                                                                );
                                                                            }

                                                                            return matches.map((matchName, idx) => (
                                                                                <button
                                                                                    key={idx}
                                                                                    type="button"
                                                                                    onMouseDown={(e) => {
                                                                                        e.preventDefault();
                                                                                        updateSupplementItem(item.id, 'supplement_name', matchName);
                                                                                        setActiveDropdown(null);
                                                                                    }}
                                                                                    className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2"
                                                                                >
                                                                                    <Pill className="w-3 h-3 opacity-50" />
                                                                                    {matchName}
                                                                                </button>
                                                                            ));
                                                                        })()}
                                                                        <div className="px-2 py-1.5 text-[10px] font-black uppercase text-muted-foreground border-t border-border/50 mt-1 pt-1.5 mb-1">
                                                                            {t('nutrition.supplements.form.catalog_header' as any)}
                                                                        </div>
                                                                        {catalog.filter(c => c.type === item.type).map(c => (
                                                                            <button
                                                                                key={c.id}
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    updateSupplementItem(item.id, 'supplement_name', c.name);
                                                                                    setActiveDropdown(null);
                                                                                }}
                                                                                className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-emerald-500/10 hover:text-emerald-600 transition-colors flex items-center gap-2"
                                                                            >
                                                                                <CheckCircle2 className="w-3 h-3 opacity-50" />
                                                                                {c.name}
                                                                            </button>
                                                                        ))}

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                updateSupplementItem(item.id, 'supplement_name', '');
                                                                                setActiveDropdown(null);
                                                                                setIsCatalogModalOpen(true);
                                                                                setCatalogFormData({ ...catalogFormData, type: item.type });
                                                                            }}
                                                                            className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-primary hover:bg-primary/5 border-t border-border mt-1 flex items-center gap-2"
                                                                        >
                                                                            <Plus className="w-3 h-3" />
                                                                            {t('nutrition.supplements.form.create_new' as any)}
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                            {activeDropdown === item.id && (
                                                                <div className="fixed inset-0 z-40" onClick={() => setActiveDropdown(null)} />
                                                            )}
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.supplements.form.type_label' as any)}</label>
                                                            <select
                                                                className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm font-bold"
                                                                value={item.type}
                                                                onChange={(e) => updateSupplementItem(item.id, 'type', e.target.value)}
                                                            >
                                                                {methodologyTypes
                                                                    .filter(t => t.level === 1)
                                                                    .sort((a, b) => (a.name_es || '').localeCompare(b.name_es || ''))
                                                                    .map(root => (
                                                                        <optgroup key={root.id} label={root.name_es}>
                                                                            <option value={root.name_es}>{root.name_es} (General)</option>
                                                                            {methodologyTypes
                                                                                .filter(child => child.level === 2 && child.parent_id === root.id)
                                                                                .sort((a, b) => (a.name_es || '').localeCompare(b.name_es || ''))
                                                                                .map(child => (
                                                                                    <option key={child.id} value={child.name_es}>
                                                                                        ↳ {child.name_es}
                                                                                    </option>
                                                                                ))}
                                                                        </optgroup>
                                                                    ))}
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.supplements.form.timing_label' as any)}</label>
                                                            <select
                                                                className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm font-bold"
                                                                value={item.timing}
                                                                onChange={(e) => updateSupplementItem(item.id, 'timing', e.target.value)}
                                                            >
                                                                <option value="pre">Pre</option>
                                                                <option value="during">During</option>
                                                                <option value="post">Post</option>
                                                            </select>
                                                        </div>
                                                        <div className="col-span-2">
                                                            <label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.supplements.form.dosage_label' as any)}</label>
                                                            <input
                                                                required
                                                                placeholder={t('nutrition.supplements.form.dosage_placeholder' as any)}
                                                                className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm"
                                                                value={item.dosage}
                                                                onChange={(e) => updateSupplementItem(item.id, 'dosage', e.target.value)}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {formData.supplement_items.length === 0 && (
                                            <div className="text-center py-8 text-muted-foreground text-sm">
                                                {t('nutrition.supplements.form.no_items_placeholder' as any)}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Dates */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('common.start_date' as any)}</label>
                                        <input
                                            type="date"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.start_date}
                                            onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('common.end_date' as any)} ({t('common.optional' as any)})</label>
                                        <input
                                            type="date"
                                            className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                            value={formData.end_date}
                                            onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {/* Notes */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('common.notes' as any)}</label>
                                    <textarea
                                        rows={2}
                                        className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium resize-none"
                                        value={formData.notes}
                                        onChange={e => setFormData({ ...formData, notes: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="p-8 border-t border-border bg-card shrink-0">
                                <div className="flex gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="flex-1 bg-muted text-muted-foreground px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-muted/80 transition-all text-xs"
                                    >
                                        {t('common.cancel' as any)}
                                    </button>
                                    <button
                                        disabled={loading}
                                        type="submit"
                                        className="flex-[2] bg-primary text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 disabled:opacity-50 text-xs"
                                    >
                                        {loading ? t('common.saving' as any) : t('common.save' as any)}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div >
                </div >
            )
            }

            {/* Catalog Modal */}
            {
                isCatalogModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-card w-full max-w-md rounded-[32px] shadow-2xl border border-border animate-in zoom-in-95 duration-200 p-8 space-y-6">
                            <div className="flex justify-between items-center bg-primary/5 -m-8 p-8 border-b border-border rounded-t-[32px] mb-6">
                                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
                                    <List className="w-5 h-5 text-primary" />
                                    {editingCatalogId ? t('nutrition.supplements.catalog_section.edit_title' as any) : t('nutrition.supplements.catalog_section.add_title' as any)}
                                </h2>
                                <button onClick={() => setIsCatalogModalOpen(false)} aria-label="Close"><XCircle className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleCatalogSubmit} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black tracking-widest uppercase text-muted-foreground">{t('common.name' as any)}</label>
                                    <input required className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 font-medium" value={catalogFormData.name} onChange={e => setCatalogFormData({ ...catalogFormData, name: e.target.value })} />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black tracking-widest uppercase text-muted-foreground">{t('common.type' as any)}</label>
                                    <select
                                        className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 font-bold"
                                        value={catalogFormData.type}
                                        onChange={e => setCatalogFormData({ ...catalogFormData, type: e.target.value })}
                                    >
                                        {methodologyTypes
                                            .filter(t => t.level === 1)
                                            .sort((a, b) => (a.name_es || '').localeCompare(b.name_es || ''))
                                            .map(root => (
                                                <optgroup key={root.id} label={root.name_es}>
                                                    <option value={root.name_es}>{root.name_es} (General)</option>
                                                    {methodologyTypes
                                                        .filter(child => child.level === 2 && child.parent_id === root.id)
                                                        .sort((a, b) => (a.name_es || '').localeCompare(b.name_es || ''))
                                                        .map(child => (
                                                            <option key={child.id} value={child.name_es}>
                                                                ↳ {child.name_es}
                                                            </option>
                                                        ))}
                                                </optgroup>
                                            ))}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black tracking-widest uppercase text-muted-foreground">{t('common.photo' as any)} (URL)</label>
                                    <input className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5" value={catalogFormData.photo_url} onChange={e => setCatalogFormData({ ...catalogFormData, photo_url: e.target.value })} />
                                </div>
                                <button type="submit" disabled={loading} className="w-full bg-primary text-white py-3 rounded-2xl font-black uppercase tracking-widest mt-4 shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all">
                                    {loading ? t('common.saving' as any) : t('common.save' as any)}
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    )
}

function SupplementsCalendar({ supplements }: { supplements: Supplement[] }) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language as keyof typeof localeMap] || es
    const [currentDate, setCurrentDate] = useState(new Date())

    const playersMap = new Map<string, { name: string, data: Supplement[] }>()
    supplements.forEach(s => {
        if (!playersMap.has(s.player_id)) {
            playersMap.set(s.player_id, { name: s.player?.name || t('common.unknown' as any), data: [] })
        }
        playersMap.get(s.player_id)!.data.push(s)
    })

    const daysInWeek = 14
    const startDate = startOfWeek(currentDate, { weekStartsOn: 1 })
    const days = Array.from({ length: daysInWeek }, (_, i) => addDays(startDate, i))

    return (
        <div className="bg-card rounded-[32px] border border-border shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/20">
                <div className="flex items-center gap-4">
                    <h3 className="font-black text-lg uppercase tracking-tight">{t('nutrition.supplements.timeline_title' as any)}</h3>
                    <div className="flex items-center gap-2 bg-background p-1 rounded-xl border border-border">
                        <button onClick={() => setCurrentDate(subWeeks(currentDate, 1))} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-bold px-2">{format(days[0], 'd MMM', { locale: currentLocale })} - {format(days[daysInWeek - 1], 'd MMM', { locale: currentLocale })}</span>
                        <button onClick={() => setCurrentDate(addWeeks(currentDate, 1))} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                    <thead>
                        <tr>
                            <th className="sticky left-0 z-10 bg-muted/50 p-4 border-b border-r border-border text-left min-w-[200px]">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('nutrition.supplements.player_header' as any)}</span>
                            </th>
                            {days.map((day, i) => (
                                <th key={i} className={`p-4 border-b border-border min-w-[100px] ${format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') ? 'bg-primary/5' : ''}`}>
                                    <div className="flex flex-col items-center">
                                        <span className="text-[10px] font-black uppercase tracking-tight text-muted-foreground opacity-60">{format(day, 'EEE', { locale: currentLocale })}</span>
                                        <span className={`text-sm font-black ${format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') ? 'text-primary' : ''}`}>{format(day, 'd')}</span>
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {Array.from(playersMap.entries()).map(([playerId, { name, data }]) => (
                            <tr key={playerId} className="group hover:bg-muted/5 transition-colors">
                                <td className="sticky left-0 z-10 bg-card group-hover:bg-muted/50 p-4 border-r border-b border-border shadow-[4px_0_10px_-4px_rgba(0,0,0,0.05)]">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                            {name.split(' ' as any).map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                                        </div>
                                        <span className="text-sm font-bold truncate">{name}</span>
                                    </div>
                                </td>
                                {days.map((day, i) => {
                                    const dayOfWeek = day.getDay()
                                    const activeSupps = data.filter(s => {
                                        const start = new Date(s.start_date)
                                        const end = s.end_date ? new Date(s.end_date) : null
                                        const current = day
                                        const inDateRange = current >= start && (!end || current <= end)
                                        const inDayOfWeek = !s.days_of_week || s.days_of_week.length === 0 || s.days_of_week.includes(dayOfWeek)
                                        return inDateRange && inDayOfWeek
                                    })

                                    return (
                                        <td key={i} className={`p-2 border-b border-r border-border min-h-[80px] align-top ${format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') ? 'bg-primary/5' : ''}`}>
                                            <div className="flex flex-col gap-1">
                                                {activeSupps.map(as => (
                                                    <div key={as.id} className="space-y-1">
                                                        {(as.supplement_items || []).map((item: any, idx: number) => {
                                                            const timing = (item.timing || '').toLowerCase();
                                                            const colors = timing === 'pre' ? 'bg-emerald-500 text-white' :
                                                                timing === 'during' ? 'bg-white border border-slate-200 text-slate-800 shadow-sm' :
                                                                    timing === 'post' ? 'bg-red-500 text-white' :
                                                                        'bg-slate-100 text-slate-600';

                                                            return (
                                                                <div
                                                                    key={idx}
                                                                    className={`text-[8px] p-1 rounded font-bold leading-tight ${colors}`}
                                                                    title={`${item.supplement_name}: ${item.dosage}`}
                                                                >
                                                                    {item.supplement_name}
                                                                </div>
                                                            );
                                                        })}
                                                        {(!as.supplement_items || as.supplement_items.length === 0) && (
                                                            <div className="text-[9px] p-1.5 rounded-lg border font-bold leading-tight bg-slate-50 border-slate-200 text-slate-700">
                                                                {as.supplement_names.join(' + ')}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </td>
                                    )
                                })}</tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
