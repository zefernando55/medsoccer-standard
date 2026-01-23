import { Slot } from 'expo-router';
import { Provider } from '../context/auth';
import { I18nProvider } from '../context/i18n';
import { ThemeProvider } from '../context/theme';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, Text, StyleSheet } from 'react-native';

export default function Root() {
    console.log('--- APP INICIADA ---');
    return (
        <SafeAreaProvider style={{ flex: 1 }}>
            <Provider>
                <ThemeProvider>
                    <I18nProvider>
                        <View style={{ flex: 1 }}>
                            <Slot />
                        </View>
                    </I18nProvider>
                </ThemeProvider>
            </Provider>
        </SafeAreaProvider>
    );
}
