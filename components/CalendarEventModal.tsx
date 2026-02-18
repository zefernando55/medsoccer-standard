'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, Heart, Shield, Activity, Users, Calendar, Clock, MapPin } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface CalendarEventModalProps {
    isOpen: boolean
    onClose: () => void
    selectedDate: Date
    onEventCreated: () => void
    userRole?: string // 'physiotherapist', 'readaptation', 'doctor', 'player'
    initialEvent?: any | null
}

// Función para determinar qué tipos de eventos puede crear cada rol
const canCreateEventType = (userRole: string, eventType: string): boolean => {
    const permissions: Record<string, string[]> = {
        fisio: ['physiotherapy'],
        podologo: ['physiotherapy'],
        readaptador: ['prevention', 'readaptation'],
        preparador: ['prevention', 'readaptation', 'team_training'],
        nutricionista: ['event'],
        medico: ['physiotherapy', 'event', 'team_training'],
        admin: ['physiotherapy', 'prevention', 'readaptation', 'event', 'team_training'],
        owner: ['physiotherapy', 'prevention', 'readaptation', 'event', 'team_training'],
        superadmin: ['physiotherapy', 'prevention', 'readaptation', 'event', 'team_training'],
    }

    return permissions[userRole]?.includes(eventType) || false
}


const EVENT_TYPES = {
    physiotherapy: {
        name: 'physiotherapy',
        color: '#ef4444',
        bgColor: 'bg-red-500',
        textColor: 'text-red-500',
        lightBg: 'bg-red-50',
        icon: Heart,
    },
    prevention: {
        name: 'prevention',
        color: '#3b82f6',
        bgColor: 'bg-primary/50',
        textColor: 'text-primary/50',
        lightBg: 'bg-primary/5',
        icon: Shield,
    },
    readaptation: {
        name: 'readaptation',
        color: '#f97316',
        bgColor: 'bg-orange-500',
        textColor: 'text-orange-500',
        lightBg: 'bg-orange-50',
        icon: Activity,
    },
    team_training: {
        name: 'team_training',
        color: '#10b981',
        bgColor: 'bg-emerald-500',
        textColor: 'text-emerald-500',
        lightBg: 'bg-emerald-50',
        icon: Users,
    },
    event: {
        name: 'event',
        color: '#8b5cf6',
        bgColor: 'bg-violet-500',
        textColor: 'text-violet-500',
        lightBg: 'bg-violet-50',
        icon: Calendar,
    },
}

export default function CalendarEventModal({ isOpen, onClose, selectedDate, onEventCreated, userRole = 'player', initialEvent = null }: CalendarEventModalProps) {
    const { t, language } = useI18n()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [step, setStep] = useState(1) // 1: Tipo, 2: Formulario
    const [selectedType, setSelectedType] = useState<keyof typeof EVENT_TYPES | null>(null)
    const [loading, setLoading] = useState(false)
    const [players, setPlayers] = useState<any[]>([])
    const [availablePlayers, setAvailablePlayers] = useState<any[]>([])
    const [staffList, setStaffList] = useState<any[]>([])

    const [formData, setFormData] = useState({
        player_id: '',
        staff_id: '',
        title: '',
        description: '',
        event_time: '09:00',
        duration: 60,
        location: '',
    })

    useEffect(() => {
        if (isOpen) {
            loadPlayers()
            loadStaff()
            if (initialEvent) {
                setSelectedType(initialEvent.event_type)
                setFormData({
                    player_id: initialEvent.player_id || '',
                    staff_id: initialEvent.staff_id || '',
                    title: initialEvent.title || '',
                    description: initialEvent.description || '',
                    event_time: initialEvent.event_time?.slice(0, 5) || '09:00',
                    duration: initialEvent.duration || 60,
                    location: initialEvent.location || '',
                })
                setStep(2)
            } else {
                setStep(1)
                setSelectedType(null)
            }
        }
    }, [isOpen, initialEvent])

    const loadStaff = async () => {
        const { data } = await supabase
            .from('staff')
            .select('id, first_name, last_name, role')
            .eq('active', true)
            .eq('organization_id', organizationId)
            .order('first_name')

        if (data) setStaffList(data)
    }

    const loadPlayers = async () => {
        const { data } = await supabase
            .from('players')
            .select('id, name, number, status')
            .is('deleted_at', null)
            .eq('organization_id', organizationId)
            .order('number')

        setPlayers(data || [])
        setAvailablePlayers(data?.filter(p => p.status !== 'injured') || [])
    }

    const handleSelectType = (type: keyof typeof EVENT_TYPES) => {
        setSelectedType(type)
        setStep(2)
    }

    const handleCreateEvent = async () => {
        if (!selectedType) return

        setLoading(true)
        try {
            const year = selectedDate.getFullYear()
            const month = String(selectedDate.getMonth() + 1).padStart(2, '0')
            const day = String(selectedDate.getDate()).padStart(2, '0')
            const eventDate = `${year}-${month}-${day}`

            if (selectedType === 'team_training') {
                // team_training: same as before
                if (initialEvent) {
                    const { error } = await supabase.from('calendar_events').update({
                        title: formData.title,
                        description: formData.description,
                        event_date: eventDate,
                        event_time: formData.event_time,
                        duration: formData.duration,
                        location: formData.location,
                    }).eq('id', initialEvent.id)
                    if (error) throw error
                } else {
                    const { data: userData } = await supabase.auth.getUser()
                    const { error } = await supabase.rpc('create_team_training_event', {
                        p_title: formData.title,
                        p_description: formData.description,
                        p_event_date: eventDate,
                        p_event_time: formData.event_time,
                        p_duration: formData.duration,
                        p_location: formData.location,
                        p_created_by: userData.user?.id,
                        p_organization_id: organizationId
                    })
                    if (error) throw error
                }
            } else {
                // For 'event' type, player_id can be 'all_players' (team event)
                const isAllPlayers = formData.player_id === 'all_players'

                if (!isAllPlayers && !formData.player_id) {
                    alert(t('calendar.modal.select_player_alert'))
                    setLoading(false)
                    return
                }

                const { data: userData } = await supabase.auth.getUser()

                const payload = {
                    event_type: selectedType,
                    title: formData.title,
                    description: formData.description,
                    event_date: eventDate,
                    event_time: formData.event_time,
                    duration: formData.duration,
                    location: formData.location,
                    player_id: isAllPlayers ? null : formData.player_id,
                    staff_id: formData.staff_id || null,
                    is_team_event: isAllPlayers,
                    created_by: userData.user?.id
                }

                if (initialEvent) {
                    const { error } = await supabase.from('calendar_events').update(payload).eq('id', initialEvent.id)
                    if (error) throw error
                } else {
                    if (!organizationId) throw new Error('No organization found')
                    const { error } = await supabase.from('calendar_events').insert({ ...payload, organization_id: organizationId })
                    if (error) throw error
                }
            }

            alert(initialEvent ? t('calendar.modal.event_saved') : t('calendar.modal.event_created'))
            onEventCreated()
            handleClose()
        } catch (error: any) {
            console.error('Error al guardar evento (raw):', error)
            console.error('Mensaje de error:', error.message)
            console.error('Detalles:', error.details)
            console.error('Hint:', error.hint)
            alert(t('calendar.modal.save_error') + ': ' + (error.message || 'Error desconocido'))
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async () => {
        if (!initialEvent) return
        if (!confirm(t('calendar.modal.confirm_delete'))) return

        setLoading(true)
        try {
            const { error } = await supabase.from('calendar_events').delete().eq('id', initialEvent.id)
            if (error) throw error
            onEventCreated()
            handleClose()
        } catch (error: any) {
            alert(t('calendar.modal.delete_error') + ': ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleClose = () => {
        setStep(1)
        setSelectedType(null)
        setFormData({
            player_id: '',
            staff_id: '',
            title: '',
            description: '',
            event_time: '09:00',
            duration: 60,
            location: '',
        })
        onClose()
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={handleClose}>
            <div className="bg-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-border">
                    <div>
                        <h2 className="text-2xl font-black text-foreground">{initialEvent ? t('calendar.modal.edit_event') : t('calendar.modal.new_event')}</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                            {selectedDate.toLocaleDateString(language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : language === 'ru' ? 'ru-RU' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                    </div>
                    <button onClick={handleClose} className="p-2 hover:bg-muted rounded-lg transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    {step === 1 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-bold text-foreground mb-4">{t('calendar.modal.event_type')}</h3>

                            {/* Mostrar mensaje si el usuario no tiene permisos */}
                            {userRole === 'player' && (
                                <div className="p-4 bg-muted rounded-xl">
                                    <p className="text-sm text-muted-foreground">
                                        {t('calendar.modal.read_only')}
                                    </p>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {Object.entries(EVENT_TYPES)
                                    .filter(([key]) => canCreateEventType(userRole, key))
                                    .map(([key, type]) => {
                                        const Icon = type.icon
                                        return (
                                            <button
                                                key={key}
                                                onClick={() => handleSelectType(key as keyof typeof EVENT_TYPES)}
                                                className={`p-6 rounded-xl border-2 transition-all hover:scale-105 text-left ${type.lightBg} border-transparent hover:border-current`}
                                                style={{ color: type.color }}
                                            >
                                                <Icon className="w-8 h-8 mb-3" />
                                                <h4 className="font-bold text-lg mb-1">{t(`calendar.types.${key}` as any)}</h4>
                                            </button>
                                        )
                                    })}
                            </div>

                            {Object.keys(EVENT_TYPES).filter(key => canCreateEventType(userRole, key)).length === 0 && userRole !== 'player' && (
                                <div className="p-4 bg-muted rounded-xl">
                                    <p className="text-sm text-muted-foreground">
                                        {t('calendar.modal.no_permission')}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {step === 2 && selectedType && (
                        <div className="space-y-6">
                            <div className="flex items-center gap-3 mb-6">
                                {(() => {
                                    const Icon = EVENT_TYPES[selectedType].icon
                                    return <Icon className="w-6 h-6" style={{ color: EVENT_TYPES[selectedType].color }} />
                                })()}
                                <h3 className="text-lg font-bold text-foreground">{t(`calendar.types.${selectedType}` as any)}</h3>
                            </div>

                            {/* Selector de jugador (solo para eventos individuales) */}
                            {selectedType !== 'team_training' && (
                                <div>
                                    <label className="block text-sm font-bold text-foreground mb-2">
                                        {t('calendar.modal.player_label')}{selectedType !== 'event' ? ' *' : ''}
                                    </label>
                                    <select
                                        value={formData.player_id}
                                        onChange={(e) => setFormData({ ...formData, player_id: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                    >
                                        <option value="">{t('calendar.modal.select_player')}</option>
                                        {/* For 'event' type, allow selecting all players */}
                                        {selectedType === 'event' && (
                                            <option value="all_players">🏟️ Todos los jugadores</option>
                                        )}
                                        {players.map(player => (
                                            <option key={player.id} value={player.id}>
                                                #{player.number} - {player.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Selector de fisioterapeuta (solo para eventos de fisioterapia o con tratamiento vinculado) */}
                            {(selectedType === 'physiotherapy' || (initialEvent && initialEvent.treatment_id)) && (
                                <div className="animate-fade-in">
                                    <label className="block text-sm font-bold text-foreground mb-2">Fisioterapeuta Responsable</label>
                                    <select
                                        value={formData.staff_id}
                                        onChange={(e) => setFormData({ ...formData, staff_id: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                    >
                                        <option value="">-- Seleccionar Fisioterapeuta --</option>
                                        {staffList
                                            .filter(s => s.role?.toLowerCase().includes('fisio'))
                                            .map(staff => (
                                                <option key={staff.id} value={staff.id}>
                                                    {staff.first_name} {staff.last_name}
                                                </option>
                                            ))
                                        }
                                        {staffList.filter(s => s.role?.toLowerCase().includes('fisio')).length === 0 && (
                                            staffList.map(staff => (
                                                <option key={staff.id} value={staff.id}>
                                                    {staff.first_name} {staff.last_name} ({staff.role})
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>
                            )}

                            {/* Título */}
                            <div>
                                <label className="block text-sm font-bold text-foreground mb-2">{t('calendar.modal.title')} *</label>
                                <input
                                    type="text"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                    placeholder="Ej: Sesión de fisioterapia"
                                />
                            </div>

                            {/* Descripción */}
                            <div>
                                <label className="block text-sm font-bold text-foreground mb-2">{t('calendar.modal.description')}</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none resize-none"
                                    rows={3}
                                    placeholder="Detalles adicionales..."
                                />
                            </div>

                            {/* Hora y Duración */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                                        <Clock className="w-4 h-4" />
                                        {t('calendar.modal.time')}
                                    </label>
                                    <input
                                        type="time"
                                        value={formData.event_time}
                                        onChange={(e) => setFormData({ ...formData, event_time: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-foreground mb-2">{t('calendar.modal.duration')}</label>
                                    <input
                                        type="number"
                                        value={formData.duration || ''}
                                        onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 0 })}
                                        className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                        min="15"
                                        step="15"
                                    />
                                </div>
                            </div>

                            {/* Ubicación */}
                            <div>
                                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    {t('calendar.modal.location')}
                                </label>
                                <input
                                    type="text"
                                    value={formData.location}
                                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                                    placeholder="Ej: Sala de fisioterapia"
                                />
                            </div>

                            {/* Preview para entrenamientos de equipo */}
                            {selectedType === 'team_training' && (
                                <div className="p-4 bg-muted rounded-xl">
                                    <p className="text-sm font-bold text-foreground mb-2">{t('calendar.modal.attendees_label')}:</p>
                                    <p className="text-sm text-muted-foreground">
                                        {t('calendar.modal.attendees_desc')} ({players.length})
                                    </p>
                                </div>
                            )}

                            {/* Botones */}
                            <div className="flex gap-4 pt-4">
                                {initialEvent ? (
                                    <button
                                        onClick={handleDelete}
                                        disabled={loading}
                                        className="px-6 py-3 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 transition-all font-bold border border-red-100"
                                    >
                                        {t('calendar.modal.delete')}
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => setStep(1)}
                                        className="flex-1 px-6 py-3 rounded-xl border border-border bg-background hover:bg-muted transition-all font-bold"
                                    >
                                        {t('common.back')}
                                    </button>
                                )}
                                <button
                                    onClick={handleCreateEvent}
                                    disabled={loading || !formData.title}
                                    className="flex-1 px-6 py-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition-all font-bold shadow-lg disabled:opacity-50"
                                >
                                    {loading ? t('common.loading') : (initialEvent ? t('calendar.modal.save') : t('calendar.modal.save'))}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
