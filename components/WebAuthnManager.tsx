'use client'

import { useState } from 'react'
import { useWebAuthn } from '@/hooks/useWebAuthn'
import { Fingerprint, Plus, Trash2, Loader2, Shield, Check } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

export default function WebAuthnManager() {
    const { t } = useI18n()
    const { isAvailable, hasCredentials, credentials, loading, registerCredential, removeCredential, checkCredentials } = useWebAuthn()
    const [registering, setRegistering] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    const handleRegister = async () => {
        setRegistering(true)
        setError(null)
        setSuccess(false)

        try {
            const name = prompt('Nombre para esta Passkey (ej: Mi Mac, iPhone):', `Dispositivo ${new Date().toLocaleDateString()}`)
            if (!name) {
                setRegistering(false)
                return
            }
            await registerCredential(name)
            await checkCredentials()
            setSuccess(true)
            setTimeout(() => setSuccess(false), 3000)
        } catch (err: any) {
            console.error('Error registering passkey:', err)
            setError(err.message || t('common.error'))
        } finally {
            setRegistering(false)
        }
    }

    const handleRemove = async (credId: string) => {
        if (!confirm('¿Estás seguro de que quieres eliminar esta Passkey?')) return
        try {
            await removeCredential(credId)
            await checkCredentials()
        } catch (err) {
            console.error('Error removing passkey:', err)
            alert('Error al eliminar Passkey')
        }
    }

    if (!isAvailable) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                    <Shield className="w-5 h-5 text-yellow-600 mt-0.5" />
                    <div>
                        <h3 className="font-semibold text-yellow-900">{t('security.webauthn.not_available_title')}</h3>
                        <p className="text-sm text-yellow-700 mt-1">
                            {t('security.webauthn.not_available_desc')}
                        </p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <Fingerprint className="w-5 h-5 text-blue-600" />
                        {t('security.webauthn.passkeys_label')}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                        {t('security.webauthn.passkeys_desc')}
                    </p>
                </div>
                <button
                    onClick={handleRegister}
                    disabled={registering || loading}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                    {registering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {t('security.webauthn.setup_btn')}
                </button>
            </div>

            {/* List of Registered Passkeys */}
            {credentials.length > 0 ? (
                <div className="space-y-3">
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Tus Passkeys Guardadas</h4>
                    {credentials.map((pk) => (
                        <div key={pk.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                            <div className="flex items-center gap-4">
                                <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-100">
                                    <Fingerprint className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="font-bold text-sm text-gray-900">{pk.device_name || 'Dispositivo Desconocido'}</p>
                                    <p className="text-[10px] text-gray-500">Registrado el {new Date(pk.created_at).toLocaleDateString()}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => handleRemove(pk.credential_id)}
                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                                title="Eliminar Passkey"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 text-center">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Fingerprint className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="font-medium text-gray-900">{t('security.webauthn.status_empty')}</p>
                    <p className="text-sm text-gray-600 mt-1">{t('security.webauthn.status_empty_desc')}</p>
                </div>
            )}

            {/* Error/Success Feedbacks */}
            {error && (
                <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-red-500" />
                    <p className="text-sm text-red-700">{error}</p>
                </div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-100 rounded-2xl p-4 flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <p className="text-sm text-green-700">✅ {t('security.webauthn.register_success')}</p>
                </div>
            )}

            {/* Help Note */}
            <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-5">
                <div className="flex items-start gap-4">
                    <div className="bg-blue-100 p-2 rounded-lg">
                        <Shield className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                        <h4 className="font-bold text-blue-900 text-sm mb-1">{t('security.webauthn.what_are_passkeys')}</h4>
                        <ul className="text-xs text-blue-800/70 space-y-1">
                            <li>• {t('security.webauthn.benefit_biometry')}</li>
                            <li>• {t('security.webauthn.benefit_secure')}</li>
                            <li>• {t('security.webauthn.benefit_no_passwords')}</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    )
}
