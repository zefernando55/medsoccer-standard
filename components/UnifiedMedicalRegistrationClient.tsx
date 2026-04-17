'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
    Activity,
    Stethoscope,
    FlaskConical,
    TrendingUp,
    User,
    ChevronLeft,
    CheckCircle2,
    Save,
    AlertCircle,
    Calendar,
    ArrowRight
} from 'lucide-react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'
import MedicalConsultationForm from '@/components/MedicalConsultationForm'
import NewInjuryClient from '@/components/NewInjuryClient'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import { createClient } from '@/lib/supabase/client'

interface Player {
    id: string
    name: string
    number: number | null
    photo_url: string | null
    status: string
}

interface UnifiedMedicalRegistrationClientProps {
    players: Player[]
}

export default function UnifiedMedicalRegistrationClient({ players }: UnifiedMedicalRegistrationClientProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const { t } = useI18n()
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()
    const supabase = createClient()

    const [activeType, setActiveType] = useState<string | null>(searchParams.get('type') || null)
    const [selectedPlayerId, setSelectedPlayerId] = useState<string>(searchParams.get('playerId') || '')
    const [isLoading, setIsLoading] = useState(false)

    // Form states for Analytics and CPK
    const [analyticsData, setAnalyticsData] = useState({
        test_date: new Date().toISOString().split('T')[0],
        hemoglobin: '',
        hematocrit: '',
        glucose: '',
        creatinine: '',
        sodium: '',
        potassium: '',
        iron: '',
        ferritin: '',
        vitamin_d: '',
        cpk: '',
        notes: ''
    })

    const [cpkData, setCpkData] = useState({
        test_date: new Date().toISOString().split('T')[0],
        cpk_value: '',
        notes: ''
    })

    const handleSaveAnalytics = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedPlayerId || !organizationId) return

        setIsLoading(true)
        try {
            const { error } = await supabase.from('blood_analytics').insert([{
                player_id: selectedPlayerId,
                organization_id: organizationId,
                test_date: analyticsData.test_date,
                hemoglobin: analyticsData.hemoglobin ? parseFloat(analyticsData.hemoglobin) : null,
                hematocrit: analyticsData.hematocrit ? parseFloat(analyticsData.hematocrit) : null,
                glucose: analyticsData.glucose ? parseFloat(analyticsData.glucose) : null,
                creatinine: analyticsData.creatinine ? parseFloat(analyticsData.creatinine) : null,
                sodium: analyticsData.sodium ? parseFloat(analyticsData.sodium) : null,
                potassium: analyticsData.potassium ? parseFloat(analyticsData.potassium) : null,
                iron: analyticsData.iron ? parseFloat(analyticsData.iron) : null,
                ferritin: analyticsData.ferritin ? parseFloat(analyticsData.ferritin) : null,
                vitamin_d: analyticsData.vitamin_d ? parseFloat(analyticsData.vitamin_d) : null,
                cpk: analyticsData.cpk ? parseFloat(analyticsData.cpk) : null,
                notes: analyticsData.notes,
                team_id: selectedTeamId || null
            }])

            if (error) throw error
            router.push(`/players/${selectedPlayerId}?tab=analytics`)
            router.refresh()
            alert(t('medical.unified_registration.save_success'))
        } catch (error) {
            console.error(error)
            alert(`${t('medical.unified_registration.save_error')}: ${error instanceof Error ? error.message : ''}`)
        } finally {
            setIsLoading(false)
        }
    }

    const handleSaveCPK = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedPlayerId || !organizationId) return

        setIsLoading(true)
        try {
            const { error } = await supabase.from('cpk_controls').insert([{
                player_id: selectedPlayerId,
                organization_id: organizationId,
                test_date: cpkData.test_date,
                cpk_value: parseFloat(cpkData.cpk_value),
                notes: cpkData.notes,
                team_id: selectedTeamId || null
            }])

            if (error) throw error
            router.push(`/players/${selectedPlayerId}?tab=cpk`)
            router.refresh()
            alert(t('medical.unified_registration.save_success'))
        } catch (error) {
            console.error(error)
            alert(`${t('medical.unified_registration.save_error')}: ${error instanceof Error ? error.message : ''}`)
        } finally {
            setIsLoading(false)
        }
    }

    const renderTypeSelector = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in py-10">
            {[
                { id: 'lesion', label: t('medical.unified_registration.types.injury.label'), icon: Activity, description: t('medical.unified_registration.types.injury.description'), color: 'bg-rose-500', hover: 'hover:bg-rose-600' },
                { id: 'consulta', label: t('medical.unified_registration.types.consultation.label'), icon: Stethoscope, description: t('medical.unified_registration.types.consultation.description'), color: 'bg-blue-600', hover: 'hover:bg-blue-700' },
                { id: 'analitica', label: t('medical.unified_registration.types.analytics.label'), icon: FlaskConical, description: t('medical.unified_registration.types.analytics.description'), color: 'bg-purple-600', hover: 'hover:bg-purple-700' },
                { id: 'cpk', label: t('medical.unified_registration.types.cpk.label'), icon: TrendingUp, description: t('medical.unified_registration.types.cpk.description'), color: 'bg-orange-500', hover: 'hover:bg-orange-600' },
            ].map(type => (
                <button
                    key={type.id}
                    onClick={() => setActiveType(type.id)}
                    className="p-8 bg-white border border-border rounded-[2.5rem] shadow-sm hover:shadow-xl transition-all group text-left flex flex-col items-start gap-4 hover:-translate-y-1"
                >
                    <div className={`w-14 h-14 rounded-2xl ${type.color} text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                        <type.icon className="w-8 h-8" />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-1">{type.label}</h3>
                        <p className="text-sm font-medium text-slate-500 leading-relaxed">{type.description}</p>
                    </div>
                    <div className="mt-auto pt-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                        {t('medical.unified_registration.begin_record')} <ArrowRight className="w-3 h-3" />
                    </div>
                </button>
            ))}
        </div>
    )

    const renderPlayerAndDate = (title: string, onBack: () => void) => (
        <div className="space-y-6">
            <div className="flex items-center justify-between mb-8">
                <button onClick={onBack} className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:text-slate-600 transition-colors">
                    <ChevronLeft className="w-4 h-4" /> {t('medical.unified_registration.back_to_selection')}
                </button>
                <div className="px-4 py-1.5 bg-muted rounded-full text-[10px] font-black uppercase tracking-widest text-muted-foreground">{title}</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.unified_registration.player_label')}</label>
                    <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <select
                            value={selectedPlayerId}
                            onChange={(e) => setSelectedPlayerId(e.target.value)}
                            className="w-full h-14 bg-white border border-border rounded-2xl pl-12 pr-4 font-bold shadow-sm focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                        >
                            <option value="">{t('medical.unified_registration.player_placeholder')}</option>
                            {players.map(p => (
                                <option key={p.id} value={p.id}>{p.name} {p.number ? `(#${p.number})` : ''}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.unified_registration.date_label')}</label>
                    <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <input
                            type="date"
                            value={activeType === 'analitica' ? analyticsData.test_date : cpkData.test_date}
                            onChange={(e) => {
                                if (activeType === 'analitica') setAnalyticsData(prev => ({ ...prev, test_date: e.target.value }))
                                else setCpkData(prev => ({ ...prev, test_date: e.target.value }))
                            }}
                            className="w-full h-14 bg-white border border-border rounded-2xl pl-12 pr-4 font-bold shadow-sm focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                        />
                    </div>
                </div>
            </div>
        </div>
    )

    return (
        <div className="max-w-6xl mx-auto py-12 px-4">
            <div className="mb-12">
                <h1 className="text-4xl md:text-5xl font-black text-slate-800 tracking-tighter uppercase mb-4">{t('medical.unified_registration.title')}</h1>
                <p className="text-slate-500 font-medium text-lg">{t('medical.unified_registration.subtitle')}</p>
            </div>

            {!activeType ? renderTypeSelector() : (
                <div className="animate-slide-up">
                    {activeType === 'lesion' && (
                        <div className="-mt-12">
                            <NewInjuryClient players={players} />
                        </div>
                    )}

                    {activeType === 'consulta' && (
                        <div className="max-w-4xl mx-auto">
                            <button onClick={() => setActiveType(null)} className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:text-slate-600 transition-colors mb-8">
                                <ChevronLeft className="w-4 h-4" /> {t('medical.unified_registration.back_to_selection')}
                            </button>
                            <MedicalConsultationForm players={players} />
                        </div>
                    )}

                    {activeType === 'analitica' && (
                        <div className="max-w-4xl mx-auto">
                            {renderPlayerAndDate(t('medical.unified_registration.analytics.title'), () => setActiveType(null))}

                            <form onSubmit={handleSaveAnalytics} className="bg-white border-2 border-border p-8 rounded-[2.5rem] shadow-xl space-y-8">
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                                    {[
                                        { key: 'hemoglobin', label: t('medical.unified_registration.analytics.fields.hemoglobin'), placeholder: '14.5' },
                                        { key: 'hematocrit', label: t('medical.unified_registration.analytics.fields.hematocrit'), placeholder: '42.5' },
                                        { key: 'glucose', label: t('medical.unified_registration.analytics.fields.glucose'), placeholder: '90' },
                                        { key: 'creatinine', label: t('medical.unified_registration.analytics.fields.creatinine'), placeholder: '0.9' },
                                        { key: 'sodium', label: t('medical.unified_registration.analytics.fields.sodium'), placeholder: '140' },
                                        { key: 'potassium', label: t('medical.unified_registration.analytics.fields.potassium'), placeholder: '4.2' },
                                        { key: 'iron', label: t('medical.unified_registration.analytics.fields.iron'), placeholder: '85' },
                                        { key: 'ferritin', label: t('medical.unified_registration.analytics.fields.ferritin'), placeholder: '150' },
                                        { key: 'vitamin_d', label: t('medical.unified_registration.analytics.fields.vitamin_d'), placeholder: '35' },
                                        { key: 'cpk', label: t('medical.unified_registration.analytics.fields.cpk'), placeholder: '180' },
                                    ].map(field => (
                                        <div key={field.key} className="space-y-1.5 focus-within:scale-105 transition-transform">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{field.label}</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                placeholder={field.placeholder}
                                                className="w-full h-12 bg-slate-50 border border-slate-100 rounded-xl px-4 text-sm font-bold focus:bg-white focus:ring-4 focus:ring-purple-100 outline-none transition-all"
                                                value={(analyticsData as any)[field.key]}
                                                onChange={(e) => setAnalyticsData(prev => ({ ...prev, [field.key]: e.target.value }))}
                                            />
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-tight pl-1">{t('medical.unified_registration.analytics.observations_label')}</label>
                                    <textarea
                                        placeholder={t('medical.unified_registration.analytics.observations_placeholder')}
                                        className="w-full min-h-[100px] bg-slate-50 border border-slate-100 rounded-2xl p-4 text-sm font-medium focus:bg-white focus:ring-4 focus:ring-purple-100 outline-none transition-all resize-none"
                                        value={analyticsData.notes}
                                        onChange={(e) => setAnalyticsData(prev => ({ ...prev, notes: e.target.value }))}
                                    />
                                </div>

                                <div className="flex justify-end pt-4">
                                    <button
                                        type="submit"
                                        disabled={isLoading || !selectedPlayerId}
                                        className="flex items-center gap-3 px-10 py-4 bg-purple-600 text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-purple-700 transition-all shadow-lg hover:scale-105 active:scale-95 disabled:opacity-30"
                                    >
                                        {isLoading ? t('medical.unified_registration.saving') : <><Save className="w-5 h-5" /> {t('medical.unified_registration.analytics.save_btn')}</>}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {activeType === 'cpk' && (
                        <div className="max-w-4xl mx-auto">
                            {renderPlayerAndDate(t('medical.unified_registration.cpk.title'), () => setActiveType(null))}

                            <form onSubmit={handleSaveCPK} className="bg-white border-2 border-border p-8 rounded-[2.5rem] shadow-xl space-y-8">
                                <div className="max-w-md mx-auto space-y-8">
                                    <div className="space-y-4 text-center">
                                        <div className="w-20 h-20 bg-orange-100 rounded-3xl mx-auto flex items-center justify-center border border-orange-200 shadow-inner">
                                            <TrendingUp className="w-10 h-10 text-orange-600" />
                                        </div>
                                        <div>
                                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest block mb-2">{t('medical.unified_registration.cpk.value_label')}</label>
                                            <input
                                                type="number"
                                                required
                                                placeholder={t('medical.unified_registration.cpk.value_placeholder')}
                                                className="w-full h-20 bg-slate-50 border-2 border-slate-100 rounded-3xl px-8 text-4xl font-black text-center text-orange-600 focus:bg-white focus:border-orange-500 focus:ring-8 focus:ring-orange-100 outline-none transition-all"
                                                value={cpkData.cpk_value}
                                                onChange={(e) => setCpkData(prev => ({ ...prev, cpk_value: e.target.value }))}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-tight pl-1">{t('medical.unified_registration.cpk.notes_label')}</label>
                                        <textarea
                                            placeholder={t('medical.unified_registration.cpk.notes_placeholder')}
                                            className="w-full min-h-[100px] bg-slate-50 border border-slate-100 rounded-2xl p-4 text-sm font-medium focus:bg-white focus:ring-4 focus:ring-orange-100 outline-none transition-all resize-none"
                                            value={cpkData.notes}
                                            onChange={(e) => setCpkData(prev => ({ ...prev, notes: e.target.value }))}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isLoading || !selectedPlayerId}
                                        className="w-full flex items-center justify-center gap-3 px-10 py-5 bg-orange-500 text-white rounded-2xl font-black uppercase tracking-widest text-lg hover:bg-orange-600 transition-all shadow-xl shadow-orange-200 hover:scale-105 active:scale-95 disabled:opacity-30"
                                    >
                                        {isLoading ? t('medical.unified_registration.registering') : <><Save className="w-6 h-6" /> {t('medical.unified_registration.cpk.save_btn')}</>}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
