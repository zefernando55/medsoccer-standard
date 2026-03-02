import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
    ActivityIndicator,
    TextInput,
    Modal,
    Alert,
    Platform,
    KeyboardAvoidingView,
    Keyboard,
    TouchableWithoutFeedback,
    Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, CheckCircle, MessageCircle, Clock, Send, X, Calendar as CalendarIcon, Activity as ActivityIcon, ChevronRight, PlusCircle, User } from 'lucide-react-native';
import { useAuth } from '../../context/auth';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useI18n } from '../../context/i18n';
import * as WebBrowser from 'expo-web-browser';

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string | null;
    action_type: string | null;
    action_id: string | null;
    read_at: string | null;
    responded_at: string | null;
    response: string | null;
    created_at: string;
    sender: {
        id: string;
        full_name: string;
        role: string;
    } | null;
    recipient: {
        id: string;
        full_name: string;
        role: string;
    } | null;
}

export default function NotificationsScreen() {
    const { t, language } = useI18n();
    const { user, profile, player, refreshUnread } = useAuth();
    const colorScheme = useRNColorScheme();
    const router = useRouter();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [sentNotifications, setSentNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
    const [replyModal, setReplyModal] = useState<Notification | null>(null);
    const [composeModal, setComposeModal] = useState(false);
    const [staffList, setStaffList] = useState<{ id: string, full_name: string, role: string }[]>([]);
    const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
    const [replyText, setReplyText] = useState('');
    const [sending, setSending] = useState(false);
    const [showMore, setShowMore] = useState(false);

    const fetchNotifications = async () => {
        if (!user) return;

        try {
            // Recibidas
            const { data: received, error: e1 } = await supabase
                .from('notifications')
                .select(`
                    *,
                    sender:profiles!notifications_sender_id_fkey(id, full_name, role)
                `)
                .eq('recipient_id', user.id)
                .is('deleted_at', null)
                .order('created_at', { ascending: false })
                .limit(50);

            if (e1) throw e1;
            setNotifications(received || []);
            refreshUnread(); // Sync badge

            // Enviadas
            const { data: sent, error: e2 } = await supabase
                .from('notifications')
                .select(`
                    *,
                    recipient:profiles!notifications_recipient_id_fkey(id, full_name, role)
                `)
                .eq('sender_id', user.id)
                .is('deleted_at', null)
                .order('created_at', { ascending: false })
                .limit(20);

            if (e2) throw e2;
            setSentNotifications(sent || []);

        } catch (e) {
            console.error('Error fetching notifications:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchStaffList = async () => {
        if (!profile?.current_organization_id) return;

        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, role')
                .eq('current_organization_id', profile.current_organization_id)
                .in('role', ['superadmin', 'admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'analista', 'staff', 'entrenador'])
                .order('full_name');

            if (error) throw error;
            setStaffList(data || []);
        } catch (e) {
            console.error('Error fetching staff:', e);
        }
    };

    useEffect(() => {
        fetchNotifications();
        fetchStaffList();
    }, [user]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchNotifications();
    }, []);

    const markAsRead = async (notificationId: string) => {
        try {
            await supabase
                .from('notifications')
                .update({ read_at: new Date().toISOString() })
                .eq('id', notificationId);

            setNotifications(prev =>
                prev.map(n => n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n)
            );
            refreshUnread(); // Sync badge
        } catch (e) {
            console.error('Error marking as read:', e);
        }
    };

    const handleAction = async (notification: Notification) => {
        if (activeTab === 'sent') return;

        // Marcar como leída al interactuar
        if (!notification.read_at) {
            await markAsRead(notification.id);
        }

        // Navegar según el tipo de acción
        try {
            if (notification.action_type === 'rpe' || notification.action_type === 'wellness') {
                router.push('/(tabs)/home');
            } else if (notification.action_type === 'calendar') {
                router.push('/(tabs)/calendar');
            } else if (notification.action_type === 'event' && notification.action_id) {
                router.push({
                    pathname: `/event/${notification.action_id}`,
                    params: { from: 'notifications' }
                });
            } else if (notification.action_type === 'medical_questionnaire' && notification.action_id) {
                // Descargar el PDF directamente
                // Si action_id ya es una URL completa (ej: Supabase Storage), usarla tal cual.
                // Si es relativa, usar el dominio de producción.
                const pdfUrl = notification.action_id?.startsWith('http')
                    ? notification.action_id
                    : `https://medsoccer-pro.vercel.app/${notification.action_id}`;

                Alert.alert(
                    '📋 Cuestionario Médico',
                    '¿Deseas descargar el cuestionario médico para rellenarlo?',
                    [
                        { text: t('common.cancel'), style: 'cancel' },
                        {
                            text: 'Descargar',
                            onPress: async () => {
                                try {
                                    await WebBrowser.openBrowserAsync(pdfUrl);
                                } catch (err) {
                                    console.error("Error opening URL:", err);
                                    Alert.alert('Error', 'No se ha podido abrir el enlace de descarga.');
                                }
                            }
                        }
                    ]
                );
            } else {
                // Por defecto, mostrar el contenido en el modal
                setReplyModal(notification);
                setReplyText('');
            }
        } catch (error) {
            console.error('Navigation error:', error);
            // Si falla la navegación, mostrar en modal
            setReplyModal(notification);
            setReplyText('');
        }
    };

    const sendReply = async () => {
        if (!replyModal || !replyText.trim()) return;

        setSending(true);
        try {
            await supabase
                .from('notifications')
                .update({
                    responded_at: new Date().toISOString(),
                    response: replyText,
                    read_at: new Date().toISOString()
                })
                .eq('id', replyModal.id);

            if (replyModal.sender) {
                const orgId = profile?.current_organization_id || player?.organization_id;
                const newNotif = {
                    sender_id: user?.id,
                    recipient_id: replyModal.sender.id,
                    type: 'message',
                    title: `Respuesta de ${profile?.full_name || t('mobile.home.unknown_player')}`,
                    message: replyText,
                    organization_id: orgId
                };
                console.log('DEBUG: Reply Notif Data:', newNotif);

                if (!orgId) {
                    console.warn('CRITICAL: Sending reply without organization_id');
                }
                const { error: insertError } = await supabase.from('notifications').insert(newNotif);
                if (insertError) throw insertError;
                console.log('Reply inserted successfully');
            }

            Alert.alert(t('mobile.notifications.sent_alert'), t('mobile.notifications.sent_success'));
            setReplyModal(null);
            setReplyText('');
            onRefresh();
        } catch (e) {
            console.error('Error sending reply:', e);
            Alert.alert(t('common.error'), t('mobile.notifications.error_send'));
        } finally {
            setSending(false);
        }
    };

    const sendNewMessage = async () => {
        if (!selectedStaff || !replyText.trim()) return;

        setSending(true);
        try {
            const orgId = profile?.current_organization_id || player?.organization_id;

            if (!orgId) {
                console.error('ERROR: Missing organization_id on mobile compose');
                Alert.alert(t('common.error'), "No se pudo determinar tu organización. Por favor, reinicia la app.");
                setSending(false);
                return;
            }

            const newNotif = {
                sender_id: user?.id,
                recipient_id: selectedStaff,
                type: 'message',
                title: `Mensaje de ${profile?.full_name || t('mobile.home.unknown_player')}`,
                message: replyText,
                organization_id: orgId
            };
            console.log('DEBUG: New Message Notif Data:', newNotif);
            console.log('🚀 [Mobile] Sending NEW message:', JSON.stringify(newNotif, null, 2));
            const { error: insertError } = await supabase.from('notifications').insert(newNotif);
            if (insertError) throw insertError;
            console.log('New message inserted successfully');

            Alert.alert(t('mobile.notifications.sent_alert'), t('mobile.notifications.sent_success'));
            setComposeModal(false);
            setReplyText('');
            setSelectedStaff(null);
            onRefresh();
        } catch (e) {
            console.error('Error sending message:', e);
            Alert.alert(t('common.error'), t('mobile.notifications.error_send'));
        } finally {
            setSending(false);
        }
    };

    const getTypeIcon = (type: string) => {
        const iconSize = 20;
        switch (type) {
            case 'rpe_reminder': return <ActivityIcon size={iconSize} className="text-orange-500" />;
            case 'wellness_reminder': return <ActivityIcon size={iconSize} className="text-blue-500" />;
            case 'session_update':
            case 'treatment_scheduled': return <CalendarIcon size={iconSize} className="text-emerald-500" />;
            default: return <MessageCircle size={iconSize} className="text-indigo-500" />;
        }
    };

    const getNotificationStyle = (type: string) => {
        switch (type) {
            case 'rpe_reminder':
                return {
                    bg: 'bg-orange-50 dark:bg-orange-900/20',
                    text: 'text-orange-600 dark:text-orange-400',
                    border: 'border-orange-500'
                };
            case 'wellness_reminder':
                return {
                    bg: 'bg-blue-50 dark:bg-blue-900/20',
                    text: 'text-blue-600 dark:text-blue-400',
                    border: 'border-blue-500'
                };
            case 'session_update':
                return {
                    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
                    text: 'text-emerald-600 dark:text-emerald-400',
                    border: 'border-emerald-500'
                };
            case 'treatment_scheduled':
                return {
                    bg: 'bg-purple-50 dark:bg-purple-900/20',
                    text: 'text-purple-600 dark:text-purple-400',
                    border: 'border-purple-500'
                };
            case 'alert':
                return {
                    bg: 'bg-red-50 dark:bg-red-900/20',
                    text: 'text-red-600 dark:text-red-400',
                    border: 'border-red-500'
                };
            case 'message':
                return {
                    bg: 'bg-slate-100 dark:bg-slate-800',
                    text: 'text-slate-600 dark:text-slate-400',
                    border: 'border-slate-400'
                };
            default:
                return {
                    bg: 'bg-slate-50 dark:bg-slate-800/50',
                    text: 'text-slate-500 dark:text-slate-400',
                    border: 'border-slate-300'
                };
        }
    };

    const getTypeLabel = (type: string) => {
        switch (type) {
            case 'rpe_reminder': return t('mobile.notifications.types.rpe');
            case 'wellness_reminder': return t('mobile.notifications.types.wellness');
            case 'session_update': return t('mobile.notifications.types.update');
            case 'treatment_scheduled': return t('mobile.notifications.types.treatment');
            case 'alert': return t('mobile.notifications.types.alert');
            case 'message': return t('mobile.notifications.types.message');
            default: return t('mobile.notifications.types.default');
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffMins < 1) return t('mobile.notifications.now');
        if (diffMins < 60) return t('mobile.notifications.ago_mins').replace('{n}', diffMins.toString());
        if (diffHours < 24) return t('mobile.notifications.ago_hours').replace('{n}', diffHours.toString());
        if (diffDays < 7) return t('mobile.notifications.ago_days').replace('{n}', diffDays.toString());
        return date.toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { day: 'numeric', month: 'short' });
    };

    const unreadCount = notifications.filter(n => !n.read_at).length;
    const currentList = activeTab === 'received' ? notifications : sentNotifications;

    // Eliminar duplicados basados en ID
    const uniqueList = currentList.filter((notification, index, self) =>
        index === self.findIndex((n) => n.id === notification.id)
    );

    // Separar notificaciones de hoy y anteriores
    const today = new Date().toDateString();
    const todayNotifications = uniqueList.filter(n => {
        const notifDate = new Date(n.created_at).toDateString();
        return notifDate === today;
    });
    const historyNotifications = uniqueList.filter(n => {
        const notifDate = new Date(n.created_at).toDateString();
        return notifDate !== today;
    });

    // Debug logging
    if (currentList.length !== uniqueList.length) {
        console.log('⚠️ Duplicados detectados:', currentList.length - uniqueList.length);
    }

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#3B82F6" />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950" edges={['top']}>
            {/* Header */}
            <View className="flex-row justify-between items-center px-5 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                <View className="flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 items-center justify-center">
                        <Bell size={22} className="text-blue-600 dark:text-blue-400" />
                    </View>
                    <View>
                        <Text className="text-2xl font-black text-slate-900 dark:text-white">{t('mobile.notifications.title')}</Text>
                        {unreadCount > 0 && (
                            <View className="bg-red-500 px-2 py-0.5 rounded-full self-start mt-0.5">
                                <Text className="text-[10px] font-bold text-white uppercase">{t('mobile.notifications.unread_count').replace('{count}', unreadCount.toString())}</Text>
                            </View>
                        )}
                    </View>
                </View>
                <TouchableOpacity
                    onPress={() => setComposeModal(true)}
                    className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                >
                    <PlusCircle size={24} className="text-slate-600 dark:text-slate-400" />
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={{
                flexDirection: 'row',
                padding: 4,
                backgroundColor: colorScheme === 'dark' ? 'rgba(30, 41, 59, 0.5)' : 'rgba(226, 232, 240, 0.5)',
                marginHorizontal: 16,
                marginTop: 16,
                borderRadius: 16
            }}>
                <TouchableOpacity
                    style={{
                        flex: 1,
                        paddingVertical: 12,
                        alignItems: 'center',
                        borderRadius: 12,
                        backgroundColor: activeTab === 'received' ? (colorScheme === 'dark' ? '#334155' : '#FFFFFF') : 'transparent',
                        shadowColor: activeTab === 'received' ? '#000' : 'transparent',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.1,
                        shadowRadius: 2,
                        elevation: activeTab === 'received' ? 2 : 0
                    }}
                    onPress={() => setActiveTab('received')}
                >
                    <Text style={{
                        fontSize: 14,
                        fontWeight: 'bold',
                        color: activeTab === 'received' ? (colorScheme === 'dark' ? '#60A5FA' : '#2563EB') : '#64748B'
                    }}>{t('mobile.notifications.tabs.received')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={{
                        flex: 1,
                        paddingVertical: 12,
                        alignItems: 'center',
                        borderRadius: 12,
                        backgroundColor: activeTab === 'sent' ? (colorScheme === 'dark' ? '#334155' : '#FFFFFF') : 'transparent',
                        shadowColor: activeTab === 'sent' ? '#000' : 'transparent',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.1,
                        shadowRadius: 2,
                        elevation: activeTab === 'sent' ? 2 : 0
                    }}
                    onPress={() => setActiveTab('sent')}
                >
                    <Text style={{
                        fontSize: 14,
                        fontWeight: 'bold',
                        color: activeTab === 'sent' ? (colorScheme === 'dark' ? '#60A5FA' : '#2563EB') : '#64748B'
                    }}>{t('mobile.notifications.tabs.sent')}</Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                className="flex-1"
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colorScheme === 'dark' ? "#FFFFFF" : "#3B82F6"} colors={[colorScheme === 'dark' ? "#FFFFFF" : "#3B82F6"]} />
                }
                showsVerticalScrollIndicator={false}
            >
                {currentList.length === 0 ? (
                    <View className="flex-1 justify-center items-center pt-24 px-10">
                        <View className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center mb-6">
                            <Bell size={40} className="text-slate-300 dark:text-slate-600" />
                        </View>
                        <Text className="text-xl font-black text-slate-800 dark:text-white">{t('mobile.notifications.empty_title')}</Text>
                        <Text className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center">
                            {activeTab === 'received' ? t('mobile.notifications.empty_received') : t('mobile.notifications.empty_sent')}
                        </Text>
                    </View>
                ) : (
                    <View className="p-4 pb-10">
                        {/* Sección HOY */}
                        {todayNotifications.length > 0 && (
                            <>
                                <View className="mb-4">
                                    <Text className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">{t('mobile.notifications.today')}</Text>
                                </View>
                                <View className="gap-4 mb-6">
                                    {todayNotifications.map((notification) => {
                                        const styles = getNotificationStyle(notification.type);
                                        const isUnread = activeTab === 'received' && !notification.read_at;

                                        return (
                                            <TouchableOpacity
                                                key={notification.id}
                                                className={`flex-row bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm ${isUnread ? 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900/30' : ''}`}
                                                onPress={() => handleAction(notification)}
                                                activeOpacity={0.7}
                                            >
                                                {/* Franja lateral de color */}
                                                <View className={`w-1.5 h-full ${styles.bg.split(' ')[0].replace('bg-', 'bg-')}`} style={{ backgroundColor: undefined }} />

                                                <View className="flex-1 flex-row p-4">
                                                    <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 ${styles.bg}`}>
                                                        {getTypeIcon(notification.type)}
                                                    </View>

                                                    <View className="flex-1">
                                                        <View className="flex-row justify-between items-center mb-1">
                                                            <Text className={`text-[10px] font-black tracking-widest ${styles.text}`}>
                                                                {getTypeLabel(notification.type)}
                                                            </Text>
                                                            <Text className="text-[10px] text-slate-400 font-bold uppercase">{formatDate(notification.created_at)}</Text>
                                                        </View>

                                                        <Text className="text-base font-black text-slate-900 dark:text-white mb-1" numberOfLines={1}>
                                                            {notification.title}
                                                        </Text>

                                                        {notification.message && (
                                                            <Text className="text-sm text-slate-500 dark:text-slate-400 leading-5 mb-2" numberOfLines={2}>
                                                                {notification.message}
                                                            </Text>
                                                        )}

                                                        <View className="flex-row items-center">
                                                            <View className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center mr-2">
                                                                <User size={10} className="text-slate-400" />
                                                            </View>
                                                            <Text className="text-[10px] font-bold text-slate-400 uppercase">
                                                                {activeTab === 'received'
                                                                    ? `${notification.sender?.full_name || 'Staff'}`
                                                                    : `${notification.recipient?.full_name || 'Staff'}`}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    {isUnread && (
                                                        <View className="absolute top-4 right-4 w-2 h-2 rounded-full bg-blue-500" />
                                                    )}
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </>
                        )}

                        {/* Sección HISTORIAL */}
                        {historyNotifications.length > 0 && (
                            <>
                                <View className="mb-4">
                                    <Text className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">{t('mobile.notifications.history')}</Text>
                                </View>
                                <View className="gap-4">
                                    {historyNotifications.slice(0, showMore ? historyNotifications.length : 6).map((notification) => {
                                        const styles = getNotificationStyle(notification.type);
                                        const isUnread = activeTab === 'received' && !notification.read_at;

                                        return (
                                            <TouchableOpacity
                                                key={notification.id}
                                                className={`flex-row bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm ${isUnread ? 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900/30' : ''}`}
                                                onPress={() => handleAction(notification)}
                                                activeOpacity={0.7}
                                            >
                                                {/* Franja lateral de color */}
                                                <View className={`w-1.5 h-full ${styles.bg.split(' ')[0].replace('bg-', 'bg-')}`} style={{ backgroundColor: undefined }} />

                                                <View className="flex-1 flex-row p-4">
                                                    <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 ${styles.bg}`}>
                                                        {getTypeIcon(notification.type)}
                                                    </View>

                                                    <View className="flex-1">
                                                        <View className="flex-row justify-between items-center mb-1">
                                                            <Text className={`text-[10px] font-black tracking-widest ${styles.text}`}>
                                                                {getTypeLabel(notification.type)}
                                                            </Text>
                                                            <Text className="text-[10px] text-slate-400 font-bold uppercase">{formatDate(notification.created_at)}</Text>
                                                        </View>

                                                        <Text className="text-base font-black text-slate-900 dark:text-white mb-1" numberOfLines={1}>
                                                            {notification.title}
                                                        </Text>

                                                        {notification.message && (
                                                            <Text className="text-sm text-slate-500 dark:text-slate-400 leading-5 mb-2" numberOfLines={2}>
                                                                {notification.message}
                                                            </Text>
                                                        )}

                                                        <View className="flex-row items-center">
                                                            <View className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center mr-2">
                                                                <User size={10} className="text-slate-400" />
                                                            </View>
                                                            <Text className="text-[10px] font-bold text-slate-400 uppercase">
                                                                {activeTab === 'received'
                                                                    ? `${notification.sender?.full_name || 'Staff'}`
                                                                    : `${notification.recipient?.full_name || 'Staff'}`}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    {isUnread && (
                                                        <View className="absolute top-4 right-4 w-2 h-2 rounded-full bg-blue-500" />
                                                    )}
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                {historyNotifications.length > 6 && !showMore && (
                                    <TouchableOpacity
                                        className="flex-row items-center justify-center py-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 mt-4"
                                        onPress={() => setShowMore(true)}
                                    >
                                        <Text className="text-sm font-black text-blue-600 dark:text-blue-400 mr-2">{t('mobile.notifications.show_all').replace('{count}', historyNotifications.length.toString())}</Text>
                                        <ChevronRight size={16} className="text-blue-600 dark:text-blue-400" />
                                    </TouchableOpacity>
                                )}

                                {showMore && (
                                    <TouchableOpacity
                                        className="flex-row items-center justify-center py-4"
                                        onPress={() => setShowMore(false)}
                                    >
                                        <Text className="text-sm font-black text-slate-400">{t('mobile.notifications.hide')}</Text>
                                    </TouchableOpacity>
                                )}
                            </>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Compose Modal */}
            <Modal
                visible={composeModal}
                animationType="slide"
                transparent
                onRequestClose={() => setComposeModal(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    className="flex-1 bg-black/50 justify-end"
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View className="bg-white dark:bg-slate-900 rounded-t-[40px] p-6 pb-12 shadow-2xl border-t border-slate-200 dark:border-slate-800">
                            <View className="flex-row justify-between items-center mb-6">
                                <Text className="text-xl font-black text-slate-900 dark:text-white">{t('mobile.notifications.compose_title')}</Text>
                                <TouchableOpacity
                                    onPress={() => setComposeModal(false)}
                                    className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                                >
                                    <X size={20} className="text-slate-600 dark:text-slate-400" />
                                </TouchableOpacity>
                            </View>

                            <Text className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">{t('mobile.notifications.compose_to')}</Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                className="mb-6"
                                contentContainerStyle={{ gap: 12, paddingRight: 20 }}
                            >
                                {staffList.map(staff => (
                                    <TouchableOpacity
                                        key={staff.id}
                                        onPress={() => setSelectedStaff(staff.id)}
                                        className={`w-28 p-4 rounded-3xl items-center border-2 ${selectedStaff === staff.id ? 'bg-blue-50 border-blue-500 dark:bg-blue-900/30' : 'bg-slate-50 border-slate-50 dark:bg-slate-800 dark:border-slate-800'}`}
                                    >
                                        <View className={`w-12 h-12 rounded-2xl items-center justify-center mb-3 ${selectedStaff === staff.id ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
                                            <User size={24} color={selectedStaff === staff.id ? '#FFF' : '#64748B'} />
                                        </View>
                                        <Text className={`text-xs font-black text-center ${selectedStaff === staff.id ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400'}`}>
                                            {staff.full_name.split(' ')[0]}
                                        </Text>
                                        <Text className="text-[9px] text-slate-400 font-bold uppercase mt-1">{staff.role}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <TextInput
                                className="bg-slate-50 dark:bg-slate-800 border-2 border-slate-50 dark:border-slate-800 rounded-3xl p-5 text-slate-900 dark:text-white text-base min-h-[140] mb-6"
                                placeholder={t('mobile.notifications.compose_placeholder')}
                                placeholderTextColor="#94A3B8"
                                multiline
                                value={replyText}
                                onChangeText={setReplyText}
                                textAlignVertical="top"
                            />

                            <TouchableOpacity
                                className={`h-16 rounded-2xl flex-row justify-center items-center shadow-lg ${(!replyText.trim() || !selectedStaff || sending) ? 'bg-slate-200 dark:bg-slate-800' : 'bg-blue-600 shadow-blue-200'}`}
                                onPress={sendNewMessage}
                                disabled={!replyText.trim() || !selectedStaff || sending}
                            >
                                {sending ? (
                                    <ActivityIndicator color="#FFF" />
                                ) : (
                                    <>
                                        <Text className="text-white text-base font-black mr-2">{t('mobile.notifications.send_btn')}</Text>
                                        <Send size={18} color="#FFF" />
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </Modal>

            {/* View/Reply Modal */}
            <Modal
                visible={!!replyModal}
                animationType="slide"
                transparent
                onRequestClose={() => setReplyModal(null)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    className="flex-1 bg-black/50 justify-end"
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View className="bg-white dark:bg-slate-900 rounded-t-[40px] p-6 pb-12 shadow-2xl border-t border-slate-100 dark:border-slate-800">
                            <View className="flex-row justify-between items-center mb-6">
                                <Text className="text-xl font-black text-slate-900 dark:text-white">{t('mobile.notifications.reply_title')}</Text>
                                <TouchableOpacity
                                    onPress={() => setReplyModal(null)}
                                    className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                                >
                                    <X size={20} className="text-slate-600 dark:text-slate-400" />
                                </TouchableOpacity>
                            </View>

                            {replyModal && (
                                <View className="bg-slate-50 dark:bg-slate-800/50 rounded-3xl p-5 mb-6 border border-slate-200 dark:border-slate-800">
                                    <View className="flex-row items-center mb-3">
                                        <View className="w-8 h-8 rounded-xl bg-blue-500 items-center justify-center mr-3">
                                            <User size={16} color="#FFF" />
                                        </View>
                                        <View>
                                            <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-3">
                                                {activeTab === 'received' ? t('mobile.notifications.from') : t('mobile.notifications.to')}
                                            </Text>
                                            <Text className="text-sm font-black text-slate-700 dark:text-slate-200">
                                                {activeTab === 'received'
                                                    ? (replyModal.sender?.full_name || 'Staff')
                                                    : (replyModal.recipient?.full_name || 'Staff')}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white mb-2">{replyModal.title || '...'}</Text>
                                    <Text className="text-base text-slate-600 dark:text-slate-400 leading-6">{replyModal.message || '...'}</Text>
                                </View>
                            )}

                            {activeTab === 'received' && replyModal?.type === 'message' && (
                                <>
                                    <TextInput
                                        className="bg-slate-50 dark:bg-slate-800 border-2 border-slate-50 dark:border-slate-800 rounded-3xl p-5 text-slate-900 dark:text-white text-base min-h-[120] mb-6"
                                        placeholder={t('mobile.notifications.reply_placeholder')}
                                        placeholderTextColor="#94A3B8"
                                        multiline
                                        value={replyText}
                                        onChangeText={setReplyText}
                                        textAlignVertical="top"
                                    />

                                    <TouchableOpacity
                                        className={`h-16 rounded-2xl flex-row justify-center items-center shadow-lg ${(!replyText.trim() || sending) ? 'bg-slate-200 dark:bg-slate-800' : 'bg-blue-600 shadow-blue-200'}`}
                                        onPress={sendReply}
                                        disabled={!replyText.trim() || sending}
                                    >
                                        {sending ? (
                                            <ActivityIndicator color="#FFF" />
                                        ) : (
                                            <>
                                                <Text className="text-white text-base font-black mr-2">{t('mobile.notifications.reply_btn')}</Text>
                                                <Send size={18} color="#FFF" />
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </>
                            )}

                            {(!replyModal?.type || replyModal?.type !== 'message') && (
                                <TouchableOpacity
                                    className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex-row justify-center items-center"
                                    onPress={() => setReplyModal(null)}
                                >
                                    <Text className="text-slate-900 dark:text-white text-base font-black">{t('common.close')}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}
