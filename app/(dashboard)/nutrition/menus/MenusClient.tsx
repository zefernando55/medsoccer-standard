'use client'

import { useState, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { createClient } from '@/lib/supabase/client'
import { Utensils, Plus, Send, Trash2, Calendar, ChevronRight, ChevronLeft, CheckCircle2, ListFilter, Save, X, Info, Users, User, Check, Search } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { format, startOfWeek, addDays, subWeeks, addWeeks } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'
import MenuStatsModal from './MenuStatsModal'

const localeMap: { [key: string]: any } = {
    es,
    en: enUS,
    fr,
    ru
}

interface WeeklyMenu {
    id: string
    week_start_date: string
    title: string | null
    status: string
    recipients: string[] | null
}

interface MenuOption {
    id: string
    name: string
    description?: string
}

interface Player {
    id: string
    user_id: string | null
    name: string
    photo_url: string | null
    position?: string
}

export default function MenusClient({ initialMenus }: { initialMenus: WeeklyMenu[] }) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language] || es
    const { organizationId } = useOrganizationId()
    const supabase = createClient()
    const [menus, setMenus] = useState<WeeklyMenu[]>(initialMenus)
    const [players, setPlayers] = useState<Player[]>([])

    // Create Menu Modal State
    const [isModalOpen, setIsModalOpen] = useState(false)

    // Editor State
    const [selectedMenu, setSelectedMenu] = useState<WeeklyMenu | null>(null)
    const [isEditorOpen, setIsEditorOpen] = useState(false)

    // Send Menu Modal State
    const [isSendModalOpen, setIsSendModalOpen] = useState(false)
    const [menuToSend, setMenuToSend] = useState<WeeklyMenu | null>(null)
    const [recipientType, setRecipientType] = useState<'all' | 'selection'>('all')
    const [selectedRecipients, setSelectedRecipients] = useState<string[]>([])
    const [searchQuery, setSearchQuery] = useState('')

    // Stats Modal State
    const [selectedMenuStats, setSelectedMenuStats] = useState<WeeklyMenu | null>(null)
    const [isStatsOpen, setIsStatsOpen] = useState(false)

    const [loading, setLoading] = useState(false)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
        if (organizationId) {
            fetchPlayers()
        }
    }, [organizationId])

    const fetchPlayers = async () => {
        try {
            const { data, error } = await supabase
                .from('players')
                .select('id, user_id, name, photo_url, position')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
                .order('name')

            if (error) throw error
            setPlayers(data || [])
        } catch (err) {
            console.error('Error fetching players:', err)
        }
    }

    const [formData, setFormData] = useState({
        week_start_date: format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        title: ''
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!organizationId) return

        setLoading(true)
        try {
            console.log('Inserting menu with:', { ...formData, organization_id: organizationId, status: 'draft' })
            const { data, error } = await supabase
                .from('weekly_menus')
                .insert([{
                    ...formData,
                    organization_id: organizationId,
                    status: 'draft'
                }])
                .select()
                .single()

            if (error) {
                console.error('Supabase error saving menu:', error)
                throw error
            }

            setMenus([data, ...menus])
            setIsModalOpen(false)
        } catch (err: any) {
            console.error('Error saving menu:', err)
            alert(`${t('common.error')}: ${err?.message || 'Error'}`)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm(t('common.confirm_delete'))) return

        try {
            const { error } = await supabase.from('weekly_menus').delete().eq('id', id)
            if (error) throw error
            setMenus(menus.filter(m => m.id !== id))
        } catch (err) {
            console.error('Error deleting menu:', err)
            alert('Error al eliminar')
        }
    }

    const openSendModal = (menu: WeeklyMenu) => {
        setMenuToSend(menu)
        setRecipientType('all')
        setSelectedRecipients([])
        setIsSendModalOpen(true)
    }

    const handleConfirmSend = async () => {
        if (!menuToSend) return

        setLoading(true)
        try {
            const updates: any = {
                status: 'sent',
                recipients: recipientType === 'all' ? null : selectedRecipients
            }

            const { error } = await supabase
                .from('weekly_menus')
                .update(updates)
                .eq('id', menuToSend.id)

            if (error) throw error

            // Send notifications
            let recipientUserIds: string[] = []

            if (recipientType === 'all') {
                recipientUserIds = players.map(p => p.user_id).filter(Boolean) as string[]
            } else {
                recipientUserIds = players
                    .filter(p => selectedRecipients.includes(p.id))
                    .map(p => p.user_id)
                    .filter(Boolean) as string[]
            }

            if (recipientUserIds.length > 0) {
                // Get current user for sender_id
                const { data: { user } } = await supabase.auth.getUser()

                const newNotifications = recipientUserIds.map(uid => ({
                    sender_id: user?.id,
                    recipient_id: uid,
                    type: 'alert',
                    title: t('nutrition.new_menu') || 'Nuevo Menú',
                    message: `Nuevo menú disponible: ${menuToSend.title || 'Menú Semanal'}`,
                    action_type: 'nutrition',
                    action_id: menuToSend.id
                }))

                const { error: notifError } = await supabase
                    .from('notifications')
                    .insert(newNotifications)

                if (notifError) console.error('Error creating notifications:', notifError)
            }

            setMenus(menus.map(m => m.id === menuToSend.id ? { ...m, ...updates } : m))
            setIsSendModalOpen(false)
            setMenuToSend(null)

            // Show success message or toast
            alert(t('nutrition.sent_success') || 'Menú enviado correctamente')
        } catch (err) {
            console.error('Error sending menu:', err)
            alert(t('common.error'))
        } finally {
            setLoading(false)
        }
    }

    const toggleRecipient = (playerId: string) => {
        if (selectedRecipients.includes(playerId)) {
            setSelectedRecipients(selectedRecipients.filter(id => id !== playerId))
        } else {
            setSelectedRecipients([...selectedRecipients, playerId])
        }
    }

    const filteredPlayers = players.filter(p =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-card p-6 rounded-3xl border border-border shadow-sm">
                <div>
                    <h3 className="text-xl font-black text-foreground uppercase tracking-tight">{t('nutrition.menus_mod.title')}</h3>
                    <p className="text-sm text-muted-foreground">{t('nutrition.menus_mod.subtitle')}</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-sm"
                >
                    <Plus className="w-4 h-4" />
                    {t('nutrition.new_menu')}
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {menus.length === 0 ? (
                    <div className="col-span-full text-center py-20 bg-muted/20 rounded-3xl border border-dashed border-border text-muted-foreground">
                        <Utensils className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        {t('nutrition.menus_mod.no_records')}
                    </div>
                ) : (
                    menus.map((m) => (
                        <div key={m.id} className="bg-card p-6 rounded-3xl border border-border shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
                            <div className={`absolute top-0 left-0 w-full h-1 ${m.status === 'sent' ? 'bg-green-500' : 'bg-amber-500'}`} />

                            <div className="flex justify-between items-start mb-4">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-primary" />
                                        <h4 className="font-bold text-base capitalize">{mounted ? format(new Date(m.week_start_date), 'EEEE dd MMM', { locale: currentLocale }) : ''}</h4>
                                    </div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                        {m.title || t('nutrition.menus_mod.default_title' as any)}
                                    </p>
                                </div>
                                <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${m.status === 'sent' ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>
                                    {m.status === 'sent' ? t('nutrition.menus_mod.sent') : t('nutrition.menus_mod.draft')}
                                </div>
                            </div>

                            <div className="mt-8 flex flex-col gap-3">
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => openSendModal(m)}
                                        className="flex-1 flex items-center justify-center gap-2 bg-primary/10 text-primary py-2 rounded-xl text-xs font-bold hover:bg-primary/20 transition-colors"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        {m.status === 'sent' ? t('nutrition.menus_mod.resend_edit') : t('nutrition.menus_mod.send_modal.send_btn')}
                                    </button>
                                    <button
                                        onClick={() => handleDelete(m.id)}
                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-all"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {m.status === 'sent' && (
                                    <button
                                        onClick={() => {
                                            setSelectedMenuStats(m)
                                            setIsStatsOpen(true)
                                        }}
                                        className="w-full py-2 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center justify-center gap-2"
                                    >
                                        <ListFilter className="w-3.5 h-3.5" />
                                        {t('nutrition.menus_mod.view_orders')}
                                    </button>
                                )}

                                <button
                                    onClick={() => {
                                        setSelectedMenu(m)
                                        setIsEditorOpen(true)
                                    }}
                                    className="w-full py-2 border border-border rounded-xl text-xs font-bold text-muted-foreground hover:bg-muted/50 flex items-center justify-center gap-2 group/btn"
                                >
                                    {t('nutrition.menus_mod.manage_dishes')}
                                    <ChevronRight className="w-3 h-3 group-hover/btn:translate-x-1 transition-transform" />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Create Menu Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden border border-border animate-in zoom-in-95 duration-200">
                        <div className="p-8 border-b border-border">
                            <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                                <Plus className="w-6 h-6 text-primary" />
                                {t('nutrition.menus_mod.new_menu_title')}
                            </h2>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.menus_mod.form.week_start')}</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                        value={formData.week_start_date}
                                        onChange={e => setFormData({ ...formData, week_start_date: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.menus_mod.form.title_label')}</label>
                                    <input
                                        placeholder={t('nutrition.menus_mod.form.title_placeholder')}
                                        className="w-full bg-muted/50 border border-border rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                        value={formData.title}
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 bg-muted text-muted-foreground px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-muted/80 transition-all"
                                >
                                    {t('common.cancel')}
                                </button>
                                <button
                                    disabled={loading}
                                    type="submit"
                                    className="flex-1 bg-primary text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 disabled:opacity-50"
                                >
                                    {loading ? t('common.saving') : t('common.save')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Send Menu Modal */}
            {isSendModalOpen && menuToSend && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
                    <div className="bg-card w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden border border-border animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                        <div className="p-8 border-b border-border bg-muted/20">
                            <h2 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                                <Send className="w-6 h-6 text-primary" />
                                {t('nutrition.menus_mod.send_modal.title')}
                            </h2>
                            <p className="text-sm text-muted-foreground mt-2">
                                {t('nutrition.menus_mod.send_modal.subtitle')}
                            </p>
                        </div>

                        <div className="p-8 overflow-y-auto flex-1">
                            <div className="space-y-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <button
                                        onClick={() => setRecipientType('all')}
                                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${recipientType === 'all'
                                            ? 'border-primary bg-primary/5'
                                            : 'border-border hover:border-primary/50'
                                            }`}
                                    >
                                        <Users className={`w-8 h-8 ${recipientType === 'all' ? 'text-primary' : 'text-muted-foreground'}`} />
                                        <span className={`font-bold ${recipientType === 'all' ? 'text-primary' : 'text-foreground'}`}>
                                            {t('nutrition.recipients_all')}
                                        </span>
                                    </button>

                                    <button
                                        onClick={() => setRecipientType('selection')}
                                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${recipientType === 'selection'
                                            ? 'border-primary bg-primary/5'
                                            : 'border-border hover:border-primary/50'
                                            }`}
                                    >
                                        <CheckCircle2 className={`w-8 h-8 ${recipientType === 'selection' ? 'text-primary' : 'text-muted-foreground'}`} />
                                        <span className={`font-bold ${recipientType === 'selection' ? 'text-primary' : 'text-foreground'}`}>
                                            {t('nutrition.recipients_selection')}
                                        </span>
                                    </button>
                                </div>

                                {recipientType === 'selection' && (
                                    <div className="space-y-4 animate-in slide-in-from-top-2">
                                        <div className="relative">
                                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                            <input
                                                className="w-full bg-muted/50 pl-11 pr-4 py-3 rounded-xl border border-border focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                                                placeholder={t('common.search') || 'Buscar jugador...'}
                                                value={searchQuery}
                                                onChange={e => setSearchQuery(e.target.value)}
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                                            {filteredPlayers.map(player => {
                                                const isSelected = selectedRecipients.includes(player.id)
                                                return (
                                                    <div
                                                        key={player.id}
                                                        onClick={() => toggleRecipient(player.id)}
                                                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${isSelected
                                                            ? 'border-primary bg-primary/5 shadow-sm'
                                                            : 'border-border hover:bg-muted/50'
                                                            }`}
                                                    >
                                                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground/30'
                                                            }`}>
                                                            {isSelected && <Check className="w-3 h-3 text-white" />}
                                                        </div>

                                                        {player.photo_url ? (
                                                            <img src={player.photo_url} alt={player.name} className="w-8 h-8 rounded-full object-cover bg-muted" />
                                                        ) : (
                                                            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                                                                <User className="w-4 h-4" />
                                                            </div>
                                                        )}

                                                        <span className={`text-sm font-semibold truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                                                            {player.name}
                                                        </span>
                                                    </div>
                                                )
                                            })}
                                            {filteredPlayers.length === 0 && (
                                                <div className="col-span-full py-8 text-center text-muted-foreground text-sm">
                                                    {t('common.no_data')}
                                                </div>
                                            )}
                                        </div>

                                        <div className="text-xs text-muted-foreground text-center font-medium">
                                            {selectedRecipients.length} {t('nutrition.menus_mod.send_modal.selected_players_count')}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="p-8 border-t border-border bg-muted/10 flex gap-4">
                            <button
                                onClick={() => setIsSendModalOpen(false)}
                                className="flex-1 bg-card text-foreground px-6 py-4 rounded-2xl font-black uppercase tracking-widest border border-border hover:bg-muted transition-all"
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                onClick={handleConfirmSend}
                                disabled={loading || (recipientType === 'selection' && selectedRecipients.length === 0)}
                                className="flex-1 bg-primary text-white px-6 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-xl shadow-primary/25 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <Send className="w-5 h-5" />
                                        {t('nutrition.send_menu_btn')}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Menu Stats Modal */}
            {isStatsOpen && selectedMenuStats && (
                <MenuStatsModal
                    menu={selectedMenuStats}
                    onClose={() => setIsStatsOpen(false)}
                    supabase={supabase}
                />
            )}

            {/* Daily Menu Editor Modal */}
            {isEditorOpen && selectedMenu && (
                <MenuEditorModal
                    menu={selectedMenu}
                    onClose={() => setIsEditorOpen(false)}
                    supabase={supabase}
                />
            )}
        </div>
    )
}

function MenuEditorModal({ menu, onClose, supabase }: { menu: WeeklyMenu, onClose: () => void, supabase: any }) {
    const { t, language } = useI18n()
    const currentLocale = localeMap[language] || es
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [activeDay, setActiveDay] = useState(0) // 0-6 (Mon-Sun)
    const [dailyData, setDailyData] = useState<Record<number, Record<'lunch' | 'dinner', MenuOption[]>>>({
        0: { lunch: [], dinner: [] },
        1: { lunch: [], dinner: [] },
        2: { lunch: [], dinner: [] },
        3: { lunch: [], dinner: [] },
        4: { lunch: [], dinner: [] },
        5: { lunch: [], dinner: [] },
        6: { lunch: [], dinner: [] }
    })

    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

    useEffect(() => {
        setMounted(true)
        const fetchOptions = async () => {
            try {
                const { data, error } = await supabase
                    .from('daily_menu_options')
                    .select('*')
                    .eq('weekly_menu_id', menu.id)

                if (error) throw error

                if (data && data.length > 0) {
                    const mapped: any = { ...dailyData }
                    data.forEach((item: any) => {
                        mapped[item.day_of_week][item.meal_type] = item.options || []
                    })
                    setDailyData(mapped)
                }
            } catch (err) {
                console.error('Error fetching menu options:', err)
            } finally {
                setLoading(false)
            }
        }
        fetchOptions()
    }, [menu.id])

    const handleAddOption = (day: number, meal: 'lunch' | 'dinner') => {
        const newOption: MenuOption = {
            id: crypto.randomUUID(),
            name: '',
            description: ''
        }
        setDailyData({
            ...dailyData,
            [day]: {
                ...dailyData[day],
                [meal]: [...dailyData[day][meal], newOption]
            }
        })
    }

    const handleUpdateOption = (day: number, meal: 'lunch' | 'dinner', optionId: string, field: string, value: string) => {
        const updated = dailyData[day][meal].map(opt =>
            opt.id === optionId ? { ...opt, [field]: value } : opt
        )
        setDailyData({
            ...dailyData,
            [day]: {
                ...dailyData[day],
                [meal]: updated
            }
        })
    }

    const handleRemoveOption = (day: number, meal: 'lunch' | 'dinner', optionId: string) => {
        setDailyData({
            ...dailyData,
            [day]: {
                ...dailyData[day],
                [meal]: dailyData[day][meal].filter(opt => opt.id !== optionId)
            }
        })
    }

    const handleSave = async () => {
        setSaving(true)
        try {
            // Prepare all upserts
            const upserts = []
            for (let day = 0; day < 7; day++) {
                for (const meal of ['lunch', 'dinner'] as const) {
                    upserts.push({
                        weekly_menu_id: menu.id,
                        day_of_week: day,
                        meal_type: meal,
                        options: dailyData[day][meal].filter(opt => opt.name.trim() !== '')
                    })
                }
            }

            // Supabase upsert requires unique constraint on (weekly_menu_id, day_of_week, meal_type)
            // But common pattern is to delete and insert for daily_menu_options to simplify
            const { error: delError } = await supabase
                .from('daily_menu_options')
                .delete()
                .eq('weekly_menu_id', menu.id)

            if (delError) throw delError

            const { error: insError } = await supabase
                .from('daily_menu_options')
                .insert(upserts)

            if (insError) throw insError

            onClose()
        } catch (err) {
            console.error('Error saving menu options:', err)
            alert(t('common.error'))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
            <div className="bg-card w-full max-w-5xl h-[90vh] rounded-[40px] shadow-2xl overflow-hidden border border-border flex flex-col animate-in slide-in-from-bottom-5 duration-300">
                {/* Header */}
                <div className="p-8 border-b border-border flex justify-between items-center bg-muted/20">
                    <div>
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary mb-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(menu.week_start_date), 'dd MMM', { locale: currentLocale })}
                        </div>
                        <h2 className="text-3xl font-black text-foreground uppercase tracking-tighter">
                            {t('nutrition.menus_mod.editor.title')}
                        </h2>
                    </div>
                    <button onClick={onClose} className="p-3 bg-muted hover:bg-muted-foreground/10 rounded-full transition-all">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* Sidebar Tabs */}
                    <div className="w-64 border-r border-border bg-muted/5 p-4 space-y-2 overflow-y-auto">
                        {days.map((day, index) => (
                            <button
                                key={index}
                                onClick={() => setActiveDay(index)}
                                className={`w-full p-4 rounded-2xl text-left transition-all flex items-center justify-between group ${activeDay === index
                                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]'
                                    : 'hover:bg-muted text-muted-foreground'
                                    }`}
                            >
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-black uppercase opacity-60">{index + 1}{t('nutrition.menus_mod.editor.day_n')}</span>
                                    <span className="font-bold capitalize">{mounted ? format(addDays(new Date(menu.week_start_date), index), 'EEEE', { locale: currentLocale }) : ''}</span>
                                </div>
                                <ChevronRight className={`w-4 h-4 transition-transform ${activeDay === index ? 'translate-x-1' : 'opacity-0 group-hover:opacity-100'}`} />
                            </button>
                        ))}
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-8 bg-card relative">
                        {loading ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-card/80 backdrop-blur-sm z-10">
                                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
                            </div>
                        ) : (
                            <div className="space-y-12">
                                <div className="flex items-center gap-4 mb-8">
                                    <div className="w-16 h-16 rounded-3xl bg-primary/10 flex items-center justify-center text-primary">
                                        <Calendar className="w-8 h-8" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black text-foreground capitalize">{mounted ? format(addDays(new Date(menu.week_start_date), activeDay), 'EEEE', { locale: currentLocale }) : ''}</h3>
                                        <p className="text-muted-foreground text-sm">{t('nutrition.menus_mod.subtitle')}</p>
                                    </div>
                                </div>

                                {(['lunch', 'dinner'] as const).map(meal => (
                                    <div key={meal} className="space-y-6">
                                        <div className="flex items-center justify-between border-b border-border pb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-muted rounded-xl">
                                                    <Utensils className="w-5 h-5 text-primary" />
                                                </div>
                                                <h4 className="text-xl font-black uppercase tracking-tight">
                                                    {meal === 'lunch' ? t('nutrition.menus_mod.editor.lunch') : t('nutrition.menus_mod.editor.dinner')}
                                                </h4>
                                            </div>
                                            <button
                                                onClick={() => handleAddOption(activeDay, meal)}
                                                className="flex items-center gap-2 text-xs font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl transition-all"
                                            >
                                                <Plus className="w-4 h-4" />
                                                {t('nutrition.menus_mod.editor.add_option')}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4">
                                            {dailyData[activeDay][meal].length === 0 ? (
                                                <div className="py-8 text-center bg-muted/10 rounded-3xl border border-dashed border-border/50 text-muted-foreground/60 text-sm">
                                                    {t('nutrition.menus_mod.editor.no_dishes')}
                                                </div>
                                            ) : (
                                                dailyData[activeDay][meal].map((option, idx) => (
                                                    <div key={option.id} className="bg-muted/10 p-6 rounded-3xl border border-border group relative flex flex-col gap-4 animate-in fade-in zoom-in-95">
                                                        <div className="flex gap-4">
                                                            <div className="flex-1 space-y-1.5">
                                                                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.menus_mod.editor.dish_name')}</label>
                                                                <input
                                                                    placeholder={t('nutrition.menus_mod.editor.dish_name_placeholder')}
                                                                    className="w-full bg-card border border-border rounded-2xl px-5 py-3 focus:ring-2 focus:ring-primary/20 transition-all font-bold text-lg"
                                                                    value={option.name}
                                                                    onChange={e => handleUpdateOption(activeDay, meal, option.id, 'name', e.target.value)}
                                                                />
                                                            </div>
                                                            <button
                                                                onClick={() => handleRemoveOption(activeDay, meal, option.id)}
                                                                className="self-end p-4 bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-2xl transition-all shadow-sm"
                                                            >
                                                                <Trash2 className="w-5 h-5" />
                                                            </button>
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('nutrition.menus_mod.editor.dish_description')}</label>
                                                            <textarea
                                                                placeholder={t('nutrition.menus_mod.editor.dish_desc_placeholder')}
                                                                rows={2}
                                                                className="w-full bg-card border border-border rounded-2xl px-5 py-3 focus:ring-2 focus:ring-primary/20 transition-all text-sm resize-none"
                                                                value={option.description}
                                                                onChange={e => handleUpdateOption(activeDay, meal, option.id, 'description', e.target.value)}
                                                            />
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-8 border-t border-border bg-muted/10 flex justify-between items-center">
                    <div className="flex items-center gap-2 text-muted-foreground text-xs bg-card px-4 py-2 rounded-full border border-border">
                        <Info className="w-4 h-4 text-primary" />
                        {t('nutrition.menus_mod.editor.info')}
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={onClose}
                            className="bg-card text-foreground px-8 py-4 rounded-2xl font-black uppercase tracking-widest border border-border hover:bg-muted transition-all"
                        >
                            Cerrar
                        </button>
                        <button
                            disabled={saving}
                            onClick={handleSave}
                            className="bg-primary text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-xl shadow-primary/25 flex items-center gap-3 disabled:opacity-50"
                        >
                            <Save className="w-5 h-5" />
                            {saving ? t('common.saving') : t('nutrition.menus_mod.editor.save_all')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
