'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Heart, Check, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Condition {
    id: string
    condition_name: string
    severity: 'leve' | 'moderada' | 'grave'
    treatment: string | null
    is_controlled: boolean
    diagnosed_date: string | null
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

export default function ChronicConditionsPortal({ playerId, organizationId, consultationId }: Props) {
    const { t } = useI18n()
    const supabase = createClient()
    const [conditions, setConditions] = useState<Condition[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newCondition, setNewCondition] = useState({
        condition_name: '',
        severity: 'leve' as 'leve' | 'moderada' | 'grave',
        treatment: '',
        is_controlled: false,
        diagnosed_date: ''
    })

    useEffect(() => {
        if (playerId) fetchConditions()
    }, [playerId])

    const fetchConditions = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_chronic_conditions')
            .select('*')
            .eq('player_id', playerId)
            .order('diagnosed_date', { ascending: false })

        if (!error && data) setConditions(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newCondition.condition_name) return
        setSaving(true)

        // Ensure empty date is sent as null to avoid Postgres errors
        const preparedData = {
            ...newCondition,
            diagnosed_date: newCondition.diagnosed_date || null,
            player_id: playerId,
            organization_id: organizationId,
            consultation_id: consultationId || null
        }

        const { error } = await supabase
            .from('player_chronic_conditions')
            .insert([preparedData])

        if (!error) {
            await fetchConditions()
            setIsAdding(false)
            setNewCondition({ condition_name: '', severity: 'leve', treatment: '', is_controlled: false, diagnosed_date: '' })
        }
        setSaving(false)
    }

    const toggleControl = async (id: string, currentStatus: boolean) => {
        const { error } = await supabase
            .from('player_chronic_conditions')
            .update({ is_controlled: !currentStatus })
            .eq('id', id)

        if (!error) {
            setConditions(prev => prev.map(c => c.id === id ? { ...c, is_controlled: !currentStatus } : c))
        }
    }

    const getSeverityLabel = (severity: string) => {
        switch (severity) {
            case 'grave': return t('medical.history.severity_severe')
            case 'moderada': return t('medical.history.severity_moderate')
            default: return t('medical.history.severity_mild')
        }
    }

    if (!playerId) return null

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                        <Heart className="w-4 h-4 text-red-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('medical.history.chronic_title')}</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? t('medical.history.cancel') : t('medical.history.add')}
                </button>
            </div>

            {isAdding && (
                <div className="p-5 bg-white border-2 border-red-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.condition_label')}</label>
                            <input
                                placeholder={t('medical.history.condition_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newCondition.condition_name}
                                onChange={e => setNewCondition(prev => ({ ...prev, condition_name: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.severity')}</label>
                            <select
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newCondition.severity}
                                onChange={e => setNewCondition(prev => ({ ...prev, severity: e.target.value as any }))}
                            >
                                <option value="leve">{t('medical.history.severity_mild')}</option>
                                <option value="moderada">{t('medical.history.severity_moderate')}</option>
                                <option value="grave">{t('medical.history.severity_severe')}</option>
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.diagnosis_date')}</label>
                            <input
                                type="date"
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newCondition.diagnosed_date}
                                onChange={e => setNewCondition(prev => ({ ...prev, diagnosed_date: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newCondition.condition_name}
                            className="px-6 py-2 bg-red-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-600 transition-all flex items-center gap-2 shadow-lg shadow-red-500/20"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t('medical.history.save_condition')}
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-2">
                {loading ? (
                    <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground/30" /></div>
                ) : conditions.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic">{t('medical.history.no_chronic')}</div>
                ) : (
                    conditions.map(condition => (
                        <div key={condition.id} className="flex items-center justify-between p-3 bg-white border border-red-100 rounded-2xl shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${condition.is_controlled ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                                    {condition.is_controlled ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-black text-foreground">{condition.condition_name}</p>
                                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${condition.severity === 'grave' ? 'bg-red-500 text-white' : 'bg-muted text-muted-foreground'}`}>
                                            {getSeverityLabel(condition.severity)}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground font-medium">{condition.is_controlled ? t('medical.history.controlled') : t('medical.history.needs_followup')}</p>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
