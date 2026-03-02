import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Configurar cómo se muestran las notificaciones cuando la app está en primer plano
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

/**
 * Registra el dispositivo para recibir push notifications
 * Guarda el token en la base de datos
 */
export async function registerForPushNotifications(userId: string): Promise<string | null> {
    if (!Device.isDevice) {
        console.log('Push notifications require a physical device');
        return null;
    }

    // Verificar permisos
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        console.log('Permission for push notifications denied');
        return null;
    }

    try {
        // Obtener el token de Expo
        const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;

        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId,
        });

        const token = tokenData.data;
        console.log('Push token:', token);

        if (token) {
            console.log('Push token generated successfully:', token);
            // Si el registro en la DB fallara, el token de Expo ya lo tenemos
        } else {
            console.warn('Push token is null or undefined');
        }

        // Guardar en la base de datos
        let retryCount = 0;
        const maxRetries = 3;
        let success = false;

        while (retryCount < maxRetries && !success) {
            const { error } = await supabase
                .from('push_tokens')
                .upsert({
                    user_id: userId,
                    token,
                    device_type: Platform.OS,
                    active: true,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'user_id,token'
                });

            if (!error) {
                success = true;
                console.log('Push token saved to push_tokens table successfully');

                // También sincronizar con la tabla profiles para el trigger de la DB
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({ expo_push_token: token })
                    .eq('id', userId);

                if (profileError) {
                    console.error('Error syncing push token to profiles:', profileError);
                } else {
                    console.log('Push token synced to profiles table successfully');
                }
            } else {
                retryCount++;
                console.error(`Error saving push token (attempt ${retryCount}):`, error);
                if (retryCount < maxRetries) await new Promise(r => setTimeout(r, 2000));
            }
        }

        return token;
    } catch (error) {
        console.error('Error getting push token:', error);
        return null;
    }
}

/**
 * Desactiva las notificaciones push para un usuario
 */
export async function unregisterPushNotifications(userId: string): Promise<void> {
    try {
        await supabase
            .from('push_tokens')
            .update({ active: false })
            .eq('user_id', userId);
    } catch (error) {
        console.error('Error unregistering push token:', error);
    }
}

/**
 * Añade un listener para cuando se recibe una notificación
 */
export function addNotificationReceivedListener(
    callback: (notification: Notifications.Notification) => void
) {
    return Notifications.addNotificationReceivedListener(callback);
}

/**
 * Añade un listener para cuando el usuario interactúa con una notificación
 */
export function addNotificationResponseReceivedListener(
    callback: (response: Notifications.NotificationResponse) => void
) {
    return Notifications.addNotificationResponseReceivedListener(callback);
}

/**
 * Obtiene la última notificación que abrió la app
 */
export async function getLastNotificationResponse() {
    return await Notifications.getLastNotificationResponseAsync();
}
