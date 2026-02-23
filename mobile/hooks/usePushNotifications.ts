import { useState, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { registerForPushNotifications, addNotificationReceivedListener, addNotificationResponseReceivedListener } from '../lib/notifications';

export function usePushNotifications(userId: string | undefined) {
    const [expoPushToken, setExpoPushToken] = useState<string | undefined>('');
    const [notification, setNotification] = useState<Notifications.Notification | undefined>(undefined);

    useEffect(() => {
        if (!userId) return;

        // Registrar token
        registerForPushNotifications(userId).then(token => {
            if (token) setExpoPushToken(token);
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
