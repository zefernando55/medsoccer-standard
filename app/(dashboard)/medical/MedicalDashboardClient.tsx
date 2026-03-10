"use client"

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
    Activity,
    Stethoscope,
    Plus,
    FlaskConical,
    TrendingUp,
    Users,
    Calendar,
    ChevronRight,
    Search,
    User,
    ClipboardList,
    FileText,
    Eye,
    Upload,
    Check,
    X,
    Loader2,
    Save,
    Trash2,
    Edit,
    Send,
    Mail,
    Smartphone
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePlan } from '@/hooks/usePlan'
import { Lock } from 'lucide-react'
import AllergiesPortal from '@/components/medical/history/AllergiesPortal'
import MedicationsPortal from '@/components/medical/history/MedicationsPortal'
import SurgeriesPortal from '@/components/medical/history/SurgeriesPortal'
import ChronicConditionsPortal from '@/components/medical/history/ChronicConditionsPortal'
import FamilyHistoryPortal from '@/components/medical/history/FamilyHistoryPortal'
import HabitsPortal from '@/components/medical/history/HabitsPortal'
import AdvancedAnalyticsTable from '@/components/medical/AdvancedAnalyticsTable'
import AnalyticsEvolutionCharts from '@/components/medical/AnalyticsEvolutionCharts'
import InjuryHistoryPortal from '@/components/medical/history/InjuryHistoryPortal'

interface Player {
    id: string
    name: string
    photo_url?: string | null
    medical_questionnaire_url?: string | null
    user_id?: string | null
}

interface Props {
    activeInjuries: number
    injuryIncidence: string
    monthConsultations: number
    grandTotalConsultations: number
    totalDaysOff: number
    players: Player[]
    organizationId: string
    userId: string
}

type TabType = 'antecedents' | 'injuries' | 'consultations' | 'analytics' | 'cpk_control'

export default function MedicalDashboardClient({
    activeInjuries,
    injuryIncidence,
    monthConsultations,
    grandTotalConsultations,
    totalDaysOff,
    players,
    organizationId,
    userId
}: Props) {
    const router = useRouter()
    const supabase = createClient()
    const { t } = useI18n()
    const { hasFeature } = usePlan()

    // State
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(players[0]?.id || null)
    const [activeTab, setActiveTab] = useState<TabType>('antecedents')
    const [searchTerm, setSearchTerm] = useState('')

    // Data states
    const [injuries, setInjuries] = useState<any[]>([])
    const [consultations, setConsultations] = useState<any[]>([])
    const [analytics, setAnalytics] = useState<any[]>([])
    const [cpkData, setCpkData] = useState<any[]>([])
    const [medicalParameters, setMedicalParameters] = useState<any[]>([])
    const [loading, setLoading] = useState(false)

    const [isUploading, setIsUploading] = useState(false)
    const [isSendModalOpen, setIsSendModalOpen] = useState(false)
    const [sendingMethod, setSendingMethod] = useState({ app: true, email: false })
    const [recipientId, setRecipientId] = useState<string | null>(null)
    const [isSending, setIsSending] = useState(false)

    const selectedPlayer = players.find(p => p.id === selectedPlayerId)

    // Fetch data when player or tab changes
    useEffect(() => {
        if (selectedPlayerId) {
            fetchTabData()
        }
    }, [selectedPlayerId, activeTab])

    const fetchTabData = async () => {
        if (!selectedPlayerId) return
        setLoading(true)

        try {
            if (activeTab === 'injuries') {
                const { data } = await supabase
                    .from('injuries')
                    .select('*')
                    .eq('player_id', selectedPlayerId)
                    .order('injury_date', { ascending: false })
                setInjuries(data || [])
            } else if (activeTab === 'consultations') {
                const { data } = await supabase
                    .from('medical_consultations')
                    .select('*')
                    .eq('player_id', selectedPlayerId)
                    .order('consultation_date', { ascending: false })
                setConsultations(data || [])
            } else if (activeTab === 'analytics' || activeTab === 'cpk_control') {
                const category = activeTab === 'analytics' ? 'blood' : 'cpk_control'

                // 1. Fetch records and values for the specific category
                const { data: recordsData } = await supabase
                    .from('medical_analytic_records')
                    .select(`
                        id, 
                        test_date,
                        medical_parameter_values (
                            parameter_id,
                            value
                        )
                    `)
                    .eq('player_id', selectedPlayerId)
                    .eq('category', category)
                    .order('test_date', { ascending: false })

                const transformedData = (recordsData || []).map((r: any) => ({
                    ...r,
                    values: (r.medical_parameter_values || []).reduce((acc: any, v: any) => {
                        acc[v.parameter_id] = v.value
                        return acc
                    }, {})
                }))

                // 2. Fetch parameters for the specific category
                const { data: paramsData } = await supabase
                    .from('medical_parameters')
                    .select('*')
                    .eq('organization_id', organizationId)
                    .eq('category', category)
                    .order('name')

                if (activeTab === 'analytics') {
                    setAnalytics(transformedData)
                    setMedicalParameters(paramsData || [])
                } else {
                    setCpkData(transformedData)
                    setMedicalParameters(paramsData || []) // We can reuse medicalParameters state or create a cpkParameters one. 
                    // Reusing it is fine as they are not shown at the same time.
                }
            }
        } catch (error) {
            console.error('Error fetching tab data:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredPlayers = (players || []).filter(p =>
        (p.name || '').toLowerCase().includes((searchTerm || '').toLowerCase())
    )

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || !selectedPlayerId) return

        setIsUploading(true)
        try {
            const fileExt = file.name.split('.').pop()
            const fileName = `${selectedPlayerId}/questionnaire_${Date.now()}.${fileExt}`
            const filePath = `medical_questionnaires/${fileName}`

            const { error: uploadError } = await supabase.storage
                .from('player-assets')
                .upload(filePath, file)

            if (uploadError) throw uploadError

            const { data: { publicUrl } } = supabase.storage
                .from('player-assets')
                .getPublicUrl(filePath)

            const { error: updateError } = await supabase
                .from('players')
                .update({ medical_questionnaire_url: publicUrl })
                .eq('id', selectedPlayerId)

            if (updateError) throw updateError

            router.refresh()
        } catch (error) {
            console.error('Error uploading questionnaire:', error)
        } finally {
            setIsUploading(false)
        }
    }

    const [selectedDetailItem, setSelectedDetailItem] = useState<any>(null)
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)

    const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false)
    const [analyticsModalCategory, setAnalyticsModalCategory] = useState<'blood' | 'cpk_control'>('blood')
    const [isSubmitting, setIsSubmitting] = useState(false)




    const openDetail = (item: any) => {
        setSelectedDetailItem(item)
        setIsDetailModalOpen(true)
    }

    const handleDeleteConsultation = async (id: string) => {
        if (!confirm(t('medical.alerts.delete_confirm'))) return

        try {
            const { error } = await supabase
                .from('medical_consultations')
                .delete()
                .eq('id', id)

            if (error) throw error

            alert(t('medical.alerts.delete_success'))
            fetchTabData()
            router.refresh()
        } catch (error: any) {
            console.error('Error deleting consultation:', error)
            alert(`${t('common.error')}: ${error.message}`)
        }
    }

    const handleSendQuestionnaire = async () => {
        if (!recipientId) return
        setIsSending(true)
        try {
            const player = players.find(p => p.id === recipientId)
            if (!player) throw new Error(t('medical.alerts.player_not_found'))

            if (sendingMethod.app) {
                if (!player.user_id) {
                    throw new Error(t('medical.alerts.no_mobile_account'))
                }

                // Notificación a la App móvil con el PDF incluido
                await fetch('/api/notifications', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        senderId: userId,
                        recipientId: player.user_id,
                        type: 'message',
                        title: t('medical.alerts.notification_title'),
                        message: t('medical.alerts.notification_message'),
                        actionType: 'medical_questionnaire',
                        // Obtener la URL pública dinámicamente
                        actionId: supabase.storage.from('documents').getPublicUrl('medical_questionnaire_rcd.pdf').data.publicUrl
                    })
                })
            }

            if (sendingMethod.email) {
                // Simulación de envío por email (no configurado)
                console.log('Enviando email a:', player.name)
            }

            alert(t('medical.alerts.send_success'))
            setIsSendModalOpen(false)
        } catch (error: any) {
            console.error('Error sending questionnaire:', error)
            alert(`${t('common.error')}: ${error.message}`)
        } finally {
            setIsSending(false)
        }
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 glass p-8 rounded-[2.5rem] shadow-xl border-white/20 dark:border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none" />

                <div className="relative z-10 w-full">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-xl">
                            <Stethoscope className="text-primary w-6 h-6" />
                        </div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">{t('medical.title')}</h1>
                    </div>
                    <p className="text-muted-foreground text-sm font-medium mt-1 ml-11 opacity-80">
                        {t('medical.subtitle')}
                    </p>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-red-500/10 via-red-500/5 to-transparent rounded-[2.5rem] p-8 border border-red-500/20 shadow-xl shadow-red-500/5 group hover:scale-[1.02] transition-all duration-500">
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-3xl bg-red-500/20 flex items-center justify-center shadow-inner group-hover:rotate-12 transition-transform duration-500">
                            <Activity className="w-8 h-8 text-red-500" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-red-500/60 mb-1">{t('medical.stats.active_injuries')}</p>
                            <div className="flex items-baseline gap-2">
                                <p className="text-4xl font-black text-red-500">{activeInjuries}</p>
                                <p className="text-xs font-bold text-red-500/40">{t('medical.stats.players')}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-blue-500/10 via-blue-500/5 to-transparent rounded-[2.5rem] p-8 border border-blue-500/20 shadow-xl shadow-blue-500/5 group hover:scale-[1.02] transition-all duration-500">
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-3xl bg-blue-500/20 flex items-center justify-center shadow-inner group-hover:-rotate-12 transition-transform duration-500">
                            <Stethoscope className="w-8 h-8 text-blue-500" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500/60 mb-1">{t('medical.stats.monthly_consultations')}</p>
                            <div className="flex items-baseline justify-between w-full">
                                <div className="flex items-baseline gap-2">
                                    <p className="text-4xl font-black text-blue-500">{monthConsultations}</p>
                                    <p className="text-xs font-bold text-blue-500/40">{t('medical.stats.visits')}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[9px] font-black text-blue-500/30 uppercase tracking-tighter">{t('medical.stats.accumulated_total')}</p>
                                    <p className="text-sm font-black text-blue-500/60 leading-none">{grandTotalConsultations}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Action Buttons Quick Control */}
            <div className="flex flex-wrap gap-4">
                <button
                    onClick={() => router.push('/injuries/new')}
                    className="px-6 h-14 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-red-500/20 flex items-center gap-3"
                >
                    <Plus className="w-4 h-4" /> {t('medical.actions.new_injury')}
                </button>
                <button
                    onClick={() => router.push('/consultations/new')}
                    className="px-6 h-14 bg-blue-500 hover:bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-blue-500/20 flex items-center gap-3"
                >
                    <Stethoscope className="w-4 h-4" /> {t('medical.actions.new_consultation')}
                </button>
                <button
                    onClick={() => {
                        setAnalyticsModalCategory('blood')
                        setIsAnalyticsModalOpen(true)
                    }}
                    className="px-6 h-14 bg-purple-500 hover:bg-purple-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-purple-500/20 flex items-center gap-3"
                >
                    <FlaskConical className="w-4 h-4" /> {t('medical.actions.analytics')}
                </button>
                <button
                    onClick={() => {
                        setAnalyticsModalCategory('cpk_control')
                        setIsAnalyticsModalOpen(true)
                    }}
                    className="px-6 h-14 bg-orange-500 hover:bg-orange-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-orange-500/20 flex items-center gap-3"
                >
                    <TrendingUp className="w-4 h-4" /> {t('medical.actions.cpk_control')}
                </button>
            </div>

            {/* PLAYER SELECTION FILTER */}
            <div className="bg-card/50 backdrop-blur-xl border border-border rounded-[2.5rem] p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 relative">
                    <div>
                        <h2 className="text-lg font-black text-foreground flex items-center gap-2">
                            <Users className="w-4 h-4 text-primary" />
                            {t('medical.player_selection.title')}
                        </h2>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{t('medical.player_selection.subtitle')}</p>
                    </div>
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                        <input
                            placeholder={t('medical.player_selection.search_placeholder')}
                            className="h-10 w-full md:w-56 bg-muted/50 border border-border rounded-xl pl-10 pr-4 text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x">
                    {(filteredPlayers || []).map((player) => (
                        <button
                            key={player.id}
                            onClick={() => setSelectedPlayerId(player.id)}
                            className={`flex flex-col items-center gap-2 min-w-[80px] snap-start group transition-all duration-300 ${selectedPlayerId === player.id ? 'scale-105' : 'opacity-60 hover:opacity-100'}`}
                        >
                            <div className={`w-14 h-14 rounded-full p-0.5 border-2 transition-all duration-500 ${selectedPlayerId === player.id ? 'border-primary shadow-lg shadow-primary/20 bg-primary/10' : 'border-transparent'}`}>
                                <div className="w-full h-full rounded-full overflow-hidden relative border border-white bg-muted">
                                    {player.photo_url ? (
                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <User className="w-6 h-6 text-muted-foreground" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <span className={`text-[9px] font-black text-center whitespace-nowrap px-2.5 py-0.5 rounded-full transition-all ${selectedPlayerId === player.id ? 'bg-primary text-white shadow-md' : 'text-muted-foreground'}`}>
                                {(player.name || t('medical.player_selection.default_name')).split(' ')[0]}
                            </span>
                        </button>
                    ))}
                    {filteredPlayers.length === 0 && (
                        <div className="py-4 text-muted-foreground text-[10px] font-medium italic">{t('medical.player_selection.no_players')}</div>
                    )}
                </div>
            </div>

            {/* CATEGORY FILTER TABS */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                    { id: 'antecedents', label: t('medical.tabs.antecedents'), icon: ClipboardList, activeColor: 'bg-emerald-500', textColor: 'text-emerald-500', feature: null },
                    { id: 'injuries', label: t('medical.tabs.injuries'), icon: Activity, activeColor: 'bg-red-500', textColor: 'text-red-500', feature: null },
                    { id: 'consultations', label: t('medical.tabs.consultations'), icon: Stethoscope, activeColor: 'bg-blue-500', textColor: 'text-blue-500', feature: null },
                    { id: 'analytics', label: t('medical.tabs.analytics'), icon: FlaskConical, activeColor: 'bg-purple-500', textColor: 'text-purple-500', feature: 'medical_analytics' },
                    { id: 'cpk_control', label: t('medical.tabs.cpk_control'), icon: TrendingUp, activeColor: 'bg-orange-500', textColor: 'text-orange-500', feature: 'cpk' }
                ].map((tab) => {
                    const isLocked = tab.feature !== null && !hasFeature(tab.feature as any)
                    return (
                        <button
                            key={tab.id}
                            disabled={isLocked}
                            onClick={() => !isLocked && setActiveTab(tab.id as TabType)}
                            title={isLocked ? t('plans.feature_locked').replace('{plan}', 'Avanzado') : undefined}
                            className={`p-4 rounded-[1.5rem] border transition-all duration-300 flex flex-col items-center gap-2 group relative ${isLocked
                                ? 'bg-card/30 border-border opacity-40 cursor-not-allowed'
                                : activeTab === tab.id
                                    ? 'bg-white border-primary shadow-lg -translate-y-1'
                                    : 'bg-card/50 border-border opacity-70 hover:opacity-100 hover:bg-white'
                                }`}
                        >
                            {isLocked && (
                                <Lock className="absolute top-2 right-2 w-3 h-3 text-muted-foreground" />
                            )}
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${activeTab === tab.id
                                ? `${tab.activeColor} text-white`
                                : 'bg-muted text-muted-foreground group-hover:scale-110'}`}>
                                <tab.icon className="w-5 h-5" />
                            </div>
                            <span className={`text-[10px] font-black uppercase tracking-wider transition-all ${activeTab === tab.id ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {tab.label}
                            </span>
                            {activeTab === tab.id && (
                                <div className={`w-6 h-0.5 ${tab.activeColor} rounded-full animate-in zoom-in duration-300`} />
                            )}
                        </button>
                    )
                })}

            </div>

            {/* TAB CONTENT */}
            <div className="bg-card/50 backdrop-blur-xl border border-border rounded-[3rem] p-10 shadow-2xl min-h-[400px]">
                {!selectedPlayerId ? (
                    <div className="flex flex-col items-center justify-center h-full text-center py-20">
                        <Users className="w-16 h-16 text-muted-foreground/20 mb-4" />
                        <h3 className="text-xl font-black text-muted-foreground/40">{t('medical.empty_states.select_player')}</h3>
                    </div>
                ) : (
                    <div className="space-y-12">
                        {/* Tab header */}
                        <div className="flex items-center justify-between border-b border-border pb-8">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-muted shadow-lg shadow-black/5 border-2 border-white">
                                    {selectedPlayer?.photo_url ? (
                                        <img src={selectedPlayer.photo_url} alt={selectedPlayer.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center font-black text-xl text-muted-foreground">
                                            {selectedPlayer?.name.charAt(0)}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-premium-gradient">{selectedPlayer?.name}</h3>
                                    <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] bg-muted px-3 py-1 rounded-full inline-block mt-1">
                                        {t('medical.expedient')}: {t(`medical.tabs.${activeTab}`)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* ANTECEDENTES TAB */}
                        {activeTab === 'antecedents' && (
                            <div className="space-y-10">
                                {/* MEDICAL PORTALS */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                    <div className="space-y-10">
                                        <AllergiesPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                        <MedicationsPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                        <ChronicConditionsPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                    </div>
                                    <div className="space-y-10">
                                        <SurgeriesPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                        <FamilyHistoryPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                        <HabitsPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                    </div>
                                </div>

                                {/* INJURY HISTORY PORTAL (New Section) */}
                                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                                    <InjuryHistoryPortal playerId={selectedPlayerId} organizationId={organizationId} />
                                </div>

                                {/* QUESTIONNAIRE PORTAL (Moved to bottom) */}
                                <div className="bg-gradient-to-br from-primary/5 via-primary/[0.02] to-transparent p-8 rounded-[2rem] border border-primary/10 relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
                                        <FileText className="w-32 h-32 text-primary rotate-12" />
                                    </div>

                                    <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-white shadow-lg flex items-center justify-center">
                                                <FileText className="w-6 h-6 text-primary" />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-sm uppercase tracking-wider text-foreground">{t('medical.questionnaire.title')}</h4>
                                                <p className="text-[10px] text-muted-foreground font-medium">{t('medical.questionnaire.subtitle')}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {selectedPlayer?.medical_questionnaire_url && (
                                                <a
                                                    href={selectedPlayer.medical_questionnaire_url}
                                                    target="_blank"
                                                    className="flex items-center gap-2 px-6 h-12 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/20"
                                                >
                                                    <Eye className="w-4 h-4" /> {t('medical.questionnaire.preview')}
                                                </a>
                                            )}
                                            <button
                                                onClick={() => {
                                                    setRecipientId(selectedPlayerId)
                                                    setIsSendModalOpen(true)
                                                }}
                                                className="flex items-center gap-2 px-6 h-12 bg-primary hover:bg-primary/90 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-primary/20"
                                            >
                                                <Send className="w-4 h-4" /> {t('medical.questionnaire.send_to_player')}
                                            </button>
                                            <label className="flex items-center gap-2 px-6 h-12 bg-white hover:bg-slate-50 text-foreground border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-sm cursor-pointer">
                                                {isUploading ? <Loader2 className="w-4 h-4 animate-spin text-primary" /> : <Upload className="w-4 h-4 text-primary" />}
                                                {selectedPlayer?.medical_questionnaire_url ? t('medical.questionnaire.update') : t('medical.questionnaire.upload_pdf')}
                                                <input type="file" accept=".pdf" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
                                            </label>
                                        </div>
                                    </div>
                                    {!selectedPlayer?.medical_questionnaire_url && (
                                        <div className="mt-8 p-10 border-2 border-dashed border-slate-200 rounded-[2rem] text-center bg-white/50">
                                            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                                            <p className="text-xs text-muted-foreground font-medium italic">{t('medical.questionnaire.pending')}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* LIST TAB (Lesiones, Consultas, Analíticas, CPK) */}
                        {activeTab !== 'antecedents' && (
                            <div className="space-y-4">
                                {loading ? (
                                    <div className="py-20 flex flex-col items-center justify-center gap-4">
                                        <div className="w-16 h-16 rounded-full border-4 border-primary/10 border-t-primary animate-spin" />
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">{t('medical.syncing')}</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4">
                                        {activeTab === 'injuries' && injuries.length === 0 && <div className="text-center py-20 bg-muted/30 rounded-[2rem] border-2 border-dashed border-border"><p className="text-sm text-muted-foreground font-medium italic">{t('medical.empty_states.injuries')}</p></div>}
                                        {activeTab === 'consultations' && consultations.length === 0 && <div className="text-center py-20 bg-muted/30 rounded-[2rem] border-2 border-dashed border-border"><p className="text-sm text-muted-foreground font-medium italic">{t('medical.empty_states.consultations')}</p></div>}
                                        {activeTab === 'analytics' && analytics.length === 0 && <div className="text-center py-20 bg-muted/30 rounded-[2rem] border-2 border-dashed border-border"><p className="text-sm text-muted-foreground font-medium italic">{t('medical.empty_states.analytics')}</p></div>}
                                        {activeTab === 'cpk_control' && cpkData.length === 0 && <div className="text-center py-20 bg-muted/30 rounded-[2rem] border-2 border-dashed border-border"><p className="text-sm text-muted-foreground font-medium italic">{t('medical.empty_states.cpk')}</p></div>}

                                        {activeTab === 'analytics' && (
                                            <div className="mb-10 animate-in fade-in slide-in-from-top-4 duration-700">
                                                <AnalyticsEvolutionCharts
                                                    records={analytics}
                                                    parameters={medicalParameters}
                                                    playerName={selectedPlayer?.name}
                                                />
                                            </div>
                                        )}

                                        {activeTab === 'cpk_control' && (
                                            <div className="mb-10 animate-in fade-in slide-in-from-top-4 duration-700">
                                                <AnalyticsEvolutionCharts
                                                    records={cpkData}
                                                    parameters={medicalParameters}
                                                    playerName={selectedPlayer?.name}
                                                />
                                            </div>
                                        )}

                                        {/* List mapping */}
                                        {(activeTab === 'injuries' ? injuries :
                                            activeTab === 'consultations' ? consultations :
                                                activeTab === 'analytics' ? analytics :
                                                    activeTab === 'cpk_control' ? cpkData : []).map((item, idx) => (
                                                        <div key={item.id} className="group flex items-center justify-between bg-white hover:bg-slate-50 border border-slate-100 p-8 rounded-[2.5rem] transition-all duration-500 hover:shadow-2xl hover:shadow-slate-200/50 hover:-translate-y-1">
                                                            <div className="flex items-center gap-8">
                                                                <div className="w-16 h-16 rounded-3xl bg-slate-50 flex flex-col items-center justify-center border border-slate-100 group-hover:bg-primary/5 group-hover:border-primary/20 transition-all duration-500">
                                                                    <span className="text-[10px] font-black text-slate-400 group-hover:text-primary transition-colors">
                                                                        {new Date(item.test_date || item.consultation_date || item.injury_date).toLocaleDateString(t('common.locale_date'), { month: 'short' }).toUpperCase()}
                                                                    </span>
                                                                    <span className="text-2xl font-black text-foreground leading-none">
                                                                        {new Date(item.test_date || item.consultation_date || item.injury_date).getDate()}
                                                                    </span>
                                                                </div>
                                                                <div>
                                                                    <div className="flex items-center gap-3 mb-1">
                                                                        <h4 className="font-black text-lg text-foreground">
                                                                            {activeTab === 'injuries' ? (item.diagnosis || t('injuries.form.default_diagnosis')) :
                                                                                activeTab === 'consultations' ? (item.reason || t('medical.modal.consultation_registry')) :
                                                                                    activeTab === 'analytics' ? t('medical.tabs.analytics') :
                                                                                        (() => {
                                                                                            // Find CPK parameter value
                                                                                            const cpkParamId = medicalParameters.find(p => p.name.toUpperCase() === 'CPK')?.id
                                                                                            const val = cpkParamId ? item.values[cpkParamId] : null
                                                                                            return `${t('medical.actions.cpk_control')}: ${val ?? '-'} U/L`
                                                                                        })()
                                                                            }
                                                                        </h4>
                                                                        {activeTab === 'injuries' ? (
                                                                            <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest ${item.competitive_discharge_date ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>
                                                                                {item.competitive_discharge_date ? t('injuries.recovered') : t('common.active')}
                                                                            </span>
                                                                        ) : item.status ? (
                                                                            <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest ${item.status === 'activo' || item.status === 'completed' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600'}`}>
                                                                                {item.status}
                                                                            </span>
                                                                        ) : null}
                                                                    </div>
                                                                    <div className="flex items-center gap-4 text-xs font-bold text-muted-foreground flex-wrap">
                                                                        <span className="flex items-center gap-1.5">
                                                                            <Calendar className="w-3.5 h-3.5" />
                                                                            {new Date(item.test_date || item.consultation_date || item.injury_date).toLocaleDateString(t('common.locale_date'), { year: 'numeric', month: 'long', day: 'numeric' })}
                                                                        </span>
                                                                        <div className="w-1 h-1 rounded-full bg-slate-300" />
                                                                        <span className="flex items-center gap-1.5">
                                                                            <User className="w-3.5 h-3.5" />
                                                                            ID: {item.id.substring(0, 8)}
                                                                        </span>
                                                                        {activeTab === 'injuries' && (
                                                                            <>
                                                                                <div className="w-1 h-1 rounded-full bg-slate-300" />
                                                                                <span className="flex items-center gap-1.5">
                                                                                    <Activity className="w-3.5 h-3.5" />
                                                                                    {Math.floor(((item.competitive_discharge_date ? new Date(item.competitive_discharge_date) : new Date()).getTime() - new Date(item.injury_date).getTime()) / (1000 * 60 * 60 * 24))} {t('injuries.days')}
                                                                                </span>
                                                                                {item.competitive_discharge_date && (
                                                                                    <>
                                                                                        <div className="w-1 h-1 rounded-full bg-slate-300" />
                                                                                        <span className="flex items-center gap-1.5 text-emerald-600">
                                                                                            <Check className="w-3.5 h-3.5" />
                                                                                            {new Date(item.competitive_discharge_date).toLocaleDateString(t('common.locale_date'), { year: 'numeric', month: 'short', day: 'numeric' })}
                                                                                        </span>
                                                                                    </>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="flex gap-2">
                                                                {activeTab === 'consultations' && (
                                                                    <>
                                                                        <button
                                                                            onClick={() => router.push(`/consultations/new?edit=${item.id}`)}
                                                                            className="h-14 w-14 rounded-2xl bg-white text-blue-500 hover:bg-blue-50 border border-blue-100 transition-all duration-500 flex items-center justify-center shadow-sm"
                                                                            title={t('common.edit')}
                                                                        >
                                                                            <Edit className="w-5 h-5" />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDeleteConsultation(item.id)}
                                                                            className="h-14 w-14 rounded-2xl bg-white text-red-500 hover:bg-red-50 border border-red-100 transition-all duration-500 flex items-center justify-center shadow-sm"
                                                                            title={t('common.delete')}
                                                                        >
                                                                            <Trash2 className="w-5 h-5" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                                <button
                                                                    onClick={() => openDetail(item)}
                                                                    className="h-14 w-14 rounded-2xl bg-slate-50 text-slate-400 hover:bg-primary hover:text-white transition-all duration-500 flex items-center justify-center group-hover:scale-110 shadow-sm"
                                                                >
                                                                    <ChevronRight className="w-6 h-6" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* DETAIL MODAL */}
            {isDetailModalOpen && selectedDetailItem && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setIsDetailModalOpen(false)} />
                    <div className={cn(
                        "relative w-full bg-white rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in slide-in-from-bottom-8 duration-500 max-h-[90vh] flex flex-col",
                        activeTab === 'analytics' ? "max-w-[95vw]" : "max-w-4xl"
                    )}>
                        {/* Modal Header */}
                        <div className={`p-8 bg-gradient-to-br transition-all ${activeTab === 'injuries' ? 'from-red-500 to-red-600' :
                            activeTab === 'consultations' ? 'from-blue-500 to-blue-600' :
                                activeTab === 'analytics' ? 'from-purple-500 to-purple-600' :
                                    'from-orange-500 to-orange-600'
                            } text-white relative flex-shrink-0`}>
                            <button
                                onClick={() => setIsDetailModalOpen(false)}
                                className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all"
                            >
                                <X className="w-5 h-5" />
                            </button>
                            <div className="flex items-center gap-6">
                                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
                                    {activeTab === 'injuries' ? <Activity className="w-8 h-8" /> :
                                        activeTab === 'consultations' ? <Stethoscope className="w-8 h-8" /> :
                                            activeTab === 'analytics' ? <FlaskConical className="w-8 h-8" /> :
                                                <TrendingUp className="w-8 h-8" />}
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-1">{t('medical.modal.detailed_report')}</p>
                                    <h2 className="text-2xl font-black">
                                        {activeTab === 'injuries' ? t('medical.modal.injury_report') :
                                            activeTab === 'consultations' ? t('medical.modal.consultation_registry') :
                                                activeTab === 'analytics' ? t('medical.modal.biochemical_analytics') :
                                                    t('medical.modal.muscle_damage_control')}
                                    </h2>
                                </div>
                            </div>
                        </div>

                        {/* Modal Body - Scrollable */}
                        <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar">
                            {activeTab === 'analytics' || activeTab === 'cpk_control' ? (
                                <AdvancedAnalyticsTable
                                    players={players}
                                    readOnly={true}
                                    category={activeTab === 'analytics' ? 'blood' : 'cpk_control'}
                                    initialRecordId={selectedDetailItem.id}
                                    onClose={() => {
                                        setIsDetailModalOpen(false)
                                        fetchTabData()
                                    }}
                                />
                            ) : (
                                <>
                                    {/* Existing detail view for other tabs */}
                                    <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-2xl border border-border">
                                        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow-sm">
                                            {selectedPlayer?.photo_url ? (
                                                <img src={selectedPlayer.photo_url} alt={selectedPlayer.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-500 font-bold text-xs">{selectedPlayer?.name.charAt(0)}</div>
                                            )}
                                        </div>
                                        <div>
                                            <h4 className="font-black text-slate-800 text-sm uppercase tracking-tight">{selectedPlayer?.name}</h4>
                                            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">{t('medical.modal.player_file')}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1 flex items-center gap-2">
                                                <Calendar className="w-3 h-3" /> {t('medical.modal.registration_date')}
                                            </p>
                                            <div className="h-14 bg-slate-50 border border-slate-100 rounded-2xl flex items-center px-5 font-bold text-slate-700">
                                                {new Date(selectedDetailItem.test_date || selectedDetailItem.consultation_date || selectedDetailItem.injury_date).toLocaleDateString(t('common.locale_date'), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1 flex items-center gap-2">
                                                <Activity className="w-3 h-3" /> {t('medical.modal.severity_status')}
                                            </p>
                                            <div className="h-14 bg-slate-50 border border-slate-100 rounded-2xl flex items-center px-5 font-bold text-slate-700 uppercase tracking-tight text-sm">
                                                {activeTab === 'injuries' ? (
                                                    selectedDetailItem.competitive_discharge_date ? t('injuries.recovered') : t('common.active')
                                                ) : (
                                                    selectedDetailItem.severity || selectedDetailItem.status || t('common.pending')
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1">
                                            {activeTab === 'injuries' ? t('medical.modal.clinical_diagnosis') :
                                                activeTab === 'consultations' ? t('medical.modal.main_reason') :
                                                    t('medical.modal.notes')}
                                        </p>
                                        <div className="p-8 bg-blue-50/30 border border-blue-100 rounded-[2.5rem] font-black text-2xl text-slate-800 leading-tight">
                                            {selectedDetailItem.diagnosis || selectedDetailItem.reason || selectedDetailItem.notes || t('medical.modal.not_specified')}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-between items-center flex-shrink-0">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Medsoccer Pro • ID: {selectedDetailItem.id.substring(0, 12)}</p>
                            <button
                                onClick={() => setIsDetailModalOpen(false)}
                                className="px-12 h-12 bg-slate-800 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl shadow-slate-200"
                            >
                                {t('medical.modal.close')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Analytics Creation Modal */}
            {isAnalyticsModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setIsAnalyticsModalOpen(false)} />
                    <div className="relative w-full max-w-[95vw] bg-[#F8FAFC] rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in slide-in-from-bottom-8 duration-500 max-h-[95vh] flex flex-col">
                        <div className={cn(
                            "p-8 bg-gradient-to-br flex-shrink-0 flex justify-between items-center transition-all duration-500 text-white",
                            analyticsModalCategory === 'blood' ? "from-purple-600 to-purple-800" : "from-orange-500 to-orange-700"
                        )}>
                            <div>
                                <h2 className="text-3xl font-black uppercase tracking-tight">
                                    {analyticsModalCategory === 'blood' ? t('medical.tabs.analytics') : t('medical.actions.cpk_control')}
                                </h2>
                                <p className="text-white/60 font-bold uppercase tracking-widest text-[10px] mt-1">
                                    {analyticsModalCategory === 'blood' ? t('medical.modal.biochemical_analytics') : t('medical.modal.muscle_damage_control')}
                                </p>
                            </div>
                            <button
                                onClick={() => setIsAnalyticsModalOpen(false)}
                                className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-auto p-8">
                            <AdvancedAnalyticsTable
                                players={players}
                                category={analyticsModalCategory}
                                onClose={() => {
                                    setIsAnalyticsModalOpen(false)
                                    fetchTabData()
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* SEND QUESTIONNAIRE MODAL */}
            {isSendModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setIsSendModalOpen(false)}>
                    <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 bg-primary text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-3 bg-white/20 rounded-2xl">
                                    <Send className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60 mb-0.5 text-left">{t('common.actions')}</p>
                                    <h3 className="text-xl font-black tracking-tight">{t('medical.questionnaire.title')}</h3>
                                </div>
                            </div>
                            <button onClick={() => setIsSendModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8 text-left">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest ml-1 text-left">{t('common.player')}</label>
                                    <select
                                        className="w-full bg-slate-50 border border-slate-100 p-5 rounded-3xl outline-none focus:ring-4 focus:ring-primary/10 transition-all appearance-none cursor-pointer font-bold text-sm"
                                        value={recipientId || ''}
                                        onChange={(e) => setRecipientId(e.target.value)}
                                    >
                                        {players.map(p => (
                                            <option key={p.id} value={p.id}>{p.name} {p.user_id ? '✓' : ''}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest ml-1 text-left">{t('medical.questionnaire.sending_method')}</label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <button
                                            onClick={() => setSendingMethod(prev => ({ ...prev, app: !prev.app }))}
                                            className={cn(
                                                "p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 group",
                                                sendingMethod.app
                                                    ? "bg-primary/5 border-primary text-primary shadow-lg shadow-primary/10"
                                                    : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"
                                            )}
                                        >
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                                sendingMethod.app ? "bg-primary text-white" : "bg-slate-100 text-slate-400 group-hover:bg-slate-200"
                                            )}>
                                                <Smartphone className="w-5 h-5" />
                                            </div>
                                            <span className="text-[10px] font-black uppercase tracking-widest">{t('medical.questionnaire.app_mobile')}</span>
                                        </button>

                                        <button
                                            onClick={() => setSendingMethod(prev => ({ ...prev, email: !prev.email }))}
                                            className={cn(
                                                "p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 group",
                                                sendingMethod.email
                                                    ? "bg-primary/5 border-primary text-primary shadow-lg shadow-primary/10"
                                                    : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"
                                            )}
                                        >
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                                sendingMethod.email ? "bg-primary text-white" : "bg-slate-100 text-slate-400 group-hover:bg-slate-200"
                                            )}>
                                                <Mail className="w-5 h-5" />
                                            </div>
                                            <span className="text-[10px] font-black uppercase tracking-widest">{t('medical.questionnaire.email')}</span>
                                        </button>
                                    </div>
                                    <p className="mt-4 text-[9px] text-slate-400 font-medium italic text-center text-balance leading-relaxed">
                                        * El envío incluirá el PDF oficial del Cuestionario Médico RCD.
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={handleSendQuestionnaire}
                                disabled={isSending || (!sendingMethod.app && !sendingMethod.email)}
                                className="w-full bg-primary text-white py-5 rounded-[2rem] text-lg font-black shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-3"
                            >
                                {isSending ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        <span>{t('common.saving')}</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-5 h-5" />
                                        <span>{t('common.confirm_save_all')}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
