import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform } from 'react-native';
import { Home, Calendar, Bell, User, Activity } from 'lucide-react-native';
import { useAuth } from '../../context/auth';
import { usePushNotifications } from '../../hooks/usePushNotifications';

export default function TabLayout() {
    const { unreadCount, user } = useAuth();

    // Inicializar registro de notificaciones push
    usePushNotifications(user?.id);

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarStyle: styles.tabBar,
                tabBarActiveTintColor: '#0033CC',
                tabBarInactiveTintColor: '#94A3B8',
                tabBarLabelStyle: styles.tabLabel,
            }}>
            <Tabs.Screen
                name="home"
                options={{
                    title: 'Inicio',
                    tabBarIcon: ({ color }) => <Home size={24} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="calendar"
                options={{
                    title: 'Agenda',
                    tabBarIcon: ({ color }) => <Calendar size={24} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="notifications"
                options={{
                    title: 'Avisos',
                    tabBarIcon: ({ color }) => (
                        <View>
                            <Bell size={24} color={color} strokeWidth={2.5} />
                            {unreadCount > 0 && (
                                <View style={styles.badge} />
                            )}
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="messages"
                options={{
                    title: 'Historial',
                    tabBarIcon: ({ color }) => <Activity size={24} color={color} strokeWidth={2.5} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Perfil',
                    tabBarIcon: ({ color }) => <User size={24} color={color} strokeWidth={2.5} />,
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        height: Platform.OS === 'ios' ? 90 : 70,
        paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 30 : 10,
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
    },
    tabLabel: {
        fontWeight: 'bold',
        fontSize: 10,
        marginTop: 4,
    },
    badge: {
        position: 'absolute',
        right: -4,
        top: -2,
        backgroundColor: '#EF4444',
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    }
});
