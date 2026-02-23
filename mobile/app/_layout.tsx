import { Stack } from 'expo-router';
import { Provider, AuthGuard } from '../context/auth';
import { I18nProvider } from '../context/i18n';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useColorScheme, Alert } from 'react-native';
import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { addNotificationResponseReceivedListener } from '../lib/notifications';
import "../global.css";

export default function Root() {
    const colorScheme = useColorScheme();

    useEffect(() => {
        // Manejar interacción con notificaciones cuando la app está cerrada o en segundo plano
        const subscription = addNotificationResponseReceivedListener(response => {
            const data = response.notification.request.content.data;
            console.log('Notification Response Data:', data);
            // Aquí se podría navegar a una pantalla específica basada en la data
        });

        return () => subscription.remove();
    }, []);

    return (
        <SafeAreaProvider style={{ flex: 1 }}>
            <I18nProvider>
                <Provider>
                    <AuthGuard>
                        <Stack screenOptions={{ headerShown: false }} />
                    </AuthGuard>
                </Provider>
            </I18nProvider>
        </SafeAreaProvider>
    );
}
