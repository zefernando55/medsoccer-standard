'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Plus, Users, Edit2, Trash2, Save, X, Loader2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { createTeam, updateTeam, deleteTeam } from '@/app/actions/admin'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

interface Team {
    id: string
    name: string
    color: string
    is_default: boolean
    created_at: string
    player_count: number
}

export default function TeamsTab() {
    const { t } = useI18n()
    const supabase = createClient()
    const { organization, loading: orgLoading } = useCurrentOrganization()
    
    const [teams, setTeams] = useState<Team[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Team Edit state
    const [editingTeam, setEditingTeam] = useState<Team | null>(null)
    const [teamName, setTeamName] = useState('')
    const [teamColor, setTeamColor] = useState('#3B82F6')
    const [teamIsDefault, setTeamIsDefault] = useState(false)
    const [savingTeam, setSavingTeam] = useState(false)
    const [isCreatingTeam, setIsCreatingTeam] = useState(false)

    useEffect(() => {
        if (organization) {
            fetchTeams()
        }
    }, [organization])

    const fetchTeams = async () => {
        if (!organization) return
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('teams')
                .select(`
                    id, 
                    name, 
                    color, 
                    is_default, 
                    created_at,
                    players:players(count)
                `)
                .eq('organization_id', organization.id)
                .is('deleted_at', null)
                .order('is_default', { ascending: false })
                .order('name', { ascending: true })

            if (error) throw error

            const formattedTeams = data.map((t: any) => ({
                ...t,
                player_count: t.players?.[0]?.count || 0
            }))

            setTeams(formattedTeams)
        } catch (err: any) {
            console.error('Error fetching teams:', err)
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleEditTeam = (team: Team) => {
        setEditingTeam(team)
        setTeamName(team.name)
        setTeamColor(team.color || '#3B82F6')
        setTeamIsDefault(team.is_default)
        setIsCreatingTeam(false)
    }

    const handleCreateTeamReset = () => {
        setEditingTeam(null)
        setTeamName('')
        setTeamColor('#3B82F6')
        setTeamIsDefault(false)
        setIsCreatingTeam(true)
    }

    const handleSaveTeam = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!organization) return
        
        setSavingTeam(true)
        try {
            let result
            if (editingTeam) {
                result = await updateTeam(organization.id, editingTeam.id, {
                    name: teamName,
                    color: teamColor,
                    is_default: teamIsDefault
                })
            } else {
                result = await createTeam(organization.id, {
                    name: teamName,
                    color: teamColor,
                    is_default: teamIsDefault
                })
            }

            if (result.success) {
                setEditingTeam(null)
                setIsCreatingTeam(false)
                fetchTeams()
            } else {
                alert(t('common.error') + ': ' + result.message)
            }
        } catch (err: any) {
            alert(t('common.error') + ': ' + err.message)
        } finally {
            setSavingTeam(false)
        }
    }

    const handleDeleteTeam = async (teamId: string, name: string) => {
        if (!organization) return
        if (!confirm(t('admin.organizations.alerts.delete_team_confirm', { name }))) return

        try {
            const result = await deleteTeam(organization.id, teamId)
            if (result.success) {
                fetchTeams()
            } else {
                alert(t('common.error') + ': ' + result.message)
            }
        } catch (err: any) {
            alert(t('common.error') + ': ' + err.message)
        }
    }

    if (orgLoading || (loading && teams.length === 0)) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            </div>
        )
    }

    return (
        <div className="animate-in fade-in duration-500 space-y-8">
            {/* Teams List Card */}
            <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-slate-200 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden">
                <div className="px-8 py-6 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50/50 dark:bg-zinc-800/50">
                    <div>
                        <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-2 text-slate-900 dark:text-white">
                            <Users className="w-5 h-5 text-indigo-600" />
                            {t('admin.organizations.teams_title')}
                        </h2>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">
                            {t('admin.organizations.teams_desc')}
                        </p>
                    </div>
                    <button
                        onClick={handleCreateTeamReset}
                        className="bg-indigo-600 hover:bg-black text-white px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shadow-lg shadow-indigo-100 dark:shadow-none"
                    >
                        <Plus className="w-4 h-4" />
                        {t('admin.organizations.add_team').toUpperCase()}
                    </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {teams.map(team => (
                        <div key={team.id} className="p-8 hover:bg-slate-50/30 dark:hover:bg-zinc-800/30 transition-colors group">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                <div className="flex items-center gap-4">
                                    <div 
                                        className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-110" 
                                        style={{ backgroundColor: team.color }}
                                    >
                                        <Users className="w-6 h-6 text-white" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <h3 className="text-xl font-black text-slate-900 dark:text-white leading-tight">{team.name}</h3>
                                            {team.is_default && (
                                                <span className="text-[9px] bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 px-3 py-1 rounded-full font-black uppercase tracking-widest border border-emerald-200 dark:border-emerald-500/20">
                                                    Default
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-500 font-bold flex items-center gap-2 mt-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                            {team.player_count} {t('players.title')}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={() => handleEditTeam(team)}
                                        className="p-3 bg-slate-50 dark:bg-zinc-800 hover:bg-white dark:hover:bg-zinc-700 rounded-2xl text-slate-400 hover:text-indigo-600 transition-all shadow-sm border border-transparent hover:border-slate-100 dark:hover:border-zinc-700"
                                        title={t('common.edit')}
                                    >
                                        <Edit2 className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteTeam(team.id, team.name)}
                                        className="p-3 bg-red-50/50 dark:bg-red-500/10 hover:bg-red-500 dark:hover:bg-red-500 rounded-2xl text-red-500 hover:text-white transition-all shadow-sm border border-transparent hover:border-red-100 dark:hover:border-red-500/20"
                                        title={t('common.delete')}
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {teams.length === 0 && (
                        <div className="p-20 text-center">
                            <div className="w-20 h-20 bg-slate-50 dark:bg-zinc-800 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 text-slate-300">
                                <Users className="w-10 h-10" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-400">{t('admin.organizations.no_teams')}</h3>
                            <button
                                onClick={handleCreateTeamReset}
                                className="mt-4 text-indigo-600 font-black uppercase text-xs tracking-widest hover:underline"
                            >
                                {t('admin.organizations.add_team')}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal */}
            {(editingTeam || isCreatingTeam) && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-[3rem] shadow-2xl border border-slate-200 dark:border-zinc-800 animate-in zoom-in-95 duration-200 overflow-hidden">
                        <div className="flex justify-between items-center bg-slate-50 dark:bg-zinc-800/50 p-10 pb-6 border-b border-slate-100 dark:border-zinc-800">
                            <div>
                                <h2 className="text-2xl font-black uppercase tracking-tight flex items-center gap-3 text-slate-900 dark:text-white">
                                    <Users className="w-6 h-6 text-indigo-600" />
                                    {editingTeam ? t('admin.organizations.edit_team.title') : t('admin.organizations.add_team')}
                                </h2>
                            </div>
                            <button 
                                onClick={() => { setEditingTeam(null); setIsCreatingTeam(false); }} 
                                className="p-3 hover:bg-slate-200 dark:hover:bg-zinc-700 rounded-2xl transition-colors text-slate-500"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveTeam} className="p-10 space-y-8">
                            <div className="space-y-2">
                                <label className="text-[11px] font-black tracking-widest uppercase text-slate-400 ml-1">
                                    {t('admin.organizations.name_label')}
                                </label>
                                <input
                                    required
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border-2 border-slate-100 dark:border-zinc-800 rounded-[1.5rem] px-6 py-4 font-bold outline-none focus:border-indigo-500 transition-all text-lg text-slate-900 dark:text-white"
                                    value={teamName}
                                    onChange={e => setTeamName(e.target.value)}
                                    placeholder="Ej: Equipo Filial, Sub-21..."
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-[11px] font-black tracking-widest uppercase text-slate-400 ml-1">
                                    {t('admin.organizations.visual_identity')}
                                </label>
                                <div className="flex items-center gap-4">
                                    <div className="relative w-16 h-16 shrink-0 group">
                                        <input
                                            type="color"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                            value={teamColor}
                                            onChange={e => setTeamColor(e.target.value)}
                                        />
                                        <div 
                                            className="w-full h-full rounded-2xl shadow-inner border-4 border-white dark:border-zinc-700 group-hover:scale-105 transition-transform"
                                            style={{ backgroundColor: teamColor }}
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        className="flex-1 bg-slate-50 dark:bg-zinc-800 border-2 border-slate-100 dark:border-zinc-800 rounded-[1.5rem] px-6 py-4 font-mono text-sm outline-none focus:border-indigo-500 transition-all text-slate-900 dark:text-white"
                                        value={teamColor}
                                        onChange={e => setTeamColor(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-4 p-6 bg-slate-50/50 dark:bg-zinc-800/50 rounded-3xl border-2 border-slate-100 dark:border-zinc-800 group cursor-pointer" onClick={() => setTeamIsDefault(!teamIsDefault)}>
                                <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${teamIsDefault ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 group-hover:border-indigo-400'}`}>
                                    {teamIsDefault && <div className="w-2.5 h-2.5 bg-white rounded-sm" />}
                                </div>
                                <span className="text-sm font-black text-slate-700 dark:text-slate-300 flex-1">
                                    {t('admin.organizations.set_default_team')}
                                </span>
                            </div>

                            <button
                                type="submit"
                                disabled={savingTeam}
                                className="w-full bg-indigo-600 hover:bg-black text-white py-5 rounded-[1.5rem] font-black uppercase tracking-widest shadow-2xl shadow-indigo-200 dark:shadow-none flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {savingTeam ? <Loader2 className="w-6 h-6 animate-spin" /> : <Save className="w-6 h-6" />}
                                {savingTeam ? t('common.saving') : t('common.save').toUpperCase()}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
