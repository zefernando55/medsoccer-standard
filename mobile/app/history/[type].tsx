import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { useLocalSearchParams, Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { useColorScheme } from 'nativewind';
import {
    ChevronLeft,
    Activity as ActivityIcon,
    Stethoscope,
    Dumbbell,
    TrendingUp,
    Zap,
    ClipboardCheck,
    Scale,
    Calendar as CalendarIcon,
    Clock,
    User
} from 'lucide-react-native';

export default function HistoryDetailScreen() {
    const { type, from } = useLocalSearchParams();
    const { user, player, initialized } = useAuth();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === 'dark';
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [data, setData] = useState<any[]>([]);

    useEffect(() => {
        if (type) fetchData();
    }, [type]);

    const fetchData = async () => {
        if (!player) return;
        try {
            setLoading(true);
            let response: any;

            switch (type) {
                case 'lesiones':
                    response = await supabase
                        .from('injuries')
                        .select('*')
                        .eq('player_id', player.id)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false });
                    break;
                case 'tratamientos':
                    response = await supabase
                        .from('treatments')
                        .select('*, profile:fisio_id(first_name, last_name)')
                        .eq('player_id', player.id)
                        .is('deleted_at', null)
                        .order('treatment_date', { ascending: false })
                        .order('treatment_time', { ascending: false });
                    break;
                case 'sesiones':
                    // First get calendar events for this player with session_id
                    const { data: calendarEvents } = await supabase
                        .from('calendar_events')
                        .select('session_id')
                        .eq('player_id', player.id)
                        .not('session_id', 'is', null);

                    const sessionIds = calendarEvents?.map(e => e.session_id).filter(Boolean) || [];

                    if (sessionIds.length > 0) {
                        response = await supabase
                            .from('sessions')
                            .select('*, profile:staff_id(first_name, last_name)')
                            .in('id', sessionIds)
                            .is('deleted_at', null)
                            .order('created_at', { ascending: false });
                    } else {
                        response = { data: [], error: null };
                    }
                    break;
                case 'rpe':
                case 'carga_interna':
                    response = await supabase
                        .from('rpe_logs')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('created_at', { ascending: false })
                        .limit(30);
                    break;
                case 'carga_externa':
                    response = await supabase
                        .from('external_load')
                        .select('*, session:sessions(objective, observations)')
                        .eq('player_id', player.id)
                        .order('created_at', { ascending: false })
                        .limit(30);
                    break;
                case 'valoraciones':
                    response = await supabase
                        .from('assessment_alerts')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('created_at', { ascending: false })
                        .limit(30);
                    break;
                case 'camposicion':
                    response = await supabase
                        .from('body_composition')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('date', { ascending: false });
                    break;
            }

            if (response?.error) throw response.error;
            setData(response?.data || []);
        } catch (e) {
            console.error('Error fetching history:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const getIcon = (type: string | string[], color: string) => {
        const iconSize = 22;
        switch (type) {
            case 'lesiones': return <Stethoscope size={iconSize} color={color} />;
            case 'tratamientos': return <ActivityIcon size={iconSize} color={color} />;
            case 'sesiones': return <Dumbbell size={iconSize} color={color} />;
            case 'carga_interna': return <Zap size={iconSize} color={color} />;
            case 'carga_externa': return <TrendingUp size={iconSize} color={color} />;
            case 'valoraciones': return <ClipboardCheck size={iconSize} color={color} />;
            case 'camposicion': return <Scale size={iconSize} color={color} />;
            default: return <ActivityIcon size={iconSize} color={color} />;
        }
    };

    const renderItem = (item: any, index: number) => {
        const iconColor = isDark ? '#3B82F6' : '#2563EB';

        switch (type) {
            case 'lesiones':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="bg-blue-50 px-3 py-1 rounded-lg dark:bg-blue-900/30">
                                <Text className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">
                                    {item.status || 'En Proceso'}
                                </Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString('es-ES')}</Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-2">{item.diagnosis || 'Lesión'}</Text>
                        {item.injury_type && (
                            <View className="flex-row items-center gap-2">
                                <Stethoscope size={14} color="#64748B" />
                                <Text className="text-sm font-semibold text-slate-500 dark:text-slate-400">{item.injury_type}</Text>
                            </View>
                        )}
                    </View>
                );
            case 'tratamientos':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <ActivityIcon size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">Fisioterapia</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.treatment_date).toLocaleDateString('es-ES')}</Text>
                        </View>
                        <Text className="text-base font-black text-slate-900 dark:text-white mb-3">{item.description}</Text>
                        <View className="flex-row items-center gap-2.5 bg-slate-50 p-3 rounded-2xl dark:bg-slate-800/50">
                            <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center dark:bg-blue-900/50">
                                <User size={14} color={iconColor} />
                            </View>
                            <Text className="text-xs font-black text-slate-600 dark:text-slate-300">
                                Fisio: {item.profile ? `${item.profile.first_name} ${item.profile.last_name}` : 'Staff Técnico'}
                            </Text>
                        </View>
                    </View>
                );
            case 'sesiones':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Dumbbell size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">Entrenamiento</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString('es-ES')}</Text>
                        </View>
                        <Text className="text-base font-black text-slate-900 dark:text-white mb-1">{item.objective || 'Sesión de Entrenamiento'}</Text>
                        <Text className="text-xs font-semibold text-slate-500 mb-3 dark:text-slate-400 capitalize">{item.session_type?.replace('_', ' ')} • {item.duration_minutes} min</Text>
                        <View className="flex-row items-center gap-2.5 bg-slate-50 p-3 rounded-2xl dark:bg-slate-800/50">
                            <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center dark:bg-blue-900/50">
                                <User size={14} color={iconColor} />
                            </View>
                            <Text className="text-xs font-black text-slate-600 dark:text-slate-300">
                                Responsable: {item.profile ? `${item.profile.first_name} ${item.profile.last_name}` : 'Staff Técnico'}
                            </Text>
                        </View>
                    </View>
                );
            case 'rpe':
            case 'carga_interna':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-3">
                                <View className={`w-12 h-12 rounded-2xl items-center justify-center ${item.rpe_value > 7 ? 'bg-red-50 dark:bg-red-900/20' : 'bg-blue-50 dark:bg-blue-900/20'}`}>
                                    <Text className={`text-xl font-black ${item.rpe_value > 7 ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>{item.rpe_value}</Text>
                                </View>
                                <View>
                                    <Text className="text-base font-black text-slate-900 dark:text-white">{item.session_type || 'Sesión'}</Text>
                                    <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}</Text>
                                </View>
                            </View>
                            <Text className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Esfuerzo Percibido</Text>
                        </View>
                    </View>
                );
            case 'valoraciones':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-3">
                            <View className="flex-row items-center gap-2">
                                <View className={`w-2 h-2 rounded-full ${item.severity === 'high' ? 'bg-red-500' : 'bg-blue-500'}`} />
                                <Text className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">{item.type || 'ALERTA'}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString('es-ES')}</Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-1">{item.message}</Text>
                        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-slate-50 dark:border-slate-800/50">
                            <Text className="text-xs font-bold text-slate-400">VALOR REGISTRADO</Text>
                            <Text className="text-base font-black text-blue-600 dark:text-blue-400">{item.value}</Text>
                        </View>
                    </View>
                );
            case 'carga_externa':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <TrendingUp size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">Dataset Catapult</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString('es-ES')}</Text>
                        </View>
                        <View className="flex-row flex-wrap gap-2">
                            {[
                                { l: 'Dist.', v: `${item.total_distance?.toLocaleString()}m` },
                                { l: 'HSR', v: `${item.hsr_distance?.toLocaleString()}m` },
                                { l: 'Acc.', v: item.accelerations },
                                { l: 'V.Max', v: `${item.max_speed} km/h` }
                            ].map((m, i) => (
                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl dark:bg-slate-800/50 min-w-[70px]">
                                    <Text className="text-[8px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                    <Text className="text-xs font-black text-slate-900 dark:text-white">{m.v}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                );
            default:
                return (
                    <View key={index} className="bg-white p-4 rounded-2xl mb-3 border border-slate-100 dark:bg-slate-900 dark:border-slate-800 shadow-sm">
                        <Text className="text-slate-900 font-bold dark:text-white">{item.description || item.title || 'Registro'}</Text>
                        <Text className="text-slate-400 text-xs mt-1">{new Date(item.created_at || item.date || item.onset_date).toLocaleDateString('es-ES')}</Text>
                    </View>
                );
        }
    };

    if (!initialized) return <ActivityIndicator />;
    if (!user) return <Redirect href="/login" />;

    return (
        <View className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="bg-white absolute top-0 left-0 right-0 z-10 pb-4 border-b border-slate-100 dark:bg-slate-900 dark:border-slate-800">
                <SafeAreaView edges={['top']}>
                    <View className="px-5 pt-2 flex-row items-center justify-between">
                        <TouchableOpacity
                            onPress={() => {
                                if (from === 'messages') {
                                    router.navigate('/(tabs)/messages');
                                } else if (router.canGoBack()) {
                                    router.back();
                                } else {
                                    router.navigate('/(tabs)/messages');
                                }
                            }}
                            className="w-10 h-10 rounded-xl bg-slate-50 items-center justify-center dark:bg-slate-800"
                        >
                            <ChevronLeft color={isDark ? '#FFF' : '#0F172A'} size={24} />
                        </TouchableOpacity>
                        <Text className="text-lg font-black text-slate-900 dark:text-white capitalize">{type?.toString().replace('_', ' ')}</Text>
                        <View className="w-10 h-10 items-center justify-center">
                            {(() => {
                                const iconColor = isDark ? '#3B82F6' : '#2563EB';
                                return getIcon(type?.toString() || '', iconColor);
                            })()}
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                className="flex-1 px-5"
                contentContainerStyle={{ paddingTop: Platform.OS === 'ios' ? 120 : 100, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {loading && !refreshing ? (
                    <View className="items-center justify-center mt-20">
                        <ActivityIndicator size="large" color="#3B82F6" />
                    </View>
                ) : data.length === 0 ? (
                    <View className="items-center justify-center mt-20">
                        <Text className="text-slate-400 text-base font-bold dark:text-slate-500">No hay registros todavía</Text>
                    </View>
                ) : (
                    data.map((item, index) => renderItem(item, index))
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({});
