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
    TouchableWithoutFeedback
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, CheckCircle, MessageCircle, Clock, Send, X, Calendar, Activity, ChevronRight, PlusCircle, User } from 'lucide-react-native';
import { useAuth } from '../../context/auth';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';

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
    const { user, profile, refreshUnread } = useAuth();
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
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, role')
                .in('role', ['admin', 'fisio', 'medico', 'readaptador'])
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
        if (notification.action_type === 'rpe' || notification.action_type === 'wellness') {
            router.push('/(tabs)/home');
        } else if (notification.action_type === 'calendar') {
            router.push('/(tabs)/calendar');
        } else if (notification.action_type === 'event' && notification.action_id) {
            router.push({
                pathname: `/event/${notification.action_id}`,
                params: { from: 'notifications' }
            });
        } else {
            // Por defecto, mostrar el contenido en el modal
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
                await supabase.from('notifications').insert({
                    sender_id: user?.id,
                    recipient_id: replyModal.sender.id,
                    type: 'message',
                    title: `Respuesta de ${profile?.full_name || 'Jugador'}`,
                    message: replyText
                });
            }

            Alert.alert('¡Enviado!', 'Tu respuesta ha sido enviada.');
            setReplyModal(null);
            setReplyText('');
            onRefresh();
        } catch (e) {
            console.error('Error sending reply:', e);
            Alert.alert('Error', 'No se pudo enviar la respuesta.');
        } finally {
            setSending(false);
        }
    };

    const sendNewMessage = async () => {
        if (!selectedStaff || !replyText.trim()) return;

        setSending(true);
        try {
            await supabase.from('notifications').insert({
                sender_id: user?.id,
                recipient_id: selectedStaff,
                type: 'message',
                title: `Nuevo mensaje de ${profile?.full_name || 'Jugador'}`,
                message: replyText
            });

            Alert.alert('¡Enviado!', 'Tu mensaje ha sido enviado.');
            setComposeModal(false);
            setReplyText('');
            setSelectedStaff(null);
            onRefresh();
        } catch (e) {
            console.error('Error sending message:', e);
            Alert.alert('Error', 'No se pudo enviar el mensaje.');
        } finally {
            setSending(false);
        }
    };

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'rpe_reminder': return <Activity size={20} color="#F97316" />;
            case 'wellness_reminder': return <Activity size={20} color="#3B82F6" />;
            case 'session_update':
            case 'treatment_scheduled': return <Calendar size={20} color="#10B981" />;
            default: return <MessageCircle size={20} color="#6366F1" />;
        }
    };

    const getTypeColor = (type: string) => {
        switch (type) {
            case 'rpe_reminder': return '#FFF7ED'; // Orange
            case 'wellness_reminder': return '#EFF6FF'; // Blue
            case 'session_update': return '#ECFDF5'; // Green
            case 'treatment_scheduled': return '#F5F3FF'; // Purple
            case 'alert': return '#FEF2F2'; // Red
            case 'message': return '#F1F5F9'; // Gray
            default: return '#F8FAFC';
        }
    };

    const getTypeLabel = (type: string) => {
        switch (type) {
            case 'rpe_reminder': return 'ESFUERZO RPE';
            case 'wellness_reminder': return 'WELLNESS';
            case 'session_update': return 'CITA ACTUALIZADA';
            case 'treatment_scheduled': return 'TRATAMIENTO';
            case 'alert': return 'ALERTA MÉDICA';
            case 'message': return 'MENSAJE';
            default: return 'AVISO';
        }
    };

    const getTypeTextColor = (type: string) => {
        switch (type) {
            case 'rpe_reminder': return '#F97316';
            case 'wellness_reminder': return '#3B82F6';
            case 'session_update': return '#10B981';
            case 'treatment_scheduled': return '#8B5CF6';
            case 'alert': return '#EF4444';
            case 'message': return '#64748B';
            default: return '#94A3B8';
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffMins < 1) return 'Ahora';
        if (diffMins < 60) return `Hace ${diffMins}m`;
        if (diffHours < 24) return `Hace ${diffHours}h`;
        if (diffDays < 7) return `Hace ${diffDays}d`;
        return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    };

    const unreadCount = notifications.filter(n => !n.read_at).length;
    const currentList = activeTab === 'received' ? notifications : sentNotifications;
    const itemsToShow = showMore ? currentList : currentList.slice(0, 6);

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#0033CC" />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <Bell size={24} color="#0033CC" />
                    <Text style={styles.headerTitle}>Avisos</Text>
                    {unreadCount > 0 && (
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{unreadCount}</Text>
                        </View>
                    )}
                </View>
                <TouchableOpacity
                    style={styles.composeButton}
                    onPress={() => setComposeModal(true)}
                >
                    <PlusCircle size={24} color="#0033CC" />
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={styles.tabContainer}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'received' && styles.activeTab]}
                    onPress={() => setActiveTab('received')}
                >
                    <Text style={[styles.tabText, activeTab === 'received' && styles.activeTabText]}>Recibidos</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'sent' && styles.activeTab]}
                    onPress={() => setActiveTab('sent')}
                >
                    <Text style={[styles.tabText, activeTab === 'sent' && styles.activeTabText]}>Enviados</Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.scrollView}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0033CC']} />
                }
                showsVerticalScrollIndicator={false}
            >
                {currentList.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <Bell size={48} color="#CBD5E1" />
                        <Text style={styles.emptyTitle}>Sin avisos</Text>
                        <Text style={styles.emptySubtitle}>
                            {activeTab === 'received' ? 'Cuando recibas un aviso, aparecerá aquí' : 'Aún no has enviado mensajes'}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.notificationsList}>
                        {itemsToShow.map((notification) => (
                            <TouchableOpacity
                                key={notification.id}
                                style={[
                                    styles.notificationCard,
                                    activeTab === 'received' && !notification.read_at && styles.unreadCard
                                ]}
                                onPress={() => handleAction(notification)}
                                activeOpacity={0.7}
                            >
                                {/* Franja lateral de color por tipo */}
                                <View style={[styles.sideStrip, { backgroundColor: getTypeTextColor(notification.type) }]} />

                                <View style={styles.cardMainContent}>
                                    <View style={[styles.iconContainer, { backgroundColor: getTypeColor(notification.type) }]}>
                                        {getTypeIcon(notification.type)}
                                    </View>

                                    <View style={styles.contentContainer}>
                                        <View style={styles.typeBadgeRow}>
                                            <Text style={[styles.typeBadgeText, { color: getTypeTextColor(notification.type) }]}>
                                                {getTypeLabel(notification.type)}
                                            </Text>
                                            <Text style={styles.timeText}>{formatDate(notification.created_at)}</Text>
                                        </View>

                                        <Text style={styles.notificationTitle} numberOfLines={1}>
                                            {notification.title}
                                        </Text>
                                        {notification.message && (
                                            <Text style={styles.messageText} numberOfLines={2}>
                                                {notification.message}
                                            </Text>
                                        )}

                                        <Text style={styles.senderText}>
                                            {activeTab === 'received'
                                                ? `De: ${notification.sender?.full_name || 'Staff'}`
                                                : `Para: ${notification.recipient?.full_name || 'Staff'}`}
                                        </Text>
                                    </View>

                                    {activeTab === 'received' && !notification.read_at && <View style={styles.unreadDot} />}
                                </View>
                            </TouchableOpacity>
                        ))}

                        {currentList.length > 6 && !showMore && (
                            <TouchableOpacity
                                style={styles.showMoreBtn}
                                onPress={() => setShowMore(true)}
                            >
                                <Text style={styles.showMoreText}>Mostrar todos ({currentList.length})</Text>
                                <ChevronRight size={16} color="#0033CC" />
                            </TouchableOpacity>
                        )}

                        {showMore && (
                            <TouchableOpacity
                                style={styles.showMoreBtn}
                                onPress={() => setShowMore(false)}
                            >
                                <Text style={styles.showMoreText}>Ocultar</Text>
                            </TouchableOpacity>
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
                    style={styles.modalOverlay}
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View style={styles.modalContentTop}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Nuevo Mensaje</Text>
                                <TouchableOpacity onPress={() => setComposeModal(false)}>
                                    <X size={24} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            <Text style={styles.inputLabel}>Enviar a:</Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                style={styles.staffPicker}
                                contentContainerStyle={styles.staffPickerContent}
                            >
                                {staffList.map(staff => (
                                    <TouchableOpacity
                                        key={staff.id}
                                        style={[styles.staffCard, selectedStaff === staff.id && styles.selectedStaffCard]}
                                        onPress={() => setSelectedStaff(staff.id)}
                                    >
                                        <View style={[styles.staffIcon, selectedStaff === staff.id && styles.selectedStaffIcon]}>
                                            <User size={20} color={selectedStaff === staff.id ? '#FFF' : '#64748B'} />
                                        </View>
                                        <Text style={[styles.staffName, selectedStaff === staff.id && styles.selectedStaffName]}>
                                            {staff.full_name.split(' ')[0]}
                                        </Text>
                                        <Text style={styles.staffRole}>{staff.role}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <TextInput
                                style={styles.replyInput}
                                placeholder="Escribe tu mensaje aquí..."
                                placeholderTextColor="#94A3B8"
                                multiline
                                value={replyText}
                                onChangeText={setReplyText}
                            />

                            <TouchableOpacity
                                style={[styles.sendButton, (!replyText.trim() || !selectedStaff || sending) && styles.sendButtonDisabled]}
                                onPress={sendNewMessage}
                                disabled={!replyText.trim() || !selectedStaff || sending}
                            >
                                {sending ? <ActivityIndicator color="#FFF" /> : <Text style={styles.sendButtonText}>Enviar Mensaje</Text>}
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
                    style={styles.modalOverlay}
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View style={styles.modalContentTop}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Detalle del Aviso</Text>
                                <TouchableOpacity onPress={() => setReplyModal(null)}>
                                    <X size={24} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            {replyModal && (
                                <View style={styles.originalMessage}>
                                    <Text style={styles.originalLabel}>
                                        {activeTab === 'received'
                                            ? `De: ${replyModal.sender?.full_name || 'Staff'}`
                                            : `Para: ${replyModal.recipient?.full_name || 'Staff'}`}
                                    </Text>
                                    <Text style={styles.notificationTitleDetail}>{replyModal.title}</Text>
                                    <Text style={styles.originalText}>{replyModal.message}</Text>
                                </View>
                            )}

                            {activeTab === 'received' && replyModal?.type === 'message' && (
                                <>
                                    <TextInput
                                        style={styles.replyInput}
                                        placeholder="Escribe tu respuesta..."
                                        placeholderTextColor="#94A3B8"
                                        multiline
                                        value={replyText}
                                        onChangeText={setReplyText}
                                    />

                                    <TouchableOpacity
                                        style={[styles.sendButton, (!replyText.trim() || sending) && styles.sendButtonDisabled]}
                                        onPress={sendReply}
                                        disabled={!replyText.trim() || sending}
                                    >
                                        {sending ? <ActivityIndicator color="#FFF" /> : <Text style={styles.sendButtonText}>Enviar Respuesta</Text>}
                                    </TouchableOpacity>
                                </>
                            )}

                            {(!replyModal?.type || replyModal?.type !== 'message') && (
                                <TouchableOpacity
                                    style={[styles.sendButton, { backgroundColor: '#F1F5F9' }]}
                                    onPress={() => setReplyModal(null)}
                                >
                                    <Text style={[styles.sendButtonText, { color: '#0F172A' }]}>Cerrar</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
    },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
    composeButton: { padding: 4 },
    badge: {
        backgroundColor: '#EF4444',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 12,
        minWidth: 24,
        alignItems: 'center',
    },
    badgeText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
    tabContainer: {
        flexDirection: 'row',
        padding: 4,
        backgroundColor: '#F1F5F9',
        marginHorizontal: 16,
        marginTop: 12,
        borderRadius: 12,
    },
    tab: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 8,
    },
    activeTab: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
    tabText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
    activeTabText: { color: '#0033CC' },
    scrollView: { flex: 1 },
    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100, paddingHorizontal: 40 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#64748B', marginTop: 16 },
    emptySubtitle: { fontSize: 14, color: '#94A3B8', marginTop: 8, textAlign: 'center' },
    notificationsList: { padding: 16, gap: 12 },
    notificationCard: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        marginBottom: 4,
        overflow: 'hidden',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
    },
    sideStrip: {
        width: 6,
        height: '100%',
    },
    cardMainContent: {
        flex: 1,
        flexDirection: 'row',
        padding: 16,
    },
    unreadCard: { backgroundColor: '#F0F7FF' },
    iconContainer: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    contentContainer: { flex: 1 },
    typeBadgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    typeBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
    notificationTitleDetail: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 8 },
    notificationTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
    timeText: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
    messageText: { fontSize: 13, color: '#64748B', lineHeight: 18, marginBottom: 6 },
    senderText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
    showMoreBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 12, marginTop: 4, gap: 8
    },
    showMoreText: { fontSize: 14, fontWeight: '700', color: '#0033CC' },
    respondedBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6,
        backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start',
    },
    respondedText: { fontSize: 11, color: '#10B981', fontWeight: '600' },
    readIndicator: {
        flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6,
        backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start',
    },
    readText: { fontSize: 11, color: '#3B82F6', fontWeight: '600' },
    actionHint: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 },
    actionHintText: { fontSize: 12, color: '#0033CC', fontWeight: '600' },
    unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#0033CC', position: 'absolute', top: 16, right: 16 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-start' },
    modalContentTop: {
        backgroundColor: '#FFFFFF',
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        padding: 24,
        paddingTop: Platform.OS === 'ios' ? 60 : 24,
        width: '100%',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 10,
    },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
    inputLabel: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 12 },
    staffPicker: { marginBottom: 20 },
    staffPickerContent: { gap: 12, paddingRight: 20 },
    staffCard: {
        width: 100, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', backgroundColor: '#F8FAFC'
    },
    selectedStaffCard: { borderColor: '#0033CC', backgroundColor: '#EFF6FF' },
    staffIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    selectedStaffIcon: { backgroundColor: '#0033CC' },
    staffName: { fontSize: 12, fontWeight: '700', color: '#334155' },
    selectedStaffName: { color: '#0033CC' },
    staffRole: { fontSize: 10, color: '#94A3B8', textTransform: 'uppercase' },
    originalMessage: { backgroundColor: '#F1F5F9', borderRadius: 12, padding: 14, marginBottom: 16 },
    originalLabel: { fontSize: 11, color: '#64748B', fontWeight: '600', marginBottom: 6 },
    originalText: { fontSize: 14, color: '#334155' },
    replyInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 16, fontSize: 16, minHeight: 120, textAlignVertical: 'top', marginBottom: 16 },
    sendButton: { backgroundColor: '#0033CC', borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    sendButtonDisabled: { backgroundColor: '#94A3B8' },
    sendButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
