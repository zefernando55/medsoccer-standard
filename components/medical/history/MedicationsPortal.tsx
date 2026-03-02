'use client'

import { useState, useEffect } from 'react'
import { Plus, X, Pill, Check, Trash2, Loader2, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Medication {
    id: string
    medication_name: string
    dosage: string | null
    frequency: string | null
    reason: string | null
    is_active: boolean
    start_date: string | null
}

interface Props {
    playerId: string
    organizationId: string
    consultationId?: string
}

export default function MedicationsPortal({ playerId, organizationId, consultationId }: Props) {
    const { t } = useI18n()
    const supabase = createClient()
    const [medications, setMedications] = useState<Medication[]>([])
    const [loading, setLoading] = useState(true)
    const [isAdding, setIsAdding] = useState(false)
    const [saving, setSaving] = useState(false)

    const [newMed, setNewMed] = useState({
        medication_name: '',
        dosage: '',
        frequency: '',
        reason: '',
        start_date: new Date().toISOString().split('T')[0],
        is_active: true
    })

    useEffect(() => {
        if (playerId) fetchMedications()
    }, [playerId])

    const fetchMedications = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('player_medications')
            .select('*')
            .eq('player_id', playerId)
            .order('is_active', { ascending: false })
            .order('created_at', { ascending: false })

        if (!error && data) setMedications(data)
        setLoading(false)
    }

    const handleAdd = async () => {
        if (!newMed.medication_name) return
        setSaving(true)

        const preparedData = {
            ...newMed,
            start_date: newMed.start_date || null,
            player_id: playerId,
            organization_id: organizationId,
            consultation_id: consultationId || null
        }

        const { error } = await supabase
            .from('player_medications')
            .insert([preparedData])

        if (!error) {
            await fetchMedications()
            setIsAdding(false)
            setNewMed({ medication_name: '', dosage: '', frequency: '', reason: '', start_date: new Date().toISOString().split('T')[0], is_active: true })
        }
        setSaving(false)
    }

    const toggleStatus = async (id: string, currentStatus: boolean) => {
        const { error } = await supabase
            .from('player_medications')
            .update({ is_active: !currentStatus, end_date: !currentStatus ? null : new Date().toISOString().split('T')[0] })
            .eq('id', id)

        if (!error) {
            setMedications(prev => prev.map(m => m.id === id ? { ...m, is_active: !currentStatus } : m))
        }
    }

    if (!playerId) return null

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pl-1">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                        <Pill className="w-4 h-4 text-blue-500" />
                    </div>
                    <label className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('medical.history.medications_title')}</label>
                </div>
                <button
                    type="button"
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                    {isAdding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {isAdding ? t('medical.history.cancel') : t('medical.history.add')}
                </button>
            </div>

            {isAdding && (
                <div className="p-5 bg-white border-2 border-blue-500/20 rounded-2xl space-y-4 animate-in slide-in-from-top-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.medication_label')}</label>
                            <input
                                placeholder={t('medical.history.medication_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={newMed.medication_name}
                                onChange={e => setNewMed(prev => ({ ...prev, medication_name: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-muted-foreground uppercase pl-1">{t('medical.history.dosage_frequency')}</label>
                            <input
                                placeholder={t('medical.history.dosage_placeholder')}
                                className="w-full h-10 bg-muted/50 border border-border rounded-xl px-3 text-sm font-bold outline-none"
                                value={`${newMed.dosage} ${newMed.frequency}`.trim()}
                                onChange={e => {
                                    const parts = e.target.value.split(',')
                                    setNewMed(prev => ({ ...prev, dosage: parts[0] || '', frequency: parts[1] || '' }))
                                }}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end pt-2">
                        <button
                            type="button"
                            onClick={handleAdd}
                            disabled={saving || !newMed.medication_name}
                            className="px-6 py-2 bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-600 transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20"
                        >
                            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t('medical.history.save_medication')}
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-2">
                {loading ? (
                    <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground/30" /></div>
                ) : medications.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground italic">{t('medical.history.no_medications')}</div>
                ) : (
                    medications.map(med => (
                        <div key={med.id} className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${med.is_active ? 'bg-white border-blue-100 shadow-sm' : 'bg-muted/30 opacity-60'}`}>
                            <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${med.is_active ? 'bg-blue-500/10 text-blue-500' : 'bg-muted text-muted-foreground'}`}>
                                    <Pill className="w-4 h-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-foreground">{med.medication_name}</p>
                                    <p className="text-[10px] text-muted-foreground font-medium">{med.dosage} • {med.frequency}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => toggleStatus(med.id, med.is_active)}
                                className={`p-2 rounded-xl transition-all ${med.is_active ? 'text-blue-500 hover:bg-blue-50' : 'text-muted-foreground hover:bg-muted'}`}
                            >
                                {med.is_active ? <Check className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
