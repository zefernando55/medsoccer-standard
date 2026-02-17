'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { generateDeviceFingerprint, getDeviceName, getIPAddress } from '@/lib/device-fingerprint'

export function useTrustedDevice() {
    const [isDeviceTrusted, setIsDeviceTrusted] = useState(false)
    const [deviceFingerprint, setDeviceFingerprint] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        initializeDevice()
    }, [])

    const initializeDevice = async () => {
        try {
            const fingerprint = await generateDeviceFingerprint()
            setDeviceFingerprint(fingerprint)
            await checkIfDeviceTrusted(fingerprint)
        } catch (error) {
            console.error('Error initializing device:', error)
        } finally {
            setLoading(false)
        }
    }

    const checkIfDeviceTrusted = async (fingerprint: string) => {
        try {
            console.log('🔎 checkIfDeviceTrusted llamado con fingerprint:', fingerprint?.substring(0, 10) + '...')

            const { data: { user } } = await supabase.auth.getUser()
            if (!user) {
                console.log('❌ No hay usuario autenticado')
                setIsDeviceTrusted(false)
                return false
            }

            console.log('👤 Usuario encontrado:', user.id)

            const { data, error } = await supabase
                .from('trusted_devices')
                .select('id, expires_at')
                .eq('user_id', user.id)
                .eq('device_fingerprint', fingerprint)
                .gt('expires_at', new Date().toISOString())
                .single()

            console.log('🗄️ Resultado de búsqueda en DB:', { data, error })

            if (error || !data) {
                console.log('❌ Dispositivo no encontrado en trusted_devices')
                setIsDeviceTrusted(false)
                return false
            }

            // Update last_used_at
            await supabase
                .from('trusted_devices')
                .update({ last_used_at: new Date().toISOString() })
                .eq('id', data.id)

            console.log('✅ Dispositivo confiable encontrado y actualizado')
            setIsDeviceTrusted(true)
            return true
        } catch (error) {
            console.error('❌ Error checking device trust:', error)
            setIsDeviceTrusted(false)
            return false
        }
    }

    const trustDevice = async (userId: string) => {
        if (!deviceFingerprint) {
            console.error('❌ Device fingerprint not initialized')
            throw new Error('Device fingerprint not initialized')
        }

        try {
            console.log('💾 Intentando guardar dispositivo confiable...')
            console.log('   User ID:', userId)
            console.log('   Fingerprint:', deviceFingerprint.substring(0, 10) + '...')

            const deviceName = getDeviceName()
            const ipAddress = await getIPAddress()

            console.log('   Device Name:', deviceName)
            console.log('   IP Address:', ipAddress)

            const { error } = await supabase
                .from('trusted_devices')
                .upsert({
                    user_id: userId,
                    device_fingerprint: deviceFingerprint,
                    device_name: deviceName,
                    user_agent: navigator.userAgent,
                    ip_address: ipAddress,
                    last_used_at: new Date().toISOString(),
                    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
                }, {
                    onConflict: 'user_id,device_fingerprint'
                })

            if (error) {
                console.error('❌ Error al guardar en DB:', error)
                throw error
            }

            console.log('✅ Dispositivo guardado exitosamente en trusted_devices')
            setIsDeviceTrusted(true)
            return true
        } catch (error) {
            console.error('❌ Error trusting device:', error)
            throw error
        }
    }

    const untrustDevice = async () => {
        if (!deviceFingerprint) return

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { error } = await supabase
                .from('trusted_devices')
                .delete()
                .eq('user_id', user.id)
                .eq('device_fingerprint', deviceFingerprint)

            if (error) throw error

            setIsDeviceTrusted(false)
            return true
        } catch (error) {
            console.error('Error untrusting device:', error)
            throw error
        }
    }

    const getTrustedDevices = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return []

            const { data, error } = await supabase
                .from('trusted_devices')
                .select('*')
                .eq('user_id', user.id)
                .order('last_used_at', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error getting trusted devices:', error)
            return []
        }
    }

    const removeDevice = async (deviceId: string) => {
        try {
            const { error } = await supabase
                .from('trusted_devices')
                .delete()
                .eq('id', deviceId)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error removing device:', error)
            throw error
        }
    }

    return {
        isDeviceTrusted,
        deviceFingerprint,
        loading,
        trustDevice,
        untrustDevice,
        getTrustedDevices,
        removeDevice,
        checkIfDeviceTrusted: () => deviceFingerprint ? checkIfDeviceTrusted(deviceFingerprint) : Promise.resolve(false)
    }
}
