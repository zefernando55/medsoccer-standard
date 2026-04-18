'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { User, Calendar, ArrowRight, Activity, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { useTeamSelection } from '@/hooks/useTeamSelection'
import AnatomySelector from './AnatomySelector'
import { ZONE_OPTIONS } from '@/lib/constants/zones'

interface Player {
    id: string
    name: string
    number: number | null
    photo_url: string | null
    status: string
}

interface NewInjuryClientProps {
    players: Player[]
}

export default function NewInjuryClient({ players }: NewInjuryClientProps) {
    const router = useRouter()
    const supabase = createClient()
    const { t } = useI18n()
    const { organizationId } = useOrganizationId()
    const { selectedTeamId } = useTeamSelection()
    const [loading, setLoading] = useState(false)
    const [selectedPlayer, setSelectedPlayer] = useState('')
    const [date, setDate] = useState(new Date().toISOString().split('T' as any)[0])
    const [bodyZone, setBodyZone] = useState('')
    const [bodyZonePoint, setBodyZonePoint] = useState<string | null>(null)

    const handleCreate = async () => {
        if (!selectedPlayer) return alert(t('injuries.form.error_select_player' as any))
        if (!date) return alert(t('injuries.form.error_select_date' as any))
        if (!organizationId) return alert('No organization found' as any)

        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('injuries')
                .insert({
                    player_id: selectedPlayer,
                    injury_date: date,
                    diagnosis: t('injuries.form.default_diagnosis' as any),
                    injury_type: t('injuries.form.default_type' as any),
                    body_zone: bodyZone || t('injuries.form.default_zone' as any),
                    body_zone_point: bodyZonePoint,
                    organization_id: organizationId,
                    team_id: selectedTeamId || null
                })
                .select()
                .single()

            if (error) {
                console.error('Error creating injury (full):', JSON.stringify(error, null, 2))
                throw error
            }

            // Update player status to injured
            await supabase.from('players').update({ status: 'lesionado' }).eq('id', selectedPlayer)

            router.push(`/injuries/${data.id}`)
        } catch (error: any) {
            console.error('Error creating injury:', error)
            alert(`${t('injuries.form.error_creating' as any)}${error.message || JSON.stringify(error) || 'Unknown error'}`)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-3xl mx-auto py-12 px-4 animate-fade-in">
            <Link href="/injuries" className="inline-flex items-center text-gray-500 hover:text-primary mb-8 transition-colors font-bold uppercase tracking-widest text-xs">
                <ChevronLeft className="w-4 h-4 mr-1" />
                {t('injuries.form.back_to_list' as any)}
            </Link>

            <div className="card bg-blue-900 text-white p-10 md:p-14 rounded-[3rem] shadow-2xl border border-blue-800 relative overflow-hidden">
                {/* Decorative background element */}
                <div className="absolute top-0 right-0 p-40 bg-primary/50/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                <div className="flex flex-col items-center text-center relative mb-14">
                    <div className="w-24 h-24 bg-white/10 backdrop-blur-md rounded-[2rem] flex items-center justify-center mb-6 border border-white/20 shadow-inner group-hover:scale-110 transition-transform">
                        <Activity className="w-12 h-12 text-blue-300" />
                    </div>
                    <h1 className="text-5xl font-black mb-4 tracking-tighter">{t('injuries.form.new_title' as any)}</h1>
                    <p className="text-blue-200/60 max-w-md text-xl font-medium">{t('injuries.form.new_subtitle' as any)}</p>
                </div>

                <div className="space-y-10 relative max-w-xl mx-auto">
                    {/* Selected Player Preview Card */}
                    {selectedPlayer && (
                        <div className="bg-white/10 backdrop-blur-xl rounded-[2.5rem] p-8 border border-white/20 shadow-2xl animate-slide-up flex flex-col items-center gap-4 transition-all hover:bg-white/15">
                            <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-2xl relative">
                                {players.find(p => p.id === selectedPlayer)?.photo_url ? (
                                    <img
                                        src={players.find(p => p.id === selectedPlayer)?.photo_url || ''}
                                        alt="Selected player"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-blue-800 text-blue-300 text-4xl font-black">
                                        {players.find(p => p.id === selectedPlayer)?.name?.charAt(0)}
                                    </div>
                                )}
                            </div>
                            <div className="text-center">
                                <h3 className="text-3xl font-black text-white tracking-tight">
                                    {players.find(p => p.id === selectedPlayer)?.name}
                                </h3>
                                <p className="text-blue-300/60 font-black uppercase tracking-[0.3em] text-xs">
                                    #{players.find(p => p.id === selectedPlayer)?.number || '-'} • {t('players.player' as any).toUpperCase()}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Player Select */}
                    <div className="space-y-4">
                        <label className="block text-xs font-black text-blue-300/50 uppercase tracking-[0.3em] ml-4">{t('injuries.form.select_player' as any)}</label>
                        <div className="relative group">
                            <select
                                value={selectedPlayer}
                                onChange={(e) => setSelectedPlayer(e.target.value)}
                                className="w-full bg-blue-800/40 border border-primary/50 text-white text-xl rounded-[2rem] focus:ring-8 focus:ring-primary/50/20 focus:border-blue-400 block p-6 outline-none transition-all appearance-none font-black backdrop-blur-sm cursor-pointer hover:bg-blue-800/60"
                            >
                                <option value="" className="text-gray-900">{t('injuries.form.choose_player' as any)}</option>
                                {players.map((p) => (
                                    <option key={p.id} value={p.id} className="text-gray-900">
                                        {p.name} {p.number ? `(#${p.number})` : ''}
                                    </option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center px-8 pointer-events-none text-blue-400 group-hover:text-blue-200 transition-colors">
                                <User className="w-8 h-8" />
                            </div>
                        </div>
                    </div>

                    {/* Date Select */}
                    <div className="space-y-4">
                        <label className="block text-xs font-black text-blue-300/50 uppercase tracking-[0.3em] ml-4">{t('injuries.form.date_label' as any)}</label>
                        <div className="relative group">
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className="w-full bg-blue-800/40 border border-primary/50 text-white text-xl rounded-[2rem] focus:ring-8 focus:ring-primary/50/20 focus:border-blue-400 block p-6 outline-none transition-all font-black backdrop-blur-sm cursor-pointer hover:bg-blue-800/60"
                            />
                            <div className="absolute inset-y-0 right-0 flex items-center px-8 pointer-events-none text-blue-400 group-hover:text-blue-200 transition-colors">
                                <Calendar className="w-8 h-8" />
                            </div>
                        </div>
                    </div>

                    {/* Anatomy Selector Section */}
                    <div className="space-y-6 pt-6 border-t border-white/10">
                        <div className="flex flex-col gap-1 ml-4">
                            <label className="block text-xs font-black text-blue-300/50 uppercase tracking-[0.3em]">{t('injuries.form.body_zone_label' as any)}</label>
                            <p className="text-[10px] text-blue-300/30 font-bold uppercase tracking-widest italic">{t('common.anatomy_selector.subtitle' as any)}</p>
                        </div>

                        <div className="bg-white/5 backdrop-blur-md rounded-[3rem] p-6 border border-white/10">
                            <AnatomySelector
                                selectedZone={bodyZone}
                                selectedPoint={bodyZonePoint}
                                onZoneSelect={setBodyZone}
                                onPointSelect={setBodyZonePoint}
                            />
                        </div>

                        {/* Specific Zone Dropdown (Fallback/Detail) */}
                        <div className="space-y-4 px-4">
                            <label className="block text-[10px] font-black text-blue-300/40 uppercase tracking-[0.2em]">{t('injuries.form.specific_zone_label' as any)}</label>
                            <div className="relative group">
                                <select
                                    value={bodyZone}
                                    onChange={(e) => setBodyZone(e.target.value)}
                                    className="w-full bg-blue-900/60 border border-white/10 text-white text-sm rounded-2xl p-4 outline-none focus:ring-4 focus:ring-primary/20 appearance-none cursor-pointer transition-all hover:bg-blue-900/80"
                                >
                                    <option value="">{t('injuries.form.select_zone_placeholder' as any)}</option>
                                    {ZONE_OPTIONS.map((group, idx) => (
                                        <optgroup key={idx} label={t(`common.body_zones.${group.group}` as any) || group.group} className="text-gray-900 bg-white">
                                            {group.options.map((opt) => (
                                                <option key={opt} value={opt} className="text-gray-900 bg-white">
                                                    {opt.split(' - ' as any).map(part => t(`common.body_zones.${part.trim()}` as any) || part.trim()).join(' - ')}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>
                                <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-blue-400/50">
                                    <ChevronLeft className="w-4 h-4 rotate-[-90deg]" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleCreate}
                        disabled={loading || !selectedPlayer}
                        className="w-full bg-white text-blue-900 py-8 rounded-[2.5rem] text-2xl font-black flex items-center justify-center gap-4 mt-12 shadow-2xl shadow-blue-950/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-30 disabled:hover:scale-100 uppercase tracking-tighter"
                    >
                        {loading ? t('injuries.form.creating' as any) : t('injuries.form.start_record' as any)}
                        {!loading && <ArrowRight className="w-8 h-8" />}
                    </button>
                </div>
            </div>
        </div>
    )
}
