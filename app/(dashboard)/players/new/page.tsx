'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ChevronLeft, Save, User, Mail, Lock, Eye, EyeOff, UserPlus, AlertCircle, CheckCircle } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import ImageUploader from '@/components/shared/ImageUploader'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { assignPlayerToTeams } from '@/app/actions/players'
import { useEffect } from 'react'

export default function NewPlayerPage() {
    const router = useRouter()
    const supabase = createClient()
    const { t } = useI18n()
    const { organizationId, loading: orgLoading } = useOrganizationId()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)
    const [showPassword, setShowPassword] = useState(false)
    const [createAccount, setCreateAccount] = useState(false)
    const [teams, setTeams] = useState<any[]>([])
    const [selectedTeams, setSelectedTeams] = useState<string[]>([])

    const [formData, setFormData] = useState({
        name: '',
        number: '',
        position: 'Defensa',
        status: 'disponible',
        date_of_birth: '',
        height: '',
        weight: '',
        photo_url: '',
        // Campos para cuenta de acceso
        email: '',
        password: '',
        monthly_salary: ''
    })

    useEffect(() => {
        if (!organizationId) return
        const fetchTeams = async () => {
            const { data } = await supabase
                .from('teams')
                .select('id, name')
                .eq('organization_id', organizationId)
                .is('deleted_at', null)
                .order('name')
            if (data) setTeams(data)
        }
        fetchTeams()
    }, [organizationId, supabase])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)
        setSuccess(null)

        try {
            if (!organizationId) {
                throw new Error('No organization found. Please contact support.')
            }

            if (createAccount) {
                // ===== CREAR CON CUENTA DE ACCESO =====
                if (!formData.email) {
                    throw new Error(t('players.form.error_email'))
                }
                if (!formData.password || formData.password.length < 6) {
                    throw new Error(t('players.form.error_password'))
                }

                // Separar nombre en partes
                const nameParts = formData.name.trim().split(' ')
                const firstName = nameParts[0] || formData.name
                const lastName = nameParts.slice(1).join(' ')

                // Usar la API unificada para crear usuario + auth + profile + player
                const response = await fetch('/api/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: formData.email,
                        password: formData.password,
                        userType: 'player',
                        role: 'jugador',
                        firstName,
                        lastName,
                        number: formData.number ? parseInt(formData.number) : null,
                        position: formData.position,
                        birthDate: formData.date_of_birth || null,
                        photo_url: formData.photo_url || null,
                        organizationId // Add organization_id to API call
                    })
                })

                const result = await response.json()

                if (!response.ok) {
                    throw new Error(result.error || t('players.form.error_create_user'))
                }

                // Actualizar campos adicionales que la API no maneja
                const { data: playerData } = await supabase
                    .from('players')
                    .select('id')
                    .eq('user_id', result.userId)
                    .maybeSingle()

                if (playerData) {
                    await supabase
                        .from('players')
                        .update({
                            status: formData.status,
                            height: formData.height ? parseFloat(formData.height) : null,
                            weight: formData.weight ? parseFloat(formData.weight) : null,
                            monthly_salary: formData.monthly_salary ? parseFloat(formData.monthly_salary) : 0
                        })
                        .eq('id', playerData.id)
                }

                // Asignar equipos
                const finalPlayerId = result.userId ? (await supabase.from('players').select('id').eq('user_id', result.userId).single()).data?.id : null
                if (finalPlayerId && selectedTeams.length > 0) {
                    await assignPlayerToTeams(finalPlayerId, selectedTeams)
                }

                setSuccess(`${t('players.form.success_account')} Email: ${formData.email}`)
            } else {
                // ===== CREAR SIN CUENTA (método anterior) =====
                const { email, password, ...playerData } = formData

                const { data: newPlayer, error: insertError } = await supabase
                    .from('players')
                    .insert([
                        {
                            name: playerData.name,
                            number: playerData.number ? parseInt(playerData.number) : null,
                            position: playerData.position,
                            status: playerData.status,
                            date_of_birth: playerData.date_of_birth || null,
                            height: playerData.height ? parseFloat(playerData.height) : null,
                            weight: playerData.weight ? parseFloat(playerData.weight) : null,
                            photo_url: playerData.photo_url || null,
                            organization_id: organizationId,
                            monthly_salary: playerData.monthly_salary ? parseFloat(playerData.monthly_salary) : 0
                        },
                    ])
                    .select('id')
                    .single()

                if (insertError) throw insertError

                if (newPlayer && selectedTeams.length > 0) {
                    try {
                        await assignPlayerToTeams(newPlayer.id, selectedTeams)
                    } catch (teamError: any) {
                        console.error('Error assigning teams:', teamError)
                        // Note: Player IS created at this point, but teams failed
                        // We could throw or just warn. Let's throw for now to be safe.
                        throw new Error(`Jugador creado pero error al asignar equipos: ${teamError.message}`)
                    }
                }

                setSuccess(t('players.form.success_no_account'))
            }

            // Esperar un momento para mostrar el mensaje de éxito
            setTimeout(() => {
                router.push('/players')
                router.refresh()
            }, 2000)

        } catch (err: any) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const statusOptions = [
        { value: 'disponible', label: `🟢 ${t('players.available')}` },
        { value: 'return_to_performance', label: '🟢 Return to Performance' },
        { value: 'return_to_play', label: '🟢 Return to Play' },
        { value: 'alta_competitiva', label: `🟢 ${t('injuries.phases.return_competition')}` },
        { value: 'return_to_training', label: `🟡 ${t('injuries.phases.return_training')}` },
        { value: 'on_field_recovery', label: `🟡 ${t('injuries.phases.on_field')}` },
        { value: 'rehabilitacion', label: `🔴 ${t('injuries.phases.rehab')}` },
        { value: 'lesionado', label: `🔴 ${t('players.injured')}` },
    ]

    return (
        <div className="max-w-2xl mx-auto space-y-6 animate-fade-in p-4">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Link href="/players" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <ChevronLeft className="w-5 h-5 text-text-secondary" />
                </Link>
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">{t('players.form.new_title')}</h1>
                    <p className="text-text-secondary text-sm">{t('players.form.new_subtitle')}</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="card space-y-6">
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
                <div className="flex flex-col md:flex-row items-center gap-6 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <ImageUploader
                        currentImage={formData.photo_url}
                        onUploadComplete={(url) => setFormData({ ...formData, photo_url: url })}
                        bucket="images"
                        path="players"
                        label={t('players.form.upload_photo')}
                    />
                    <div className="flex-1 text-center md:text-left">
                        <h3 className="text-sm font-bold text-text-primary">{t('players.form.photo_label')}</h3>
                        <p className="text-xs text-text-secondary mt-1">
                            {t('players.form.photo_desc')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Name */}
                    <div className="md:col-span-2">
                        <label className="label">{t('players.form.name_label')}</label>
                        <input
                            required
                            type="text"
                            name="name"
                            className="input"
                            placeholder={t('players.form.name_placeholder')}
                            value={formData.name}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Number & Position */}
                    <div>
                        <label className="label">{t('players.form.number_label')}</label>
                        <input
                            type="number"
                            name="number"
                            className="input"
                            placeholder="10"
                            value={formData.number}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">{t('players.form.position_label')}</label>
                        <select
                            name="position"
                            className="input"
                            value={formData.position}
                            onChange={handleChange}
                        >
                            <option value="Portero">{t('players.positions.goalkeeper')}</option>
                            <option value="Defensa">{t('players.positions.defender')}</option>
                            <option value="Centrocampista">{t('players.positions.midfielder')}</option>
                            <option value="Delantero">{t('players.positions.forward')}</option>
                        </select>
                    </div>

                    {/* Status */}
                    <div className="md:col-span-2">
                        <label className="label">{t('players.form.status_label')}</label>
                        <select
                            name="status"
                            className="input"
                            value={formData.status}
                            onChange={handleChange}
                        >
                            {statusOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Physical Stats */}
                    <div>
                        <label className="label">{t('players.form.height_label')}</label>
                        <input
                            type="number"
                            name="height"
                            className="input"
                            placeholder="180"
                            value={formData.height}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">{t('players.form.weight_label')}</label>
                        <input
                            type="number"
                            name="weight"
                            className="input"
                            placeholder="75"
                            value={formData.weight}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label className="label">{t('players.form.birth_date_label')}</label>
                        <input
                            type="date"
                            name="date_of_birth"
                            className="input"
                            value={formData.date_of_birth}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Economic Info */}
                    <div>
                        <label className="label">Salario Mensual (€)</label>
                        <input
                            type="number"
                            name="monthly_salary"
                            className="input"
                            placeholder="0.00"
                            value={formData.monthly_salary}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Team Selection */}
                    <div className="md:col-span-2">
                        <label className="label">Asignar a Equipos</label>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                            {teams.map(team => (
                                <label key={team.id} className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors">
                                    <input
                                        type="checkbox"
                                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        checked={selectedTeams.includes(team.id)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedTeams([...selectedTeams, team.id])
                                            } else {
                                                setSelectedTeams(selectedTeams.filter(id => id !== team.id))
                                            }
                                        }}
                                    />
                                    <span className="text-sm font-medium text-text-primary">{team.name}</span>
                                </label>
                            ))}
                        </div>
                        {teams.length === 0 && (
                            <p className="text-xs text-text-secondary mt-1 italic">No hay equipos creados aún. Crea equipos en Configuración para asignarlos aquí.</p>
                        )}
                    </div>
                </div>

                {/* Sección de Cuenta de Acceso */}
                <div className="border-t border-border pt-6 mt-6">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-emerald-100 rounded-lg">
                                <UserPlus className="w-5 h-5 text-emerald-600" />
                            </div>
                            <div>
                                <h3 className="font-bold text-foreground">{t('players.form.account.title')}</h3>
                                <p className="text-xs text-muted-foreground">
                                    {t('players.form.account.subtitle')}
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
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-emerald-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                        </label>
                    </div>

                    {createAccount && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-100 dark:border-emerald-800 animate-fade-in">
                            <div>
                                <label className="label flex items-center gap-2">
                                    <Mail className="w-4 h-4" />
                                    {t('players.form.account.email_label')}
                                </label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="input"
                                    placeholder="jugador@club.com"
                                    required={createAccount}
                                />
                            </div>
                            <div>
                                <label className="label flex items-center gap-2">
                                    <Lock className="w-4 h-4" />
                                    {t('players.form.account.password_label')}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        className="input pr-10"
                                        placeholder={t('players.form.account.password_placeholder')}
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
                                <p className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30 p-2 rounded-lg">
                                    {t('players.form.account.info')}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                    <Link href="/players" className="btn btn-ghost">
                        {t('common.cancel')}
                    </Link>
                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-blue-900/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg flex items-center gap-2 disabled:opacity-50"
                    >
                        {loading ? t('common.saving') : (
                            <>
                                <Save className="w-5 h-5" />
                                {createAccount ? t('players.form.create_with_account') : t('players.form.save_btn')}
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    )
}
