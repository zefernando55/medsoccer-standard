import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Platform, Alert } from 'react-native';
import { useLocalSearchParams, Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import {
    Bell,
    ChevronLeft,
    Clock,
    MapPin,
    Calendar,
    Dumbbell,
    Target,
    AlertCircle,
    Info,
    Star,
    User
} from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { useI18n } from '../../context/i18n';

export default function EventDetailScreen() {
    const { t, language } = useI18n();
    const { id, from } = useLocalSearchParams();
    const { user, player, initialized } = useAuth();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === 'dark';
    const [loading, setLoading] = useState(true);
    const [event, setEvent] = useState<any>(null);
    const [session, setSession] = useState<any>(null);
    const [externalLoad, setExternalLoad] = useState<any>(null);
    const [rpeValue, setRpeValue] = useState<number | null>(null);
    const [submittingRpe, setSubmittingRpe] = useState(false);

    useEffect(() => {
        if (id) fetchEventData();
    }, [id]);

    const fetchEventData = async () => {
        try {
            setLoading(true);

            // 1. Fetch Event Base Data
            const { data: eventData, error: eventError } = await supabase
                .from('calendar_events')
                .select('id, event_type, title, description, event_date, event_time, duration, location, staff_id, session_id, treatment_id, player_id, organization_id')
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
                    .select('id, objective, observations, rpe, exercises, staff_id, facility, gym_volume, organization_id')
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
                    if (sessionData.rpe !== null) setRpeValue(sessionData.rpe);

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
            if (eventData.treatment_id && !(eventData as any).staff) {
                const { data: treatmentData } = await supabase
                    .from('treatments')
                    .select('fisio_id')
                    .eq('id', eventData.treatment_id)
                    .maybeSingle();

                if (treatmentData?.fisio_id) {
                    let { data: tStaff } = await supabase
                        .from('staff')
                        .select('id, first_name, last_name, role')
                        .eq('id', treatmentData.fisio_id)
                        .maybeSingle();

                    if (!tStaff) {
                        const { data: profileData } = await supabase
                            .from('profiles')
                            .select('id, full_name, role')
                            .eq('id', treatmentData.fisio_id)
                            .maybeSingle();

                        if (profileData) {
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
            Alert.alert(t('common.error'), t('mobile.event.load_error'));
        } finally {
            setLoading(false);
        }
    };

    const submitRpe = async (value: number) => {
        if (!session?.id || !event) return;
        try {
            setSubmittingRpe(true);

            const { error: sessionError } = await supabase
                .from('sessions')
                .update({ rpe: value })
                .eq('id', session.id);

            if (sessionError) throw sessionError;

            const { error: logError } = await supabase.from('rpe_logs').insert({
                player_id: event.player_id,
                organization_id: session.organization_id || event.organization_id, // Ensure organization_id is passed
                rpe_value: value,
                notes: 'Recorded from event detail',
                session_type: event.event_type || 'training',
                session_id: event.id
            });

            if (logError) {
                console.warn('Could not create rpe_log entry, but session was updated:', logError);
            }

            setRpeValue(value);
            Alert.alert(t('mobile.event.rpe_success'), t('mobile.event.rpe_success_desc'));
        } catch (e) {
            console.error('submitRpe error:', e);
            Alert.alert(t('common.error'), t('mobile.event.rpe_error_desc'));
        } finally {
            setSubmittingRpe(false);
        }
    };

    if (!initialized) return <ActivityIndicator />;
    if (!user) return <Redirect href="/login" />;

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-slate-50 dark:bg-slate-950">
                <ActivityIndicator size="large" color={isDark ? "#FFF" : "#3B82F6"} />
            </View>
        );
    }

    if (!event) return null;

    const colors = (() => {
        if (event.treatment_id || event.event_type === 'physiotherapy') {
            return {
                bg: 'bg-red-50 dark:bg-red-900/20',
                text: 'text-red-500 dark:text-red-400',
                border: 'bg-red-500'
            };
        }

        switch (event.event_type) {
            case 'prevention':
                return {
                    bg: 'bg-blue-50 dark:bg-blue-900/20',
                    text: 'text-blue-500 dark:text-blue-400',
                    border: 'bg-blue-500'
                };
            case 'readaptation':
                return {
                    bg: 'bg-orange-50 dark:bg-orange-900/20',
                    text: 'text-orange-500 dark:text-orange-400',
                    border: 'bg-orange-500'
                };
            case 'team_training':
                return {
                    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
                    text: 'text-emerald-500 dark:text-emerald-400',
                    border: 'bg-emerald-500'
                };
            default:
                return {
                    bg: 'bg-slate-50 dark:bg-slate-800',
                    text: 'text-slate-500 dark:text-slate-400',
                    border: 'bg-slate-500'
                };
        }
    })();

    const exercises = session?.exercises ? (typeof session.exercises === 'string' ? JSON.parse(session.exercises) : session.exercises) : [];

    return (
        <View className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="bg-slate-900 pb-5 rounded-b-[32px] dark:bg-slate-900">
                <SafeAreaView edges={['top']}>
                    <View className="flex-row items-center justify-between px-5 pt-2">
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
                            className="w-10 h-10 rounded-xl bg-white/10 items-center justify-center"
                        >
                            <ChevronLeft color="white" size={24} />
                        </TouchableOpacity>
                        <Text className="text-lg font-black text-white">{t('mobile.event.title')}</Text>
                        <View className="w-10" />
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24 }}>
                {/* Event Main Info */}
                <View className="bg-white rounded-[32px] p-6 mb-6 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                    <View className={`self-start px-2.5 py-1 rounded-lg mb-4 ${colors.bg}`}>
                        <Text className={`text-[10px] font-black ${colors.text}`}>
                            {t(`mobile.calendar.types.${event.event_type}`)}
                        </Text>
                    </View>
                    <Text className="text-2xl font-black text-slate-900 mb-5 dark:text-white">{event.title}</Text>

                    <View className="flex-row gap-4 mb-4">
                        <View className="flex-row items-center gap-1.5">
                            <Clock size={16} color={isDark ? "#64748B" : "#94A3B8"} />
                            <Text className="text-sm font-bold text-slate-500 dark:text-slate-400">{event.event_time?.substring(0, 5)} - {event.duration} min</Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <Calendar size={16} color={isDark ? "#64748B" : "#94A3B8"} />
                            <Text className="text-sm font-bold text-slate-500 dark:text-slate-400">{event.event_date ? new Date(event.event_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { day: 'numeric', month: 'long' }) : '--/--'}</Text>
                        </View>
                    </View>

                    <View className="flex-row items-center gap-2 bg-blue-50 p-3 rounded-2xl dark:bg-blue-900/20">
                        <MapPin size={16} color="#3B82F6" />
                        <Text className="text-sm font-black text-blue-600 dark:text-blue-400">{session?.facility || event.location || t('mobile.event.location_default')}</Text>
                    </View>
                </View>

                {/* Responsible Staff */}
                {(event.staff || session?.staff) && (
                    <View className="mb-6">
                        <View className="flex-row items-center gap-2.5 mb-4">
                            <User size={20} color={isDark ? '#E2E8F0' : '#0F172A'} />
                            <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.event.responsible')}</Text>
                        </View>
                        <View className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                            <View className="flex-row items-center gap-4">
                                <View className="w-12 h-12 rounded-2xl bg-slate-100 items-center justify-center border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
                                    <Text className="text-lg font-black text-blue-600 dark:text-blue-400">
                                        {(event.staff?.first_name || session?.staff?.first_name || 'S').charAt(0)}
                                    </Text>
                                </View>
                                <View>
                                    <Text className="text-base font-black text-slate-900 dark:text-white">
                                        {event.staff?.first_name || session?.staff?.first_name} {event.staff?.last_name || session?.staff?.last_name}
                                    </Text>
                                    <Text className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                        {event.staff?.role ? t(`nav.${event.staff.role.toLowerCase()}` as any) : t('mobile.home.staff')}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* Description / Notes */}
                {(event.description || session?.observations) && (
                    <View className="mb-6">
                        <View className="flex-row items-center gap-2.5 mb-4">
                            <Info size={20} color={isDark ? '#E2E8F0' : '#0F172A'} />
                            <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.event.notes')}</Text>
                        </View>
                        <View className="bg-white p-5 rounded-3xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
                            <Text className="text-sm font-semibold text-slate-600 leading-6 dark:text-slate-400">{event.description || session?.observations}</Text>
                        </View>
                    </View>
                )}

                {/* External Load Stats */}
                {(externalLoad || (session?.gym_volume > 0)) && (
                    <View className="mb-6">
                        <View className="flex-row items-center gap-2.5 mb-4">
                            <Target size={20} color={isDark ? '#E2E8F0' : '#0F172A'} />
                            <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.event.external_load')}</Text>
                        </View>
                        <View className="flex-row flex-wrap gap-3">
                            {session?.gym_volume > 0 && (
                                <View className="w-[100%] bg-blue-50 p-4 rounded-2xl border border-blue-100 dark:bg-blue-900/20 dark:border-blue-800">
                                    <Text className="text-[10px] font-bold text-blue-600 uppercase mb-1 dark:text-blue-400">{t('mobile.event.gym_volume')}</Text>
                                    <Text className="text-xl font-black text-blue-900 dark:text-white">{session.gym_volume.toLocaleString()} kg</Text>
                                </View>
                            )}
                            {externalLoad && (
                                <>
                                    {(() => {
                                        const isGk = player?.position?.toLowerCase().includes('port') || 
                                                     player?.position?.toLowerCase().includes('goalkeeper') || 
                                                     player?.position?.toLowerCase().includes('arquero') || 
                                                     player?.position?.toLowerCase().includes('gk') ||
                                                     player?.number === 1 || player?.number === 13 || player?.number === 25 ||
                                                     Number(externalLoad.dive_count) > 0;


                                        const stats = isGk ? [
                                            { label: t('mobile.history.details.dive_count'), value: `${externalLoad.dive_count || 0}` },
                                            { label: 'Dive Load', value: Math.round(Number(externalLoad.dive_load_left || 0) + Number(externalLoad.dive_load_right || 0) + Number(externalLoad.dive_load_center || 0)) },
                                            { label: t('mobile.history.details.total_jumps'), value: externalLoad.total_jumps || 0 },
                                            { label: t('mobile.history.details.player_load'), value: Number(externalLoad.player_load || 0).toFixed(1) }
                                        ] : [
                                            { label: t('mobile.event.total_distance'), value: `${externalLoad.total_distance?.toLocaleString() || 0} m` },
                                            { label: t('mobile.event.hsr_distance'), value: `${externalLoad.hsr_distance?.toLocaleString() || 0} m` },
                                            { label: t('mobile.event.sprint_distance'), value: `${externalLoad.sprint_distance?.toLocaleString() || 0} m` },
                                            { label: t('mobile.event.max_speed'), value: `${externalLoad.max_speed || 0} km/h` }
                                        ];

                                        return stats.map((stat, i) => (
                                            <View key={i} className="w-[47.5%] bg-white p-4 rounded-2xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800 shadow-sm">
                                                <Text className="text-[10px] font-bold text-slate-400 uppercase mb-1 dark:text-slate-500">{stat.label}</Text>
                                                <Text className="text-base font-black text-slate-900 dark:text-white">{stat.value}</Text>
                                            </View>
                                        ));
                                    })()}
                                </>
                            )}
                        </View>
                    </View>
                )}

                {/* Exercises adapted for mobile */}
                {exercises.length > 0 && (
                    <View className="mb-6">
                        <View className="flex-row items-center gap-2.5 mb-4">
                            <Dumbbell size={20} color={isDark ? '#E2E8F0' : '#0F172A'} />
                            <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.event.protocol')}</Text>
                        </View>
                        {exercises.map((ex: any, idx: number) => (
                            <View key={idx} className="bg-white rounded-[28px] p-4 mb-3 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                                <View className="flex-row items-center gap-3 mb-4">
                                    <View className="w-8 h-8 rounded-full bg-slate-900 items-center justify-center dark:bg-blue-600">
                                        <Text className="text-white text-xs font-black">{idx + 1}</Text>
                                    </View>
                                    <Text className="text-base font-black text-slate-800 flex-1 dark:text-slate-200">{ex.name}</Text>
                                </View>
                                <View className="flex-row justify-between bg-slate-50 p-3 rounded-2xl dark:bg-slate-800/50">
                                    {[
                                        { label: t('mobile.event.sets'), value: ex.sets },
                                        { label: t('mobile.event.reps'), value: ex.reps },
                                        ...(ex.kg ? [{ label: t('mobile.event.weight'), value: `${ex.kg}kg` }] : []),
                                        { label: t('mobile.event.rest'), value: ex.rest }
                                    ].map((metric, i) => (
                                        <View key={i} className="items-center">
                                            <Text className="text-[8px] font-black text-slate-400 mb-1">{metric.label}</Text>
                                            <Text className="text-sm font-black text-slate-900 dark:text-white">{metric.value}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        ))}
                    </View>
                )}

                {/* RPE Selector only for Prevention and Readaptation */}
                {session && (event?.event_type === 'prevention' || event?.event_type === 'readaptation') && (
                    <View className="mb-8">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2.5">
                                <Star size={20} color={isDark ? '#E2E8F0' : '#0F172A'} />
                                <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.event.rpe_title')}</Text>
                            </View>
                            {!rpeValue && (
                                <View className="bg-red-500 rounded-full p-1 shadow-lg shadow-red-200">
                                    <Bell size={12} color="white" />
                                </View>
                            )}
                        </View>
                        <View className="bg-white p-6 rounded-[32px] border border-slate-200 items-center dark:bg-slate-900 dark:border-slate-800">
                            <Text className="text-sm font-semibold text-slate-500 mb-6 text-center dark:text-slate-400">{t('mobile.event.rpe_question')}</Text>
                            <View className="flex-row flex-wrap justify-center gap-2.5 mb-6">
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                                    <TouchableOpacity
                                        key={val}
                                        onPress={() => submitRpe(val)}
                                        disabled={submittingRpe}
                                        className={`w-12 h-12 rounded-xl items-center justify-center ${rpeValue === val ? 'bg-blue-600 shadow-md shadow-blue-200' : 'bg-slate-50 dark:bg-slate-800'}`}
                                    >
                                        <Text className={`text-base font-black ${rpeValue === val ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>{val}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Text className="text-xs font-black text-blue-600 uppercase tracking-widest dark:text-blue-400">
                                {rpeValue ? t('mobile.event.rpe_selected', { value: rpeValue }) : t('mobile.event.rpe_placeholder')}
                            </Text>
                        </View>
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({});
