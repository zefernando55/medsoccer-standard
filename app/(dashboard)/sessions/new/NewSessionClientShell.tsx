'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import dynamic from 'next/dynamic'
import { Activity, Users, ArrowLeft, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useTeamSelection } from '@/hooks/useTeamSelection'

// These heavy components are loaded only when needed
const ReadaptationSessionForm = dynamic(() => import('@/components/ReadaptationSessionForm'), {
    ssr: false,
    loading: () => (
        <div className="flex items-center justify-center min-h-[40vh]">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-muted-foreground font-medium text-sm">Cargando formulario...</p>
            </div>
        </div>
    )
})
const SessionForm = dynamic(() => import('@/components/SessionForm'), {
    ssr: false,
    loading: () => (
        <div className="flex items-center justify-center min-h-[40vh]">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-muted-foreground font-medium text-sm">Cargando formulario...</p>
            </div>
        </div>
    )
})
const TreatmentForm = dynamic(() => import('@/components/TreatmentForm'), { ssr: false })

export default function NewSessionClientShell() {
    const supabase = createClient()
    const { t } = useI18n()
    const { can, loading: permissionsLoading } = usePermissions()
    const { selectedTeamId } = useTeamSelection()
    const searchParams = useSearchParams()
    const router = useRouter()

    // ── UI State (set immediately from URL, no wait) ──────────────────────────
    const [type, setType] = useState<'readaptation' | 'prevention' | 'treatment' | null>(null)
    const [initialData, setInitialData] = useState<any>(null)
    const [playerSearch, setPlayerSearch] = useState('')

    // ── Data State (fetched client-side after render) ─────────────────────────
    const [players, setPlayers] = useState<any[]>([])
    const [activeInjuries, setActiveInjuries] = useState<any[]>([])
    const [exercises, setExercises] = useState<any[]>([])
    const [staff, setStaff] = useState<any[]>([])
    const [wellness, setWellness] = useState<any[]>([])
    const [dataLoading, setDataLoading] = useState(false)
    const [dataLoaded, setDataLoaded] = useState(false)

    // ── Read URL params immediately ───────────────────────────────────────────
    useEffect(() => {
        const typeParam = searchParams.get('type')
        const playerId = searchParams.get('player_id')
        const injuryId = searchParams.get('injury_id')
        const copyFromId = searchParams.get('copy_from')

        if (typeParam === 'readaptation') setType('readaptation')
        else if (typeParam === 'prevention') setType('prevention')
        else if (typeParam === 'treatment') setType('treatment')

        if (playerId || injuryId) {
            setInitialData({ player_id: playerId, injury_id: injuryId })
        }

        if (copyFromId) {
            const fetchOriginalSession = async () => {
                const { data: originalSession } = await supabase
                    .from('sessions')
                    .select('*')
                    .eq('id', copyFromId)
                    .single()

                if (originalSession) {
                    setType(originalSession.session_type)
                    // Remove id, timestamps and performance ratings to make it a fresh copy
                    const { id, created_at, updated_at, rpe, intensity, ...rest } = originalSession
                    // We must ensure session_date is set to today for the copy
                    setInitialData({
                        ...rest,
                        rpe: null,
                        intensity: 'medium',
                        session_date: new Date().toISOString().split('T')[0] // Default to today for copies
                    })
                }
            }
            fetchOriginalSession()
        }
    }, [searchParams, supabase])

    // ── Fetch data ONLY when user has selected a type ─────────────────────────
    // This way the page appears instantly and data loads in background
    useEffect(() => {
        if (!type || dataLoaded || dataLoading) return

        const fetchData = async () => {
            setDataLoading(true)
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) return

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('current_organization_id')
                    .eq('id', user.id)
                    .single()

                const organizationId = profile?.current_organization_id
                if (!organizationId) return

                const today = new Date().toLocaleDateString('en-CA')

                // All queries in parallel
                const [
                    { data: playersData },
                    { data: injuriesData },
                    { data: exercisesData },
                    { data: staffData },
                    { data: wellnessData }
                ] = await Promise.all([
                    supabase.from('players')
                        .select('*, player_teams!inner(team_id)')
                        .eq('organization_id', organizationId)
                        .is('deleted_at', null)
                        .order('name'),
                    supabase.from('injuries')
                        .select('*')
                        .eq('organization_id', organizationId)
                        .is('actual_recovery_date', null)
                        .order('injury_date', { ascending: false }),
                    supabase.from('exercises')
                        .select('id, name, type, subtype, photo_url, media_url, description')
                        .eq('organization_id', organizationId)
                        .order('name'),
                    supabase.from('staff')
                        .select('id, first_name, last_name, role')
                        .eq('organization_id', organizationId)
                        .eq('active', true)
                        .order('first_name'),
                    supabase.from('wellness_logs')
                        .select('*')
                        .eq('organization_id', organizationId)
                        .eq('log_date', today)
                ])

                setPlayers(playersData || [])
                setActiveInjuries(injuriesData || [])
                setExercises(exercisesData || [])
                setStaff(staffData || [])
                setWellness(wellnessData || [])
                setDataLoaded(true)
            } catch (err) {
                console.error('Error fetching session data:', err)
            } finally {
                setDataLoading(false)
            }
        }

        fetchData()
    }, [type])

    // ── Loading permissions ───────────────────────────────────────────────────
    if (permissionsLoading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }

    // ── Select type screen ────────────────────────────────────────────────────
    if (!type) {
        // If we're copying from another session, show a spinner while we fetch its type
        if (searchParams.get('copy_from')) {
            return (
                <div className="min-h-[80vh] flex items-center justify-center">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                        <p className="text-muted-foreground font-medium animate-pulse italic">Preparando duplicado de sesión...</p>
                    </div>
                </div>
            )
        }

        return (
            <div className="min-h-[80vh] flex items-center justify-center p-4 animate-in fade-in duration-300">
                <div className="w-full max-w-5xl">
                    <div className="mb-10 flex flex-col items-center text-center">
                        <Link href="/sessions" className="text-primary font-black uppercase tracking-widest text-[10px] flex items-center gap-2 mb-6 hover:opacity-70 transition-opacity">
                            <ArrowLeft className="w-4 h-4" /> {t('sessions.new.back' as any)}
                        </Link>
                        <h1 className="text-4xl md:text-5xl font-black text-foreground mb-4 tracking-tight">{t('sessions.new.title' as any)}</h1>
                        <p className="text-muted-foreground text-lg">{t('sessions.new.subtitle' as any)}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <button
                            onClick={() => setType('readaptation')}
                            className="bg-blue-900 text-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group border border-blue-800 text-left"
                        >
                            <div className="absolute top-0 right-0 p-32 bg-orange-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none group-hover:bg-orange-500/20 transition-colors" />
                            <div className="relative z-10">
                                <div className="w-20 h-20 rounded-[2rem] bg-orange-500/20 flex items-center justify-center mb-8 border border-white/10">
                                    <Activity className="w-10 h-10 text-orange-400" />
                                </div>
                                <h2 className="text-3xl font-black mb-4 tracking-tight">{t('sessions.new.readaptation.title' as any)}</h2>
                                <p className="text-blue-100/60 text-lg leading-relaxed">{t('sessions.new.readaptation.desc' as any)}</p>
                                <div className="mt-8 flex items-center gap-2 text-orange-400 font-bold">
                                    <span>{t('sessions.new.readaptation.continue' as any)}</span>
                                    <ArrowLeft className="w-5 h-5 rotate-180" />
                                </div>
                            </div>
                        </button>

                        {can('sessions_prevention', 'create') && (
                            <button
                                onClick={() => setType('prevention')}
                                className="bg-zinc-900 text-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all relative overflow-hidden group border border-zinc-800 text-left"
                            >
                                <div className="absolute top-0 right-0 p-32 bg-blue-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none group-hover:bg-blue-500/20 transition-colors" />
                                <div className="relative z-10">
                                    <div className="w-20 h-20 rounded-[2rem] bg-blue-500/20 flex items-center justify-center mb-8 border border-white/10">
                                        <Users className="w-10 h-10 text-blue-400" />
                                    </div>
                                    <h2 className="text-3xl font-black mb-4 tracking-tight">{t('sessions.new.prevention.title' as any)}</h2>
                                    <p className="text-zinc-400 text-lg leading-relaxed">{t('sessions.new.prevention.desc' as any)}</p>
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

    // ── Form header ───────────────────────────────────────────────────────────
    return (
        <div className="pb-12 text-foreground animate-in fade-in duration-200">
            <div className="max-w-7xl mx-auto px-4 md:px-8 mt-6">
                <div className={`text-white p-6 rounded-[2rem] shadow-xl flex items-center gap-6 relative overflow-hidden mb-8 ${type === 'readaptation' ? 'bg-orange-600' : 'bg-primary'}`}>
                    <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10" />
                    <button
                        onClick={() => setType(null)}
                        className="w-12 h-12 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-2xl transition-all shrink-0 relative"
                    >
                        <ArrowLeft className="w-6 h-6" />
                    </button>
                    <div className="relative">
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60 mb-1">{t('sessions.new.title' as any)}</p>
                        <h1 className="text-2xl font-black flex items-center gap-2 tracking-tight">
                            {type === 'readaptation' ? (
                                <><Activity className="w-6 h-6 text-orange-200" /> {t('sessions.new.readaptation.title' as any)}</>
                            ) : (
                                <><Users className="w-6 h-6 text-blue-200" /> {t('sessions.new.prevention.title' as any)}</>
                            )}
                        </h1>
                    </div>
                </div>

                {/* Data loading indicator while fetching in background */}
                {dataLoading && (
                    <div className="mb-6 flex items-center gap-3 text-muted-foreground text-sm bg-muted/30 rounded-2xl px-4 py-3">
                        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
                        <span>Cargando jugadores y datos...</span>
                    </div>
                )}

                {/* Readaptation: show player grid first */}
                {type === 'readaptation' && !initialData?.player_id && (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-400">
                        {dataLoaded && (
                            <>
                                <div className="flex flex-col items-center mb-10 max-w-2xl mx-auto text-center">
                                    <h2 className="text-3xl font-black mb-4 tracking-tight">{t('sessions.readapt_select_player' as any)}</h2>
                                    <p className="text-muted-foreground mb-8">{t('sessions.readapt_select_subtitle' as any)}</p>
                                    <div className="w-full relative group">
                                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-primary opacity-40 group-focus-within:opacity-100 transition-opacity" />
                                        <input
                                            type="text"
                                            placeholder="Buscar jugador..."
                                            value={playerSearch}
                                            onChange={(e) => setPlayerSearch(e.target.value)}
                                            className="w-full bg-card/60 backdrop-blur-md border border-border/50 rounded-3xl py-5 pl-16 pr-6 font-bold text-lg focus:ring-4 focus:ring-primary/10 transition-all outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                                    {players
                                        .filter(p => !playerSearch || p.name.toLowerCase().includes(playerSearch.toLowerCase()))
                                        .map(player => (
                                            <button
                                                key={player.id}
                                                onClick={() => setInitialData({ player_id: player.id })}
                                                className="premium-card p-5 flex flex-col items-center gap-3 hover:bg-primary/5 hover:border-primary/40 transition-all hover:scale-105 active:scale-95 group"
                                            >
                                                <div className="w-18 h-18 rounded-full border-4 border-background shadow-lg overflow-hidden group-hover:border-primary/40 transition-colors" style={{ width: 72, height: 72 }}>
                                                    {player.photo_url ? (
                                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full bg-muted flex items-center justify-center text-xl font-black text-primary/40">
                                                            {player.name.charAt(0)}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">#{player.number || '?'}</p>
                                                    <p className="text-sm font-black tracking-tight truncate w-full px-1">{player.name}</p>
                                                </div>
                                            </button>
                                        ))}
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* Treatment form */}
                {type === 'treatment' && dataLoaded && (
                    <div className="max-w-4xl mx-auto bg-white dark:bg-zinc-900 shadow-2xl rounded-[3rem] p-10 border border-gray-100 dark:border-zinc-800">
                        <TreatmentForm
                            key="treatment-form"
                            activeInjuries={activeInjuries}
                            staffList={staff}
                            initialData={initialData}
                            onSuccess={() => router.push('/injuries')}
                        />
                    </div>
                )}

                {/* Readaptation form (player already selected) */}
                {type === 'readaptation' && initialData?.player_id && dataLoaded && (
                    <ReadaptationSessionForm
                        key="readaptation-form"
                        players={players}
                        activeInjuries={activeInjuries}
                        exercises={exercises}
                        staff={staff}
                        wellness={wellness}
                        initialData={initialData}
                    />
                )}

                {/* Prevention form */}
                {type === 'prevention' && dataLoaded && (
                    <div className="max-w-7xl mx-auto">
                        <SessionForm
                            key="prevention-form"
                            type="prevention"
                            players={players}
                            activeInjuries={activeInjuries}
                            exercises={exercises}
                            staff={staff}
                            wellness={wellness}
                            initialData={initialData}
                            onSuccess={() => router.push('/sessions')}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}
