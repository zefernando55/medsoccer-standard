'use client'

import { useState, useEffect } from 'react'
import { Plus, X, ArrowLeft, Trophy, Activity, Calendar, Users, Dumbbell, Trash2, Edit2, FileText, Printer } from 'lucide-react'
import Link from 'next/link'
import SessionForm from './SessionForm'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import SessionReport from './SessionReport'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend
} from 'recharts'
import { usePermissions } from '@/hooks/usePermissions'
import { useI18n } from '@/lib/i18n/I18nContext'

interface SessionsPageClientProps {
    sessions: any[]
    players: any[]
    activeInjuries: any[]
    exercises: any[]
    canManage: boolean
}

export default function SessionsPageClient({ sessions, players, activeInjuries, exercises, canManage }: SessionsPageClientProps) {
    const { t } = useI18n()
    const { can } = usePermissions()
    const canCreate = can('sessions_readaptation', 'create') || can('sessions_prevention', 'create')

    const [filter, setFilter] = useState('all') // 'all', 'readaptation', 'prevention'
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
    const [previewSession, setPreviewSession] = useState<any>(null)
    const [previewExternalLoad, setPreviewExternalLoad] = useState<any>(null)
    const [sessionToDelete, setSessionToDelete] = useState<any>(null)
    const [isDeleting, setIsDeleting] = useState(false)
    const [clubSettings, setClubSettings] = useState<{ name: string, logo: string | null }>({ name: 'MedSoccer', logo: null })
    const [externalLoadList, setExternalLoadList] = useState<any[]>([])
    const [gpsMaxValues, setGpsMaxValues] = useState<Record<string, any>>({})

    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        const fetchAllData = async () => {
            // 1. Fetch External Load with all metrics
            const { data: loadData } = await supabase
                .from('external_load')
                .select(`
                    id, player_id, date, session_id, session_label, 
                    total_distance, player_load, total_distance_min, 
                    hsr_total, accelerations, decelerations, hmld, red_zone
                `)
                .order('date', { ascending: false })
                .limit(1000)
            setExternalLoadList(loadData || [])

            // 2. Fetch Max Values (Matches) for all players
            const { data: maxData } = await supabase
                .from('external_load')
                .select('*')
                .eq('session_type', 'match')

            if (maxData) {
                const maxes: Record<string, any> = {}
                maxData.forEach(row => {
                    if (!maxes[row.player_id]) maxes[row.player_id] = {}
                    const metrics = ['total_distance', 'player_load', 'total_distance_min', 'hsr_total', 'accelerations', 'decelerations', 'hmld', 'red_zone']
                    metrics.forEach(m => {
                        const val = Number(row[m]) || 0
                        maxes[row.player_id][m] = Math.max(maxes[row.player_id][m] || 0, val)
                    })
                })
                setGpsMaxValues(maxes)
            }
        }
        fetchAllData()
    }, [supabase])

    useEffect(() => {
        const fetchExternalLoadForPreview = async () => {
            if (!previewSession) {
                setPreviewExternalLoad(null)
                return
            }
            const { data } = await supabase
                .from('external_load')
                .select('*')
                .eq('player_id', previewSession.player_id)
                .eq('date', previewSession.session_date)
                .maybeSingle()
            setPreviewExternalLoad(data)
        }
        fetchExternalLoadForPreview()
    }, [previewSession])

    const getLabelColor = (label: string) => {
        const l = (label || '').toUpperCase()
        if (l.includes('PARTIDO') || l === 'MD') return 'bg-rose-500 text-white'
        if (l.includes('MD-1')) return 'bg-amber-500 text-white'
        if (l.includes('MD-2')) return 'bg-orange-500 text-white'
        if (l.includes('MD-3')) return 'bg-purple-500 text-white'
        if (l.includes('MD-4')) return 'bg-blue-500 text-white'
        if (l.includes('MD+1') || l.includes('MD+2')) return 'bg-emerald-500 text-white'
        return 'bg-slate-500 text-white'
    }

    const handleDeleteSession = async () => {
        if (!sessionToDelete) return
        setIsDeleting(true)
        try {
            const { error } = await supabase
                .from('sessions')
                .delete()
                .eq('id', sessionToDelete.id)

            if (error) throw error

            setSessionToDelete(null)
            router.refresh()
        } catch (error) {
            console.error('Error deleting session:', error)
            alert(t('common.error'))
        } finally {
            setIsDeleting(false)
        }
    }

    const handleDownloadPDF = async () => {
        const element = document.getElementById('session-report-print');
        if (!element) return;
        try {
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                onclone: (clonedDoc) => {
                    const style = clonedDoc.createElement('style');
                    style.innerHTML = `
                        :root {
                            --background: #ffffff !important;
                            --foreground: #000000 !important;
                            --card: #ffffff !important;
                            --card-foreground: #000000 !important;
                            --popover: #ffffff !important;
                            --popover-foreground: #000000 !important;
                            --primary: #0f172a !important;
                            --primary-foreground: #ffffff !important;
                            --secondary: #f1f5f9 !important;
                            --secondary-foreground: #0f172a !important;
                            --muted: #f1f5f9 !important;
                            --muted-foreground: #64748b !important;
                            --accent: #f1f5f9 !important;
                            --accent-foreground: #0f172a !important;
                            --destructive: #ef4444 !important;
                            --destructive-foreground: #ffffff !important;
                            --border: #e2e8f0 !important;
                            --input: #e2e8f0 !important;
                            --ring: #94a3b8 !important;
                            --radius: 0.5rem !important;
                        }
                        * { color-scheme: light !important; }
                    `;
                    clonedDoc.head.appendChild(style);
                    const el = clonedDoc.getElementById('session-report-print');
                    if (el) {
                        el.style.display = 'block';
                        el.style.width = '210mm';
                        el.style.height = '297mm';
                        el.style.padding = '12mm';
                        el.style.margin = '0';
                        el.style.overflow = 'hidden';
                    }
                }
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
            const playerName = previewSession.player?.name || players.find(p => p.id === previewSession.player_id)?.name || 'Reporte';
            pdf.save(`Sesion_${previewSession.session_number || 1}_${playerName}.pdf`);
        } catch (error) { console.error(error); }
    };

    useEffect(() => {
        const fetchClub = async () => {
            const { data } = await supabase.from('club_settings').select('*').limit(1).maybeSingle()
            if (data) setClubSettings({ name: data.club_name, logo: data.club_logo_url })
        }
        fetchClub()
    }, [])

    const filteredSessions = sessions.filter(session => {
        const matchesType = filter === 'all' ||
            (filter === 'readaptation' && session.session_type === 'readaptation') ||
            (filter === 'prevention' && session.session_type !== 'readaptation');

        const matchesPlayer = !selectedPlayerId || session.player_id === selectedPlayerId;

        return matchesType && matchesPlayer;
    })

    // --- Analytics Data ---
    const preventionSessions = sessions.filter(s => s.session_type !== 'readaptation')

    const typeCounts: Record<string, number> = {}
    preventionSessions.forEach(s => {
        const objective = s.objective || t('sessions.no_objective')
        typeCounts[objective] = (typeCounts[objective] || 0) + 1
    })
    const typeData = Object.entries(typeCounts).map(([name, value]) => ({ name, value }))
    const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4']

    const attendance: Record<string, number> = {}
    preventionSessions.forEach(s => {
        const pName = s.player?.name || 'Unknown'
        attendance[pName] = (attendance[pName] || 0) + 1
    })
    const attendanceData = Object.entries(attendance)
        .map(([name, value]) => ({ name, value: value as number }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6)

    const gymVolumeData = sessions
        .filter(s => s.gym_volume > 0)
        .slice(0, 10)
        .reverse()
        .map(s => ({
            date: new Date(s.session_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
            name: s.player?.name?.split(' ')[0] || 'Jugador',
            kg: s.gym_volume
        }))

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('sessions.title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('sessions.subtitle')}</p>
                </div>
                {canCreate && (
                    <Link
                        href="/sessions/new"
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-blue-900/20 shadow-lg hover:shadow-xl hover:scale-105 font-semibold text-lg"
                    >
                        <Plus className="w-6 h-6" />
                        {t('sessions.new_session')}
                    </Link>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mb-8">
                <div className="card bg-card p-6 rounded-[2rem] border border-border shadow-sm">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                            <Activity className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-foreground">{t('sessions.prevention_objectives')}</h3>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={typeData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                    {typeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                </Pie>
                                <Tooltip contentStyle={{ borderRadius: '1rem', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }} itemStyle={{ color: '#0f172a' }} labelStyle={{ fontWeight: 'bold', color: '#0f172a', marginBottom: '4px' }} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card bg-card p-6 rounded-[2rem] border border-border shadow-sm">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                            <Users className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-foreground">{t('sessions.top_attendance')}</h3>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={attendanceData} layout="vertical" margin={{ left: 40, right: 30 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.5} />
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 500 }} width={100} />
                                <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }} contentStyle={{ borderRadius: '1rem', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }} itemStyle={{ color: '#0f172a' }} labelStyle={{ fontWeight: 'bold', color: '#0f172a', marginBottom: '4px' }} />
                                <Bar dataKey="value" fill="#10b981" radius={[0, 10, 10, 0]} barSize={20} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card bg-card p-6 rounded-[2rem] border border-border shadow-sm md:col-span-2 xl:col-span-1">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                            <Dumbbell className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-foreground">{t('sessions.gym_volume')}</h3>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={gymVolumeData} margin={{ bottom: 10, left: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                                <XAxis dataKey="date" tick={{ fontSize: 10, fontWeight: 600 }} axisLine={false} tickLine={false} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600 }} />
                                <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }} contentStyle={{ borderRadius: '1rem', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }} itemStyle={{ color: '#0f172a' }} labelStyle={{ fontWeight: 'bold', color: '#0f172a', marginBottom: '4px' }} />
                                <Bar dataKey="kg" fill="#6366f1" radius={[10, 10, 0, 0]} barSize={25} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-6 mb-8">
                <div className="flex flex-wrap gap-3 bg-muted/30 p-2 rounded-[2rem] max-w-fit border border-border/50">
                    <button
                        onClick={() => setFilter('all')}
                        className={`px-8 py-3 rounded-2xl text-sm font-black uppercase tracking-wider transition-all duration-300 ${filter === 'all'
                            ? 'bg-white text-blue-600 shadow-[0_8px_20px_rgba(0,0,0,0.12)] border-2 border-blue-600/10 scale-105'
                            : 'text-muted-foreground hover:bg-white/50 hover:text-foreground'}`}
                    >
                        {t('sessions.filter_all')}
                    </button>
                    <button
                        onClick={() => setFilter('readaptation')}
                        className={`px-8 py-3 rounded-2xl text-sm font-black uppercase tracking-wider transition-all duration-300 ${filter === 'readaptation'
                            ? 'bg-orange-500 text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] scale-105'
                            : 'text-muted-foreground hover:bg-orange-500/10 hover:text-orange-600'}`}
                    >
                        {t('sessions.filter_readaptation')}
                    </button>
                    <button
                        onClick={() => setFilter('prevention')}
                        className={`px-8 py-3 rounded-2xl text-sm font-black uppercase tracking-wider transition-all duration-300 ${filter === 'prevention'
                            ? 'bg-blue-600 text-white shadow-[0_8px_20px_rgba(37,99,235,0.3)] scale-105'
                            : 'text-muted-foreground hover:bg-blue-600/10 hover:text-blue-600'}`}
                    >
                        {t('sessions.filter_prevention')}
                    </button>
                </div>

                <div className="flex flex-col gap-3">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest ml-2">{t('players.filter_by_player' as any) || 'Filtrar por Jugador'}</p>
                    <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                        <button
                            onClick={() => setSelectedPlayerId(null)}
                            className={`flex flex-col items-center gap-2 min-w-[80px] p-2 rounded-2xl transition-all border-2 ${!selectedPlayerId ? 'bg-primary/5 border-primary shadow-sm' : 'bg-card border-transparent hover:bg-muted'}`}
                        >
                            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                                <Users className="w-6 h-6" />
                            </div>
                            <span className="text-[10px] font-bold uppercase truncate w-full text-center">{t('common.all' as any) || 'Todos'}</span>
                        </button>
                        {players.map(player => (
                            <button
                                key={player.id}
                                onClick={() => setSelectedPlayerId(player.id === selectedPlayerId ? null : player.id)}
                                className={`flex flex-col items-center gap-2 min-w-[80px] p-2 rounded-2xl transition-all border-2 ${selectedPlayerId === player.id ? 'bg-primary/5 border-primary shadow-sm' : 'bg-card border-transparent hover:bg-muted'}`}
                            >
                                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-border shadow-sm bg-muted relative">
                                    {player.photo_url ? (
                                        <img src={player.photo_url} alt={player.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-muted-foreground font-bold text-sm">
                                            {player.name.charAt(0)}
                                        </div>
                                    )}
                                </div>
                                <span className="text-[10px] font-bold uppercase truncate w-full text-center leading-tight">
                                    {player.name.split(' ')[0]}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-4 max-h-[800px] overflow-y-auto pr-2">
                {filteredSessions.map((session) => (
                    <div key={session.id} className="relative group">
                        <Link href={`/sessions/${session.id}`} className="card bg-card border border-border p-0 hover:shadow-xl transition-all relative overflow-hidden block rounded-3xl shadow-sm hover:-translate-y-0.5 flex flex-col md:flex-row items-stretch min-h-[120px]">
                            <div className={`w-full md:w-3 h-2 md:h-auto ${session.session_type === 'readaptation' ? 'bg-orange-500' : 'bg-blue-500'}`} />
                            <div className="flex-1 p-5 md:p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
                                <div className="flex flex-row md:flex-col items-center md:items-start gap-3 w-full md:w-32 shrink-0">
                                    <div className="text-4xl font-black text-muted/30 leading-none">{session.session_type === 'prevention' ? session.session_time?.substring(0, 5) || '10:00' : `#${session.session_number}`}</div>
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-muted/50 px-2.5 py-1.5 rounded-lg whitespace-nowrap"><Calendar className="w-3.5 h-3.5" />{new Date(session.session_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 block">
                                            {(session.session_type === 'readaptation' ? t('sessions.filter_readaptation') : t('sessions.filter_prevention'))}
                                        </span>
                                        {(() => {
                                            const normalize = (d: any) => d ? String(d).split(/[T\s]/)[0] : '';
                                            const sessionDate = normalize(session.session_date);

                                            const load = externalLoadList.find(l =>
                                                String(l.player_id) === String(session.player_id) &&
                                                normalize(l.date) === sessionDate
                                            );

                                            if (!load) return null;

                                            const cleanLabel = (load.session_label || '')
                                                .toUpperCase()
                                                .replace('ENTRENAMIENTO', '')
                                                .replace('PARTIDO', '')
                                                .trim();

                                            if (!cleanLabel) return null;

                                            return (
                                                <span className={`px-2 py-1 rounded-lg ${getLabelColor(load.session_label)} text-[9px] font-black shadow-sm`}>
                                                    {cleanLabel}
                                                </span>
                                            );
                                        })()}
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground mb- group-hover:text-primary transition-colors truncate">{session.player?.name || t('sessions.unknown_player')}</h3>
                                    <p className="text-muted-foreground text-sm line-clamp-1">{session.objective || t('sessions.no_objective')}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto mt-2 md:mt-0 justify-end flex-row">
                                    {/* Etiquetas GPS (Solo Readaptación) */}
                                    {session.session_type === 'readaptation' && (() => {
                                        const normalize = (d: any) => d ? String(d).split(/[T\s]/)[0] : '';
                                        const sessionDate = normalize(session.session_date);
                                        const load = externalLoadList.find(l =>
                                            String(l.player_id) === String(session.player_id) &&
                                            normalize(l.date) === sessionDate
                                        );

                                        if (!load) return null;

                                        const playerMaxes = gpsMaxValues[session.player_id] || {};
                                        const getPct = (val: any, max: any) => {
                                            const v = Number(val) || 0;
                                            const m = Number(max) || 0;
                                            return m > 0 ? (v / m) * 100 : 0;
                                        };

                                        const getColor = (pct: number) => {
                                            if (pct < 60) return 'text-emerald-500 border-emerald-500/20';
                                            if (pct < 80) return 'text-amber-500 border-amber-500/20';
                                            return 'text-rose-500 border-rose-500/20';
                                        };

                                        const renderBadge = (label: string, pct: number) => (
                                            <div className={`flex flex-col items-center border rounded-xl px-2.5 py-1 min-w-[65px] bg-card/50 shadow-sm ${getColor(pct)}`}>
                                                <span className="text-[8px] uppercase font-black tracking-tight opacity-80 leading-none mb-0.5">{label}</span>
                                                <span className="text-[11px] font-black leading-none">{pct.toFixed(0)}%</span>
                                            </div>
                                        );

                                        const accPct = getPct(load.accelerations, playerMaxes.accelerations);
                                        const dccPct = getPct(load.decelerations, playerMaxes.decelerations);
                                        const hmldPct = getPct(load.hmld, playerMaxes.hmld);
                                        const neuroPct = (accPct + dccPct + hmldPct) / 3;

                                        return (
                                            <div className="flex items-center gap-1 mr-2">
                                                {renderBadge('Dist.', getPct(load.total_distance, playerMaxes.total_distance))}
                                                {renderBadge('P. Load', getPct(load.player_load, playerMaxes.player_load))}
                                                {renderBadge('Intens.', getPct(load.total_distance_min, playerMaxes.total_distance_min))}
                                                {renderBadge('HSR', getPct(load.hsr_total, playerMaxes.hsr_total))}
                                                {renderBadge('Neuro', neuroPct)}
                                                {renderBadge('RZ', getPct(load.red_zone, playerMaxes.red_zone))}
                                            </div>
                                        );
                                    })()}

                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold bg-primary/10 text-primary px-3 py-1.5 rounded-full whitespace-nowrap border border-primary/10"><Activity className="w-3.5 h-3.5" />{session.duration_minutes} min</div>
                                        <div className="flex items-center gap-1.5 text-xs font-semibold bg-muted text-foreground px-3 py-1.5 rounded-full whitespace-nowrap border border-border">RPE {session.rpe}</div>
                                        {session.gym_volume > 0 && (
                                            <div className="flex items-center gap-1.5 text-xs font-semibold bg-indigo-500/10 text-indigo-600 px-3 py-1.5 rounded-full whitespace-nowrap border border-indigo-500/10"><Dumbbell className="w-3.5 h-3.5" />{session.gym_volume} kg</div>
                                        )}
                                    </div>
                                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all"><ArrowLeft className="w-4 h-4 rotate-180" /></div>
                                </div>
                            </div>
                        </Link>
                        <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreviewSession(session); }} className="absolute top-4 right-4 z-20 p-3 bg-card/80 backdrop-blur rounded-2xl shadow-sm border border-border opacity-0 group-hover:opacity-100 transition-all hover:bg-primary hover:text-primary-foreground hover:scale-110 active:scale-95 translate-x-2 group-hover:translate-x-0" title={t('common.print')}><FileText className="w-5 h-5" /></button>
                        {canManage && <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSessionToDelete(session); }} className="absolute bottom-4 right-4 z-20 p-3 bg-red-500/10 text-red-600 backdrop-blur rounded-2xl shadow-sm border border-red-500/20 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-600 hover:text-white hover:scale-110 active:scale-95 translate-x-2 group-hover:translate-x-0" title={t('sessions.delete_button')}><Trash2 className="w-5 h-5" /></button>}
                    </div>
                ))}

                {sessions.length === 0 && (
                    <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border text-muted-foreground">
                        <Dumbbell className="w-12 h-12 text-muted mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-foreground">{t('sessions.empty_title')}</h3>
                        <p className="text-sm mt-1">{t('sessions.empty_text')}</p>
                    </div>
                )}
            </div>

            {previewSession && (
                <div className="fixed inset-0 z-[150] flex flex-col bg-slate-900/90 backdrop-blur-md animate-fade-in p-4 md:p-8">
                    <div className="max-w-4xl mx-auto w-full flex justify-between items-center mb-6 bg-white/10 p-4 rounded-3xl backdrop-blur-xl border border-white/10 shadow-2xl">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-primary/20 text-primary rounded-2xl"><FileText className="w-6 h-6" /></div>
                            <div>
                                <h3 className="text-white font-bold">{t('sessions.preview_title')}</h3>
                                <p className="text-white/50 text-xs uppercase tracking-widest font-bold">{t('sessions.preview_subtitle')}</p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setPreviewSession(null)} className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-2xl transition-all text-sm font-bold border border-white/10">{t('common.close')}</button>
                            <button type="button" onClick={() => window.print()} className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-all text-sm font-bold shadow-lg shadow-blue-900/40"><Printer className="w-4 h-4" />{t('common.print')}</button>
                            <button type="button" onClick={handleDownloadPDF} className="flex items-center gap-2 px-8 py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl transition-all text-sm font-bold shadow-lg shadow-black/20"><FileText className="w-4 h-4" />{t('sessions.download_pdf')}</button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto flex justify-center pb-12">
                        <div className="shadow-2xl">
                            <SessionReport
                                session={previewSession}
                                type={previewSession.session_type}
                                player={previewSession.player}
                                injury={previewSession.injury}
                                staff={null}
                                gymExercises={(() => {
                                    try {
                                        const parsed = typeof previewSession.exercises === 'string' ? JSON.parse(previewSession.exercises) : previewSession.exercises;
                                        return Array.isArray(parsed) ? parsed.filter((e: any) => e.type === 'gym') : [];
                                    } catch (e) { return []; }
                                })()}
                                fieldExercises={(() => {
                                    try {
                                        const parsed = typeof previewSession.exercises === 'string' ? JSON.parse(previewSession.exercises) : previewSession.exercises;
                                        return Array.isArray(parsed) ? parsed.filter((e: any) => e.type === 'field') : [];
                                    } catch (e) { return []; }
                                })()}
                                library={exercises}
                                clubSettings={clubSettings}
                                externalLoad={previewExternalLoad}
                            />
                        </div>
                    </div>
                </div>
            )}

            {sessionToDelete && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => !isDeleting && setSessionToDelete(null)}>
                    <div className="bg-card border border-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-6"><Trash2 className="w-10 h-10 text-red-600" /></div>
                            <h3 className="text-2xl font-black text-foreground mb-3 uppercase tracking-tight">{t('sessions.delete_title')}</h3>
                            <p className="text-muted-foreground mb-8">{t('sessions.delete_text')}</p>
                            <div className="flex gap-4 w-full">
                                <button onClick={() => setSessionToDelete(null)} disabled={isDeleting} className="btn flex-1 bg-muted hover:bg-muted/80 text-foreground py-4 rounded-2xl font-bold transition-all">{t('common.cancel')}</button>
                                <button onClick={handleDeleteSession} disabled={isDeleting} className="btn flex-1 bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-bold shadow-lg shadow-red-900/20 transition-all disabled:opacity-50">{isDeleting ? t('sessions.deleting') : t('sessions.delete_button')}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
