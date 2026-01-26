'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { Shield, Key, Smartphone, Download, Trash2, Eye, EyeOff, Copy, Check } from 'lucide-react'
import QRCode from 'qrcode'

export default function SecuritySettingsClient() {
    const supabase = createClientComponentClient()
    const [user, setUser] = useState<any>(null)
    const [loading, setLoading] = useState(true)

    // 2FA State
    const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)
    const [showSetup2FA, setShowSetup2FA] = useState(false)
    const [qrCodeUrl, setQrCodeUrl] = useState('')
    const [secret, setSecret] = useState('')
    const [verificationCode, setVerificationCode] = useState('')
    const [backupCodes, setBackupCodes] = useState<string[]>([])
    const [showBackupCodes, setShowBackupCodes] = useState(false)

    // Sessions State
    const [sessions, setSessions] = useState<any[]>([])

    // Audit Logs State
    const [auditLogs, setAuditLogs] = useState<any[]>([])
    const [showAuditLogs, setShowAuditLogs] = useState(false)

    // Password Change State
    const [showPasswordChange, setShowPasswordChange] = useState(false)
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showCurrentPassword, setShowCurrentPassword] = useState(false)
    const [showNewPassword, setShowNewPassword] = useState(false)

    // GDPR State
    const [exportRequested, setExportRequested] = useState(false)

    useEffect(() => {
        loadSecurityData()
    }, [])

    async function loadSecurityData() {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            setUser(user)

            // Load 2FA status
            const { data: twoFAData } = await supabase
                .from('user_2fa')
                .select('*')
                .eq('user_id', user?.id)
                .single()

            setTwoFactorEnabled(twoFAData?.enabled || false)

            // Load active sessions
            const { data: sessionsData } = await supabase
                .from('user_sessions')
                .select('*')
                .eq('user_id', user?.id)
                .eq('revoked', false)
                .order('last_activity', { ascending: false })

            setSessions(sessionsData || [])

        } catch (error) {
            console.error('Error loading security data:', error)
        } finally {
            setLoading(false)
        }
    }

    async function setup2FA() {
        try {
            // Generate TOTP secret
            const response = await fetch('/api/auth/2fa/setup', { method: 'POST' })
            const data = await response.json()

            setSecret(data.secret)
            setBackupCodes(data.backupCodes)

            // Generate QR code
            const otpauthUrl = `otpauth://totp/MedsoccerPro:${user?.email}?secret=${data.secret}&issuer=MedsoccerPro`
            const qrUrl = await QRCode.toDataURL(otpauthUrl)
            setQrCodeUrl(qrUrl)

            setShowSetup2FA(true)
        } catch (error) {
            console.error('Error setting up 2FA:', error)
        }
    }

    async function verify2FA() {
        try {
            const response = await fetch('/api/auth/2fa/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: verificationCode, secret })
            })

            if (response.ok) {
                setTwoFactorEnabled(true)
                setShowSetup2FA(false)
                setShowBackupCodes(true)
                alert('¡2FA activado correctamente!')
            } else {
                alert('Código incorrecto. Inténtalo de nuevo.')
            }
        } catch (error) {
            console.error('Error verifying 2FA:', error)
        }
    }

    async function disable2FA() {
        if (!confirm('¿Estás seguro de que quieres desactivar la autenticación de dos factores?')) return

        try {
            await fetch('/api/auth/2fa/disable', { method: 'POST' })
            setTwoFactorEnabled(false)
            alert('2FA desactivado')
        } catch (error) {
            console.error('Error disabling 2FA:', error)
        }
    }

    async function revokeSession(sessionId: string) {
        try {
            await supabase
                .from('user_sessions')
                .update({ revoked: true, revoked_at: new Date().toISOString() })
                .eq('id', sessionId)

            setSessions(sessions.filter(s => s.id !== sessionId))
        } catch (error) {
            console.error('Error revoking session:', error)
        }
    }

    async function changePassword() {
        if (newPassword !== confirmPassword) {
            alert('Las contraseñas no coinciden')
            return
        }

        if (newPassword.length < 12) {
            alert('La contraseña debe tener al menos 12 caracteres')
            return
        }

        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword })

            if (error) throw error

            alert('Contraseña actualizada correctamente')
            setShowPasswordChange(false)
            setCurrentPassword('')
            setNewPassword('')
            setConfirmPassword('')
        } catch (error: any) {
            alert('Error al cambiar la contraseña: ' + error.message)
        }
    }

    async function requestDataExport() {
        try {
            await supabase
                .from('data_export_requests')
                .insert({
                    user_id: user?.id,
                    request_type: 'export',
                    status: 'pending'
                })

            setExportRequested(true)
            alert('Solicitud de exportación enviada. Recibirás un email cuando esté lista.')
        } catch (error) {
            console.error('Error requesting data export:', error)
        }
    }

    async function loadAuditLogs() {
        try {
            const { data } = await supabase
                .from('audit_logs')
                .select('*')
                .eq('user_id', user?.id)
                .order('created_at', { ascending: false })
                .limit(50)

            setAuditLogs(data || [])
            setShowAuditLogs(true)
        } catch (error) {
            console.error('Error loading audit logs:', error)
        }
    }

    if (loading) {
        return <div className="flex items-center justify-center min-h-screen">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
    }

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            <div className="flex items-center gap-3 mb-8">
                <Shield className="w-8 h-8 text-primary" />
                <h1 className="text-3xl font-black">Configuración de Seguridad</h1>
            </div>

            {/* Two-Factor Authentication */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <Smartphone className="w-6 h-6 text-primary" />
                        <h2 className="text-xl font-bold">Autenticación de Dos Factores (2FA)</h2>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-bold ${twoFactorEnabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {twoFactorEnabled ? 'Activado' : 'Desactivado'}
                    </span>
                </div>

                <p className="text-muted-foreground mb-4">
                    Añade una capa extra de seguridad a tu cuenta requiriendo un código de tu teléfono además de tu contraseña.
                </p>

                {!twoFactorEnabled ? (
                    <button
                        onClick={setup2FA}
                        className="btn-primary"
                    >
                        Activar 2FA
                    </button>
                ) : (
                    <button
                        onClick={disable2FA}
                        className="btn-secondary"
                    >
                        Desactivar 2FA
                    </button>
                )}

                {/* 2FA Setup Modal */}
                {showSetup2FA && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-card rounded-2xl p-6 max-w-md w-full">
                            <h3 className="text-xl font-bold mb-4">Configurar 2FA</h3>

                            <div className="space-y-4">
                                <div>
                                    <p className="text-sm text-muted-foreground mb-2">
                                        1. Escanea este código QR con tu app de autenticación (Google Authenticator, Authy, etc.)
                                    </p>
                                    {qrCodeUrl && (
                                        <img src={qrCodeUrl} alt="QR Code" className="mx-auto" />
                                    )}
                                </div>

                                <div>
                                    <p className="text-sm text-muted-foreground mb-2">
                                        2. O introduce este código manualmente:
                                    </p>
                                    <code className="block bg-muted p-2 rounded text-sm font-mono">
                                        {secret}
                                    </code>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        3. Introduce el código de 6 dígitos de tu app:
                                    </label>
                                    <input
                                        type="text"
                                        value={verificationCode}
                                        onChange={(e) => setVerificationCode(e.target.value)}
                                        className="input w-full text-center text-2xl tracking-widest"
                                        maxLength={6}
                                        placeholder="000000"
                                    />
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        onClick={verify2FA}
                                        className="btn-primary flex-1"
                                        disabled={verificationCode.length !== 6}
                                    >
                                        Verificar y Activar
                                    </button>
                                    <button
                                        onClick={() => setShowSetup2FA(false)}
                                        className="btn-secondary flex-1"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Backup Codes Modal */}
                {showBackupCodes && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <div className="bg-card rounded-2xl p-6 max-w-md w-full">
                            <h3 className="text-xl font-bold mb-4">Códigos de Respaldo</h3>

                            <p className="text-sm text-muted-foreground mb-4">
                                Guarda estos códigos en un lugar seguro. Puedes usarlos para acceder a tu cuenta si pierdes acceso a tu app de autenticación.
                            </p>

                            <div className="bg-muted p-4 rounded space-y-2 mb-4">
                                {backupCodes.map((code, index) => (
                                    <div key={index} className="font-mono text-sm">
                                        {code}
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={() => setShowBackupCodes(false)}
                                className="btn-primary w-full"
                            >
                                He guardado los códigos
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Password Change */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <div className="flex items-center gap-3 mb-4">
                    <Key className="w-6 h-6 text-primary" />
                    <h2 className="text-xl font-bold">Cambiar Contraseña</h2>
                </div>

                {!showPasswordChange ? (
                    <button
                        onClick={() => setShowPasswordChange(true)}
                        className="btn-secondary"
                    >
                        Cambiar Contraseña
                    </button>
                ) : (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Nueva Contraseña</label>
                            <div className="relative">
                                <input
                                    type={showNewPassword ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="input w-full pr-10"
                                    placeholder="Mínimo 12 caracteres"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                >
                                    {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Confirmar Contraseña</label>
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="input w-full"
                            />
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={changePassword}
                                className="btn-primary flex-1"
                            >
                                Actualizar Contraseña
                            </button>
                            <button
                                onClick={() => setShowPasswordChange(false)}
                                className="btn-secondary flex-1"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Active Sessions */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <h2 className="text-xl font-bold mb-4">Sesiones Activas</h2>

                <div className="space-y-3">
                    {sessions.map((session) => (
                        <div key={session.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                            <div>
                                <p className="font-medium">{session.device_info?.browser || 'Navegador Desconocido'}</p>
                                <p className="text-sm text-muted-foreground">
                                    {session.ip_address} • {new Date(session.last_activity).toLocaleString()}
                                </p>
                            </div>
                            <button
                                onClick={() => revokeSession(session.id)}
                                className="btn-secondary text-sm"
                            >
                                Cerrar Sesión
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* GDPR - Data Export */}
            <div className="card bg-card p-6 rounded-2xl shadow-lg border border-border">
                <h2 className="text-xl font-bold mb-4">Privacidad y Datos (GDPR)</h2>

                <div className="space-y-4">
                    <div>
                        <h3 className="font-bold mb-2">Exportar mis datos</h3>
                        <p className="text-sm text-muted-foreground mb-3">
                            Solicita una copia de todos tus datos personales almacenados en Medsoccer Pro.
                        </p>
                        <button
                            onClick={requestDataExport}
                            disabled={exportRequested}
                            className="btn-secondary flex items-center gap-2"
                        >
                            <Download className="w-4 h-4" />
                            {exportRequested ? 'Solicitud Enviada' : 'Solicitar Exportación'}
                        </button>
                    </div>

                    <div>
                        <h3 className="font-bold mb-2">Registro de Actividad</h3>
                        <p className="text-sm text-muted-foreground mb-3">
                            Ver un registro de todas las acciones realizadas en tu cuenta.
                        </p>
                        <button
                            onClick={loadAuditLogs}
                            className="btn-secondary"
                        >
                            Ver Registro
                        </button>
                    </div>
                </div>
            </div>

            {/* Audit Logs Modal */}
            {showAuditLogs && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-card rounded-2xl p-6 max-w-2xl w-full max-h-[80vh] overflow-auto">
                        <h3 className="text-xl font-bold mb-4">Registro de Actividad</h3>

                        <div className="space-y-2">
                            {auditLogs.map((log) => (
                                <div key={log.id} className="p-3 bg-muted rounded text-sm">
                                    <div className="flex justify-between">
                                        <span className="font-medium">{log.action}</span>
                                        <span className="text-muted-foreground">
                                            {new Date(log.created_at).toLocaleString()}
                                        </span>
                                    </div>
                                    <p className="text-muted-foreground">
                                        {log.resource_type} • {log.ip_address}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={() => setShowAuditLogs(false)}
                            className="btn-primary w-full mt-4"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
