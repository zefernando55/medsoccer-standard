'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import {
    Bell,
    Send,
    Users,
    CheckCircle2,
    MessageSquare,
    RefreshCcw,
    AlertTriangle,
    Calendar,
    Activity,
    Search,
    ChevronRight,
    Zap,
    ArrowRight,
    Plus,
    X,
    Filter
} from 'lucide-react'

interface Player {
    id: string
    name: string
    number: number
    user_id: string | null
    photo_url: string | null
}

interface NotificationRecipient {
    id: string
    read_at?: string | null
    player: {
        name: string
        number?: number
        photo_url?: string
    }
}

interface Notification {
    id: string
    type: string
    title: string
    message: string | null
    priority: string
    created_at: string
    created_by?: string
    sender_id?: string
    recipient_id?: string
    read_at?: string
    sender?: { name: string; photo_url?: string; number?: number; role?: string }
    recipient?: { name: string; photo_url?: string; number?: number; role?: string }
    // Virtual field for UI grouping
    notification_recipients?: NotificationRecipient[]
}

const NOTIFICATION_TYPES = (t: any) => [
    { value: 'message', label: t('notifications.types.message'), icon: MessageSquare, color: '#9333ea', bgColor: 'bg-purple-100', border: 'border-purple-200' },
    { value: 'rpe_reminder', label: t('notifications.types.rpe_reminder'), icon: Activity, color: '#ea580c', bgColor: 'bg-orange-100', border: 'border-orange-200' },
    { value: 'wellness_reminder', label: t('notifications.types.wellness_reminder'), icon: Activity, color: '#2563eb', bgColor: 'bg-blue-100', border: 'border-blue-200' },
    { value: 'session_update', label: t('notifications.types.session_update'), icon: Calendar, color: '#16a34a', bgColor: 'bg-green-100', border: 'border-green-200' },
    { value: 'alert', label: t('notifications.types.alert'), icon: AlertTriangle, color: '#dc2626', bgColor: 'bg-red-100', border: 'border-red-200' },
]

import { usePlan } from '@/hooks/usePlan'
import { Lock } from 'lucide-react'

// ... existing interfaces ...

export default function NotificationsPage() {
    const { t, language } = useI18n()
    const { organizationId, loading: loadingOrg } = useCurrentOrganization()
    const { hasFeature, canAccess } = usePlan()
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received')
    const [showCompose, setShowCompose] = useState(false)
    const [players, setPlayers] = useState<any[]>([])

    // Compose state
    const [step, setStep] = useState(1)
    const [formData, setFormData] = useState({
        type: 'message',
        title: '',
        message: '',
        priority: 'normal'
    })
    const [selectedPlayers, setSelectedPlayers] = useState<string[]>([])
    const [selectAll, setSelectAll] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState<string | null>(null)


    const supabase = createClient()

    const types = NOTIFICATION_TYPES(t)

    useEffect(() => {
        if (!loadingOrg && organizationId) {
            loadData()
        }
    }, [organizationId, loadingOrg])

    useEffect(() => {
        loadData() // Initial load and reload on org change
        // Real-time listener for new notifications
        const channel = supabase
            .channel('notifications-realtime')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'notifications'
            }, (payload) => {
                console.log('🔔 Notifications Realtime Event:', payload)
                loadData()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [activeTab])

    const loadData = async () => {
        try {
            console.log('🔄 loadData V5 (Final): Starting...')
            setLoading(true)
            setError('')

            // Get current user ONCE at the top
            const { data: { user: currentUser } } = await supabase.auth.getUser()
            const myId = currentUser?.id
            if (!myId) {
                throw new Error('No se pudo obtener el usuario actual.')
            }

            // 1. Cargar JUGADORES (Tabla 'players')
            console.log('Fetching players table for org:', organizationId)
            let playersQuery = supabase
                .from('players')
                .select('id, user_id, name, number, photo_url')
                .is('deleted_at', null)

            if (organizationId) {
                playersQuery = playersQuery.eq('organization_id', organizationId)
            } else {
                console.warn('⚠️ No organizationId found. This might show global results if RLS is loose.')
            }

            const { data: playersData, error: playersError } = await playersQuery

            if (playersError) {
                console.error('Players Error:', playersError)
                throw new Error(`Players: ${playersError.message}`)
            }

            // Mapa para buscar jugador por su USER_ID
            const playersByUserMap = new Map()
            playersData?.forEach(p => {
                if (p.user_id) playersByUserMap.set(p.user_id, p)
            })

            // 2. Cargar PERFILES (Tabla 'profiles' - Staff/Admin)
            console.log('Fetching profiles table for org:', organizationId)
            let profilesQuery = supabase
                .from('profiles')
                .select('id, full_name, role, avatar_url, current_organization_id')

            if (organizationId) {
                profilesQuery = profilesQuery.eq('current_organization_id', organizationId)
            }

            const { data: profilesData, error: profilesError } = await profilesQuery

            if (profilesError) {
                console.error('Profiles Error (Full):', profilesError)
                throw new Error(profilesError.message || 'Error de base de datos en Perfiles. Verifica RLS.')
            }

            // currentUser and myId already declared above

            // Filter profiles to only show staff of the active organization
            const staffList = profilesData?.filter(p =>
                (organizationId ? p.current_organization_id === organizationId : true) &&
                p.role !== 'jugador' &&
                p.id !== currentUser?.id
            ).map(p => ({
                id: `staff_${p.id}`,
                user_id: p.id,
                name: p.full_name,
                photo_url: p.avatar_url,
                role: p.role,
                is_staff: true
            })) || []

            // Actualizar estado 'players' para incluir staff (destinatarios)
            setPlayers([
                ...(playersData || []).map(p => ({ ...p, is_staff: false })),
                ...staffList
            ])

            const profilesMap = new Map(profilesData?.map(p => [p.id, p]))

            // 3. Cargar NOTIFICACIONES
            // myId already declared above

            console.log('Fetching notifications for org:', organizationId, 'or myId:', myId)
            let notifsQuery = supabase
                .from('notifications')
                .select('*')
                .is('deleted_at', null)
                .order('created_at', { ascending: false })

            if (organizationId) {
                // Fetch notifications for the organization OR explicitly for me (sender/recipient)
                // This protects against missing organization_id in some messages
                notifsQuery = notifsQuery.or(`organization_id.eq.${organizationId},recipient_id.eq.${myId},sender_id.eq.${myId}`)
            } else {
                notifsQuery = notifsQuery.or(`recipient_id.eq.${myId},sender_id.eq.${myId}`)
            }

            const { data: rawNotifs, error: notifsError } = await notifsQuery

            if (notifsError) {
                console.error('Notifications Error Details:', {
                    message: notifsError.message,
                    details: notifsError.details,
                    hint: notifsError.hint,
                    code: notifsError.code
                })
                throw new Error(notifsError.message || `Error de base de datos (${notifsError.code || 'Desconocido'}) en Notificaciones.`)
            }

            // 4. Agrupar y Enriquecer (Merge Intelligence)
            console.log('Grouping data...')
            const groupedMap = new Map<string, Notification>()

            rawNotifs?.forEach((n: any) => {
                // Resolver Entidades: Primero buscar en Players (Rico), luego Profiles (Básico)

                // --- SENDER ---
                let sender = null
                if (n.sender_id) {
                    const asPlayer = playersByUserMap.get(n.sender_id)
                    const asProfile = profilesMap.get(n.sender_id)

                    if (asPlayer) {
                        sender = asPlayer
                    } else if (asProfile) {
                        sender = {
                            name: asProfile.full_name, // Mapping full_name -> name
                            photo_url: asProfile.avatar_url, // Mapping avatar_url -> photo_url
                            role: asProfile.role
                        }
                    }
                }

                // --- RECIPIENT ---
                let recipient = null
                if (n.recipient_id) {
                    const asPlayer = playersByUserMap.get(n.recipient_id)
                    const asProfile = profilesMap.get(n.recipient_id)

                    if (asPlayer) {
                        recipient = asPlayer
                    } else if (asProfile) {
                        recipient = {
                            name: asProfile.full_name,
                            photo_url: asProfile.avatar_url,
                            role: asProfile.role
                        }
                    }
                }

                const enrichedNotif = {
                    ...n,
                    sender,
                    recipient,
                    notification_recipients: []
                }

                const timeKey = n.created_at.substring(0, 16)
                const key = `${n.type}-${n.title}-${timeKey}-${n.sender_id || 'system'}`

                if (!groupedMap.has(key)) {
                    groupedMap.set(key, enrichedNotif)
                }

                const group = groupedMap.get(key)!

                if (recipient) {
                    group.notification_recipients?.push({
                        id: n.id,
                        read_at: n.read_at,
                        player: recipient
                    })
                }
            })

            // 4. Filtrado Avanzado (Sent vs Received) por USER_ID
            // (myId ya definido arriba)

            const groupedList = Array.from(groupedMap.values())

            const filtered = groupedList.filter(n => {
                if (activeTab === 'sent') {
                    // Mensajes donde YO soy el remitente (Staff -> Jugadores)
                    return n.sender_id === myId
                } else {
                    // Para Superadmin/Admin/Owner: ver todos los mensajes recibidos de la organización
                    // Para otros roles: solo ver los mensajes dirigidos a ellos
                    const myProfile = profilesData?.find(p => p.id === myId)
                    const isAdminRole = myProfile && ['superadmin', 'admin', 'owner'].includes(myProfile.role || '')

                    if (isAdminRole) {
                        // Admins ven todos los mensajes que NO enviaron ellos mismos
                        return n.sender_id !== myId
                    } else {
                        return n.recipient_id === myId
                    }
                }
            })

            console.log(`✅ loadData V4: Tab [${activeTab}]`, filtered.length)
            setNotifications(filtered)

        } catch (error: any) {
            console.error('❌ loadData V4 Error:', error)
            let msg = typeof error === 'object' ? (error.message || JSON.stringify(error)) : String(error)
            setError(`Error V4: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    const handleSelectAll = (select: boolean) => {
        setSelectAll(select)
        if (select) {
            setSelectedPlayers(players.map(p => p.id))
        } else {
            setSelectedPlayers([])
        }
    }

    const togglePlayer = (playerId: string) => {
        if (selectedPlayers.includes(playerId)) {
            setSelectedPlayers(selectedPlayers.filter(id => id !== playerId))
            setSelectAll(false)
        } else {
            const newSelected = [...selectedPlayers, playerId]
            setSelectedPlayers(newSelected)
            if (newSelected.length === players.length) {
                setSelectAll(true)
            }
        }
    }

    const handleSend = async () => {
        setError('')
        setSuccess(null)

        if (selectedPlayers.length === 0) {
            setError(t('notifications.compose.error_recipients'))
            return
        }

        if (!formData.title.trim()) {
            setError(t('notifications.compose.error_title'))
            return
        }

        setSending(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()

            // Mapear los IDs de jugadores seleccionados a sus user_id (Profile Key)
            // La tabla notifications requiere recipient_id = auth.users.id / profiles.id
            const validRecipients = selectedPlayers.map(playerId => {
                const player = players.find(p => p.id === playerId)
                return player
            }).filter(p => p && p.user_id) // Solo jugadores vinculados a un usuario

            if (validRecipients.length === 0) {
                throw new Error("Ninguno de los jugadores seleccionados tiene un usuario de app vinculado.")
            }

            // Loop insert para compatibilidad movil (1-to-1)
            const notificationsToInsert = validRecipients.map(player => ({
                type: formData.type,
                title: formData.title,
                message: formData.message,
                sender_id: user?.id, // El usuario logueado (Staff) envia
                recipient_id: player.user_id, // FIX: Usar user_id (Foreign Key profiles), no player.id
                organization_id: organizationId
            }))

            const { error: insertError } = await supabase
                .from('notifications')
                .insert(notificationsToInsert)

            if (insertError) throw insertError

            // Success
            const skippedCount = selectedPlayers.length - validRecipients.length
            let successMsg = t('notifications.compose.success').replace('{count}', validRecipients.length.toString())
            if (skippedCount > 0) {
                successMsg += ` (${skippedCount} omitidos por no tener App/Usuario)`
            }

            setSuccess(successMsg)

            // Reset form
            setFormData({
                type: 'message',
                title: '',
                message: '',
                priority: 'normal'
            })
            setSelectedPlayers([])
            setSelectAll(false)

            // Reload list (Right column)
            loadData()

        } catch (error: any) {
            console.error('Error enviando:', error)
            setError('Error al enviar: ' + (error.message || error.details || 'Desconocido'))
        } finally {
            setSending(false)
        }
    }

    const handleReply = (notif: Notification) => {
        // 1. Establecer el tipo y el asunto con "Re:"
        setFormData(prev => ({
            ...prev,
            type: notif.type,
            title: `Re: ${notif.title}`
        }))

        // 2. Seleccionar al jugador que envió el mensaje
        // Buscamos en nuestra lista de jugadores quién tiene ese sender_id (user_id)
        if (notif.sender_id) {
            const senderPlayer = players.find(p => p.user_id === notif.sender_id)
            if (senderPlayer) {
                setSelectedPlayers([senderPlayer.id])
                setSelectAll(false)

                // Hacer scroll suave hacia el editor en móviles si es necesario
                window.scrollTo({ top: 0, behavior: 'smooth' })

                setSuccess(`Respondiendo a ${senderPlayer.name}`)
                setTimeout(() => setSuccess(null), 3000)
            } else {
                setError("No se pudo encontrar al jugador para responder.")
            }
        }
    }

    const markAsRead = async (notificationId: string) => {
        try {
            console.log('📖 Marking notification as read:', notificationId)

            const { error } = await supabase
                .from('notifications')
                .update({ read_at: new Date().toISOString() })
                .eq('id', notificationId)

            if (error) {
                console.error('❌ Error marking as read:', error)
                throw error
            }

            console.log('✅ Notification marked as read successfully')

            // Forzar actualización de la barra lateral
            window.dispatchEvent(new CustomEvent('refresh-unread-count'))

            // Actualizar el estado local
            setNotifications(prev =>
                prev.map(n => n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n)
            )
        } catch (error) {
            console.error('Error marking as read:', error)
        }
    }

    const markAllAsRead = async () => {
        try {
            console.log('📚 Marking all notifications as read...')

            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Marcar todas las notificaciones como leídas según la pestaña activa
            let query = supabase
                .from('notifications')
                .update({ read_at: new Date().toISOString() })
                .is('read_at', null)

            if (activeTab === 'received') {
                query = query.eq('recipient_id', user.id)
            } else {
                query = query.eq('sender_id', user.id)
            }

            const { error, count } = await query

            if (error) {
                console.error('❌ Error marking all as read:', error)
                throw error
            }

            console.log(`✅ ${count} notifications marked as read`)

            // Forzar actualización de la barra lateral
            window.dispatchEvent(new CustomEvent('refresh-unread-count'))

            // Actualizar el estado local
            setNotifications(prev =>
                prev.map(n => ({ ...n, read_at: new Date().toISOString() }))
            )

            setSuccess(t('notifications.mark_all_read_success'))
            setTimeout(() => setSuccess(null), 3000)
        } catch (error) {
            console.error('Error marking all as read:', error)
            setError(t('notifications.mark_all_read_error'))
        }
    }

    const getTypeConfig = (type: string) => {
        return types.find(t => t.value === type) || types[0]
    }

    if (!canAccess('notifications')) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center animate-fade-in">
                <div className="w-20 h-20 bg-amber-500/10 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-amber-500/5">
                    <Lock className="w-10 h-10 text-amber-500" />
                </div>
                <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">Notificaciones Bloqueadas</h2>
                <p className="text-muted-foreground mt-3 max-w-md font-medium">
                    El sistema de notificaciones y alertas está disponible a partir del plan <span className="text-primary font-bold">Avanzado</span>.
                </p>
                <button
                    onClick={() => window.history.back()}
                    className="mt-8 px-8 py-3 bg-primary text-white font-black rounded-2xl text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20"
                >
                    Volver atrás
                </button>
            </div>
        )
    }

    return (
        <div className="p-6 max-w-[1800px] mx-auto h-[calc(100vh-100px)] min-h-[800px]">
            <div className="flex flex-col lg:flex-row gap-6 h-full">

                {/* LEFT COLUMN: COMPOSE DASHBOARD */}
                <div className="flex-1 flex flex-col gap-6 h-full overflow-y-auto pr-2">

                    {/* 1. Tipos de Aviso (Cards) */}
                    <div>
                        <h2 className="text-xl font-black text-foreground mb-4">{t('notifications.select_type')}</h2>
                        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 p-2">
                            {types.map((type) => {
                                const Icon = type.icon
                                const isSelected = formData.type === type.value

                                return (
                                    <button
                                        key={type.value}
                                        onClick={() => setFormData({ ...formData, type: type.value })}
                                        className={`relative p-4 rounded-2xl border-2 transition-all duration-200 flex flex-col items-center justify-center gap-3 text-center min-h-[140px]
                                            ${isSelected
                                                ? `bg-white dark:bg-zinc-800 shadow-lg scale-105 ring-2 ring-opacity-50`
                                                : 'bg-card border-border hover:border-blue-500/50 hover:bg-muted/50'
                                            }`}
                                        style={{
                                            borderColor: isSelected ? type.color : undefined,
                                            boxShadow: isSelected ? `0 10px 15px -3px ${type.color}20` : undefined
                                        }}
                                    >
                                        <div
                                            className={`p-3 rounded-xl transition-colors flex-shrink-0 ${isSelected ? 'text-white' : 'text-muted-foreground bg-muted'}`}
                                            style={{ backgroundColor: isSelected ? type.color : undefined }}
                                        >
                                            <Icon className="w-6 h-6" />
                                        </div>
                                        <span className={`text-sm font-bold leading-tight ${isSelected ? 'text-foreground' : 'text-muted-foreground'}`}>
                                            {type.label}
                                        </span>
                                        {isSelected && (
                                            <div className="absolute top-3 right-3 text-blue-600">
                                                <CheckCircle2 className="w-5 h-5 fill-current text-white" />
                                            </div>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* 2. Asunto y Mensaje (Form Fields) */}
                    <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-muted-foreground ml-1">{t('notifications.subject')}</label>
                            <input
                                type="text"
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                placeholder={t('notifications.subject_placeholder')}
                                className="w-full px-5 py-4 text-lg font-bold rounded-2xl border-2 border-border bg-muted/30 focus:bg-background focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all outline-none"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-muted-foreground ml-1">{t('notifications.message_label')}</label>
                            <textarea
                                value={formData.message}
                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                placeholder={t('notifications.message_placeholder')}
                                rows={5}
                                className="w-full px-5 py-4 text-base font-medium rounded-2xl border-2 border-border bg-muted/30 focus:bg-background focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all outline-none resize-none"
                            />
                        </div>
                    </div>

                    {/* 3. Selección de Jugadores (Long Card) */}
                    <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col flex-1 min-h-[300px]">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Users className="w-5 h-5 text-primary" />
                                <h3 className="text-lg font-black text-foreground">{t('notifications.recipients')}</h3>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-xs font-bold text-muted-foreground">
                                    {t('notifications.compose.selected').replace('{count}', selectedPlayers.length.toString())}
                                </span>
                                <button
                                    onClick={() => handleSelectAll(!selectAll)}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${selectAll ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                                >
                                    {selectAll ? t('notifications.compose.deselect_all') : t('notifications.compose.select_all')}
                                </button>
                            </div>
                        </div>

                        {/* Player Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 overflow-y-auto pr-1 flex-1 content-start">
                            {players.map(player => (
                                <button
                                    key={player.id}
                                    onClick={() => togglePlayer(player.id)}
                                    className={`relative flex items-center gap-3 p-3 rounded-xl transition-all border-2 text-left group ${selectedPlayers.includes(player.id)
                                        ? 'bg-primary/5 border-primary shadow-sm'
                                        : 'bg-background border-transparent hover:bg-muted/50 hover:border-muted'
                                        }`}
                                >
                                    <div className="relative">
                                        {player.photo_url ? (
                                            <img src={player.photo_url} alt={player.name} className="w-10 h-10 rounded-full object-cover bg-muted" />
                                        ) : (
                                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-xs font-black text-muted-foreground">
                                                {player.number || player.name.charAt(0)}
                                            </div>
                                        )}
                                        {selectedPlayers.includes(player.id) && (
                                            <div className="absolute -bottom-1 -right-1 bg-blue-600 text-white rounded-full p-0.5 border-2 border-background z-10">
                                                <CheckCircle2 className="w-3 h-3" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className={`font-bold text-sm truncate ${selectedPlayers.includes(player.id) ? 'text-blue-600' : 'text-foreground'}`}>
                                            {player.name}
                                        </p>
                                        {player.is_staff && (
                                            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">
                                                {player.role}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>

                        <div className="mt-6 pt-4 border-t border-border flex justify-end">
                            <button
                                onClick={handleSend}
                                disabled={sending || selectedPlayers.length === 0 || !formData.title.trim()}
                                className="w-full sm:w-auto px-8 py-4 bg-blue-600 text-white font-black rounded-2xl hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 flex items-center justify-center gap-3 text-lg"
                            >
                                {sending ? <RefreshCcw className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
                                {sending ? t('notifications.sending') : t('notifications.send_btn')}
                            </button>
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN: HISTORY / FEED */}
                <div className="w-full lg:w-[450px] xl:w-[500px] flex flex-col gap-6 h-full">

                    <div className="flex items-center justify-between px-1">
                        <h2 className="text-xl font-black text-foreground">{t('notifications.activity_title')}</h2>
                        <button
                            onClick={loadData}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 border border-border rounded-xl text-sm font-bold text-blue-600 hover:bg-blue-50 transition-all shadow-sm disabled:opacity-50"
                        >
                            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            {t('notifications.refresh')}
                        </button>
                    </div>

                    {/* Filter Tabs */}
                    <div className="bg-card border border-border rounded-2xl p-2 flex shadow-sm">
                        <button
                            onClick={() => setActiveTab('received')}
                            className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'received'
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'text-muted-foreground hover:bg-muted/50'
                                }`}
                        >
                            <span className="relative">
                                {t('notifications.activity.received')}
                                {/* Badge count if needed */}
                            </span>
                        </button>
                        <button
                            onClick={() => setActiveTab('sent')}
                            className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'sent'
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'text-muted-foreground hover:bg-muted/50'
                                }`}
                        >
                            <Send className="w-4 h-4" />
                            {t('notifications.activity.sent')}
                        </button>
                    </div>

                    {/* Messages List */}
                    <div className="bg-card border border-border rounded-3xl shadow-sm flex-1 overflow-hidden flex flex-col relative">
                        {loading && (
                            <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-10 flex items-center justify-center">
                                <RefreshCcw className="w-8 h-8 animate-spin text-primary" />
                            </div>
                        )}

                        <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
                            <h3 className="font-bold text-foreground flex items-center gap-2">
                                <Activity className="w-4 h-4 text-primary" />
                                {t('notifications.history')}
                            </h3>
                            <div className="flex items-center gap-2">
                                {notifications.some(n => !n.read_at) && (
                                    <button
                                        onClick={markAllAsRead}
                                        className="px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors flex items-center gap-1"
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        {t('notifications.mark_all_read')}
                                    </button>
                                )}
                                <button onClick={loadData} className="p-2 hover:bg-muted rounded-full">
                                    <RefreshCcw className="w-4 h-4 text-muted-foreground" />
                                </button>
                            </div>
                        </div>

                        <div className="overflow-y-auto p-4 space-y-4 flex-1">
                            {notifications.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50 text-center p-8">
                                    <Bell className="w-12 h-12 mb-4" />
                                    <p className="font-medium">{t('notifications.no_notifications')}</p>
                                </div>
                            ) : (
                                notifications.map((notif) => {
                                    const typeConfig = getTypeConfig(notif.type)
                                    const Icon = typeConfig.icon
                                    const isSent = activeTab === 'sent'

                                    // UI Logic for grouping
                                    let displayRecipients = notif.notification_recipients || []
                                    if (displayRecipients.length === 0) {
                                        if (isSent && notif.recipient) {
                                            // @ts-ignore
                                            displayRecipients = [{ player: notif.recipient, read_at: notif.read_at, id: notif.id }]
                                        } else if (!isSent && notif.sender) {
                                            // @ts-ignore
                                            displayRecipients = [{ player: notif.sender, read_at: notif.read_at, id: notif.id }]
                                        }
                                    }

                                    return (
                                        <div
                                            key={notif.id}
                                            className="bg-background border border-border rounded-2xl p-4 hover:border-primary/50 transition-all shadow-sm group cursor-pointer relative"
                                            onClick={() => {
                                                if (!notif.read_at) {
                                                    markAsRead(notif.id)
                                                }
                                            }}
                                        >
                                            {/* Puntito azul para no leídas */}
                                            {!notif.read_at && (
                                                <div className="absolute top-3 right-3 w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse" />
                                            )}

                                            {/* Header: Date + Type Badge */}
                                            <div className="flex items-center justify-between mb-3">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                                                    {new Date(notif.created_at).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                                <div className={`px-2 py-1 rounded-lg flex items-center gap-1.5 ${typeConfig.bgColor}`}>
                                                    <Icon className="w-3 h-3" style={{ color: typeConfig.color }} />
                                                    <span className="text-[10px] font-bold" style={{ color: typeConfig.color }}>
                                                        {typeConfig.label}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Content */}
                                            <h4 className="font-bold text-foreground text-sm mb-1 line-clamp-1 group-hover:text-primary transition-colors">
                                                {notif.title}
                                            </h4>
                                            <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                                                {notif.message}
                                            </p>

                                            {/* Footer: User Info */}
                                            <div className="flex items-center justify-between pt-3 border-t border-dashed border-border">
                                                <div className="flex items-center gap-2">
                                                    {isSent ? (
                                                        // SENT: Show Recipients
                                                        <div className="flex -space-x-2">
                                                            {displayRecipients.slice(0, 3).map((r: any, i: number) => (
                                                                <div key={i} className="w-6 h-6 rounded-full border border-background bg-muted flex items-center justify-center overflow-hidden">
                                                                    {r.player?.photo_url ? (
                                                                        <img src={r.player.photo_url} className="w-full h-full object-cover" />
                                                                    ) : (
                                                                        <span className="text-[8px] font-bold">{r.player?.name?.[0]}</span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                            {displayRecipients.length > 3 && (
                                                                <div className="w-6 h-6 rounded-full border border-background bg-muted flex items-center justify-center text-[8px] font-bold text-muted-foreground">
                                                                    +{displayRecipients.length - 3}
                                                                </div>
                                                            )}
                                                            {displayRecipients.length === 0 && (
                                                                <span className="text-[10px] font-medium text-muted-foreground italic">{t('notifications.activity.broadcast')}</span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        // RECEIVED: Show Sender
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-6 h-6 rounded-full bg-muted overflow-hidden">
                                                                {notif.sender?.photo_url ? (
                                                                    <img src={notif.sender.photo_url} className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-[10px] font-bold">
                                                                        {notif.sender?.name?.[0] || 'S'}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <span className="text-xs font-bold text-foreground truncate max-w-[100px]">
                                                                {notif.sender?.name || 'Staff'}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                {!isSent && (
                                                    <button
                                                        onClick={() => handleReply(notif)}
                                                        className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md"
                                                    >
                                                        <MessageSquare className="w-3 h-3" />
                                                        {t('notifications.reply')}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>
                </div>

            </div>

            {/* Error Toast */}
            {error && (
                <div className="fixed bottom-6 right-6 bg-red-500 text-white p-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 z-50">
                    <AlertTriangle className="w-5 h-5" />
                    <p className="font-bold text-sm">{error}</p>
                    <button onClick={() => setError('')} className="ml-2 hover:bg-white/20 p-1 rounded-lg"><X className="w-4 h-4" /></button>
                </div>
            )}

            {/* Success Toast */}
            {success && (
                <div className="fixed bottom-6 right-6 bg-green-500 text-white p-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 z-50">
                    <CheckCircle2 className="w-5 h-5" />
                    <p className="font-bold text-sm">{success}</p>
                    <button onClick={() => setSuccess(null)} className="ml-2 hover:bg-white/20 p-1 rounded-lg"><X className="w-4 h-4" /></button>
                </div>
            )}
        </div>
    )
}
