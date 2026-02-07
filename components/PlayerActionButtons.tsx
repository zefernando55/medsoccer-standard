'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Activity, Dumbbell, AlertTriangle, X, Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { usePermissions } from '@/hooks/usePermissions'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface PlayerActionButtonsProps {
    playerId: string
}

export default function PlayerActionButtons({ playerId }: PlayerActionButtonsProps) {
    const supabase = createClient()
    const router = useRouter()
    const { can } = usePermissions()
    const { t } = useI18n()
    const { organizationId } = useOrganizationId()

    const canCreateWellness = can('own_wellness', 'create')
    const canCreateRPE = can('load', 'create')
    const canCreateIncident = can('own_incidents', 'create')

    // Modal states
    const [activeModal, setActiveModal] = useState<'wellness' | 'rpe' | 'incident' | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [wellnessExists, setWellnessExists] = useState(false)

    // Form Data
    const [wellnessData, setWellnessData] = useState({ sleep: 3, stress: 3, fatigue: 3, pain: 3, mood: 3 })
    const [rpeData, setRpeData] = useState({ value: 5, notes: '', duration: 90, time: '10:00', sessionId: '' })
    const [incidentData, setIncidentData] = useState({ type: 'discomfort', description: '' })
    const [todaySessions, setTodaySessions] = useState<any[]>([])

    // Check for context on mount
    useEffect(() => {
        checkTodayWellness()
        fetchTodaySessions()
    }, [playerId])

    const fetchTodaySessions = async () => {
        const today = new Date().toLocaleDateString('en-CA')
        const { data } = await supabase
            .from('sessions')
            .select('id, session_time, objective, session_type, rpe')
            .eq('player_id', playerId)
            .eq('session_date', today)

        if (data) setTodaySessions(data)
    }

    const checkTodayWellness = async () => {
        const today = new Date().toLocaleDateString('en-CA') // Local Date YYYY-MM-DD
        const { data } = await supabase
            .from('wellness_logs')
            .select('*')
            .eq('player_id', playerId)
            .eq('log_date', today)
            .maybeSingle()

        if (data) {
            setWellnessExists(true)
            setWellnessData({
                sleep: data.sleep_quality,
                stress: data.stress_level,
                fatigue: data.fatigue_level,
                pain: data.pain_level,
                mood: data.mood_level || 3
            })
        }
    }

    const closeModal = () => setActiveModal(null)

    // Handlers
    const handleWellnessSubmit = async () => {
        setSubmitting(true)
        try {
            await supabase.from('wellness_logs').upsert({
                player_id: playerId,
                sleep_quality: wellnessData.sleep,
                stress_level: wellnessData.stress,
                fatigue_level: wellnessData.fatigue,
                pain_level: wellnessData.pain,
                mood_level: wellnessData.mood,
                log_date: new Date().toLocaleDateString('en-CA'),
                organization_id: organizationId
            }, { onConflict: 'player_id, log_date' })

            router.refresh()
            closeModal()
            setWellnessExists(true) // Mark as exists after save
        } catch (e) {
            alert(t('common.error'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleRpeSubmit = async () => {
        setSubmitting(true)
        try {
            if (rpeData.sessionId) {
                // Update specific session
                await supabase.from('sessions').update({
                    rpe: rpeData.value
                }).eq('id', rpeData.sessionId)
            } else {
                // General RPE log (team/group)
                if (!organizationId) throw new Error('No organization found')
                await supabase.from('rpe_logs').insert({
                    player_id: playerId,
                    rpe_value: rpeData.value,
                    notes: rpeData.notes,
                    session_duration: rpeData.duration,
                    session_time: rpeData.time,
                    organization_id: organizationId
                })
            }
            router.refresh()
            closeModal()
        } catch (e) {
            alert(t('common.error'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleIncidentSubmit = async () => {
        setSubmitting(true)
        try {
            const titles: any = {
                'illness': 'Enfermedad',
                'injury': 'Lesión',
                'discomfort': 'Molestia',
                'treatment_request': 'Solicitud Tratamiento',
                'training_request': 'Solicitud Entrenamiento',
                'other': 'Otro'
            }

            if (!organizationId) throw new Error('No organization found')
            await supabase.from('incidents').insert({
                player_id: playerId,
                type: incidentData.type,
                title: titles[incidentData.type] || 'Incidencia',
                description: incidentData.description,
                priority: incidentData.type === 'injury' || incidentData.type === 'illness' ? 'high' : 'medium',
                active: true,
                organization_id: organizationId
            })
            router.refresh()
            closeModal()
        } catch (e) {
            alert(t('common.error'))
        } finally {
            setSubmitting(false)
        }
    }


    return (
        <div className="flex gap-4 w-full">
            {/* 1. Wellness Button (Left) */}
            <button
                onClick={() => canCreateWellness && setActiveModal('wellness')}
                disabled={!canCreateWellness}
                className={`btn flex-1 flex flex-col items-center justify-center gap-2 py-4 h-24 rounded-2xl transition-all border
                    ${!canCreateWellness
                        ? 'bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed opacity-60'
                        : wellnessExists
                            ? 'bg-green-50 text-green-700 hover:bg-green-100 border-green-200'
                            : 'bg-primary/5 text-primary hover:bg-blue-100 border-blue-200'}
                `}
            >
                {wellnessExists ? <Check className="w-6 h-6" /> : <Activity className="w-6 h-6" />}
                <span className="font-bold">{wellnessExists ? (t('players.card.wellness_today') || 'Wellness Listo') : t('players.metrics.wellness_daily')}</span>
            </button>

            {/* 2. RPE Button (Center) */}
            <button
                onClick={() => canCreateRPE && setActiveModal('rpe')}
                disabled={!canCreateRPE}
                className={`btn flex-1 flex flex-col items-center justify-center gap-2 py-4 h-24 rounded-2xl transition-all border
                    ${!canCreateRPE
                        ? 'bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed opacity-60'
                        : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border-purple-200'}
                `}
            >
                <Dumbbell className="w-6 h-6" />
                <span className="font-bold">{t('players.tabs.rpe_post_training' as any) || 'RPE Post-Entreno'}</span>
            </button>

            {/* 3. Incident Button (Right) */}
            <button
                onClick={() => canCreateIncident && setActiveModal('incident')}
                disabled={!canCreateIncident}
                className={`btn flex-1 flex flex-col items-center justify-center gap-2 py-4 h-24 rounded-2xl transition-all border
                    ${!canCreateIncident
                        ? 'bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed opacity-60'
                        : 'bg-red-50 text-red-700 hover:bg-red-100 border-red-200'}
                `}
            >
                <AlertTriangle className="w-6 h-6" />
                <span className="font-bold">{t('players.incidents_label')}</span>
            </button>


            {/* --- MODALS --- */}

            {/* WELLNESS MODAL */}
            {activeModal === 'wellness' && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-blue-900/40 backdrop-blur-md animate-fade-in" onClick={closeModal}>
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-fade-in border border-blue-100 dark:border-zinc-800" onClick={e => e.stopPropagation()}>
                        <div className="p-8 bg-primary text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <Activity className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-0.5">{t('players.wellness_footer') || 'Auto-Reporte'}</p>
                                    <h3 className="text-xl font-black tracking-tight">{t('players.metrics.wellness_daily')}</h3>
                                </div>
                            </div>
                            <button onClick={closeModal} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            {wellnessExists && (
                                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-700/30 rounded-2xl text-xs text-yellow-700 dark:text-yellow-400 flex items-center gap-3">
                                    <AlertTriangle className="w-5 h-5 shrink-0" />
                                    <span>{t('players.card.wellness_already_logged')}</span>
                                </div>
                            )}

                            <div className="space-y-6">
                                {[
                                    { label: t('players.card.sleep'), key: 'sleep', desc: '1 (Mala/Poco) - 5 (Excelente/Mucho)' },
                                    { label: t('players.card.fatigue'), key: 'fatigue', desc: '1 (Nada) - 5 (Extrema)' },
                                    { label: t('players.card.stress'), key: 'stress', desc: '1 (Nada) - 5 (Muy Alto)' },
                                    { label: t('players.card.mood' as any) || 'Estado de Ánimo', key: 'mood', desc: '1 (Bajo/Malo) - 5 (Excelente)' },
                                    { label: t('players.card.pain'), key: 'pain', desc: '1 (Nada) - 5 (Intenso)' }
                                ].map((item: any) => (
                                    <div key={item.key}>
                                        <div className="flex justify-between items-end mb-2">
                                            <div>
                                                <label className="font-black text-[10px] uppercase tracking-widest text-gray-400">{item.label}</label>
                                                <p className="text-[9px] text-gray-400 mt-0.5">{item.desc}</p>
                                            </div>
                                            <span className={`text-2xl font-black 
                                                ${(wellnessData as any)[item.key] >= 4 ? (item.key === 'sleep' || item.key === 'mood' ? 'text-green-600' : 'text-red-600') :
                                                    (wellnessData as any)[item.key] <= 2 ? (item.key === 'sleep' || item.key === 'mood' ? 'text-red-600' : 'text-green-600') : 'text-primary'}
                                            `}>
                                                {(wellnessData as any)[item.key]}
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min="1" max="5" step="1"
                                            className="w-full h-2 bg-gray-100 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-primary"
                                            value={(wellnessData as any)[item.key]}
                                            onChange={(e) => setWellnessData({ ...wellnessData, [item.key]: parseInt(e.target.value) })}
                                        />
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={handleWellnessSubmit}
                                disabled={submitting}
                                className="w-full bg-primary text-white py-4 rounded-[1.5rem] text-base font-black shadow-xl shadow-primary/50/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 mt-2"
                            >
                                {submitting ? t('common.loading') : (t('common.save') + ' ' + (t('players.metrics.wellness_daily') || 'Wellness'))}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RPE MODAL */}
            {activeModal === 'rpe' && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-blue-900/40 backdrop-blur-md animate-fade-in" onClick={closeModal}>
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-fade-in border border-purple-100 dark:border-zinc-800" onClick={e => e.stopPropagation()}>
                        <div className="p-8 bg-purple-600 text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <Dumbbell className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-100/60 mb-0.5">{t('session_form.rpe_modal.borg_scale' as any)}</p>
                                    <h3 className="text-xl font-black tracking-tight">{t('session_form.rpe_modal.rpe_effort' as any)}</h3>
                                </div>
                            </div>
                            <button onClick={closeModal} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8">
                            <div className="text-center bg-purple-50 dark:bg-purple-900/10 py-8 rounded-[2.5rem] border border-purple-100 dark:border-purple-800/20">
                                <div className={`text-7xl font-black 
                                     ${rpeData.value <= 3 ? 'text-green-500' : rpeData.value <= 7 ? 'text-yellow-500' : 'text-red-500'}
                                `}>
                                    {rpeData.value}
                                </div>
                                <p className="text-xs font-black text-purple-400 uppercase tracking-widest mt-2 px-6">
                                    {rpeData.value <= 2 ? t('session_form.rpe_modal.intensity_levels.very_light' as any) :
                                        rpeData.value <= 4 ? t('session_form.rpe_modal.intensity_levels.moderate' as any) :
                                            rpeData.value <= 7 ? t('session_form.rpe_modal.intensity_levels.hard' as any) : t('session_form.rpe_modal.intensity_levels.max_effort' as any)}
                                </p>
                            </div>

                            <input
                                type="range"
                                min="1" max="10" step="1"
                                className="w-full h-2.5 bg-gray-100 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                                value={rpeData.value}
                                onChange={(e) => setRpeData({ ...rpeData, value: parseInt(e.target.value) })}
                            />

                            {/* Session Selector */}
                            <div className="space-y-4">
                                {todaySessions.length > 0 && (
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">{t('session_form.rpe_modal.link_to_session' as any)}</label>
                                        <select
                                            className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 text-sm font-bold p-4 rounded-2xl outline-none focus:ring-4 focus:ring-purple-500/10 transition-all appearance-none cursor-pointer"
                                            value={rpeData.sessionId}
                                            onChange={(e) => {
                                                const sId = e.target.value;
                                                const session = todaySessions.find(s => s.id === sId);
                                                setRpeData({
                                                    ...rpeData,
                                                    sessionId: sId,
                                                    value: session?.rpe || 5
                                                });
                                            }}
                                        >
                                            <option value="">{t('session_form.rpe_modal.generic_session' as any)}</option>
                                            {todaySessions.map(s => (
                                                <option key={s.id} value={s.id}>
                                                    {s.rpe ? '✓ ' : ''}{s.session_time || '??:??'} - {s.objective || (s.session_type === 'readaptation' ? 'Readaptación' : 'Prevención')}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {!rpeData.sessionId && (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase tracking-widest ml-2">{t('session_form.rpe_modal.duration' as any)}</label>
                                            <input
                                                type="number"
                                                className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl text-center font-black"
                                                value={rpeData.duration}
                                                onChange={(e) => setRpeData({ ...rpeData, duration: parseInt(e.target.value) })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase tracking-widest ml-2">{t('session_form.rpe_modal.time' as any)}</label>
                                            <input
                                                type="time"
                                                className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl text-center font-black"
                                                value={rpeData.time}
                                                onChange={(e) => setRpeData({ ...rpeData, time: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                )}

                                <textarea
                                    className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-4 rounded-2xl h-24 resize-none text-sm font-medium outline-none"
                                    placeholder={t('session_form.rpe_modal.optional_notes' as any)}
                                    value={rpeData.notes}
                                    onChange={(e) => setRpeData({ ...rpeData, notes: e.target.value })}
                                />
                            </div>

                            <button
                                onClick={handleRpeSubmit}
                                disabled={submitting}
                                className="w-full bg-purple-600 text-white py-5 rounded-[2rem] text-lg font-black shadow-xl shadow-purple-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                            >
                                {submitting ? t('common.loading') : (t('common.save') + ' RPE')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* INCIDENT MODAL */}
            {activeModal === 'incident' && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-blue-900/40 backdrop-blur-md animate-fade-in" onClick={closeModal}>
                    <div className="bg-white dark:bg-zinc-900 rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-fade-in border border-red-100 dark:border-zinc-800" onClick={e => e.stopPropagation()}>
                        <div className="p-8 bg-black text-white flex justify-between items-center relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-red-600/20 rounded-full blur-2xl -mr-10 -mt-10"></div>
                            <div className="flex items-center gap-4 relative">
                                <div className="p-2 bg-white/20 rounded-xl">
                                    <AlertTriangle className="w-6 h-6 text-red-500" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-100/60 mb-0.5">Alerta Médica</p>
                                    <h3 className="text-xl font-black tracking-tight">Nueva Incidencia</h3>
                                </div>
                            </div>
                            <button onClick={closeModal} className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-10 space-y-8">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest ml-2">Naturaleza</label>
                                    <select
                                        className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-5 rounded-3xl outline-none focus:ring-4 focus:ring-red-500/10 transition-all appearance-none cursor-pointer font-bold"
                                        value={incidentData.type}
                                        onChange={(e) => setIncidentData({ ...incidentData, type: e.target.value })}
                                    >
                                        <option value="discomfort">Molestia Física</option>
                                        <option value="illness">Enfermedad (Fiebre, Gripe...)</option>
                                        <option value="treatment_request">Solicitud Tratamiento</option>
                                        <option value="training_request">Solicitud Entrenamiento</option>
                                        <option value="other">Otro</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-gray-400 mb-2 uppercase tracking-widest ml-2">Descripción Detail</label>
                                    <textarea
                                        className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 p-5 rounded-3xl h-40 resize-none font-medium outline-none focus:ring-4 focus:ring-red-500/10 transition-all"
                                        placeholder="Describe brevemente lo que ocurre..."
                                        value={incidentData.description}
                                        onChange={(e) => setIncidentData({ ...incidentData, description: e.target.value })}
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleIncidentSubmit}
                                disabled={submitting}
                                className="w-full bg-red-600 text-white py-5 rounded-[2rem] text-lg font-black shadow-xl shadow-red-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                            >
                                {submitting ? t('common.loading') : (t('common.save') + ' ' + (t('players.incidents_label') || 'Incidencia'))}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    )
}
