'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Users, Check, Loader2, GitFork } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface FamilyHistory {
    id: string
    relationship: string
    condition: string
    age_of_onset: number | null
    notes: string | null
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

export default function FamilyHistoryPortal({ playerId, organizationId, consultationId }: Props) {
    const { t } = useI18n()
    const supabase = createClient()
    const [history, setHistory] = useState<FamilyHistory[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newHistory, setNewHistory] = useState({
        relationship: '',
        condition: '',
        age_of_onset: '',
        notes: ''
    })

    useEffect(() => {
        if (playerId) fetchHistory()
    }, [playerId])

    const fetchHistory = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_family_history')
            .select('*')
            .eq('player_id', playerId)

        if (!error && data) setHistory(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newHistory.relationship || !newHistory.condition) return
        setSaving(true)
        const { error } = await supabase
            .from('player_family_history')
            .insert([{
                ...newHistory,
                age_of_onset: newHistory.age_of_onset ? parseInt(newHistory.age_of_onset) : null,
                player_id: playerId,
                organization_id: organizationId,
                consultation_id: consultationId || null
            }])

        if (!error) {
            await fetchHistory()
            setIsAdding(false)
            setNewHistory({ relationship: '', condition: '', age_of_onset: '', notes: '' })
        }
        setSaving(false)
    }

    if (!playerId) return null

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                        <Users className="w-4 h-4 text-indigo-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('medical.history.family_title')}</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? t('medical.history.cancel') : t('medical.history.add')}
                </button>
            </div>

            {isAdding && (
                <div className="p-5 bg-white border-2 border-indigo-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.relationship')}</label>
                            <input
                                placeholder={t('medical.history.relationship_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newHistory.relationship}
                                onChange={e => setNewHistory(prev => ({ ...prev, relationship: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.condition_disease')}</label>
                            <input
                                placeholder={t('medical.history.condition_disease_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newHistory.condition}
                                onChange={e => setNewHistory(prev => ({ ...prev, condition: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newHistory.relationship || !newHistory.condition}
                            className="px-6 py-2 bg-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/20"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t('medical.history.save_record')}
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-2">
                {loading ? (
                    <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground/30" /></div>
                ) : history.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic">{t('medical.history.no_family_history')}</div>
                ) : (
                    history.map(item => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-white border border-indigo-100 rounded-2xl shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                                    <GitFork className="w-4 h-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-foreground">{item.condition}</p>
                                    <p className="text-[10px] text-muted-foreground font-medium">{item.relationship} {item.age_of_onset && `• ${t('medical.history.diagnosed_at_age').replace('{age}', String(item.age_of_onset))}`}</p>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
