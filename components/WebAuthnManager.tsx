'use client'

import { useState } from 'react'
import { useWebAuthn } from '@/hooks/useWebAuthn'
import { Fingerprint, Plus, Trash2, Loader2, Shield, Check } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'

export default function WebAuthnManager() {
    const { t } = useI18n()
    const { isAvailable, hasCredentials, loading, registerCredential, removeCredential, checkCredentials } = useWebAuthn()
    const [registering, setRegistering] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    const handleRegister = async () => {
        setRegistering(true)
        setError(null)
        setSuccess(false)

        try {
            const deviceName = `${navigator.platform} - ${new Date().toLocaleDateString()}`
            await registerCredential(deviceName)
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
        <div className="space-y-4">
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
            </div>

            {/* Status */}
            <div className={`rounded-xl p-4 ${hasCredentials ? 'bg-green-50 border border-green-200' : 'bg-gray-50 border border-gray-200'}`}>
                <div className="flex items-center gap-3">
                    {hasCredentials ? (
                        <>
                            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                <Check className="w-5 h-5 text-green-600" />
                            </div>
                            <div>
                                <p className="font-medium text-green-900">{t('security.webauthn.status_configured')}</p>
                                <p className="text-sm text-green-700">{t('security.webauthn.status_configured_desc')}</p>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                                <Fingerprint className="w-5 h-5 text-gray-600" />
                            </div>
                            <div>
                                <p className="font-medium text-gray-900">{t('security.webauthn.status_empty')}</p>
                                <p className="text-sm text-gray-600">{t('security.webauthn.status_empty_desc')}</p>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                    <p className="text-sm text-red-700">{error}</p>
                </div>
            )}

            {/* Success Message */}
            {success && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <p className="text-sm text-green-700">✅ {t('security.webauthn.register_success')}</p>
                </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
                {!hasCredentials && (
                    <button
                        onClick={handleRegister}
                        disabled={registering || loading}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {registering ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                {t('security.webauthn.setting_up')}
                            </>
                        ) : (
                            <>
                                <Plus className="w-4 h-4" />
                                {t('security.webauthn.setup_btn')}
                            </>
                        )}
                    </button>
                )}
            </div>

            {/* Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h4 className="font-medium text-blue-900 mb-2">{t('security.webauthn.what_are_passkeys')}</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                    <li>• {t('security.webauthn.benefit_biometry')}</li>
                    <li>• {t('security.webauthn.benefit_secure')}</li>
                    <li>• {t('security.webauthn.benefit_no_passwords')}</li>
                    <li>• {t('security.webauthn.benefit_hardware')}</li>
                </ul>
            </div>
        </div>
    )
}
