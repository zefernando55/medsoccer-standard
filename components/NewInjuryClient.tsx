'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { User, Calendar, ArrowRight, Activity, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/I18nContext'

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
    const [loading, setLoading] = useState(false)
    const [selectedPlayer, setSelectedPlayer] = useState('')
    const [date, setDate] = useState(new Date().toISOString().split('T')[0])

    const handleCreate = async () => {
        if (!selectedPlayer) return alert(t('injuries.form.error_select_player'))
        if (!date) return alert(t('injuries.form.error_select_date'))

        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('injuries')
                .insert({
                    player_id: selectedPlayer,
                    injury_date: date,
                    diagnosis: t('injuries.form.default_diagnosis'),
                    injury_type: t('injuries.form.default_type'),
                    body_zone: t('injuries.form.default_zone')
                })
                .select()
                .single()

            if (error) throw error

            // Update player status to injured
            await supabase.from('players').update({ status: 'lesionado' }).eq('id', selectedPlayer)

            router.push(`/injuries/${data.id}`)
        } catch (error: any) {
            console.error('Error creating injury:', error)
            alert(t('injuries.form.error_creating') + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-3xl mx-auto py-12 px-4 animate-fade-in">
            <Link href="/injuries" className="inline-flex items-center text-gray-500 hover:text-blue-600 mb-8 transition-colors font-bold uppercase tracking-widest text-xs">
                <ChevronLeft className="w-4 h-4 mr-1" />
                {t('injuries.form.back_to_list')}
            </Link>

            <div className="card bg-blue-900 text-white p-10 md:p-14 rounded-[3rem] shadow-2xl border border-blue-800 relative overflow-hidden">
                {/* Decorative background element */}
                <div className="absolute top-0 right-0 p-40 bg-blue-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

                <div className="flex flex-col items-center text-center relative mb-12">
                    <div className="w-20 h-20 bg-white/10 backdrop-blur-md rounded-3xl flex items-center justify-center mb-6 border border-white/20 shadow-inner">
                        <Activity className="w-10 h-10 text-blue-300" />
                    </div>
                    <h1 className="text-4xl font-black mb-4 tracking-tight">{t('injuries.form.new_title')}</h1>
                    <p className="text-blue-200/60 max-w-md text-lg">{t('injuries.form.new_subtitle')}</p>
                </div>

                <div className="space-y-8 relative max-w-xl mx-auto">
                    {/* Player Select */}
                    <div className="space-y-3">
                        <label className="block text-[10px] font-black text-blue-300/60 uppercase tracking-[0.2em] ml-2">{t('injuries.form.select_player')}</label>
                        <div className="relative group">
                            <select
                                value={selectedPlayer}
                                onChange={(e) => setSelectedPlayer(e.target.value)}
                                className="w-full bg-blue-800/40 border border-blue-700/50 text-white text-lg rounded-3xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-400 block p-5 outline-none transition-all appearance-none font-bold backdrop-blur-sm cursor-pointer hover:bg-blue-800/60"
                            >
                                <option value="" className="text-gray-900">{t('injuries.form.choose_player')}</option>
                                {players.map((p) => (
                                    <option key={p.id} value={p.id} className="text-gray-900">
                                        {p.name} {p.number ? `(#${p.number})` : ''}
                                    </option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center px-6 pointer-events-none text-blue-400 group-hover:text-blue-200 transition-colors">
                                <User className="w-6 h-6" />
                            </div>
                        </div>
                    </div>

                    {/* Date Select */}
                    <div className="space-y-3">
                        <label className="block text-[10px] font-black text-blue-300/60 uppercase tracking-[0.2em] ml-2">{t('injuries.form.date_label')}</label>
                        <div className="relative group">
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className="w-full bg-blue-800/40 border border-blue-700/50 text-white text-lg rounded-3xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-400 block p-5 outline-none transition-all font-bold backdrop-blur-sm cursor-pointer hover:bg-blue-800/60"
                            />
                            <div className="absolute inset-y-0 right-0 flex items-center px-6 pointer-events-none text-blue-400 group-hover:text-blue-200 transition-colors">
                                <Calendar className="w-6 h-6" />
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleCreate}
                        disabled={loading || !selectedPlayer}
                        className="w-full bg-white text-blue-900 py-6 rounded-3xl text-xl font-black flex items-center justify-center gap-3 mt-10 shadow-xl shadow-black/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:hover:scale-100"
                    >
                        {loading ? t('injuries.form.creating') : t('injuries.form.start_record')}
                        {!loading && <ArrowRight className="w-6 h-6" />}
                    </button>
                </div>
            </div>
        </div>
    )
}
