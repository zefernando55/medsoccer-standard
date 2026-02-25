import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TouchableWithoutFeedback, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { Calendar as CalendarIcon, Clock, MapPin, ChevronRight } from 'lucide-react-native';
import { router } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useI18n } from '../../context/i18n';

export default function CalendarScreen() {
    const { t, language } = useI18n();
    const { user, profile } = useAuth();
    const { colorScheme } = useColorScheme();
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

            const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
            const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

            const startDateStr = formatDateKey(startOfMonth);
            const endDateStr = formatDateKey(endOfMonth);

            if (!profile?.current_organization_id) throw new Error('No organization ID found');

            let query = supabase
                .from('calendar_events')
                .select(`
                    *,
                    player:players(id, name, number),
                    staff:staff(id, first_name, last_name, role)
                `)
                .eq('organization_id', profile.current_organization_id)
                .gte('event_date', startDateStr)
                .lte('event_date', endDateStr)
                .is('deleted_at', null);

            if (isStaff) {
                query = query.is('parent_event_id', null);
            } else {
                const { data: player } = await supabase
                    .from('players')
                    .select('id')
                    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
                    .is('deleted_at', null)
                    .maybeSingle();

                if (!player) {
                    setEvents([]);
                    return;
                }
                query = query.eq('player_id', player.id);
            }

            const { data, error } = await query
                .order('event_date', { ascending: true })
                .order('event_time', { ascending: true });

            if (error) throw error;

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
                                    first_name: profileData.full_name.split(' ')[0] || t('mobile.calendar.types.physiotherapy'),
                                    last_name: ''
                                }
                            };
                        }
                    }
                }
                return event;
            })) : [];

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

    const getEventTypeName = (event: any) => {
        if (event.treatment_id || event.event_type === 'physiotherapy') return t('mobile.calendar.types.physiotherapy');
        switch (event.event_type) {
            case 'prevention': return t('mobile.calendar.types.prevention');
            case 'readaptation': return t('mobile.calendar.types.readaptation');
            case 'team_training': return t('mobile.calendar.types.team_training');
            default: return t(`mobile.calendar.types.${event.event_type}` as any) || t('mobile.calendar.types.event');
        }
    };

    const getEventStyle = (event: any) => {
        const type = event.event_type;
        if (event.treatment_id || type === 'physiotherapy') {
            return {
                bg: 'bg-red-50 dark:bg-red-900/20',
                text: 'text-red-600 dark:text-red-400',
                border: 'bg-red-500'
            };
        }

        switch (type) {
            case 'prevention':
                return {
                    bg: 'bg-blue-50 dark:bg-blue-900/20',
                    text: 'text-blue-600 dark:text-blue-400',
                    border: 'bg-blue-500'
                };
            case 'readaptation':
                return {
                    bg: 'bg-orange-50 dark:bg-orange-900/20',
                    text: 'text-orange-600 dark:text-orange-400',
                    border: 'bg-orange-500'
                };
            case 'team_training':
                return {
                    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
                    text: 'text-emerald-600 dark:text-emerald-400',
                    border: 'bg-emerald-500'
                };
            default:
                return {
                    bg: 'bg-slate-50 dark:bg-slate-800',
                    text: 'text-slate-600 dark:text-slate-400',
                    border: 'bg-slate-500'
                };
        }
    };

    const generateMonthDays = () => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const days = [];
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
        <View className="flex-1 bg-white dark:bg-slate-950">
            {/* Cabecera con Calendario */}
            <View className="bg-slate-900 absolute top-0 left-0 right-0 z-10 pb-6 rounded-b-[40px] dark:bg-slate-900 border-b border-slate-800">
                <SafeAreaView edges={['top']}>
                    <View className="px-6 pt-2">
                        <View className="flex-row justify-between items-center mb-6">
                            <View>
                                <Text className="text-3xl font-black text-white">{t('mobile.calendar.title')}</Text>
                                <Text className="text-[10px] font-black text-blue-500 tracking-[1.5px] uppercase mt-1">
                                    {currentMonth.toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { month: 'long', year: 'numeric' })}
                                </Text>
                            </View>
                            <View className="flex-row gap-2">
                                <TouchableWithoutFeedback onPress={() => changeMonth(-1)}>
                                    <View className="w-9 h-9 bg-slate-800 rounded-xl items-center justify-center border border-slate-700">
                                        <Text className="text-white font-black">{"<"}</Text>
                                    </View>
                                </TouchableWithoutFeedback>
                                <TouchableWithoutFeedback onPress={() => changeMonth(1)}>
                                    <View className="w-9 h-9 bg-slate-800 rounded-xl items-center justify-center border border-slate-700">
                                        <Text className="text-white font-black">{">"}</Text>
                                    </View>
                                </TouchableWithoutFeedback>
                            </View>
                        </View>

                        <View className="flex-row flex-wrap justify-between">
                            {(t('mobile.calendar.days_min') as unknown as string[]).map((day, idx) => (
                                <Text key={`${day}-${idx}`} className="w-[14.28%] text-center text-[10px] font-black text-slate-500 mb-4">{day}</Text>
                            ))}
                            {generateMonthDays().map((day, idx) => {
                                if (!day) return <View key={`empty-${idx}`} style={{ width: '14.28%', height: 40, marginBottom: 4 }} />;
                                const isSelected = isSameDay(day, selectedDate);
                                const hasEvent = hasEventOnDay(day);
                                const isToday = isSameDay(day, new Date());

                                return (
                                    <TouchableWithoutFeedback
                                        key={day.toISOString()}
                                        onPress={() => setSelectedDate(day)}
                                    >
                                        <View style={{
                                            width: '14.28%',
                                            height: 40,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            marginBottom: 4,
                                            borderRadius: 16,
                                            position: 'relative',
                                            backgroundColor: isSelected ? '#2563EB' : 'transparent',
                                            borderWidth: !isSelected && isToday ? 1 : 0,
                                            borderColor: !isSelected && isToday ? '#2563EB50' : 'transparent',
                                        }}>
                                            <Text style={{
                                                fontSize: 14,
                                                fontWeight: isSelected ? '900' : '700',
                                                color: isSelected ? '#FFFFFF' : isToday ? '#3B82F6' : colorScheme === 'dark' ? '#94A3B8' : '#94A3B8'
                                            }}>
                                                {day.getDate()}
                                            </Text>
                                            {hasEvent && !isSelected && (
                                                <View style={{
                                                    position: 'absolute',
                                                    bottom: 6,
                                                    width: 4,
                                                    height: 4,
                                                    borderRadius: 2,
                                                    backgroundColor: '#3B82F6'
                                                }} />
                                            )}
                                        </View>
                                    </TouchableWithoutFeedback>
                                );
                            })}
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            {loading && !refreshing ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color={colorScheme === 'dark' ? "#FFFFFF" : "#3B82F6"} />
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={fetchEvents}
                            tintColor={colorScheme === 'dark' ? "#FFFFFF" : "#3B82F6"}
                        />
                    }
                >
                    <View style={{ height: Platform.OS === 'ios' ? 420 : 380 }} />

                    <Text className="text-[11px] font-black text-slate-400 tracking-[2px] mb-6 mt-6 uppercase dark:text-slate-500">
                        {isSameDay(selectedDate, new Date()) ? t('mobile.calendar.today') : selectedDate.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', { day: 'numeric', month: 'long' })}
                    </Text>

                    {filteredEvents.length === 0 ? (
                        <View className="items-center justify-center py-16 bg-slate-50 rounded-[40px] border border-slate-200 border-dashed dark:bg-slate-900/50 dark:border-slate-800">
                            <View className="bg-white p-6 rounded-full mb-5 shadow-sm dark:bg-slate-800">
                                <CalendarIcon size={40} color="#94A3B8" />
                            </View>
                            <Text className="text-xl font-black text-slate-800 mb-2 dark:text-white">{t('mobile.calendar.no_events')}</Text>
                            <Text className="text-sm text-slate-400 text-center px-10 leading-6 dark:text-slate-500">{t('mobile.calendar.no_events_desc')}</Text>
                        </View>
                    ) : (
                        filteredEvents.map((event, index) => {
                            const styles = getEventStyle(event);
                            return (
                                <TouchableWithoutFeedback
                                    key={event.id}
                                    onPress={() => router.push({
                                        pathname: `/event/[id]`,
                                        params: { id: event.id, from: 'calendar' }
                                    })}
                                >
                                    <View className="flex-row mb-6">
                                        <View className="w-8 items-center mr-3">
                                            <View className={`w-4 h-4 rounded-full z-[2] border-[3px] border-white dark:border-slate-950 mt-6 shadow-sm ${styles.border}`} />
                                            {index !== filteredEvents.length - 1 && (
                                                <View className="w-[2px] flex-1 bg-slate-100 my-1 dark:bg-slate-800" />
                                            )}
                                        </View>

                                        <View className="flex-1 bg-white rounded-[32px] p-5 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                                            <View className="flex-row justify-between items-center mb-4">
                                                <View className={`px-2.5 py-1 rounded-lg ${styles.bg}`}>
                                                    <Text className={`text-[9px] font-black ${styles.text}`}>
                                                        {getEventTypeName(event)}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg gap-1.5 dark:bg-slate-800">
                                                    <Clock size={12} color={colorScheme === 'dark' ? '#94A3B8' : '#64748B'} />
                                                    <Text className="text-[10px] font-black text-slate-500 dark:text-slate-400">{event.event_time?.substring(0, 5)}</Text>
                                                </View>
                                            </View>

                                            <Text className="text-xl font-black text-slate-800 mb-4 dark:text-white">{event.title}</Text>

                                            <View className="flex-row justify-between items-center pt-4 border-t border-slate-50 dark:border-slate-800/50">
                                                <View className="flex-row items-center flex-1">
                                                    <MapPin size={14} color="#94A3B8" className="mr-1.5" />
                                                    <Text className="text-xs text-slate-400 font-bold ml-1" numberOfLines={1}>{event.location || t('mobile.calendar.location_default')}</Text>
                                                </View>
                                                <ChevronRight size={18} color={colorScheme === 'dark' ? '#334155' : '#E2E8F0'} />
                                            </View>
                                        </View>
                                    </View>
                                </TouchableWithoutFeedback>
                            );
                        })
                    )}
                </ScrollView>
            )}
        </View>
    );
}

const formatDateKey = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
