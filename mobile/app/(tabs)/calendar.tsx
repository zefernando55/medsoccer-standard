import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { Calendar as CalendarIcon, Clock, MapPin, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';

export default function CalendarScreen() {
    const { user, profile } = useAuth();
    const router = useRouter();
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const fetchEvents = async () => {
        if (!user || !profile) return;
        try {
            setLoading(true);
            const isStaff = ['admin', 'fisio', 'medico', 'readaptador', 'preparador', 'doctor', 'physiotherapist', 'readaptation'].includes(profile.role?.toLowerCase());

            // Get month range for filtering
            const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
            const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

            const startDateStr = formatDateKey(startOfMonth);
            const endDateStr = formatDateKey(endOfMonth);

            let query = supabase
                .from('calendar_events')
                .select(`
                    *,
                    player:players(id, name, number),
                    staff:staff(id, first_name, last_name, role)
                `)
                .gte('event_date', startDateStr)
                .lte('event_date', endDateStr)
                .is('deleted_at', null);

            if (isStaff) {
                // Staff sees general event definitions and individual instances in this month
                query = query.is('parent_event_id', null);
            } else {
                // Players see their own assignments
                const { data: player } = await supabase
                    .from('players')
                    .select('id')
                    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
                    .is('deleted_at', null)
                    .maybeSingle();

                if (!player) {
                    console.log('No player found for user:', user.id);
                    setEvents([]);
                    return;
                }
                query = query.eq('player_id', player.id);
            }

            const { data, error } = await query
                .order('event_date', { ascending: true })
                .order('event_time', { ascending: true });

            if (error) throw error;

            // Enrich treatments with staff info from profiles (since fisio_id is a profile ID)
            const enrichedEvents = data ? await Promise.all(data.map(async (event) => {
                if (event.treatment_id && !event.staff) {
                    const { data: treatment } = await supabase
                        .from('treatments')
                        .select('fisio_id')
                        .eq('id', event.treatment_id)
                        .maybeSingle();

                    if (treatment?.fisio_id) {
                        const { data: profileData } = await supabase
                            .from('profiles')
                            .select('full_name')
                            .eq('id', treatment.fisio_id)
                            .maybeSingle();

                        if (profileData) {
                            return {
                                ...event,
                                staff: {
                                    first_name: profileData.full_name.split(' ')[0] || 'Fisio',
                                    last_name: ''
                                }
                            };
                        }
                    }
                }
                return event;
            })) : [];

            console.log(`Fetched ${enrichedEvents.length} events for ${startDateStr} to ${endDateStr}`);
            setEvents(enrichedEvents);
        } catch (e) {
            console.error('fetchEvents error:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (profile) {
            fetchEvents();
        }
    }, [user, profile, currentMonth]);

    // Función para mostrar nombre legible del tipo de evento
    const getEventTypeName = (event: any) => {
        if (event.treatment_id || event.event_type === 'physiotherapy') {
            return 'FISIOTERAPIA';
        }
        switch (event.event_type) {
            case 'prevention': return 'PREVENCIÓN';
            case 'readaptation': return 'READAPTACIÓN';
            case 'team_training': return 'ENTRENAMIENTO';
            default: return event.event_type?.replace('_', ' ').toUpperCase() || 'EVENTO';
        }
    };

    const getEventColor = (event: any) => {
        const type = event.event_type;
        // Force red if it is a treatment
        if (event.treatment_id || type === 'physiotherapy') {
            return { bg: '#FEF2F2', text: '#EF4444', border: '#EF4444' };
        }

        switch (type) {
            case 'prevention': return { bg: '#EFF6FF', text: '#3B82F6', border: '#3B82F6' };
            case 'readaptation': return { bg: '#FFF7ED', text: '#F97316', border: '#F97316' };
            case 'team_training': return { bg: '#ECFDF5', text: '#10B981', border: '#10B981' };
            default: return { bg: '#F1F5F9', text: '#475569', border: '#94A3B8' };
        }
    };

    const formatEventDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
    };

    // Calendar Logic
    const generateMonthDays = () => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const days = [];
        // getDay() gives 0 for Sunday. We want Monday=0... Sunday=6
        const offset = firstDay === 0 ? 6 : firstDay - 1;

        for (let i = 0; i < offset; i++) days.push(null);
        for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));

        return days;
    };

    const isSameDay = (d1: Date, d2: Date) => {
        return d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();
    };

    const formatDateKey = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Helper to parse YYYY-MM-DD from database without timezone shifts
    const parseDatabaseDate = (dateStr: string) => {
        const [year, month, day] = dateStr.split('-').map(Number);
        return new Date(year, month - 1, day);
    };

    const hasEventOnDay = (date: Date) => {
        const dateStr = formatDateKey(date);
        return events.some(e => e.event_date === dateStr);
    };

    const filteredEvents = events.filter(e => e.event_date === formatDateKey(selectedDate));

    const changeMonth = (delta: number) => {
        const next = new Date(currentMonth);
        next.setMonth(next.getMonth() + delta);
        setCurrentMonth(next);
    };

    return (
        <View style={styles.container}>
            <View style={styles.fixedHeader}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <View style={styles.calendarHeaderRow}>
                            <View>
                                <Text style={styles.headerTitle}>Agenda</Text>
                                <Text style={styles.monthLabel}>
                                    {currentMonth.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).toUpperCase()}
                                </Text>
                            </View>
                            <View style={styles.monthNav}>
                                <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navBtn}>
                                    <View style={styles.navIconBox}>
                                        <Text style={styles.navBtnText}>{"<"}</Text>
                                    </View>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navBtn}>
                                    <View style={styles.navIconBox}>
                                        <Text style={styles.navBtnText}>{">"}</Text>
                                    </View>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={styles.calendarGrid}>
                            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(day => (
                                <Text key={day} style={styles.weekdayText}>{day}</Text>
                            ))}
                            {generateMonthDays().map((day, idx) => {
                                if (!day) return <View key={`empty-${idx}`} style={styles.dayCell} />;
                                const isSelected = isSameDay(day, selectedDate);
                                const hasEvent = hasEventOnDay(day);
                                return (
                                    <TouchableOpacity
                                        key={idx}
                                        onPress={() => setSelectedDate(day)}
                                        style={[styles.dayCell, isSelected && styles.selectedDayCell]}
                                    >
                                        <Text style={[styles.dayText, isSelected && styles.selectedDayText]}>
                                            {day.getDate()}
                                        </Text>
                                        {hasEvent && !isSelected && <View style={styles.eventDot} />}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            {loading && !refreshing ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#3B82F6" />
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchEvents} tintColor="#3B82F6" />}
                >
                    <View style={styles.headerSpacer} />

                    <Text style={styles.timelineTitle}>
                        {isSameDay(selectedDate, new Date()) ? 'HOY' : selectedDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }).toUpperCase()}
                    </Text>

                    {filteredEvents.length === 0 ? (
                        <View style={styles.emptyState}>
                            <View style={styles.emptyIconBox}>
                                <CalendarIcon size={40} color="#94A3B8" />
                            </View>
                            <Text style={styles.emptyTitle}>Sin eventos</Text>
                            <Text style={styles.emptySubtitle}>No hay nada programado para este día.</Text>
                        </View>
                    ) : (
                        filteredEvents.map((event, index) => {
                            const colors = getEventColor(event);
                            return (
                                <TouchableOpacity
                                    key={event.id}
                                    style={styles.timelineItem}
                                    onPress={() => router.push({
                                        pathname: `/event/${event.id}`,
                                        params: { from: 'calendar' }
                                    })}
                                >
                                    <View style={styles.timelineSide}>
                                        <View style={[styles.timelineDot, { backgroundColor: colors.border, marginTop: 24 }]} />
                                        {index !== filteredEvents.length - 1 && <View style={styles.timelineLine} />}
                                    </View>

                                    <View style={styles.eventCard}>
                                        <View style={styles.eventHeader}>
                                            <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                                                <Text style={[styles.badgeText, { color: colors.text }]}>
                                                    {getEventTypeName(event)}
                                                </Text>
                                            </View>
                                            {event.player && (
                                                <View style={styles.playerBadge}>
                                                    <Text style={styles.playerBadgeText}>#{event.player.number} {event.player.name.split(' ')[0]}</Text>
                                                </View>
                                            )}
                                            <View style={styles.timeTag}>
                                                <Clock size={10} color="#64748B" />
                                                <Text style={styles.timeTagText}>{event.event_time?.substring(0, 5)}</Text>
                                            </View>
                                        </View>

                                        <Text style={styles.eventTitle}>{event.title}</Text>

                                        <View style={styles.eventFooter}>
                                            <View style={styles.infoItem}>
                                                <MapPin size={12} color="#94A3B8" style={{ marginRight: 4 }} />
                                                <Text style={styles.infoText} numberOfLines={1}>{event.location || 'Centro de Entrenamiento'}</Text>
                                            </View>
                                            {event.staff && (
                                                <View style={styles.staffBox}>
                                                    <Text style={styles.staffLabel}>Resp:</Text>
                                                    <Text style={styles.staffName}>{event.staff.first_name}</Text>
                                                </View>
                                            )}
                                            <ChevronRight size={16} color="#CBD5E1" />
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    )}
                </ScrollView>
            )}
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
        paddingBottom: 24,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
    },
    headerContent: {
        paddingHorizontal: 24,
        paddingTop: 10,
    },
    calendarHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: '900',
        color: 'white',
    },
    monthLabel: {
        fontSize: 12,
        fontWeight: '800',
        color: '#3B82F6',
        letterSpacing: 1,
        marginTop: 2,
    },
    monthNav: {
        flexDirection: 'row',
        gap: 8,
    },
    navBtn: {
        padding: 4,
    },
    navIconBox: {
        width: 32,
        height: 32,
        backgroundColor: '#1E293B',
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#334155',
    },
    navBtnText: {
        color: 'white',
        fontSize: 14,
        fontWeight: 'bold',
    },
    calendarGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    weekdayText: {
        width: '14.28%',
        textAlign: 'center',
        fontSize: 10,
        fontWeight: '900',
        color: '#475569',
        marginBottom: 12,
    },
    dayCell: {
        width: '14.28%',
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
        borderRadius: 12,
        position: 'relative',
    },
    selectedDayCell: {
        backgroundColor: '#3B82F6',
    },
    dayText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#94A3B8',
    },
    selectedDayText: {
        color: 'white',
        fontWeight: '900',
    },
    eventDot: {
        position: 'absolute',
        bottom: 6,
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#3B82F6',
    },
    headerSpacer: {
        height: Platform.OS === 'ios' ? 420 : 380,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    timelineTitle: {
        fontSize: 12,
        fontWeight: '900',
        color: '#475569',
        letterSpacing: 2,
        marginBottom: 24,
        marginTop: 20,
    },
    timelineItem: {
        flexDirection: 'row',
        marginBottom: 20,
    },
    timelineSide: {
        width: 30,
        alignItems: 'center',
        marginRight: 10,
    },
    timelineDot: {
        width: 14,
        height: 14,
        borderRadius: 7,
        zIndex: 2,
        borderWidth: 3,
        borderColor: 'white',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    timelineLine: {
        width: 2,
        flex: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 4,
    },
    eventCard: {
        flex: 1,
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.03,
        shadowRadius: 10,
        elevation: 2,
    },
    eventHeader: {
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
    timeTag: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4,
    },
    playerBadge: {
        backgroundColor: '#F1F5F9',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        marginLeft: 8,
        flex: 1,
    },
    playerBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#475569',
    },
    timeTagText: {
        fontSize: 10,
        fontWeight: '800',
        color: '#64748B',
    },
    eventTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 16,
    },
    eventFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#F8FAFC',
        paddingTop: 12,
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    infoText: {
        fontSize: 12,
        color: '#94A3B8',
        fontWeight: '600',
    },
    staffBox: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 8,
    },
    staffLabel: {
        fontSize: 9,
        color: '#94A3B8',
        marginRight: 2,
    },
    staffName: {
        fontSize: 9,
        fontWeight: '700',
        color: '#64748B',
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyIconBox: {
        backgroundColor: '#F8FAFC',
        padding: 24,
        borderRadius: 32,
        marginBottom: 20,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: '#0F172A',
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 14,
        color: '#94A3B8',
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 40,
    }
});
