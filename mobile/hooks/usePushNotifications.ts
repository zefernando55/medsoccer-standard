import { useState, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { registerForPushNotifications, addNotificationReceivedListener, addNotificationResponseReceivedListener } from '../lib/notifications';

export function usePushNotifications(userId: string | undefined) {
    const [expoPushToken, setExpoPushToken] = useState<string | undefined>('');
    const [notification, setNotification] = useState<Notifications.Notification | undefined>(undefined);

    useEffect(() => {
        if (!userId) return;

        // Registrar token
        console.log('Registering for push notifications for user:', userId);
        registerForPushNotifications(userId).then(token => {
            if (token) {
                console.log('Expo Push Token state updated:', token);
                setExpoPushToken(token);
            } else {
                console.warn('Failed to get Expo Push Token');
            }
        });

        // Listeners centrales
        const notificationSubscription = addNotificationReceivedListener(notif => {
            setNotification(notif);
        });

        const responseSubscription = addNotificationResponseReceivedListener(response => {
            console.log('Notification interaction:', response);
            // Aquí se puede añadir lógica de navegación global si se desea
        });

        return () => {
            notificationSubscription.remove();
            responseSubscription.remove();
        };
    }, [userId]);

    return {
        expoPushToken,
        notification,
    };
}
