'use client'

import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

interface LoadAlertsProps {
    alerts: Array<{ status: 'success' | 'warning' | 'destructive', text: string }>
}

export default function LoadAlerts({ alerts }: LoadAlertsProps) {
    const { t } = useI18n()

    if (!alerts || alerts.length === 0) return null

    return (
        <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">{t('load.active_alerts')}</h3>
            {alerts.map((alert, idx) => (
                <div
                    key={idx}
                    className={`flex items-start gap-3 p-4 rounded-xl border ${alert.status === 'destructive' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                        alert.status === 'warning' ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-600' :
                            'bg-emerald-500/10 border-emerald-500/20 text-emerald-600'
                        }`}
                >
                    <div className="mt-0.5">
                        {alert.status === 'destructive' && <AlertTriangle className="w-5 h-5" />}
                        {alert.status === 'warning' && <AlertTriangle className="w-5 h-5" />}
                        {alert.status === 'success' && <CheckCircle className="w-5 h-5" />}
                    </div>
                    <div>
                        <p className="font-bold text-sm">{alert.text}</p>
                        {alert.status === 'destructive' && <p className="text-xs opacity-80 mt-1">{t('load.alert_destructive_desc')}</p>}
                        {alert.status === 'warning' && <p className="text-xs opacity-80 mt-1">{t('load.alert_warning_desc')}</p>}
                        {alert.status === 'success' && <p className="text-xs opacity-80 mt-1">{t('load.alert_success_desc')}</p>}
                    </div>
                </div>
            ))}
        </div>
    )
}
