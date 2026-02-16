'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Shield, Key, Smartphone, Download, Trash2, Eye, EyeOff, Copy, Check, Fingerprint, Loader2 } from 'lucide-react'
import QRCode from 'qrcode'
import { base64URLToBuffer, bufferToBase64URL } from '@/lib/utils'

export default function SecuritySettingsClient() {
    const supabase = createClient()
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

    // Passkeys State
    const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false)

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

            if (!response.ok) {
                throw new Error(data.error || 'Error desconocido al configurar 2FA')
            }

            setSecret(data.secret)
            setBackupCodes(data.backupCodes)

            // Use the QR code URL from the server for better compatibility
            if (data.qrCode) {
                const qrUrl = await QRCode.toDataURL(data.qrCode)
                setQrCodeUrl(qrUrl)
                setShowSetup2FA(true)
            } else {
                console.error('No QR code URL returned from server')
                alert('Error al generar el código QR. Por favor, inténtalo de nuevo.')
            }
        } catch (error) {
            console.error('Error setting up 2FA:', error)
        }
    }

    async function verify2FA() {
        try {
            // Clean the code (remove spaces if any)
            const cleanCode = verificationCode.replace(/\s/g, '')

            const response = await fetch('/api/auth/2fa/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: cleanCode, secret })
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


    async function registerPasskey() {
        setIsRegisteringPasskey(true)
        try {
            // Check if WebAuthn is supported
            if (!window.PublicKeyCredential) {
                alert('Tu navegador no soporta Passkeys / WebAuthn.')
                return
            }

            // 1. Enroll (Create Factor)
            const { data: enrollData, error: enrollError } = await supabase.auth.mfa.enroll({
                factorType: 'webauthn',
                friendlyName: 'Biometría (Medsoccer Pro)'
            })

            if (enrollError) throw enrollError

            // 2. Challenge (Get Options)
            const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                factorId: enrollData.id
            })

            if (challengeError) throw challengeError

            // Prepare options for navigator.credentials.create
            // challengeData is typed as AuthMFAChallengeWebauthnResponseFields & ...
            const webauthnChallenge = (challengeData as any).webauthn
            if (!webauthnChallenge) throw new Error('No se pudo obtener el desafío WebAuthn.')

            const publicKey = webauthnChallenge.credential_options.publicKey

            // Convert text fields to Buffers
            if (typeof publicKey.challenge === 'string') {
                publicKey.challenge = base64URLToBuffer(publicKey.challenge)
            }
            if (typeof publicKey.user?.id === 'string') {
                publicKey.user.id = base64URLToBuffer(publicKey.user.id)
            }

            // 3. Create Credential (Browser Prompt)
            let credential
            try {
                credential = await navigator.credentials.create({
                    publicKey: publicKey
                })
            } catch (e: any) {
                console.warn('Credential creation cancelled/failed', e)
                await supabase.auth.mfa.unenroll({ factorId: enrollData.id })
                return
            }

            if (!credential) throw new Error('No se creó la credencial.')

            // 4. Verify (Complete Registration)
            const rawId = bufferToBase64URL((credential as any).rawId)
            const attestationObject = bufferToBase64URL((credential as any).response.attestationObject)
            const clientDataJSON = bufferToBase64URL((credential as any).response.clientDataJSON)
            const transports = (credential as any).response.getTransports ? (credential as any).response.getTransports() : []

            const verifyResponse = await supabase.auth.mfa.verify({
                factorId: enrollData.id,
                challengeId: challengeData.id,
                webauthn: {
                    rpId: webauthnChallenge.rpId || location.hostname, // Fallback or strict from challenge
                    credential_response: {
                        id: (credential as any).id,
                        rawId,
                        type: (credential as any).type,
                        response: {
                            attestationObject,
                            clientDataJSON,
                            transports
                        }
                    } as any,
                    type: 'create'
                }
            })

            if (verifyResponse.error) throw verifyResponse.error

            alert('¡Passkey (Biometría) activada con éxito!')
            setTwoFactorEnabled(true)
        } catch (error: any) {
            console.error('Error registering passkey:', error)
            alert('Error al registrar Passkey: ' + error.message)
        } finally {
            setIsRegisteringPasskey(false)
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
        setExportRequested(true)
        try {
            const response = await fetch('/api/user/export')
            if (!response.ok) throw new Error('Error al exportar datos')

            const data = await response.json()

            // Create downloadable file
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `medsoccer_data_export_${new Date().toISOString().split('T')[0]}.json`
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)

            alert('Tus datos han sido exportados correctamente.')
        } catch (error) {
            console.error('Error requesting data export:', error)
            alert('Error al exportar los datos. Inténtalo de nuevo más tarde.')
        } finally {
            setExportRequested(false)
        }
    }

    async function requestAccountDeletion() {
        if (!confirm('¿Estás seguro de que quieres eliminar tu cuenta? Esta acción es irreversible y será procesada manualmente por el equipo de soporte.')) return

        try {
            await supabase
                .from('data_export_requests')
                .insert({
                    user_id: user?.id,
                    request_type: 'delete',
                    status: 'pending'
                })

            alert('Solicitud de eliminación enviada. Recibirás un email de confirmación.')
        } catch (error) {
            console.error('Error requesting account deletion:', error)
            alert('Error al solicitar la eliminación. Inténtalo de nuevo.')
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
                            {exportRequested ? 'Exportando...' : 'Descargar mis datos (JSON)'}
                        </button>
                    </div>

                    <div>
                        <h3 className="font-bold mb-2 text-red-600">Eliminar Cuenta (Derecho al olvido)</h3>
                        <p className="text-sm text-muted-foreground mb-3">
                            Solicita el borrado permanente de tu cuenta y todos tus datos personales asociados. Esta acción es irreversible.
                        </p>
                        <button
                            onClick={requestAccountDeletion}
                            className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors font-medium text-sm"
                        >
                            <Trash2 className="w-4 h-4" />
                            Solicitar Eliminación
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
