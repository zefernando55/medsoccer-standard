import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Platform, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { ChevronLeft, Clock, MapPin, Calendar, Dumbbell, Target, AlertCircle, Info, Star, User } from 'lucide-react-native';

export default function EventDetailScreen() {
    const { id, from } = useLocalSearchParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [event, setEvent] = useState<any>(null);
    const [session, setSession] = useState<any>(null);
    const [externalLoad, setExternalLoad] = useState<any>(null);
    const [rpeValue, setRpeValue] = useState<number | null>(null);
    const [submittingRpe, setSubmittingRpe] = useState(false);

    useEffect(() => {
        fetchEventData();
    }, [id]);

    const fetchEventData = async () => {
        try {
            setLoading(true);

            // 1. Fetch Event Base Data
            const { data: eventData, error: eventError } = await supabase
                .from('calendar_events')
                .select('id, event_type, title, description, event_date, event_time, duration, location, staff_id, session_id, treatment_id, player_id')
                .eq('id', id)
                .maybeSingle();

            if (eventError) throw eventError;
            if (!eventData) {
                setEvent(null);
                return;
            }

            // 2. Fetch Staff manually if exists
            if (eventData.staff_id) {
                const { data: staffData } = await supabase
                    .from('staff')
                    .select('id, first_name, last_name, role')
                    .eq('id', eventData.staff_id)
                    .maybeSingle();
                if (staffData) (eventData as any).staff = staffData;
            }

            setEvent(eventData);

            // 3. Fetch Session data if exists
            if (eventData.session_id) {
                const { data: sessionData, error: sessionError } = await supabase
                    .from('sessions')
                    .select('id, objective, observations, rpe, exercises, staff_id, facility, gym_volume')
                    .eq('id', eventData.session_id)
                    .maybeSingle();

                if (sessionData) {
                    // Fetch Session Staff manually
                    if (sessionData.staff_id) {
                        const { data: sStaff } = await supabase
                            .from('staff')
                            .select('id, first_name, last_name, role')
                            .eq('id', sessionData.staff_id)
                            .maybeSingle();
                        if (sStaff) (sessionData as any).staff = sStaff;
                    }

                    setSession(sessionData);
                    if (sessionData.rpe) setRpeValue(sessionData.rpe);

                    // Fetch External Load
                    const { data: loadData } = await supabase
                        .from('external_load')
                        .select('*')
                        .eq('session_id', eventData.session_id)
                        .maybeSingle();
                    setExternalLoad(loadData);
                }
            }

            // 4. Fetch Treatment staff if event is a treatment and no staff found yet
            // Note: fisio_id in treatments points to profiles.id, not staff.id
            if (eventData.treatment_id && !(eventData as any).staff) {
                const { data: treatmentData } = await supabase
                    .from('treatments')
                    .select('fisio_id')
                    .eq('id', eventData.treatment_id)
                    .maybeSingle();

                if (treatmentData?.fisio_id) {
                    // First try to find in staff table
                    let { data: tStaff } = await supabase
                        .from('staff')
                        .select('id, first_name, last_name, role')
                        .eq('id', treatmentData.fisio_id)
                        .maybeSingle();

                    // If not in staff, try profiles table (fisio_id usually points to profiles.id)
                    if (!tStaff) {
                        const { data: profileData } = await supabase
                            .from('profiles')
                            .select('id, full_name, role')
                            .eq('id', treatmentData.fisio_id)
                            .maybeSingle();

                        if (profileData) {
                            // Convert profile format to staff-like format
                            const nameParts = (profileData.full_name || 'Fisioterapeuta').split(' ');
                            tStaff = {
                                id: profileData.id,
                                first_name: nameParts[0] || 'Fisio',
                                last_name: nameParts.slice(1).join(' ') || '',
                                role: profileData.role || 'fisio'
                            };
                        }
                    }

                    if (tStaff) {
                        (eventData as any).staff = tStaff;
                        setEvent({ ...eventData });
                    }
                }
            }
        } catch (e) {
            console.error('Error detail view:', e);
            Alert.alert('Error', 'No se pudo cargar la información del evento.');
        } finally {
            setLoading(false);
        }
    };

    const submitRpe = async (value: number) => {
        if (!session?.id || !event) return;
        try {
            setSubmittingRpe(true);

            // 1. Update Session record
            const { error: sessionError } = await supabase
                .from('sessions')
                .update({ rpe: value })
                .eq('id', session.id);

            if (sessionError) throw sessionError;

            // 2. Insert into rpe_logs for historical tracking
            const { error: logError } = await supabase.from('rpe_logs').insert({
                player_id: event.player_id,
                rpe_value: value,
                notes: 'Registrado desde el detalle del evento',
                session_type: event.event_type || 'training',
                session_id: event.id
            });

            if (logError) {
                console.warn('Could not create rpe_log entry, but session was updated:', logError);
            }

            setRpeValue(value);
            Alert.alert('¡Excelente!', 'Tu esfuerzo (RPE) ha sido registrado.');
        } catch (e) {
            console.error('submitRpe error:', e);
            Alert.alert('Error', 'No se pudo guardar el RPE.');
        } finally {
            setSubmittingRpe(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#3B82F6" />
            </View>
        );
    }

    if (!event) return null;

    const colors = (() => {
        // Force red if it's a treatment even if type is wrong in DB
        if (event.treatment_id || event.event_type === 'physiotherapy') {
            return { bg: '#FEF2F2', text: '#EF4444', border: '#EF4444' };
        }

        switch (event.event_type) {
            case 'prevention': return { bg: '#EFF6FF', text: '#3B82F6', border: '#3B82F6' };
            case 'readaptation': return { bg: '#FFF7ED', text: '#F97316', border: '#F97316' };
            case 'team_training': return { bg: '#ECFDF5', text: '#10B981', border: '#10B981' };
            default: return { bg: '#F1F5F9', text: '#475569', border: '#94A3B8' };
        }
    })();

    const exercises = session?.exercises ? (typeof session.exercises === 'string' ? JSON.parse(session.exercises) : session.exercises) : [];

    return (
        <View style={styles.container}>
            <View style={[styles.header, { backgroundColor: '#0F172A' }]}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <TouchableOpacity
                            onPress={() => {
                                if (from === 'calendar') {
                                    router.navigate('/(tabs)/calendar');
                                } else if (from === 'notifications') {
                                    router.navigate('/(tabs)/notifications');
                                } else if (from === 'home') {
                                    router.navigate('/(tabs)/home');
                                } else if (router.canGoBack()) {
                                    router.back();
                                } else {
                                    router.replace('/(tabs)/home');
                                }
                            }}
                            style={styles.backBtn}
                        >
                            <ChevronLeft color="white" size={24} />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Detalle del Evento</Text>
                        <View style={{ width: 40 }} />
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Event Main Info */}
                <View style={styles.eventInfoCard}>
                    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                        <Text style={[styles.badgeText, { color: colors.text }]}>
                            {event.event_type.replace('_', ' ').toUpperCase()}
                        </Text>
                    </View>
                    <Text style={styles.mainTitle}>{event.title}</Text>

                    <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                            <Clock size={16} color="#64748B" />
                            <Text style={styles.metaText}>{event.event_time?.substring(0, 5)} - {event.duration} min</Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Calendar size={16} color="#64748B" />
                            <Text style={styles.metaText}>{event.event_date ? new Date(event.event_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : '--/--'}</Text>
                        </View>
                    </View>

                    <View style={styles.locationRow}>
                        <MapPin size={16} color="#3B82F6" />
                        <Text style={styles.locationText}>{session?.facility || event.location || 'Centro de Entrenamiento'}</Text>
                    </View>
                </View>

                {/* Responsible Staff */}
                {(event.staff || session?.staff) && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <User size={20} color="#0F172A" />
                            <Text style={styles.sectionTitle}>Responsable</Text>
                        </View>
                        <View style={styles.responsibleCard}>
                            <View style={styles.responsibleInfo}>
                                <View style={styles.responsibleAvatar}>
                                    <Text style={styles.responsibleInitials}>
                                        {(event.staff?.first_name || session?.staff?.first_name || 'S').charAt(0)}
                                    </Text>
                                </View>
                                <View>
                                    <Text style={styles.responsibleName}>
                                        {event.staff?.first_name || session?.staff?.first_name} {event.staff?.last_name || session?.staff?.last_name}
                                    </Text>
                                    <Text style={styles.responsibleRole}>
                                        {event.staff?.role || session?.staff?.role || 'Staff'}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* Description / Notes */}
                {(event.description || session?.observations) && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Info size={20} color="#0F172A" />
                            <Text style={styles.sectionTitle}>Notas y Observaciones</Text>
                        </View>
                        <View style={styles.notesCard}>
                            <Text style={styles.notesText}>{event.description || session?.observations}</Text>
                        </View>
                    </View>
                )}

                {/* External Load Stats */}
                {(externalLoad || (session?.gym_volume > 0)) && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Target size={20} color="#0F172A" />
                            <Text style={styles.sectionTitle}>Carga Externa</Text>
                        </View>
                        <View style={styles.statsGrid}>
                            {session?.gym_volume > 0 && (
                                <View style={[styles.statCard, { backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1 }]}>
                                    <Text style={[styles.statLabel, { color: '#1E40AF' }]}>Volumen Gimnasio</Text>
                                    <Text style={[styles.statValue, { color: '#1D4ED8' }]}>{session.gym_volume.toLocaleString()} kg</Text>
                                </View>
                            )}
                            {externalLoad && (
                                <>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>Distancia Total</Text>
                                        <Text style={styles.statValue}>{externalLoad.total_distance?.toLocaleString() || 0} m</Text>
                                    </View>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>HSR ({'>'}19.8 km/h)</Text>
                                        <Text style={styles.statValue}>{externalLoad.hsr_distance?.toLocaleString() || 0} m</Text>
                                    </View>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>Dist. Sprint</Text>
                                        <Text style={styles.statValue}>{externalLoad.sprint_distance?.toLocaleString() || 0} m</Text>
                                    </View>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>V. Máxima</Text>
                                        <Text style={styles.statValue}>{externalLoad.max_speed || 0} km/h</Text>
                                    </View>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>Aceleraciones</Text>
                                        <Text style={styles.statValue}>{externalLoad.accelerations || 0}</Text>
                                    </View>
                                    <View style={styles.statCard}>
                                        <Text style={styles.statLabel}>Desaceleraciones</Text>
                                        <Text style={styles.statValue}>{externalLoad.decelerations || 0}</Text>
                                    </View>
                                </>
                            )}
                        </View>
                    </View>
                )}

                {/* Exercises adapted for mobile */}
                {exercises.length > 0 && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Dumbbell size={20} color="#0F172A" />
                            <Text style={styles.sectionTitle}>Protocolo de Ejercicios</Text>
                        </View>
                        {exercises.map((ex: any, idx: number) => (
                            <View key={idx} style={styles.exerciseCard}>
                                <View style={styles.exerciseHeader}>
                                    <View style={styles.exNumber}>
                                        <Text style={styles.exNumberText}>{idx + 1}</Text>
                                    </View>
                                    <Text style={styles.exName}>{ex.name}</Text>
                                </View>
                                <View style={styles.exDetails}>
                                    <View style={styles.exMetric}>
                                        <Text style={styles.exMetricLabel}>SERIES</Text>
                                        <Text style={styles.exMetricValue}>{ex.sets}</Text>
                                    </View>
                                    <View style={styles.exMetric}>
                                        <Text style={styles.exMetricLabel}>REPS</Text>
                                        <Text style={styles.exMetricValue}>{ex.reps}</Text>
                                    </View>
                                    {ex.kg && (
                                        <View style={styles.exMetric}>
                                            <Text style={styles.exMetricLabel}>PESO</Text>
                                            <Text style={styles.exMetricValue}>{ex.kg} kg</Text>
                                        </View>
                                    )}
                                    <View style={styles.exMetric}>
                                        <Text style={styles.exMetricLabel}>REPOSO</Text>
                                        <Text style={styles.exMetricValue}>{ex.rest}</Text>
                                    </View>
                                </View>
                            </View>
                        ))}
                    </View>
                )}

                {/* RPE Selector only for Prevention and Readaptation */}
                {session && (event?.event_type === 'prevention' || event?.event_type === 'readaptation') && (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Star size={20} color="#0F172A" />
                            <Text style={styles.sectionTitle}>Tu Valoración (RPE)</Text>
                        </View>
                        <View style={styles.rpeCard}>
                            <Text style={styles.rpeInstructions}>¿Cómo valorarías tu nivel de esfuerzo hoy?</Text>
                            <View style={styles.rpeGrid}>
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                                    <TouchableOpacity
                                        key={val}
                                        onPress={() => submitRpe(val)}
                                        disabled={submittingRpe}
                                        style={[
                                            styles.rpeBtn,
                                            rpeValue === val && styles.rpeBtnSelected,
                                            { backgroundColor: rpeValue === val ? '#3B82F6' : '#F1F5F9' }
                                        ]}
                                    >
                                        <Text style={[
                                            styles.rpeBtnText,
                                            rpeValue === val && styles.rpeBtnTextSelected
                                        ]}>{val}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Text style={styles.rpeScaleLabel}>
                                {rpeValue ? `Seleccionado: ${rpeValue}/10` : 'Selecciona una opción de 1 (Muy Suave) a 10 (Máximo)'}
                            </Text>
                        </View>
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FAFAFB',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    header: {
        paddingBottom: 20,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: 'white',
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        padding: 24,
    },
    eventInfoCard: {
        backgroundColor: 'white',
        borderRadius: 32,
        padding: 24,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    badge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        marginBottom: 16,
    },
    badgeText: {
        fontSize: 10,
        fontWeight: '900',
    },
    mainTitle: {
        fontSize: 24,
        fontWeight: '900',
        color: '#0F172A',
        marginBottom: 20,
    },
    metaRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 16,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    metaText: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '700',
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#F0F7FF',
        padding: 12,
        borderRadius: 16,
    },
    locationText: {
        fontSize: 13,
        color: '#3B82F6',
        fontWeight: '800',
    },
    section: {
        marginBottom: 24,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
    },
    notesCard: {
        backgroundColor: 'white',
        padding: 20,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    notesText: {
        fontSize: 14,
        color: '#475569',
        lineHeight: 22,
        fontWeight: '500',
    },
    exerciseCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    exerciseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    exNumber: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#0F172A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    exNumberText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '900',
    },
    exName: {
        fontSize: 16,
        fontWeight: '800',
        color: '#1E293B',
        flex: 1,
    },
    exDetails: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        backgroundColor: '#F8FAFC',
        padding: 12,
        borderRadius: 16,
    },
    exMetric: {
        alignItems: 'center',
    },
    exMetricLabel: {
        fontSize: 8,
        fontWeight: '900',
        color: '#94A3B8',
        marginBottom: 4,
    },
    exMetricValue: {
        fontSize: 13,
        fontWeight: '800',
        color: '#0F172A',
    },
    rpeCard: {
        backgroundColor: 'white',
        padding: 24,
        borderRadius: 32,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        alignItems: 'center',
    },
    rpeInstructions: {
        fontSize: 14,
        color: '#64748B',
        fontWeight: '600',
        marginBottom: 20,
        textAlign: 'center',
    },
    rpeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 10,
        marginBottom: 20,
    },
    rpeBtn: {
        width: 46,
        height: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rpeBtnSelected: {
        shadowColor: '#3B82F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    rpeBtnText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#475569',
    },
    rpeBtnTextSelected: {
        color: 'white',
    },
    rpeScaleLabel: {
        fontSize: 11,
        fontWeight: '800',
        color: '#3B82F6',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    statCard: {
        backgroundColor: 'white',
        width: '48%',
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        alignItems: 'center',
    },
    statLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: '#94A3B8',
        marginBottom: 8,
        textTransform: 'uppercase',
    },
    statValue: {
        fontSize: 16,
        fontWeight: '900',
        color: '#0F172A',
    },
    responsibleCard: {
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 1,
    },
    responsibleInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    responsibleAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    responsibleInitials: {
        fontSize: 18,
        fontWeight: '900',
        color: '#3B82F6',
    },
    responsibleName: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0F172A',
        marginBottom: 2,
    },
    responsibleRole: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748B',
    },
});
