'use client'

import { useState } from 'react'
import { X, Activity, Save } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

interface WellnessQuizProps {
    onClose: () => void
    onSubmit: (data: any) => void
    initialData?: any
}

export default function WellnessQuiz({ onClose, onSubmit, initialData }: WellnessQuizProps) {
    const { t } = useI18n()
    const [data, setData] = useState({
        sleep: initialData?.sleep_quality || 3,
        fatigue: initialData?.fatigue_level || 3,
        stress: initialData?.stress_level || 3,
        mood: initialData?.mood_level || 3,
        pain: initialData?.pain_level || 3
    })

    const sliders = [
        { key: 'sleep', label: t('wellness_quiz.sleep_label'), icon: '😴', desc: t('wellness_quiz.sleep_desc') },
        { key: 'fatigue', label: t('wellness_quiz.fatigue_label'), icon: '💪', desc: t('wellness_quiz.fatigue_desc') },
        { key: 'stress', label: t('wellness_quiz.stress_label'), icon: '🤯', desc: t('wellness_quiz.stress_desc') },
        { key: 'mood', label: t('wellness_quiz.mood_label'), icon: '😊', desc: t('wellness_quiz.mood_desc') },
        { key: 'pain', label: t('wellness_quiz.pain_label'), icon: '🚨', desc: t('wellness_quiz.pain_desc') }
    ]

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-blue-900/40 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-slide-up flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-6 bg-blue-600 text-white flex justify-between items-center relative overflow-hidden shrink-0">
                    <div className="absolute top-0 right-0 p-16 bg-white/10 rounded-full blur-2xl -mr-8 -mt-8"></div>
                    <div className="flex items-center gap-3 relative">
                        <div className="p-2 bg-white/20 rounded-xl">
                            <Activity className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-100/60 mb-0.5">{t('wellness_quiz.auto_report')}</p>
                            <h3 className="text-lg font-black tracking-tight">{t('wellness_quiz.title')}</h3>
                        </div>
                    </div>
                    <button onClick={onClose} className="w-9 h-9 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full transition-all relative">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                    {sliders.map((item) => (
                        <div key={item.key} className="space-y-3">
                            <div className="flex justify-between items-end">
                                <div className="flex items-center gap-3">
                                    <span className="text-xl">{item.icon}</span>
                                    <div>
                                        <label className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">{item.label}</label>
                                        <p className="text-[9px] text-muted-foreground/60 mt-0.5">{item.desc}</p>
                                    </div>
                                </div>
                                <span className={`text-2xl font-black 
                                    ${(data as any)[item.key] >= 4 ? (item.key === 'sleep' || item.key === 'mood' ? 'text-green-600' : 'text-red-600') :
                                        (data as any)[item.key] <= 2 ? (item.key === 'sleep' || item.key === 'mood' ? 'text-red-600' : 'text-green-600') : 'text-blue-600'}
                                `}>
                                    {(data as any)[item.key]}
                                </span>
                            </div>
                            <input
                                type="range"
                                min="1" max="5" step="1"
                                className="w-full h-2.5 bg-gray-100 dark:bg-zinc-800 rounded-full appearance-none cursor-pointer accent-blue-600"
                                value={(data as any)[item.key]}
                                onChange={(e) => setData({ ...data, [item.key]: parseInt(e.target.value) })}
                            />
                        </div>
                    ))}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-100 dark:border-zinc-800 shrink-0">
                    <button
                        onClick={() => onSubmit(data)}
                        className="w-full bg-blue-600 text-white py-4 rounded-[1.5rem] text-base font-black shadow-xl shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3"
                    >
                        <Save className="w-5 h-5" />
                        {t('wellness_quiz.save_btn')}
                    </button>
                </div>
            </div>
        </div>
    )
}
