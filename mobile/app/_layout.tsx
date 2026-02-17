import { Stack } from 'expo-router';
import { Provider, AuthGuard } from '../context/auth';
import { I18nProvider } from '../context/i18n';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useColorScheme } from 'react-native';
import "../global.css";

export default function Root() {
    const colorScheme = useColorScheme();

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
