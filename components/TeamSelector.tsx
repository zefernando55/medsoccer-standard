'use client'

import { useState, useEffect } from 'react'
import { ChevronDown, Users, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { usePlan } from '@/hooks/usePlan'

import { useTeamSelection } from '@/hooks/useTeamSelection'

interface Team {
    id: string
    name: string
    color: string | null
    is_default: boolean
}

interface TeamSelectorProps {
    selectedTeamId?: string | null
    onTeamChange?: (teamId: string | null) => void
    className?: string
}

export default function TeamSelector({ selectedTeamId: propTeamId, onTeamChange: propOnTeamChange, className = '' }: TeamSelectorProps) {
    const { organization } = useCurrentOrganization()
    const { hasFeature } = usePlan()
    const { selectedTeamId: hookTeamId, setSelectedTeamId: hookSetTeamId } = useTeamSelection()
    const supabase = createClient()
    const [teams, setTeams] = useState<Team[]>([])
    const [isOpen, setIsOpen] = useState(false)

    // Use hook state if props are not provided
    const effectiveSelectedTeamId = propTeamId !== undefined ? propTeamId : hookTeamId
    const effectiveSetSelectedTeamId = (id: string | null) => {
        if (propOnTeamChange) propOnTeamChange(id)
        else hookSetTeamId(id)
    }

    useEffect(() => {
        if (!organization?.id) return
        // No longer returning early if !hasFeature('team_selector')
        // We will fetch teams first to decide visibility
        fetchTeams()
    }, [organization?.id])

    const fetchTeams = async () => {
        const { data, error } = await supabase
            .from('teams')
            .select('id, name, color, is_default')
            .eq('organization_id', organization!.id)
            .is('deleted_at', null)
            .order('is_default', { ascending: false })
            .order('name')

        if (!error && data) setTeams(data)
    }

    // Selector is visible if:
    // 1. The plan includes the feature
    // 2. OR there are multiple teams (manual bypass for superadmin-created teams)
    const isVisible = hasFeature('team_selector') || teams.length > 1

    if (!isVisible) return null

    const selectedTeam = teams.find(t => t.id === effectiveSelectedTeamId)
    const displayName = selectedTeam?.name ?? 'Todos los Equipos'

    return (
        <div className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-sidebar-accent/50 hover:bg-sidebar-accent rounded-xl transition-all group"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <div
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: selectedTeam?.color ?? '#3B82F6' }}
                    >
                        <Users className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-xs font-black text-foreground truncate">{displayName}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-border rounded-2xl shadow-xl shadow-black/10 z-50 overflow-hidden animate-in slide-in-from-top-2 duration-150">
                    {/* All Teams option */}
                    <button
                        type="button"
                        onClick={() => { effectiveSetSelectedTeamId(null); setIsOpen(false) }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs font-bold transition-colors ${!effectiveSelectedTeamId ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'}`}
                    >
                        <div className="w-6 h-6 rounded-lg bg-muted flex items-center justify-center">
                            <Users className="w-3 h-3 text-muted-foreground" />
                        </div>
                        Todos los Equipos
                    </button>

                    {teams.map(team => (
                        <button
                            key={team.id}
                            type="button"
                            onClick={() => { effectiveSetSelectedTeamId(team.id); setIsOpen(false) }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs font-bold transition-colors ${effectiveSelectedTeamId === team.id ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'}`}
                        >
                            <div
                                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                style={{ backgroundColor: team.color ?? '#3B82F6' }}
                            >
                                <Users className="w-3 h-3 text-white" />
                            </div>
                            {team.name}
                            {team.is_default && (
                                <span className="ml-auto text-[9px] font-black uppercase text-muted-foreground tracking-widest">Principal</span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
