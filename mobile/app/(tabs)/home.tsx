import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, StyleSheet, Platform, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth';
import { supabase } from '../../lib/supabase';
import { Activity, Thermometer, AlertCircle, Calendar, ChevronRight, Clock, MapPin, WifiOff } from 'lucide-react-native';
import { WellnessModal, RpeModal, IncidentModal } from '../../components/QuickActionModals';
import { useRouter } from 'expo-router';
import { getData, saveData, STORAGE_KEYS } from '../../utils/storage';

export default function HomeScreen() {
    const { user, profile, player } = useAuth();
    const router = useRouter();
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [playerName, setPlayerName] = useState('Jugador');
    const [activeModal, setActiveModal] = useState<'wellness' | 'rpe' | 'incident' | null>(null);
    const [isOfflineMode, setIsOfflineMode] = useState(false);

    const fetchData = async () => {
        if (!user) return;

        // Intentar cargar caché primero si no estamos refrescando manualmente
        if (!refreshing) {
            const cachedEvents = await getData(STORAGE_KEYS.TODAY_EVENTS);
            if (cachedEvents) {
                console.log('Loaded events from cache');
                setSessions(cachedEvents as any[]);
            }
        }

        try {
            setLoading(true);
            const isStaff = profile?.role === 'admin' || profile?.role === 'physiotherapist' || profile?.role === 'fisio' || profile?.role === 'readaptation' || profile?.role === 'readaptador' || profile?.role === 'doctor' || profile?.role === 'medico';
            const now = new Date();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

            let eventsToSave = [];

            if (isStaff) {
                setPlayerName('Staff');
                const { data: events, error } = await supabase
                    .from('calendar_events')
                    .select('*, player:players(name, number), staff:staff(first_name, last_name)')
                    .eq('event_date', today)
                    .is('deleted_at', null)
                    .is('parent_event_id', null)
                    .order('event_time', { ascending: true });

                if (error) throw error;
                eventsToSave = events || [];
            } else if (player) {
                setPlayerName(player.name.split(' ')[0]);

                // Obtener eventos del jugador
                const { data: events, error } = await supabase
                    .from('calendar_events')
                    .select('*, staff:staff(first_name, last_name), treatment_id')
                    .eq('player_id', player.id)
                    .eq('event_date', today)
                    .is('deleted_at', null)
                    .order('event_time', { ascending: true });

                if (error) throw error;

                // Para tratamientos, obtener el fisio desde la tabla treatments
                if (events) {
                    for (let event of events) {
                        if (event.treatment_id && !event.staff) {
                            const { data: treatment } = await supabase
                                .from('treatments')
                                .select('fisio_id')
                                .eq('id', event.treatment_id)
                                .maybeSingle();

                            if (treatment?.fisio_id) {
                                // Buscar nombre del fisio en profiles
                                const { data: fisioProfile } = await supabase
                                    .from('profiles')
                                    .select('full_name')
                                    .eq('id', treatment.fisio_id)
                                    .maybeSingle();

                                if (fisioProfile) {
                                    const nameParts = (fisioProfile.full_name || '').split(' ');
                                    event.staff = {
                                        first_name: nameParts[0] || 'Fisio',
                                        last_name: nameParts.slice(1).join(' ') || ''
                                    };
                                }
                            }
                        }
                    }
                }
                eventsToSave = events || [];
            }

            // Si todo fue bien, guardamos en caché y actualizamos estado
            setSessions(eventsToSave);
            saveData(STORAGE_KEYS.TODAY_EVENTS, eventsToSave);
            setIsOfflineMode(false);

        } catch (e) {
            console.error('FetchData Exception (Offline Mode active):', e);
            setIsOfflineMode(true);
            // Si falló y no habíamos cargado caché (ej. refresco manual que falla), intentamos recuperar última caché conocida
            if (refreshing) {
                const cachedEvents = await getData(STORAGE_KEYS.TODAY_EVENTS);
                if (cachedEvents) setSessions(cachedEvents as any[]);
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (profile) {
            fetchData();
        }
    }, [user, profile, player]);

    const onRefresh = React.useCallback(() => {
        setRefreshing(true);
        fetchData();
    }, []);

    // Función para mostrar nombre legible del tipo de evento
    const getEventTypeName = (event: any) => {
        if (event.treatment_id || event.event_type === 'physiotherapy') {
            return 'FISIOTERAPIA';
        }
        switch (event.event_type) {
            case 'prevention': return 'PREVENCIÓN';
            case 'readaptation': return 'READAPTACIÓN';
            case 'team_training': return 'ENTRENAMIENTO';
            default: return event.event_type?.toUpperCase() || 'EVENTO';
        }
    };

    const getEventColor = (event: any) => {
        const type = event.event_type;
        // Force red if it is a treatment
        if (event.treatment_id || type === 'physiotherapy') {
            return { bg: '#FEF2F2', text: '#EF4444', border: '#EF4444' };
        }

        switch (type) {
            case 'prevention': return { bg: '#EFF6FF', text: '#3B82F6', border: '#3B82F6' }; // Blue
            case 'readaptation': return { bg: '#FFF7ED', text: '#F97316', border: '#F97316' }; // Orange
            case 'team_training': return { bg: '#ECFDF5', text: '#10B981', border: '#10B981' }; // Green
            default: return { bg: '#F1F5F9', text: '#475569', border: '#475569' };
        }
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <View style={styles.fixedHeader}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <View>
                            <Text style={styles.dateText}>HOY, {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }).toUpperCase()}</Text>
                            <Text style={styles.welcomeText}>Hola, {playerName}</Text>
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0033CC" />}
            >
                {/* Spacer for fixed header */}
                <View style={styles.headerSpacer} />

                {/* Offline Indicator */}
                {isOfflineMode && (
                    <View style={{ backgroundColor: '#F97316', paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16, marginHorizontal: 20, borderRadius: 8 }}>
                        <WifiOff size={16} color="white" />
                        <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold', marginLeft: 8 }}>Modo Offline - Datos guardados</Text>
                    </View>
                )}

                {/* Quick Actions */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Reporte del Día</Text>
                    <View style={styles.quickActions}>
                        <TouchableOpacity
                            onPress={() => setActiveModal('wellness')}
                            style={[styles.actionCard, { backgroundColor: '#3B82F6' }]}
                        >
                            <View style={styles.iconCircle}>
                                <Thermometer color="white" size={22} />
                            </View>
                            <View>
                                <Text style={styles.actionTitle}>Wellness</Text>
                                <Text style={styles.actionSubtitle}>Registro</Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setActiveModal('rpe')}
                            style={[styles.actionCard, { backgroundColor: '#EF4444' }]}
                        >
                            <View style={styles.iconCircle}>
                                <Activity color="white" size={22} />
                            </View>
                            <View>
                                <Text style={styles.actionTitle}>RPE</Text>
                                <Text style={styles.actionSubtitle}>Esfuerzo</Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setActiveModal('incident')}
                            style={[styles.actionCard, { backgroundColor: '#1E293B' }]}
                        >
                            <View style={styles.iconCircle}>
                                <AlertCircle color="white" size={22} />
                            </View>
                            <View>
                                <Text style={styles.actionTitle}>Incidencia</Text>
                                <Text style={styles.actionSubtitle}>Alerta Médica</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Daily Plan */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Tu Plan de Hoy</Text>
                        <Text style={styles.activityCount}>{sessions.length} Actividades</Text>
                    </View>

                    {loading ? (
                        <ActivityIndicator color="#0033CC" style={{ marginTop: 20 }} />
                    ) : sessions.length === 0 ? (
                        <View style={styles.emptyState}>
                            <View style={styles.emptyIconBox}>
                                <Calendar size={32} color="#94A3B8" />
                            </View>
                            <Text style={styles.emptyTitle}>¡Día de Descanso!</Text>
                            <Text style={styles.emptySubtitle}>No tienes sesiones programadas hoy.</Text>
                        </View>
                    ) : (
                        sessions.map((session) => {
                            const colors = getEventColor(session);
                            return (
                                <View key={session.id} style={styles.sessionCard}>
                                    <View style={[styles.typeIndicator, { backgroundColor: colors.border }]} />
                                    <View style={styles.cardContent}>
                                        <View style={styles.cardHeader}>
                                            <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                                                <Text style={[styles.badgeText, { color: colors.text }]}>
                                                    {getEventTypeName(session)}
                                                </Text>
                                            </View>
                                            <View style={styles.timeLabel}>
                                                <Clock size={12} color="#64748B" style={{ marginRight: 4 }} />
                                                <Text style={styles.sessionTime}>{session.event_time?.substring(0, 5)}</Text>
                                            </View>
                                        </View>

                                        <Text style={styles.sessionTitleText}>{session.title}</Text>

                                        <View style={styles.cardFooter}>
                                            <View style={styles.locationBox}>
                                                <MapPin size={12} color="#94A3B8" style={{ marginRight: 4 }} />
                                                <Text style={styles.locationText} numberOfLines={1}>
                                                    {session.location || 'Centro de Entrenamiento'}
                                                </Text>
                                            </View>
                                            {session.staff && (
                                                <View style={styles.staffBox}>
                                                    <Text style={styles.staffLabel}>Responsable:</Text>
                                                    <Text style={styles.staffName}>{session.staff.first_name}</Text>
                                                </View>
                                            )}
                                            <TouchableOpacity
                                                style={styles.detailsBtn}
                                                onPress={() => router.push({
                                                    pathname: `/event/${session.id}`,
                                                    params: { from: 'home' }
                                                })}
                                            >
                                                <Text style={styles.detailsText}>Ver</Text>
                                                <ChevronRight size={14} color="#0033CC" />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            );
                        })
                    )}
                </View>
            </ScrollView>

            <WellnessModal
                visible={activeModal === 'wellness'}
                onClose={() => setActiveModal(null)}
                playerId={player?.id || ''}
            />
            <RpeModal
                visible={activeModal === 'rpe'}
                onClose={() => setActiveModal(null)}
                playerId={player?.id || ''}
            />
            <IncidentModal
                visible={activeModal === 'incident'}
                onClose={() => setActiveModal(null)}
                playerId={player?.id || ''}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    fixedHeader: {
        backgroundColor: '#0F172A',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        paddingBottom: 20,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 10,
    },
    headerSpacer: {
        height: Platform.OS === 'ios' ? 160 : 140,
    },
    dateText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 1.5,
        marginBottom: 4,
    },
    welcomeText: {
        fontSize: 32,
        fontWeight: '900',
        color: 'white',
    },
    scrollContent: {
        paddingBottom: 40,
    },
    section: {
        paddingHorizontal: 24,
        marginTop: 20,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
        marginBottom: 16,
    },
    activityCount: {
        fontSize: 12,
        fontWeight: '700',
        color: '#3B82F6',
    },
    quickActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    actionCard: {
        width: '31%',
        height: 140,
        borderRadius: 24,
        padding: 16,
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionTitle: {
        color: 'white',
        fontWeight: '900',
        fontSize: 13,
    },
    actionSubtitle: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 10,
        fontWeight: '700',
        marginTop: 2,
    },
    sessionCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        flexDirection: 'row',
        marginBottom: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 1,
    },
    typeIndicator: {
        width: 6,
        height: '100%',
    },
    cardContent: {
        flex: 1,
        padding: 20,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
    },
    badgeText: {
        fontSize: 9,
        fontWeight: '900',
    },
    timeLabel: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    sessionTime: {
        color: '#64748B',
        fontWeight: '800',
        fontSize: 12,
    },
    sessionTitleText: {
        fontSize: 20,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 12,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#F8FAFC',
    },
    locationBox: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    locationText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    staffBox: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 8,
    },
    staffLabel: {
        fontSize: 10,
        color: '#94A3B8',
        marginRight: 4,
    },
    staffName: {
        fontSize: 10,
        fontWeight: '700',
        color: '#64748B',
    },
    detailsBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    detailsText: {
        color: '#0033CC',
        fontWeight: '800',
        fontSize: 11,
        marginRight: 2,
    },
    emptyState: {
        backgroundColor: '#F8FAFC',
        borderRadius: 24,
        padding: 30,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    emptyIconBox: {
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 20,
        marginBottom: 12,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#1E293B',
    },
    emptySubtitle: {
        color: '#94A3B8',
        textAlign: 'center',
        marginTop: 6,
        fontSize: 13,
    }
});
