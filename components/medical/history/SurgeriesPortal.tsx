'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Activity, Check, Trash2, Loader2, Hospital } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Surgery {
    id: string
    surgery_type: string
    body_part: string | null
    surgery_date: string | null
    surgeon: string | null
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

export default function SurgeriesPortal({ playerId, organizationId, consultationId }: Props) {
    const { t } = useI18n()
    const supabase = createClient()
    const [surgeries, setSurgeries] = useState<Surgery[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newSurgery, setNewSurgery] = useState({
        surgery_type: '',
        body_part: '',
        surgery_date: '',
        surgeon: ''
    })

    useEffect(() => {
        if (playerId) fetchSurgeries()
    }, [playerId])

    const fetchSurgeries = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_surgeries')
            .select('*')
            .eq('player_id', playerId)
            .order('surgery_date', { ascending: false })

        if (!error && data) setSurgeries(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newSurgery.surgery_type) return
        setSaving(true)

        const preparedData = {
            ...newSurgery,
            surgery_date: newSurgery.surgery_date || null,
            player_id: playerId,
            organization_id: organizationId,
            consultation_id: consultationId || null
        }

        const { error } = await supabase
            .from('player_surgeries')
            .insert([preparedData])

        if (!error) {
            await fetchSurgeries()
            setIsAdding(false)
            setNewSurgery({ surgery_type: '', body_part: '', surgery_date: '', surgeon: '' })
        }
        setSaving(false)
    }

    if (!playerId) return null

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
                        <Activity className="w-4 h-4 text-orange-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('medical.history.surgeries_title')}</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? t('medical.history.cancel') : t('medical.history.add')}
                </button>
            </div>

            {isAdding && (
                <div className="p-5 bg-white border-2 border-orange-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.surgery_type')}</label>
                            <input
                                placeholder={t('medical.history.surgery_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newSurgery.surgery_type}
                                onChange={e => setNewSurgery(prev => ({ ...prev, surgery_type: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.body_part')}</label>
                            <input
                                placeholder={t('medical.history.body_part_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newSurgery.body_part}
                                onChange={e => setNewSurgery(prev => ({ ...prev, body_part: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.date_label_short')}</label>
                            <input
                                type="date"
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newSurgery.surgery_date}
                                onChange={e => setNewSurgery(prev => ({ ...prev, surgery_date: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.surgeon')}</label>
                            <input
                                placeholder={t('medical.history.surgeon_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newSurgery.surgeon}
                                onChange={e => setNewSurgery(prev => ({ ...prev, surgeon: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newSurgery.surgery_type}
                            className="px-6 py-2 bg-orange-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-orange-600 transition-all flex items-center gap-2 shadow-lg shadow-orange-500/20"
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
                ) : surgeries.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic">{t('medical.history.no_surgeries')}</div>
                ) : (
                    surgeries.map(surgery => (
                        <div key={surgery.id} className="flex items-center justify-between p-3 bg-white border border-orange-100 rounded-2xl shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-500 text-xs font-bold">
                                    {new Date(surgery.surgery_date || '').getFullYear() || t('medical.history.no_date')}
                                </div>
                                <div>
                                    <p className="text-sm font-black text-foreground">{surgery.surgery_type}</p>
                                    <p className="text-[10px] text-muted-foreground font-medium">{surgery.body_part} {surgery.surgeon && `• Dr. ${surgery.surgeon}`}</p>
                                </div>
                            </div>
                            <Hospital className="w-4 h-4 text-orange-300" />
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
