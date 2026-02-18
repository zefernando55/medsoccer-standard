'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Camera, Mail, Lock, Eye, EyeOff, UserPlus, AlertCircle, CheckCircle } from 'lucide-react'
import ImageUploader from '@/components/shared/ImageUploader'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface StaffFormProps {
    onSuccess: () => void
    initialData?: any
}

// Mapping de roles visuales a roles del sistema
const ROLE_MAPPING: Record<string, string> = {
    'Fisioterapeuta': 'fisio',
    'Preparador / Readaptador': 'readaptador',
    'Entrenador': 'readaptador',
    'Médico': 'medico',
    'Nutricionista': 'nutricionista',
    'Psicólogo': 'medico',
    'Podólogo': 'podologo',
    'Analista': 'admin',
    'Administrador': 'admin'
}

const ROLES = [
    'Fisioterapeuta',
    'Preparador / Readaptador',
    'Entrenador',
    'Médico',
    'Nutricionista',
    'Psicólogo',
    'Podólogo',
    'Analista',
    'Administrador'
]

export default function StaffForm({ onSuccess, initialData }: StaffFormProps) {
    const [loading, setLoading] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [createAccount, setCreateAccount] = useState(!initialData) // Por defecto crear cuenta para nuevos
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)

    const [formData, setFormData] = useState({
        first_name: initialData?.first_name || '',
        last_name: initialData?.last_name || '',
        role: initialData?.role || 'Fisioterapeuta',
        email: initialData?.email || '',
        phone: initialData?.phone || '',
        photo_url: initialData?.photo_url || '',
        password: '' // Solo para nuevos usuarios
    })

    const supabase = createClient()
    const router = useRouter()
    const { organizationId } = useOrganizationId()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)
        setSuccess(null)

        try {
            if (initialData?.id) {
                // ===== ACTUALIZAR STAFF EXISTENTE =====
                const { password, ...updateData } = formData
                const { error: updateError } = await supabase
                    .from('staff')
                    .update(updateData)
                    .eq('id', initialData.id)

                if (updateError) throw updateError
                setSuccess('Staff actualizado correctamente')
            } else {
                // ===== CREAR NUEVO STAFF =====
                if (createAccount) {
                    // Validar que tenga email y password
                    if (!formData.email) {
                        throw new Error('El email es requerido para crear una cuenta de acceso')
                    }
                    if (!formData.password || formData.password.length < 6) {
                        throw new Error('La contraseña debe tener al menos 6 caracteres')
                    }

                    // Usar la API unificada para crear usuario + auth + profile + staff
                    const response = await fetch('/api/users', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            email: formData.email,
                            password: formData.password,
                            userType: 'staff',
                            role: ROLE_MAPPING[formData.role] || 'fisio',
                            firstName: formData.first_name,
                            lastName: formData.last_name,
                            organizationId
                        })
                    })

                    const result = await response.json()

                    if (!response.ok) {
                        throw new Error(result.error || 'Error al crear el usuario')
                    }

                    // Actualizar campos adicionales (phone, photo_url) que la API no maneja
                    if (formData.phone || formData.photo_url) {
                        await supabase
                            .from('staff')
                            .update({
                                phone: formData.phone,
                                photo_url: formData.photo_url,
                                role: formData.role // El rol visual completo
                            })
                            .eq('id', result.userId)
                    }

                    setSuccess(`¡Staff creado! Email: ${formData.email} | Contraseña: ${formData.password}`)
                } else {
                    // Crear solo en tabla staff (sin cuenta de acceso)
                    if (!organizationId) throw new Error('No organization found')
                    const { password, ...insertData } = formData
                    const { error: insertError } = await supabase
                        .from('staff')
                        .insert({ ...insertData, organization_id: organizationId })

                    if (insertError) throw insertError
                    setSuccess('Staff creado (sin cuenta de acceso)')
                }
            }

            // Esperar un momento para mostrar el mensaje de éxito
            setTimeout(() => {
                router.refresh()
                onSuccess()
            }, 2000)

        } catch (error: any) {
            console.error('Error:', error)
            setError(error.message || 'Error al guardar')
        } finally {
            setLoading(false)
        }
    }

    const isNewStaff = !initialData?.id

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Mensajes de error/éxito */}
            {error && (
                <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <span className="text-sm font-medium">{error}</span>
                </div>
            )}
            {success && (
                <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700">
                    <CheckCircle className="w-5 h-5 flex-shrink-0" />
                    <span className="text-sm font-medium">{success}</span>
                </div>
            )}

            {/* Photo Upload Section */}
            <div className="flex flex-col items-center gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-6">
                <ImageUploader
                    currentImage={formData.photo_url}
                    onUploadComplete={(url) => setFormData({ ...formData, photo_url: url })}
                    bucket="images"
                    path="staff"
                    label="Subir Foto Staff"
                />
                <div className="text-center">
                    <h3 className="text-sm font-bold text-text-primary">Foto de Perfil</h3>
                    <p className="text-[10px] text-text-secondary mt-1">
                        Se comprimirá automáticamente.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="label">Nombre *</label>
                    <input
                        type="text"
                        value={formData.first_name}
                        onChange={e => setFormData({ ...formData, first_name: e.target.value })}
                        className="input"
                        required
                    />
                </div>
                <div>
                    <label className="label">Apellidos *</label>
                    <input
                        type="text"
                        value={formData.last_name}
                        onChange={e => setFormData({ ...formData, last_name: e.target.value })}
                        className="input"
                        required
                    />
                </div>

                <div className="md:col-span-2">
                    <label className="label">Cargo / Rol *</label>
                    <select
                        value={formData.role}
                        onChange={e => setFormData({ ...formData, role: e.target.value })}
                        className="input"
                        required
                    >
                        {ROLES.map(r => (
                            <option key={r} value={r}>{r}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="label">Teléfono</label>
                    <input
                        type="tel"
                        value={formData.phone}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                        className="input"
                    />
                </div>


            </div>

            {/* Sección de Cuenta de Acceso - Solo para nuevos */}
            {isNewStaff && (
                <div className="border-t border-border pt-6 mt-6">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 rounded-lg">
                                <UserPlus className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <h3 className="font-bold text-foreground">Cuenta de Acceso</h3>
                                <p className="text-xs text-muted-foreground">
                                    Permite que este staff inicie sesión en la app
                                </p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={createAccount}
                                onChange={e => setCreateAccount(e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    {createAccount && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-primary/5 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800 animate-fade-in">
                            <div>
                                <label className="label flex items-center gap-2">
                                    <Mail className="w-4 h-4" />
                                    Email de acceso *
                                </label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    className="input"
                                    placeholder="staff@club.com"
                                    required={createAccount}
                                />
                            </div>
                            <div>
                                <label className="label flex items-center gap-2">
                                    <Lock className="w-4 h-4" />
                                    Contraseña temporal *
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={formData.password}
                                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                                        className="input pr-10"
                                        placeholder="Mínimo 6 caracteres"
                                        minLength={6}
                                        required={createAccount}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <p className="text-xs text-primary dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
                                    💡 El usuario podrá cambiar su contraseña después de iniciar sesión por primera vez.
                                    Asegúrate de comunicarle sus credenciales de forma segura.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="flex justify-end pt-4">
                <button
                    type="submit"
                    disabled={loading}
                    className="bg-primary hover:bg-primary text-white px-8 py-3.5 h-12 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-sm w-full md:w-auto disabled:opacity-50"
                >
                    {loading ? 'Guardando...' : initialData ? 'Actualizar Staff' : (createAccount ? 'Crear Staff con Cuenta' : 'Crear Staff')}
                </button>
            </div>
        </form>
    )
}
