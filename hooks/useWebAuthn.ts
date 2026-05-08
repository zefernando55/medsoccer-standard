'use client'

import { useState, useEffect } from 'react'
import { startRegistration, startAuthentication } from '@simplewebauthn/browser'
import type {
    PublicKeyCredentialCreationOptionsJSON,
    PublicKeyCredentialRequestOptionsJSON
} from '@simplewebauthn/browser'
import { createClient } from '@/lib/supabase/client'

export function useWebAuthn() {
    const [isAvailable, setIsAvailable] = useState(false)
    const [hasCredentials, setHasCredentials] = useState(false)
    const [credentials, setCredentials] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const supabase = createClient()

    useEffect(() => {
        checkAvailability()
        checkCredentials()
    }, [])

    const checkAvailability = () => {
        // Check if WebAuthn is supported
        const available = window?.PublicKeyCredential !== undefined &&
            typeof window.PublicKeyCredential === 'function'
        setIsAvailable(available)
    }

    const checkCredentials = async () => {
        try {
            // Use getSession first as it's faster and often has the user info even if AAL2 is pending
            const { data: { session } } = await supabase.auth.getSession()
            const user = session?.user

            if (user) {
                const { data, error } = await supabase
                    .from('webauthn_credentials')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false })

                if (!error) {
                    setCredentials(data || [])
                    setHasCredentials((data?.length ?? 0) > 0)
                    if ((data?.length ?? 0) > 0) {
                        localStorage.setItem('medsoccer_has_passkey', 'true')
                    }
                    return
                }
            }

            // Fallback: check local flag for discovery login
            if (localStorage.getItem('medsoccer_has_passkey') === 'true') {
                setHasCredentials(true)
            }
        } catch (error) {
            console.error('Error checking credentials:', error)
        }
    }

    const registerCredential = async (deviceName?: string) => {
        if (!isAvailable) {
            throw new Error('WebAuthn no está disponible en este navegador')
        }

        setLoading(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Usuario no autenticado')

            // 1. Get registration options from server
            const response = await fetch('/api/webauthn/register/options', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, userEmail: user.email })
            })

            if (!response.ok) {
                const errorBody = await response.json().catch(() => ({ error: 'Unknown server error' }))
                console.error('❌ Server error getting registration options:', errorBody)
                throw new Error(errorBody.details || errorBody.error || 'Error al obtener opciones de registro')
            }

            const options: PublicKeyCredentialCreationOptionsJSON = await response.json()

            // 2. Trigger browser's WebAuthn flow
            const credential = await startRegistration({ optionsJSON: options })

            // 3. Verify and save credential
            const verifyResponse = await fetch('/api/webauthn/register/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    credential,
                    userId: user.id,
                    deviceName: deviceName || 'Dispositivo Web'
                })
            })

            if (!verifyResponse.ok) {
                const errorData = await verifyResponse.json().catch(() => ({ error: 'Error desconocido' }))
                console.error('❌ [WebAuthn] Error en verificación:', errorData)
                throw new Error(errorData.details || errorData.error || 'Error al verificar credencial')
            }

            await checkCredentials()
            return true
        } catch (error: any) {
            console.error('Error registering credential:', error)
            throw error
        } finally {
            setLoading(false)
        }
    }

    const authenticate = async (callerUserId?: string) => {
        if (!isAvailable) {
            throw new Error('WebAuthn no está disponible en este navegador')
        }

        setLoading(true)
        try {
            console.log('🔐 [WebAuthn] Solicitando opciones de autenticación...')

            // 1. Get authentication options
            // We do this inside the same user gesture context. 
            // Most browsers allow this fetch as long as it's fast (< 1-2s).
            const response = await fetch('/api/webauthn/authenticate/options', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(callerUserId ? { userId: callerUserId } : {})
            })

            if (!response.ok) {
                const errText = await response.text()
                console.error('❌ [WebAuthn] Error al obtener opciones:', errText)
                throw new Error('Error al obtener opciones de autenticación')
            }

            const optionsData = await response.json()
            const { challengeId, ...options } = optionsData

            console.log('📋 [WebAuthn] Opciones recibidas:', {
                rpId: options.rpId,
                challengeId: challengeId || 'cookie',
                allowCredentialsCount: options.allowCredentials?.length
            })

            console.log('📋 [WebAuthn] Lanzando prompt del sistema...')

            // 2. Trigger browser's WebAuthn flow
            // CRITICAL: This must be called as close to the user gesture as possible.
            const credential = await startAuthentication({ optionsJSON: options })

            console.log('✅ [WebAuthn] Credencial obtenida')

            // 3. Verify credential and get session
            const verifyResponse = await fetch('/api/webauthn/authenticate/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credential, challengeId: challengeId || 'cookie' })
            })

            if (!verifyResponse.ok) {
                const errorData = await verifyResponse.json().catch(() => ({ error: 'Error desconocido' }))
                throw new Error(errorData.details || errorData.error || 'Error al verificar autenticación')
            }

            const { userId } = await verifyResponse.json()

            console.log('✅ Autenticación WebAuthn exitosa para usuario:', userId)

            // 4. Create Supabase session
            console.log('🔑 Creando sesión de Supabase...')
            const sessionResponse = await fetch('/api/webauthn/create-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId })
            })

            if (!sessionResponse.ok) {
                throw new Error('Error al crear sesión')
            }

            const { token, type } = await sessionResponse.json()

            console.log('🔑 Token recibido, verificando...')

            // 5. Verify the OTP token to create the session
            const { data, error } = await supabase.auth.verifyOtp({
                token_hash: token,
                type: type as any
            })

            if (error) {
                console.error('❌ Error verificando OTP:', error)
                throw error
            }

            console.log('✅ Sesión de Supabase creada exitosamente')

            return { success: true, userId, session: data.session }
        } catch (error: any) {
            console.error('❌ Error authenticating:', error)
            throw error
        } finally {
            setLoading(false)
        }
    }

    const removeCredential = async (credentialId: string) => {
        try {
            const { error } = await supabase
                .from('webauthn_credentials')
                .delete()
                .eq('credential_id', credentialId)

            if (error) throw error
            await checkCredentials()
            return true
        } catch (error) {
            console.error('Error removing credential:', error)
            throw error
        }
    }

    return {
        isAvailable,
        hasCredentials,
        credentials,
        loading,
        registerCredential,
        authenticate,
        removeCredential,
        checkCredentials
    }
}
