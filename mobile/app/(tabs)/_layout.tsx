import { Tabs, Redirect } from 'expo-router';
import { View, Platform, ActivityIndicator, useColorScheme } from 'react-native';
import { Home, Calendar as CalendarIcon, Bell, User, Activity as ActivityIcon } from 'lucide-react-native';
import { useAuth } from '../../context/auth';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import { useI18n } from '../../context/i18n';

export default function TabLayout() {
    const { unreadCount, user, initialized } = useAuth();
    const colorScheme = useColorScheme();
    const { t } = useI18n();

    // Inicializar registro de notificaciones push
    usePushNotifications(user?.id);

    if (!initialized) {
        return (
            <View className="flex-1 items-center justify-center bg-white dark:bg-slate-950">
                <ActivityIndicator size="large" color="#3B82F6" />
            </View>
        );
    }

    if (!user) {
        return <Redirect href="/login" />;
    }

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: '#3B82F6',
                tabBarInactiveTintColor: '#94A3B8',
                tabBarStyle: {
                    backgroundColor: colorScheme === 'dark' ? '#0F172A' : 'white',
                    borderTopWidth: 1,
                    borderTopColor: colorScheme === 'dark' ? '#1E293B' : '#F1F5F9',
                    height: Platform.OS === 'ios' ? 90 : 70,
                    paddingTop: 10,
                    paddingBottom: Platform.OS === 'ios' ? 30 : 10,
                    elevation: 10,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: -4 },
                    shadowOpacity: colorScheme === 'dark' ? 0.2 : 0.05,
                    shadowRadius: 10,
                },
                tabBarLabelStyle: {
                    fontWeight: '800',
                    fontSize: 10,
                    marginTop: 4,
                },
            }}>
            <Tabs.Screen
                name="home"
                options={{
                    title: t('mobile.tabs.home'),
                    tabBarIcon: ({ color }) => <Home size={22} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="calendar"
                options={{
                    title: t('mobile.tabs.calendar'),
                    tabBarIcon: ({ color }) => <CalendarIcon size={22} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="notifications"
                options={{
                    title: t('mobile.tabs.notifications'),
                    tabBarIcon: ({ color }) => (
                        <View className="relative">
                            <Bell size={22} color={color} strokeWidth={2.5} />
                            {unreadCount > 0 && (
                                <View className="absolute -top-1 -right-1.5 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white dark:border-slate-900" />
                            )}
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="messages"
                options={{
                    title: t('mobile.tabs.history'),
                    tabBarIcon: ({ color }) => <ActivityIcon size={22} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: t('mobile.tabs.profile'),
                    tabBarIcon: ({ color }) => <User size={22} color={color} strokeWidth={2.5} />,
                }}
            />
        </Tabs>
    );
}
