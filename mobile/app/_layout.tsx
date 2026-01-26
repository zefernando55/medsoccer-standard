import { Stack } from 'expo-router';
import { Provider } from '../context/auth';
import { I18nProvider } from '../context/i18n';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import "../global.css";

export default function Root() {
    const { colorScheme } = useColorScheme();

    return (
        <SafeAreaProvider style={{ flex: 1 }}>
            <I18nProvider>
                <Provider>
                    <Stack screenOptions={{ headerShown: false }} />
                </Provider>
            </I18nProvider>
        </SafeAreaProvider>
    );
}
