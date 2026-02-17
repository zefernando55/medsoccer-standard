'use client'

import { useState } from 'react'
import { Shield, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import WebAuthnManager from '@/components/WebAuthnManager'
import { useTrustedDevice } from '@/hooks/useTrustedDevice'

export default function SecuritySettingsPage() {
    const { getTrustedDevices, removeDevice } = useTrustedDevice()
    const [devices, setDevices] = useState<any[]>([])
    const [loading, setLoading] = useState(false)

    const loadDevices = async () => {
        setLoading(true)
        try {
            const deviceList = await getTrustedDevices()
            setDevices(deviceList)
        } catch (error) {
            console.error('Error loading devices:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleRemoveDevice = async (deviceId: string) => {
        if (!confirm('¿Estás seguro de que quieres eliminar este dispositivo confiable?')) {
            return
        }

        try {
            await removeDevice(deviceId)
            await loadDevices()
        } catch (error) {
            console.error('Error removing device:', error)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
            <div className="max-w-4xl mx-auto p-6">
                {/* Header */}
                <div className="mb-8">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Volver al Dashboard
                    </Link>

                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                            <Shield className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">Configuración de Seguridad</h1>
                            <p className="text-gray-600 mt-1">Gestiona tus métodos de autenticación</p>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="space-y-6">
                    {/* WebAuthn / Passkeys Section */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                        <WebAuthnManager />
                    </div>

                    {/* Trusted Devices Section */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-lg font-semibold text-gray-900">Dispositivos Confiables</h3>
                                <p className="text-sm text-gray-600 mt-1">
                                    Dispositivos donde no necesitas 2FA
                                </p>
                            </div>
                            <button
                                onClick={loadDevices}
                                disabled={loading}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors disabled:opacity-50"
                            >
                                {loading ? 'Cargando...' : 'Actualizar'}
                            </button>
                        </div>

                        {devices.length > 0 ? (
                            <div className="space-y-3">
                                {devices.map((device) => (
                                    <div
                                        key={device.id}
                                        className="flex items-center justify-between p-4 bg-gray-50 rounded-xl"
                                    >
                                        <div>
                                            <p className="font-medium text-gray-900">{device.device_name}</p>
                                            <p className="text-sm text-gray-600">
                                                Último uso: {new Date(device.last_used_at).toLocaleDateString()}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                Expira: {new Date(device.expires_at).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => handleRemoveDevice(device.id)}
                                            className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-sm font-medium transition-colors"
                                        >
                                            Eliminar
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">
                                {loading ? 'Cargando dispositivos...' : 'No hay dispositivos confiables. Marca "Recordar este dispositivo" al iniciar sesión.'}
                            </div>
                        )}
                    </div>

                    {/* 2FA Info */}
                    <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl border border-blue-200 p-6">
                        <h3 className="font-semibold text-gray-900 mb-3">Autenticación de Dos Factores (2FA)</h3>
                        <p className="text-sm text-gray-700 mb-4">
                            Tu cuenta está protegida con autenticación de dos factores usando Authy.
                        </p>
                        <div className="flex items-center gap-2 text-sm text-green-700">
                            <Shield className="w-4 h-4" />
                            <span className="font-medium">2FA Activo</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
