import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Platform, StatusBar, Image, Alert } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth';
import { supabase } from '../../lib/supabase';
import { Activity as ActivityIcon, Thermometer, AlertCircle, Calendar as CalendarIcon, ChevronRight, Clock, MapPin, WifiOff, User } from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import { WellnessModal, RpeModal, IncidentModal } from '../../components/QuickActionModals';
import { router } from 'expo-router';
import { getData, saveData, STORAGE_KEYS } from '../../utils/storage';
import { useI18n } from '../../context/i18n';

export default function HomeScreen() {
    const { t, language } = useI18n();
    const { user, profile, player } = useAuth();
    const { colorScheme } = useColorScheme();
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [playerName, setPlayerName] = useState(t('mobile.home.unknown_player'));
    const [activeModal, setActiveModal] = useState<'wellness' | 'rpe' | 'incident' | null>(null);
    const [isOfflineMode, setIsOfflineMode] = useState(false);

    const fetchData = async () => {
        if (!user) return;

        if (!refreshing) {
            const cachedEvents = await getData(STORAGE_KEYS.TODAY_EVENTS);
            if (cachedEvents) {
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
                setPlayerName(t('mobile.home.staff'));
                if (!profile?.current_organization_id) throw new Error('No organization ID found');

                const { data: events, error } = await supabase
                    .from('calendar_events')
                    .select('*, player:players(name, number), staff:staff(first_name, last_name)')
                    .eq('organization_id', profile.current_organization_id)
                    .eq('event_date', today)
                    .is('deleted_at', null)
                    .is('parent_event_id', null)
                    .order('event_time', { ascending: true });

                if (error) throw error;
                eventsToSave = events || [];
            } else if (player) {
                setPlayerName(player.name.split(' ')[0]);

                const { data: events, error } = await supabase
                    .from('calendar_events')
                    .select('*, staff:staff(first_name, last_name), treatment_id')
                    .eq('player_id', player.id)
                    .eq('event_date', today)
                    .is('deleted_at', null)
                    .order('event_time', { ascending: true });

                if (error) throw error;

                if (events) {
                    for (let event of events) {
                        if (event.treatment_id && !event.staff) {
                            const { data: treatment } = await supabase
                                .from('treatments')
                                .select('fisio_id')
                                .eq('id', event.treatment_id)
                                .maybeSingle();

                            if (treatment?.fisio_id) {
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
            } else {
                setPlayerName(profile?.full_name?.split(' ')[0] || t('mobile.home.unknown_player'));
            }

            setSessions(eventsToSave);
            saveData(STORAGE_KEYS.TODAY_EVENTS, eventsToSave);
            setIsOfflineMode(false);

        } catch (e) {
            console.error('FetchData Exception:', e);
            setIsOfflineMode(true);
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

    return (
        <View className="flex-1 bg-white dark:bg-slate-950">
            <StatusBar barStyle="light-content" />

            {/* Cabecera Fija */}
            <View className="bg-slate-900 absolute top-0 left-0 right-0 z-10 pb-6 rounded-b-[32px] dark:bg-slate-900">
                <SafeAreaView edges={['top']}>
                    <View className="flex-row justify-between items-center px-6 pt-2">
                        <View>
                            <Text className="text-slate-400 text-[10px] font-black tracking-[1.5px] uppercase mb-1">
                                {t('mobile.home.today')}, {new Date().toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { weekday: 'long', day: 'numeric' }).toUpperCase()}
                            </Text>
                            <Text className="text-3xl font-black text-white">{t('mobile.home.welcome')}, {playerName}</Text>
                        </View>
                        {player && (
                            <View className="relative">
                                <View className="w-16 h-16 rounded-full bg-slate-800 items-center justify-center border-2 border-slate-700 overflow-hidden">
                                    {player.photo_url ? (
                                        <Image
                                            source={{ uri: player.photo_url }}
                                            className="w-full h-full"
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <User size={32} color="#3B82F6" />
                                    )}
                                </View>
                                <View className="absolute -bottom-0.5 -right-0.5 bg-blue-500 w-7 h-7 rounded-full items-center justify-center border-2 border-slate-900">
                                    <Text className="text-white font-black text-[10px]">
                                        #{player.number || '-'}
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={colorScheme === 'dark' ? "#FFFFFF" : "#0033CC"}
                    />
                }
            >
                {/* Espaciador para la cabecera fija */}
                <View style={{ height: Platform.OS === 'ios' ? 160 : 140 }} />

                {/* Indicador Offline */}
                {isOfflineMode && (
                    <View className="bg-orange-500 py-2 px-4 flex-row items-center justify-center mb-4 mx-6 rounded-xl border border-orange-400">
                        <WifiOff size={16} color="white" />
                        <Text className="text-white text-xs font-bold ml-2">{t('mobile.home.offline_mode')}</Text>
                    </View>
                )}

                {/* Acciones Rápidas */}
                <View className="px-6 mb-8 mt-2">
                    <Text className="text-[11px] font-black text-slate-400 uppercase tracking-[2px] mb-4 ml-1 dark:text-slate-500">{t('mobile.home.quick_actions')}</Text>
                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            onPress={() => player ? setActiveModal('wellness') : Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'))}
                            className="flex-1 bg-white p-4 rounded-[32px] min-h-[150px] items-center justify-center border border-slate-200 border-b-4"
                        >
                            <View className="w-12 h-12 bg-slate-100 rounded-full items-center justify-center mb-3">
                                <Thermometer color="#0f172a" size={22} />
                            </View>
                            <View className="items-center">
                                <Text className="text-slate-900 font-black text-sm text-center">{t('mobile.wellness.title')}</Text>
                                <Text className="text-slate-400 text-[8px] font-black uppercase tracking-wider text-center mt-1">{t('mobile.home.wellness_desc')}</Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => player ? setActiveModal('rpe') : Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'))}
                            className="flex-1 bg-blue-600 p-4 rounded-[32px] min-h-[150px] items-center justify-center border-b-4 border-blue-800"
                        >
                            <View className="w-12 h-12 bg-white/20 rounded-full items-center justify-center mb-3">
                                <ActivityIcon color="white" size={22} />
                            </View>
                            <View className="items-center">
                                <Text className="text-white font-black text-sm text-center">{t('mobile.rpe.title')}</Text>
                                <Text className="text-blue-100 text-[8px] font-black uppercase tracking-wider text-center mt-1">{t('mobile.home.rpe_desc')}</Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => player ? setActiveModal('incident') : Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'))}
                            className="flex-1 bg-red-600 p-4 rounded-[32px] min-h-[150px] items-center justify-center border-b-4 border-red-800"
                        >
                            <View className="w-12 h-12 bg-white/20 rounded-full items-center justify-center mb-3">
                                <AlertCircle color="white" size={22} />
                            </View>
                            <View className="items-center">
                                <Text className="text-white font-black text-sm text-center">{t('mobile.home.incident_title')}</Text>
                                <Text className="text-red-100 text-[8px] font-black uppercase tracking-wider text-center mt-1">{t('mobile.home.incident_desc')}</Text>
                            </View>
                        </TouchableOpacity>

                    </View>
                </View>

                {/* Plan Diario */}
                <View className="px-6">
                    <View className="flex-row justify-between items-end mb-4 px-1">
                        <Text className="text-[11px] font-black text-slate-400 uppercase tracking-[2px] dark:text-slate-500">{t('mobile.home.plan_today')}</Text>
                        <View className="bg-blue-50 px-2.5 py-1 rounded-full dark:bg-slate-800">
                            <Text className="text-[10px] font-black text-blue-600 dark:text-blue-400">{sessions.length} {t('mobile.home.activities')}</Text>
                        </View>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={colorScheme === 'dark' ? "#FFFFFF" : "#0033CC"} style={{ marginTop: 20 }} />
                    ) : sessions.length === 0 ? (
                        <View className="items-center justify-center py-12 bg-slate-50 rounded-[32px] border border-slate-200 border-dashed dark:bg-slate-900/50 dark:border-slate-800">
                            <View className="w-16 h-16 bg-white rounded-full items-center justify-center mb-4 shadow-sm border border-slate-100 dark:bg-slate-800 dark:border-slate-700">
                                <CalendarIcon size={32} color="#94A3B8" />
                            </View>
                            <Text className="text-lg font-black text-slate-900 mb-1 dark:text-white">{t('mobile.home.rest_day')}</Text>
                            <Text className="text-sm text-slate-500 font-medium dark:text-slate-400">{t('mobile.home.no_sessions')}</Text>
                        </View>
                    ) : (
                        sessions.map((session) => {
                            const styles = getEventStyle(session);
                            return (
                                <TouchableOpacity
                                    key={session.id}
                                    className="mb-4 bg-white rounded-[32px] p-5 border border-slate-200 shadow-sm flex-row relative overflow-hidden dark:bg-slate-900 dark:border-slate-800"
                                    onPress={() => router.push({ pathname: '/event/[id]', params: { id: session.id, from: 'home' } })}
                                >
                                    <View className={`w-1.5 h-full absolute left-0 ${styles.border}`} />
                                    <View className="flex-1 ml-2">
                                        <View className="flex-row justify-between items-start mb-3">
                                            <View className={`px-2.5 py-1 rounded-lg ${styles.bg}`}>
                                                <Text className={`text-[9px] font-black ${styles.text}`}>
                                                    {getEventTypeName(session)}
                                                </Text>
                                            </View>
                                            <View className="flex-row items-center bg-slate-50 px-2 py-1 rounded-lg dark:bg-slate-800">
                                                <Clock size={12} color={colorScheme === 'dark' ? '#94A3B8' : '#64748B'} />
                                                <Text className="text-[10px] font-black text-slate-500 ml-1 dark:text-slate-400">
                                                    {session.event_time?.slice(0, 5) || '00:00'} • {session.duration} MIN
                                                </Text>
                                            </View>
                                        </View>

                                        <Text className="text-xl font-black text-slate-900 mb-1 dark:text-white" numberOfLines={1}>
                                            {session.title}
                                        </Text>

                                        {session.description && (
                                            <Text className="text-sm text-slate-500 font-medium mb-4 dark:text-slate-400" numberOfLines={2}>
                                                {session.description}
                                            </Text>
                                        )}

                                        <View className="flex-row items-center mb-3">
                                            <MapPin size={14} color="#94A3B8" />
                                            <Text className="text-xs text-slate-400 font-bold ml-1 dark:text-slate-500">
                                                {session.location || t('mobile.home.location_default')}
                                            </Text>
                                        </View>

                                        {session.staff && (
                                            <View className="mt-1 flex-row items-center border-t border-slate-50 pt-3 dark:border-slate-800/50">
                                                <View className="w-6 h-6 bg-blue-50 rounded-full items-center justify-center mr-2 dark:bg-blue-900/30">
                                                    <Text className="text-[9px] font-black text-blue-600 dark:text-blue-400">
                                                        {session.staff.first_name[0]}{session.staff.last_name[0]}
                                                    </Text>
                                                </View>
                                                <Text className="text-[11px] text-slate-500 font-medium dark:text-slate-400">
                                                    <Text className="font-black text-slate-700 dark:text-slate-300">Staff:</Text> {session.staff.first_name} {session.staff.last_name}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                    <View className="justify-center pl-2">
                                        <ChevronRight size={20} color={colorScheme === 'dark' ? '#334155' : '#E2E8F0'} />
                                    </View>
                                </TouchableOpacity>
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

