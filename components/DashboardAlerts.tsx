'use client'

import { useState } from 'react'
import { Bell, Clock, AlertTriangle, X, ChevronRight } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Alert {
    id: string
    type: string
    title: string
    player: string
    msg: string
    date: string
    priority: string
    fullDescription?: string
    active?: boolean
}

interface DashboardAlertsProps {
    todayAlerts: Alert[]
    historyAlerts: Alert[]
}

export default function DashboardAlerts({ todayAlerts, historyAlerts }: DashboardAlertsProps) {
    const { t } = useI18n()
    const [selectedAlert, setSelectedAlert] = useState<any | null>(null)
    const [showHistory, setShowHistory] = useState(false)

    const listToDisplay = showHistory ? historyAlerts : todayAlerts

    return (
        <>
            <div className="premium-card p-0 overflow-hidden flex flex-col h-full bg-card/60 backdrop-blur-sm border-white/10">
                <div className="p-6 border-b border-border/50 flex justify-between items-center bg-muted/20">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-amber-500/10 rounded-xl relative">
                            <Bell className="w-5 h-5 text-amber-500" />
                            {!showHistory && todayAlerts.length > 0 && (
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white dark:border-zinc-900 animate-pulse"></span>
                            )}
                        </div>
                        <h3 className="text-sm font-black text-foreground uppercase tracking-widest opacity-80">
                            {showHistory ? t('alerts.history_title' as any) : t('alerts.today_title' as any)}
                        </h3>
                    </div>
                    {showHistory && (
                        <button
                            onClick={() => setShowHistory(false)}
                            className="text-[10px] font-black text-primary uppercase tracking-[0.2em] hover:text-primary/70 transition-colors"
                        >
                            {t('alerts.back_to_today' as any)}
                        </button>
                    )}
                </div>

                <div className="divide-y divide-border/50 overflow-y-auto flex-1 h-[680px] custom-scrollbar">
                    {listToDisplay.length === 0 ? (
                        <div className="p-20 text-center text-muted-foreground flex flex-col items-center">
                            <Bell className="w-20 h-20 mb-6 opacity-10" />
                            <p className="text-sm font-black uppercase tracking-widest opacity-40">
                                {showHistory ? t('alerts.no_history' as any) : t('alerts.no_today' as any)}
                            </p>
                        </div>
                    ) : (
                        listToDisplay.map((alert, i) => {
                            const getTypeStyle = (type: string) => {
                                switch (type) {
                                    case 'discomfort':
                                    case 'injury':
                                        return 'bg-red-500/10 text-red-600 border-red-500/20'
                                    case 'illness':
                                        return 'bg-violet-500/10 text-violet-600 border-violet-500/20'
                                    case 'treatment_request':
                                        return 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                    case 'training_request':
                                        return 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                    default:
                                        return 'bg-slate-500/10 text-slate-600 border-slate-500/20'
                                }
                            }

                            return (
                                <div
                                    key={`${alert.id}-${i}`}
                                    onClick={() => setSelectedAlert(alert)}
                                    className="p-6 flex gap-5 hover:bg-primary/5 transition-all cursor-pointer group items-center relative"
                                >
                                    <div className={`absolute left-0 w-1 h-0 group-hover:h-1/2 bg-primary transition-all duration-300 rounded-r-full`} />

                                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-sm ${alert.priority === 'high' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]' :
                                        alert.active === false ? 'bg-slate-300' : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                        }`} />

                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="flex flex-col gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border shadow-sm ${getTypeStyle(alert.type)}`}>
                                                        {alert.title}
                                                    </span>
                                                    {alert.active === false && (
                                                        <span className="text-[9px] uppercase font-black text-emerald-600 tracking-widest">{t('common.completed')}</span>
                                                    )}
                                                </div>
                                                <h4 className={`text-lg font-black tracking-tight transition-colors truncate pr-4 ${alert.active === false ? 'text-muted-foreground opacity-60' : 'text-foreground group-hover:text-primary'
                                                    }`}>
                                                    {alert.player}
                                                </h4>
                                            </div>
                                            <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 shrink-0 font-black uppercase tracking-widest opacity-40">
                                                <Clock className="w-3.5 h-3.5" /> {alert.date}
                                            </div>
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-1 font-medium opacity-70 group-hover:opacity-100 transition-opacity">{alert.msg}</p>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:bg-primary group-hover:text-white transition-all transform translate-x-2 group-hover:translate-x-0 duration-300">
                                        <ChevronRight className="w-5 h-5" />
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>

                {!showHistory ? (
                    <div className="p-4 bg-muted/20 border-t border-border/50 text-center">
                        <button
                            onClick={() => setShowHistory(true)}
                            className="text-[10px] font-black text-primary uppercase tracking-[0.2em] hover:bg-primary/10 px-6 py-2 rounded-xl transition-all"
                        >
                            {t('alerts.view_full_history' as any)}
                        </button>
                    </div>
                ) : (
                    <div className="p-4 bg-muted/20 border-t border-border/50 text-center">
                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] opacity-40">{t('alerts.showing_last' as any)}</p>
                    </div>
                )}
            </div>

            {/* DETAIL MODAL */}
            {selectedAlert && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in" onClick={() => setSelectedAlert(null)}>
                    <div className="bg-card text-card-foreground border border-white/10 rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-300 relative overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-2xl pointer-events-none" />

                        <div className="flex justify-between items-start mb-8 relative z-10">
                            <div className="flex items-center gap-4">
                                <div className={`p-4 rounded-[1.25rem] shadow-inner
                                    ${selectedAlert.type === 'discomfort' || selectedAlert.type === 'injury' ? 'bg-red-500/10 text-red-500' :
                                        selectedAlert.type === 'illness' ? 'bg-violet-500/10 text-violet-500' :
                                            selectedAlert.type === 'treatment_request' ? 'bg-amber-500/10 text-amber-500' :
                                                selectedAlert.type === 'training_request' ? 'bg-blue-500/10 text-blue-500' :
                                                    'bg-slate-500/10 text-slate-500'}
                                `}>
                                    <AlertTriangle className="w-8 h-8" />
                                </div>
                                <div>
                                    <h3 className="font-black text-2xl text-foreground tracking-tight">{selectedAlert.title}</h3>
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] font-black opacity-40 mt-1">{selectedAlert.date}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedAlert(null)} className="p-2 hover:bg-muted rounded-2xl transition-all">
                                <X className="w-6 h-6 text-muted-foreground" />
                            </button>
                        </div>

                        <div className="space-y-6 relative z-10">
                            <div className="bg-primary/5 p-5 rounded-[1.5rem] border border-primary/10 shadow-inner">
                                <p className="text-[10px] text-primary uppercase font-black tracking-[0.2em] mb-2 opacity-60 italic">{t('common.player')}</p>
                                <p className="font-black text-xl text-foreground tracking-tight">{selectedAlert.player}</p>
                            </div>

                            <div className="bg-muted/30 p-6 rounded-[1.5rem] border border-border/50">
                                <p className="text-[10px] text-muted-foreground uppercase font-black tracking-[0.2em] mb-3 opacity-60 italic">{t('common.details')}</p>
                                <div className="text-sm text-foreground leading-relaxed font-medium">
                                    {selectedAlert.fullDescription || selectedAlert.msg}
                                </div>
                            </div>

                            <button
                                onClick={() => setSelectedAlert(null)}
                                className="w-full py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-[1.02] shadow-xl shadow-primary/20 active:scale-95"
                            >
                                {t('common.understood')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
