'use client'

import { useState, useEffect } from 'react'
import { Plus, X, AlertTriangle, Check, Trash2, Loader2, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Allergy {
    id: string
    allergen: string
    severity: 'leve' | 'moderada' | 'grave'
    reaction: string | null
    is_active: boolean
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

export default function AllergiesPortal({ playerId, organizationId, consultationId }: Props) {
    const { t } = useI18n()
    const supabase = createClient()
    const [allergies, setAllergies] = useState<Allergy[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    // New Allergy form state
    const [newAllergy, setNewAllergy] = useState({
        allergen: '',
        severity: 'leve' as 'leve' | 'moderada' | 'grave',
        reaction: '',
        is_active: true
    })

    useEffect(() => {
        if (playerId) {
            fetchAllergies()
        }
    }, [playerId])

    const fetchAllergies = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_allergies')
            .select('*')
            .eq('player_id', playerId)
            .order('created_at', { ascending: false })

        if (!error && data) {
            setAllergies(data)
        }
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newAllergy.allergen) return

        setSaving(true)
        const { error } = await supabase
            .from('player_allergies')
            .insert([{
                ...newAllergy,
                player_id: playerId,
                organization_id: organizationId,
                consultation_id: consultationId || null
            }])

        if (!error) {
            await fetchAllergies()
            setIsAdding(false)
            setNewAllergy({ allergen: '', severity: 'leve', reaction: '', is_active: true })
        }
        setSaving(false)
    }

    const toggleStatus = async (id: string, currentStatus: boolean) => {
        const { error } = await supabase
            .from('player_allergies')
            .update({ is_active: !currentStatus })
            .eq('id', id)

        if (!error) {
            setAllergies(prev => prev.map(a => a.id === id ? { ...a, is_active: !currentStatus } : a))
        }
    }

    const removeAllergy = async (id: string) => {
        const { error } = await supabase
            .from('player_allergies')
            .delete()
            .eq('id', id)

        if (!error) {
            setAllergies(prev => prev.filter(a => a.id !== id))
        }
    }

    const getSeverityStyles = (severity: string) => {
        switch (severity) {
            case 'grave': return 'bg-red-500/10 text-red-600 border-red-200'
            case 'moderada': return 'bg-orange-500/10 text-orange-600 border-orange-200'
            default: return 'bg-yellow-500/10 text-yellow-600 border-yellow-200'
        }
    }

    const getSeverityLabel = (severity: string) => {
        switch (severity) {
            case 'grave': return t('medical.history.severity_severe')
            case 'moderada': return t('medical.history.severity_moderate')
            default: return t('medical.history.severity_mild')
        }
    }

    if (!playerId) return (
        <div className="p-6 bg-muted/30 rounded-3xl border-2 border-dashed border-border text-center">
            <p className="text-sm text-muted-foreground font-medium">{t('medical.history.select_player_prompt')}</p>
        </div>
    )

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                        <AlertCircle className="w-4 h-4 text-emerald-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('medical.history.allergies_title')}</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? t('medical.history.cancel') : t('medical.history.allergies_add')}
                </button>
            </div>

            {/* Addition Form */}
            {isAdding && (
                <div className="p-5 bg-white border-2 border-emerald-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2 duration-300">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.allergen')}</label>
                            <input
                                placeholder={t('medical.history.allergen_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold focus:ring-2 focus:ring-emerald-500/20 outline-none"
                                value={newAllergy.allergen}
                                onChange={e => setNewAllergy(prev => ({ ...prev, allergen: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.severity')}</label>
                            <select
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newAllergy.severity}
                                onChange={e => setNewAllergy(prev => ({ ...prev, severity: e.target.value as any }))}
                            >
                                <option value="leve">{t('medical.history.severity_mild')}</option>
                                <option value="moderada">{t('medical.history.severity_moderate')}</option>
                                <option value="grave">{t('medical.history.severity_severe')}</option>
                            </select>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.reaction_notes')}</label>
                        <input
                            placeholder={t('medical.history.reaction_placeholder')}
                            className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                            value={newAllergy.reaction}
                            onChange={e => setNewAllergy(prev => ({ ...prev, reaction: e.target.value }))}
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newAllergy.allergen}
                            className="px-6 py-2 bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-600 transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t('medical.history.save_allergy')}
                        </button>
                    </div>
                </div>
            )}

            {/* List */}
            <div className="space-y-2">
                {loading ? (
                    <div className="py-8 flex justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground/30" />
                    </div>
                ) : allergies.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic">
                        {t('medical.history.no_allergies')}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-2">
                        {allergies.map(allergy => (
                            <div
                                key={allergy.id}
                                className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${allergy.is_active ? 'bg-white border-border' : 'bg-muted/30 border-transparent opacity-60'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${getSeverityStyles(allergy.severity)}`}>
                                        <AlertTriangle className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="text-sm font-black text-foreground">{allergy.allergen}</p>
                                            <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border ${getSeverityStyles(allergy.severity)}`}>
                                                {getSeverityLabel(allergy.severity)}
                                            </span>
                                        </div>
                                        {allergy.reaction && <p className="text-[10px] text-muted-foreground font-medium">{allergy.reaction}</p>}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => toggleStatus(allergy.id, allergy.is_active)}
                                        className={`p-2 rounded-xl transition-all ${allergy.is_active ? 'text-emerald-500 hover:bg-emerald-50' : 'text-muted-foreground hover:bg-muted'}`}
                                        title={allergy.is_active ? t('medical.history.mark_inactive') : t('medical.history.mark_active')}
                                    >
                                        {allergy.is_active ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeAllergy(allergy.id)}
                                        className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
