import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'


/**
 * API para gestionar notificaciones
 * 
 * GET: Obtener notificaciones del usuario actual
 * POST: Enviar una nueva notificación (solo staff)
 * PATCH: Marcar como leída o responder
 */

// Expo Push Notification endpoint
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'

async function sendExpoPushNotification(tokens: string[], title: string, body: string, data?: any) {
    const messages = tokens.map(token => ({
        to: token,
        sound: 'default',
        title,
        body,
        data: data || {},
    }))

    try {
        const response = await fetch(EXPO_PUSH_URL, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(messages),
        })
        const result = await response.json()
        console.log('Expo Push result:', result)
        return result
    } catch (error) {
        console.error('Error sending push notification:', error)
        return null
    }
}

export async function GET(request: NextRequest) {
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

        if (!supabaseUrl || !supabaseServiceKey) {
            return NextResponse.json({ error: 'Faltan claves de Supabase' }, { status: 500 })
        }

        const supabase = createClient(supabaseUrl, supabaseServiceKey)

        // Obtener userId del header (debería venir de auth en producción)
        const userId = request.headers.get('x-user-id')
        if (!userId) {
            return NextResponse.json({ error: 'Usuario no autenticado' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const unreadOnly = searchParams.get('unread') === 'true'

        let query = supabase
            .from('notifications')
            .select(`
                *,
                sender:profiles!notifications_sender_id_fkey(id, full_name, role)
            `)
            .eq('recipient_id', userId)
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(50)

        if (unreadOnly) {
            query = query.is('read_at', null)
        }

        const { data, error } = await query

        if (error) throw error

        return NextResponse.json({ notifications: data })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            senderId,      // UUID del staff que envía
            recipientId,   // UUID del jugador que recibe (o 'all' para todos los jugadores)
            type = 'message',
            title,
            message,
            actionType,
            actionId
        } = body

        if (!title) {
            return NextResponse.json({ error: 'El título es requerido' }, { status: 400 })
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

        if (!supabaseUrl || !supabaseServiceKey) {
            return NextResponse.json({ error: 'Faltan claves de Supabase' }, { status: 500 })
        }

        const supabase = createClient(supabaseUrl, supabaseServiceKey)

        // Determinar destinatarios
        let recipients: string[] = []

        if (recipientId === 'all') {
            // Enviar a todos los jugadores
            const { data: players } = await supabase
                .from('players')
                .select('user_id')
                .not('user_id', 'is', null)
                .is('deleted_at', null)

            recipients = players?.map(p => p.user_id).filter(Boolean) || []
        } else if (Array.isArray(recipientId)) {
            recipients = recipientId
        } else {
            recipients = [recipientId]
        }

        if (recipients.length === 0) {
            return NextResponse.json({ error: 'No hay destinatarios válidos' }, { status: 400 })
        }

        // Crear notificaciones
        const notifications = recipients.map(rid => ({
            sender_id: senderId,
            recipient_id: rid,
            type,
            title,
            message,
            action_type: actionType,
            action_id: actionId
        }))

        const { data: createdNotifications, error: insertError } = await supabase
            .from('notifications')
            .insert(notifications)
            .select()

        if (insertError) throw insertError

        // Obtener tokens push de los destinatarios
        const { data: pushTokens } = await supabase
            .from('push_tokens')
            .select('token')
            .in('user_id', recipients)
            .eq('active', true)

        // Enviar push notifications
        if (pushTokens && pushTokens.length > 0) {
            const tokens = pushTokens.map(pt => pt.token)
            await sendExpoPushNotification(tokens, title, message || '', {
                type,
                actionType,
                actionId
            })
        }

        return NextResponse.json({
            success: true,
            count: createdNotifications?.length || 0,
            pushSent: pushTokens?.length || 0
        })

    } catch (error: any) {
        console.error('Error creating notification:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}

export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { notificationId, action, response } = body

        if (!notificationId || !action) {
            return NextResponse.json({ error: 'notificationId y action son requeridos' }, { status: 400 })
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

        if (!supabaseUrl || !supabaseServiceKey) {
            return NextResponse.json({ error: 'Faltan claves de Supabase' }, { status: 500 })
        }

        const supabase = createClient(supabaseUrl, supabaseServiceKey)

        let updateData: any = {}

        switch (action) {
            case 'read':
                updateData.read_at = new Date().toISOString()
                break
            case 'respond':
                updateData.responded_at = new Date().toISOString()
                updateData.response = response
                updateData.read_at = new Date().toISOString() // También marcar como leída
                break
            default:
                return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
        }

        const { data, error } = await supabase
            .from('notifications')
            .update(updateData)
            .eq('id', notificationId)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({ success: true, notification: data })

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
