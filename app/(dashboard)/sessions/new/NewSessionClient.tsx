'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import ReadaptationSessionForm from '@/components/ReadaptationSessionForm'
import SessionForm from '@/components/SessionForm'
import TreatmentForm from '@/components/TreatmentForm'
import { Activity, Users, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'

interface NewSessionClientProps {
    players: any[]
    activeInjuries: any[]
    exercises: any[]
    staff: any[]
    initialData?: any
    wellness?: any[]
}

import { usePermissions } from '@/hooks/usePermissions'

export default function NewSessionClient({
    players,
    activeInjuries,
    exercises,
    staff,
    initialData: propInitialData,
    wellness = []
}: NewSessionClientProps) {
    const { can, loading: permissionsLoading } = usePermissions()
    const { t } = useI18n()
    const searchParams = useSearchParams()
    const [type, setType] = useState<'readaptation' | 'prevention' | 'treatment' | null>(null)
    const [initialData, setInitialData] = useState<any>(propInitialData)

    useEffect(() => {
        const typeParam = searchParams.get('type')
        const playerId = searchParams.get('player_id')
        const injuryId = searchParams.get('injury_id')

        console.log('🏁 NewSessionClient Init:', {
            hasPropData: !!propInitialData,
            typeParam,
            playerId,
            injuryId
        });

        if (propInitialData) {
            console.log('📦 Using Prop Initial Data');
            if (propInitialData.session_type) {
                setType(propInitialData.session_type)
            }
            // Strip ID to ensure it's a new session if not already stripped
            if (propInitialData.id) {
                const { id, created_at, updated_at, ...rest } = propInitialData
                setInitialData(rest)
            } else {
                setInitialData(propInitialData)
            }
        } else {
            // Only use searchParams if NO propInitialData (Standard "New" button)
            if (typeParam === 'readaptation') {
                setType('readaptation')
            } else if (typeParam === 'treatment') {
                setType('treatment')
            } else if (typeParam === 'prevention') {
                setType('prevention')
            }

            if (playerId || injuryId) {
                setInitialData({
                    player_id: playerId,
                    injury_id: injuryId,
                    treatment_type: typeParam === 'treatment' ? 'lesion' : undefined
                })
            }
        }
    }, [searchParams, propInitialData])

    if (permissionsLoading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center p-8">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-gray-500 font-medium">{t('sessions.new.permissions.checking' as any)}</p>
                </div>
            </div>
        )
    }

    const canCreate = can('sessions_readaptation', 'create') || can('sessions_prevention', 'create')

    // Si no tiene permisos, mostrar mensaje de error
    if (!canCreate) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center p-4 animate-fade-in">
                <div className="text-center">
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('sessions.new.permissions.denied_title' as any)}</h1>
                    <p className="text-gray-500">{t('sessions.new.permissions.denied_desc' as any)}</p>
                    <Link href="/sessions" className="text-blue-600 dark:text-blue-400 mt-4 inline-block">
                        {t('sessions.new.back' as any)}
                    </Link>
                </div>
            </div>
        )
    }

    // Si no se ha seleccionado tipo, mostrar pantalla de selección
    if (!type) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center p-4 animate-fade-in">
                <div className="w-full max-w-5xl">
                    <div className="mb-10 flex flex-col items-center text-center">
                        <Link href="/sessions" className="text-blue-600 dark:text-blue-400 font-black uppercase tracking-widest text-[10px] flex items-center gap-2 mb-6 hover:opacity-70 transition-opacity">
                            <ArrowLeft className="w-4 h-4" /> {t('sessions.new.back' as any)}
                        </Link>
                        <h1 className="text-4xl md:text-5xl font-black text-gray-900 dark:text-white mb-4 tracking-tight">{t('sessions.new.title' as any)}</h1>
                        <p className="text-gray-500 text-lg">{t('sessions.new.subtitle' as any)}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Readaptation Card */}
                        <button
                            onClick={() => setType('readaptation')}
                            className="bg-blue-900 text-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group border border-blue-800 text-left"
                        >
                            <div className="absolute top-0 right-0 p-32 bg-orange-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none group-hover:bg-orange-500/20 transition-colors"></div>

                            <div className="relative z-10">
                                <div className="w-20 h-20 rounded-[2rem] bg-orange-500/20 backdrop-blur-md flex items-center justify-center mb-8 border border-white/10 shadow-inner group-hover:bg-orange-500/30 transition-colors">
                                    <Activity className="w-10 h-10 text-orange-400" />
                                </div>
                                <h2 className="text-3xl font-black mb-4 tracking-tight">{t('sessions.new.readaptation.title' as any)}</h2>
                                <p className="text-blue-100/60 text-lg leading-relaxed">
                                    {t('sessions.new.readaptation.desc' as any)}
                                </p>
                                <div className="mt-8 flex items-center gap-2 text-orange-400 font-bold">
                                    <span>{t('sessions.new.readaptation.continue' as any)}</span>
                                    <ArrowLeft className="w-5 h-5 rotate-180" />
                                </div>
                            </div>
                        </button>

                        {/* Prevention Card - Only if they can create it */}
                        {can('sessions_prevention', 'create') && (
                            <button
                                onClick={() => setType('prevention')}
                                className="bg-zinc-900 text-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group border border-zinc-800 text-left"
                            >
                                <div className="absolute top-0 right-0 p-32 bg-blue-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none group-hover:bg-blue-500/20 transition-colors"></div>

                                <div className="relative z-10">
                                    <div className="w-20 h-20 rounded-[2rem] bg-blue-500/20 backdrop-blur-md flex items-center justify-center mb-8 border border-white/10 shadow-inner group-hover:bg-blue-500/30 transition-colors">
                                        <Users className="w-10 h-10 text-blue-400" />
                                    </div>
                                    <h2 className="text-3xl font-black mb-4 tracking-tight">{t('sessions.new.prevention.title' as any)}</h2>
                                    <p className="text-zinc-400 text-lg leading-relaxed">
                                        {t('sessions.new.prevention.desc' as any)}
                                    </p>
                                    <div className="mt-8 flex items-center gap-2 text-blue-400 font-bold">
                                        <span>{t('sessions.new.prevention.continue' as any)}</span>
                                        <ArrowLeft className="w-5 h-5 rotate-180" />
                                    </div>
                                </div>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        )
    }

    // Si ya se seleccionó un tipo, mostrar el formulario correspondiente
    return (
        <div className="pb-12 text-foreground animate-fade-in">
            <div className="max-w-7xl mx-auto px-4 md:px-8 mt-6">
                <div className="bg-blue-600 text-white p-6 rounded-[2rem] shadow-xl flex items-center justify-between relative overflow-hidden mb-8">
                    <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>

                    <div className="flex items-center gap-6 relative">
                        <button
                            onClick={() => setType(null)}
                            className="w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
                        >
                            <ArrowLeft className="w-6 h-6" />
                        </button>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-1">{t('sessions.new.step_detailed' as any)}</p>
                            <h1 className="text-2xl font-black flex items-center gap-2 tracking-tight">
                                {type === 'readaptation' ? (
                                    <><Activity className="w-6 h-6 text-orange-400" /> {t('sessions.new.readaptation.subtitle' as any)}</>
                                ) : (
                                    <><Users className="w-6 h-6 text-blue-300" /> {t('sessions.new.prevention.subtitle' as any)}</>
                                )}
                            </h1>
                        </div>
                    </div>
                </div>

                {type === 'treatment' ? (
                    <div className="max-w-4xl mx-auto bg-white dark:bg-zinc-900 shadow-2xl rounded-[3rem] p-10 border border-gray-100 dark:border-zinc-800">
                        <TreatmentForm
                            key="treatment-form"
                            activeInjuries={activeInjuries}
                            staffList={staff}
                            initialData={initialData}
                            onSuccess={() => window.location.href = `/injuries/${initialData?.injury_id || ''}`}
                        />
                    </div>
                ) : type === 'readaptation' ? (
                    <ReadaptationSessionForm
                        key="readaptation-form"
                        players={players}
                        activeInjuries={activeInjuries}
                        exercises={exercises}
                        staff={staff}
                        initialData={initialData}
                    />
                ) : type === 'prevention' ? (
                    <div className="max-w-7xl mx-auto">
                        <SessionForm
                            key="prevention-form"
                            type="prevention"
                            players={players}
                            activeInjuries={activeInjuries}
                            exercises={exercises}
                            staff={staff}
                            initialData={initialData}
                            onSuccess={() => window.location.href = '/sessions'}
                        />
                    </div>
                ) : null}
            </div>
        </div>
    )
}
