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
            <div className="card p-0 overflow-hidden flex flex-col h-full bg-card border-border">
                <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
                    <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <Bell className="w-4 h-4 text-warning" />
                        {showHistory ? t('nav.alerts.history_title' as any) : t('nav.alerts.today_title' as any)}
                    </h3>
                    {!showHistory && todayAlerts.length > 0 && (
                        <span className="flex h-2 w-2 rounded-full bg-danger animate-pulse"></span>
                    )}
                    {showHistory && (
                        <button
                            onClick={() => setShowHistory(false)}
                            className="text-[10px] font-bold text-primary uppercase tracking-wider hover:underline"
                        >
                            {t('nav.alerts.back_to_today' as any)}
                        </button>
                    )}
                </div>

                <div className="divide-y divide-border overflow-y-auto flex-1 h-[300px]">
                    {listToDisplay.length === 0 ? (
                        <div className="p-8 text-center text-muted-foreground text-sm">
                            {showHistory ? t('nav.alerts.no_history' as any) : t('nav.alerts.no_today' as any)}
                        </div>
                    ) : (
                        listToDisplay.map((alert, i) => {
                            const getTypeStyle = (type: string) => {
                                switch (type) {
                                    case 'discomfort':
                                    case 'injury':
                                        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-900/50'
                                    case 'illness':
                                        return 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 border-violet-200 dark:border-violet-900/50'
                                    case 'treatment_request':
                                        return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-900/50'
                                    case 'training_request':
                                        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-900/50'
                                    default:
                                        return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                                }
                            }

                            return (
                                <div
                                    key={`${alert.id}-${i}`}
                                    onClick={() => setSelectedAlert(alert)}
                                    className="p-4 flex gap-4 hover:bg-muted/50 transition-colors cursor-pointer group items-start"
                                >
                                    <div className={`w-2 h-2 mt-2 rounded-full flex-shrink-0 ${alert.priority === 'high' ? 'bg-danger' :
                                        alert.active === false ? 'bg-gray-300' : 'bg-warning'
                                        }`} />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center gap-2">
                                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border ${getTypeStyle(alert.type)}`}>
                                                        {alert.title}
                                                    </span>
                                                    {alert.active === false && (
                                                        <span className="text-[9px] uppercase font-bold text-success">{t('common.completed')}</span>
                                                    )}
                                                </div>
                                                <h4 className={`text-sm font-bold transition-colors truncate pr-2 ${alert.active === false ? 'text-muted-foreground font-medium' : 'text-foreground group-hover:text-primary'
                                                    }`}>
                                                    {alert.player}
                                                </h4>
                                            </div>
                                            <span className="text-[10px] text-muted-foreground flex items-center gap-1 flex-shrink-0 whitespace-nowrap font-bold">
                                                <Clock className="w-3 h-3" /> {alert.date}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1 truncate font-medium">{alert.msg}</p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-gray-300 self-center opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                            )
                        })
                    )}
                </div>

                {!showHistory ? (
                    <div className="p-3 bg-muted/30 border-t border-border text-center">
                        <button
                            onClick={() => setShowHistory(true)}
                            className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                        >
                            {t('nav.alerts.view_full_history' as any)}
                        </button>
                    </div>
                ) : (
                    <div className="p-3 bg-muted/30 border-t border-border text-center">
                        <p className="text-[10px] text-muted-foreground font-medium">{t('nav.alerts.showing_last' as any)}</p>
                    </div>
                )}
            </div>

            {/* DETAIL MODAL */}
            {selectedAlert && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-card text-card-foreground border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95">
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg 
                                    ${selectedAlert.type === 'discomfort' || selectedAlert.type === 'injury' ? 'bg-red-500/10 text-red-500' :
                                        selectedAlert.type === 'illness' ? 'bg-violet-500/10 text-violet-500' :
                                            selectedAlert.type === 'treatment_request' ? 'bg-amber-500/10 text-amber-500' :
                                                selectedAlert.type === 'training_request' ? 'bg-blue-500/10 text-blue-500' :
                                                    'bg-slate-500/10 text-slate-500'}
                                `}>
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg text-foreground">{selectedAlert.title}</h3>
                                    <p className="text-sm text-muted-foreground font-bold">{selectedAlert.date}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedAlert(null)} className="p-1 hover:bg-muted rounded-full">
                                <X className="w-5 h-5 text-muted-foreground" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="bg-muted/30 p-3 rounded-xl border border-border">
                                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1">{t('common.player')}</p>
                                <p className="font-bold text-foreground">{selectedAlert.player}</p>
                            </div>

                            <div>
                                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-2">{t('common.details')}</p>
                                <div className="text-sm text-foreground leading-relaxed bg-muted/10 p-4 border border-border rounded-xl">
                                    {selectedAlert.fullDescription || selectedAlert.msg}
                                </div>
                            </div>

                            <button
                                onClick={() => setSelectedAlert(null)}
                                className="w-full h-11 bg-primary text-primary-foreground rounded-xl font-bold transition-all hover:scale-[1.02] shadow-lg shadow-primary/20"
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
