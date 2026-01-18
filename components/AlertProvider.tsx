'use client'

import { createContext, useContext, useState, useEffect } from 'react'
import { X, CheckCircle, AlertTriangle, Info, XCircle } from 'lucide-react'

interface Alert {
    id: string
    type: 'success' | 'warning' | 'danger' | 'info'
    message: string
}

interface AlertContextType {
    addAlert: (type: Alert['type'], message: string) => void
}

const AlertContext = createContext<AlertContextType | undefined>(undefined)

export function useAlert() {
    const context = useContext(AlertContext)
    if (!context) {
        throw new Error('useAlert must be used within AlertProvider')
    }
    return context
}

export function AlertProvider({ children }: { children: React.ReactNode }) {
    const [alerts, setAlerts] = useState<Alert[]>([])

    const addAlert = (type: Alert['type'], message: string) => {
        const id = Math.random().toString(36).substr(2, 9)
        setAlerts((prev) => [...prev, { id, type, message }])

        // Auto-dismiss after 5 seconds
        setTimeout(() => {
            setAlerts((prev) => prev.filter((alert) => alert.id !== id))
        }, 5000)
    }

    const removeAlert = (id: string) => {
        setAlerts((prev) => prev.filter((alert) => alert.id !== id))
    }

    return (
        <AlertContext.Provider value={{ addAlert }}>
            {children}

            {/* Alerts Container */}
            <div className="fixed top-4 right-4 z-50 space-y-3 max-w-md">
                {alerts.map((alert) => (
                    <AlertPopup key={alert.id} alert={alert} onClose={() => removeAlert(alert.id)} />
                ))}
            </div>
        </AlertContext.Provider>
    )
}

function AlertPopup({ alert, onClose }: { alert: Alert; onClose: () => void }) {
    const icons = {
        success: CheckCircle,
        warning: AlertTriangle,
        danger: XCircle,
        info: Info,
    }

    const colors = {
        success: 'bg-success/10 border-success text-success',
        warning: 'bg-warning/10 border-warning text-warning',
        danger: 'bg-danger/10 border-danger text-danger',
        info: 'bg-primary/10 border-primary text-primary',
    }

    const Icon = icons[alert.type]

    return (
        <div
            className={`
        flex items-start gap-3 p-4 rounded-lg border-l-4 shadow-strong 
        bg-white ${colors[alert.type]}
        animate-slide-in
      `}
        >
            <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <p className="flex-1 text-sm font-medium text-text-primary">{alert.message}</p>
            <button
                onClick={onClose}
                className="flex-shrink-0 hover:opacity-70 transition-opacity"
            >
                <X className="h-4 w-4" />
            </button>
        </div>
    )
}
