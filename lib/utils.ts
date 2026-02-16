import { clsx, type ClassValue } from "clsx"

export function cn(...inputs: ClassValue[]) {
    return clsx(inputs)
}

export function formatDate(date: Date | string): string {
    const d = new Date(date)
    return new Intl.DateTimeFormat('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(d)
}

export function formatTime(time: string): string {
    return time.slice(0, 5) // HH:MM
}

export function getStatusColor(status: string): string {
    switch (status) {
        case 'disponible':
            return 'text-success'
        case 'en_tratamiento':
            return 'text-warning'
        case 'lesionado':
            return 'text-danger'
        default:
            return 'text-text-secondary'
    }
}

export function getStatusEmoji(status: string): string {
    switch (status) {
        case 'disponible':
            return '🟢'
        case 'en_tratamiento':
            return '🟡'
        case 'lesionado':
            return '🔴'
        default:
            return '⚪'
    }
}

export function getSeverityColor(severity: string): string {
    switch (severity) {
        case 'leve':
            return 'bg-success/10 text-success'
        case 'moderada':
            return 'bg-warning/10 text-warning'
        case 'grave':
            return 'bg-danger/10 text-danger'
        default:
            return 'bg-surface text-text-secondary'
    }
}


export function base64URLToBuffer(base64URL: string): Uint8Array {
    const base64 = base64URL.replace(/-/g, '+').replace(/_/g, '/')
    const padLen = (4 - (base64.length % 4)) % 4
    return Uint8Array.from(atob(base64 + '='.repeat(padLen)), c => c.charCodeAt(0))
}

export function bufferToBase64URL(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer)
    let string = ''
    for (const b of bytes) {
        string += String.fromCharCode(b)
    }
    return btoa(string).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}
