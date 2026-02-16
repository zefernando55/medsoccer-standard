import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Platform, Modal, Image } from 'react-native';
import { useLocalSearchParams, Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { useColorScheme } from 'nativewind';
import { useI18n } from '../../context/i18n';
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
    User,
    Apple,
    Pill,
    X,
    Check
} from 'lucide-react-native';

export default function HistoryDetailScreen() {
    const { t, language } = useI18n();
    const { type, from } = useLocalSearchParams();
    const { user, player, initialized } = useAuth();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === 'dark';
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [data, setData] = useState<any[]>([]);
    const [expandedItem, setExpandedItem] = useState<number | null>(null);
    const [selectedMenu, setSelectedMenu] = useState<any | null>(null);
    const [menuOptions, setMenuOptions] = useState<any[]>([]);
    const [playerSelections, setPlayerSelections] = useState<Record<string, string>>({});
    const [isMenuModalVisible, setIsMenuModalVisible] = useState(false);
    const [menuLoading, setMenuLoading] = useState(false);
    const [submittingMenu, setSubmittingMenu] = useState(false);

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
                        .select('*, profile:fisio_id(full_name)')
                        .eq('player_id', player.id)
                        .is('deleted_at', null)
                        .order('treatment_date', { ascending: false })
                        .order('treatment_time', { ascending: false });
                    break;
                case 'sesiones':
                    const { data: calendarEvents } = await supabase
                        .from('calendar_events')
                        .select('session_id')
                        .eq('player_id', player.id)
                        .not('session_id', 'is', null);

                    const sessionIds = calendarEvents?.map(e => e.session_id).filter(Boolean) || [];

                    if (sessionIds.length > 0) {
                        response = await supabase
                            .from('sessions')
                            .select('*, profile:staff_id(full_name)')
                            .in('id', sessionIds)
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
                    const [resPerf, resJump, resField, resMobility, resVald, resSprint, resStrengthClassic] = await Promise.all([
                        supabase.from('performance_test_results').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20),
                        supabase.from('jump_tests').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20),
                        supabase.from('field_tests').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20),
                        supabase.from('mobility_assessments').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20),
                        supabase.from('vald_tests').select('*').eq('player_id', player.id).order('test_date', { ascending: false }).limit(20),
                        supabase.from('sprint_kinematics').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20),
                        supabase.from('strength_assessments').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(20)
                    ]);

                    let combined: any[] = [];
                    if (resPerf.data) combined = [...combined, ...resPerf.data.map(i => ({ ...i, _source: 'perf' }))];
                    if (resJump.data) combined = [...combined, ...resJump.data.map(i => ({ ...i, _source: 'jump' }))];
                    if (resField.data) combined = [...combined, ...resField.data.map(i => ({ ...i, _source: 'field' }))];
                    if (resMobility.data) combined = [...combined, ...resMobility.data.map(i => ({ ...i, _source: 'mobility' }))];
                    if (resVald.data) combined = [...combined, ...resVald.data.map(i => ({ ...i, _source: 'vald', assessment_date: i.test_date }))];
                    if (resSprint.data) combined = [...combined, ...resSprint.data.map(i => ({ ...i, _source: 'sprint' }))];
                    if (resStrengthClassic.data) combined = [...combined, ...resStrengthClassic.data.map(i => ({ ...i, _source: 'strength_classic' }))];

                    combined.sort((a, b) => new Date(b.assessment_date).getTime() - new Date(a.assessment_date).getTime());
                    response = { data: combined, error: null };
                    break;
                case 'camposicion':
                    response = await supabase
                        .from('body_composition')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('assessment_date', { ascending: false });
                    break;
                case 'nutricion':
                    // Fetch all sent menus for the organization first
                    console.log('Fetching menus for org:', player.organization_id);
                    const { data: menuData, error: menuError } = await supabase
                        .from('weekly_menus')
                        .select('*')
                        .eq('organization_id', player.organization_id)
                        .eq('status', 'sent')
                        .order('week_start_date', { ascending: false });

                    console.log('Menu Data:', menuData?.length, 'Error:', menuError);

                    if (menuError) throw menuError;

                    // Filter client-side to be safe against missing columns or query syntax issues
                    const filteredMenus = (menuData || []).filter((m: any) => {
                        // If recipients column doesn't exist or is null, show to everyone (backward compatibility)
                        if (!m.recipients) return true;

                        // If it's a list, check if player is in it
                        if (Array.isArray(m.recipients)) {
                            return m.recipients.includes(player.id);
                        }

                        return true;
                    });

                    response = { data: filteredMenus, error: null };
                    break;
                case 'suplementacion':
                    response = await supabase
                        .from('nutrition_supplements')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('start_date', { ascending: false });
                    break;
                default:
                    response = { data: [], error: null };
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

    const formatValue = (v: any) => {
        if (v === null || v === undefined || v === '') return '-';
        if (typeof v === 'string' && isNaN(Number(v))) return v;
        const n = Number(v);
        if (isNaN(n)) return v;
        return n.toFixed(1);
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
            case 'nutricion': return <Apple size={iconSize} color={color} />;
            case 'suplementacion': return <Pill size={iconSize} color={color} />;
            default: return <ActivityIcon size={iconSize} color={color} />;
        }
    };

    const formatNutritionTag = (tag: string) => {
        const tags: Record<string, string> = {
            'low_carb': 'Low Carb',
            'high_protein': 'High Protein',
            'match_day': 'Match Day',
            'recovery': 'Recovery',
            'vegan': 'Vegan',
            'gluten_free': 'Gluten Free'
        };
        return tags[tag] || tag;
    };

    const fetchMenuOptions = async (menu: any) => {
        if (!player) return;
        try {
            setMenuLoading(true);
            setSelectedMenu(menu);

            // Fetch menu options
            const { data: options, error: optionsError } = await supabase
                .from('daily_menu_options')
                .select('*')
                .eq('weekly_menu_id', menu.id)
                .order('day_of_week', { ascending: true });

            if (optionsError) throw optionsError;
            setMenuOptions(options || []);

            // Fetch player selections for this menu
            const { data: selections, error: selectionsError } = await supabase
                .from('player_menu_selections')
                .select('*')
                .eq('weekly_menu_id', menu.id)
                .eq('player_id', player.id);

            if (selectionsError) throw selectionsError;

            const selectionMap: Record<string, string> = {};
            selections?.forEach(s => {
                const key = `${s.date}_${s.meal_type}`;
                selectionMap[key] = s.option_id;
            });
            setPlayerSelections(selectionMap);

            setIsMenuModalVisible(true);
        } catch (e) {
            console.error('Error fetching menu options:', e);
            alert('Error al cargar las opciones del menú');
        } finally {
            setMenuLoading(false);
        }
    };

    const handleSelectOption = (dayDate: string, mealType: string, optionId: string) => {
        setPlayerSelections({
            ...playerSelections,
            [`${dayDate}_${mealType}`]: optionId
        });
    };

    const handleSaveSelections = async () => {
        if (!player || !selectedMenu) return;

        setSubmittingMenu(true);
        try {
            // Convert playerSelections map to array for batch insert
            const selections = Object.entries(playerSelections).map(([key, option_id]) => {
                const [date, meal_type] = key.split('_');
                return {
                    weekly_menu_id: selectedMenu.id,
                    player_id: player.id,
                    date,
                    meal_type,
                    option_id,
                    organization_id: player.organization_id
                };
            });

            if (selections.length === 0) {
                setIsMenuModalVisible(false);
                return;
            }

            const { error } = await supabase
                .from('player_menu_selections')
                .upsert(selections, {
                    onConflict: 'player_id,date,meal_type'
                });

            if (error) throw error;

            alert('¡Selección guardada con éxito!');
            setIsMenuModalVisible(false);
        } catch (e: any) {
            console.error('Error saving selections:', e);
            alert('Error al guardar las selecciones: ' + (e.message || 'Error desconocido'));
        } finally {
            setSubmittingMenu(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const renderItem = (item: any, index: number) => {
        const iconColor = isDark ? '#3B82F6' : '#2563EB';

        switch (type) {
            case 'lesiones':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="bg-blue-50 px-3 py-1 rounded-lg dark:bg-blue-900/30">
                                <Text className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{item.status ? t(`mobile.history.statuses.${item.status.toLowerCase()}` as any) : t('mobile.history.details.in_progress')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-2">{item.diagnosis || t('mobile.history.details.jump')}</Text>
                        {item.injury_type && (
                            <View className="flex-row items-center gap-2">
                                <Stethoscope size={14} color="#64748B" />
                                <Text className="text-sm font-semibold text-slate-500 dark:text-slate-400">{t(`mobile.history.details.${item.injury_type.toLowerCase()}` as any) || item.injury_type}</Text>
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
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.details.physio')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.treatment_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <Text className="text-base font-black text-slate-900 dark:text-white mb-3">{item.description}</Text>
                        <View className="flex-row items-center gap-2.5 bg-slate-50 p-3 rounded-2xl dark:bg-slate-800/50">
                            <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center dark:bg-blue-900/50">
                                <User size={14} color={iconColor} />
                            </View>
                            <Text className="text-xs font-black text-slate-600 dark:text-slate-300">
                                {t('mobile.history.details.physio')}: {item.profile?.full_name || t('mobile.history.details.physio_staff')}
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
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.details.training')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <Text className="text-base font-black text-slate-900 dark:text-white mb-1">{item.objective || t('mobile.history.details.training_session')}</Text>
                        <Text className="text-xs font-semibold text-slate-500 mb-3 dark:text-slate-400 capitalize">
                            {item.session_type ? t(`mobile.history.types.${item.session_type.toLowerCase()}` as any) : ''} • {item.duration_minutes} min
                        </Text>
                        <View className="flex-row items-center gap-2.5 bg-slate-50 p-2.5 rounded-2xl dark:bg-slate-800/50">
                            <View className="w-7 h-7 rounded-full bg-blue-100 items-center justify-center dark:bg-blue-900/50">
                                <User size={12} color={iconColor} />
                            </View>
                            <Text className="text-[10px] font-black text-slate-600 dark:text-slate-300">
                                {t('mobile.history.details.responsible' as any)}: {item.profile?.full_name || t('mobile.history.details.physio_staff')}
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
                                    <Text className="text-base font-black text-slate-900 dark:text-white">
                                        {item.session_type ? t(`mobile.history.types.${item.session_type.toLowerCase()}` as any) : t('mobile.history.details.session')}
                                    </Text>
                                    <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { day: '2-digit', month: 'short' })}</Text>
                                    {item.notes && <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1" numberOfLines={2}>{item.notes}</Text>}
                                </View>
                            </View>
                            <Text className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{t('mobile.history.details.perceived_effort')}</Text>
                        </View>
                    </View>
                );
            case 'valoraciones':
                const isJump = item._source === 'jump';
                const isField = item._source === 'field';
                const isPerf = item._source === 'perf';
                const isMobility = item._source === 'mobility';
                const isVald = item._source === 'vald';
                const isSprint = item._source === 'sprint';
                const isClassic = item._source === 'strength_classic';

                const typeLabel = isJump ? t('mobile.history.details.jump_short') : isField ? t('mobile.history.details.field_short') : isPerf ? t('mobile.history.details.perf_short') : isMobility ? t('mobile.history.details.mob_short') : isVald ? t('mobile.history.details.vald_short') : isSprint ? t('mobile.history.details.biomech_short') : t('mobile.history.details.strength_short');
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <ClipboardCheck size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.details.test')} {typeLabel}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.assessment_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        {isPerf && (
                            <View className="flex-row items-center justify-between bg-slate-50 p-4 rounded-2xl dark:bg-slate-800/50 mb-3">
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{item.category?.replace('_', ' ') || t('mobile.history.details.test')}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white leading-tight">{item.test_type_name}</Text>
                                </View>
                                <View className="items-end bg-blue-600 px-4 py-2 rounded-xl">
                                    <Text className="text-[10px] font-black text-blue-100 uppercase mb-0.5">{t('mobile.history.details.result')}</Text>
                                    <Text className="text-xl font-black text-white">
                                        {item.value_bilateral !== null && item.value_bilateral !== undefined
                                            ? formatValue(item.value_bilateral)
                                            : (item.value_left !== null && item.value_right !== null
                                                ? `${formatValue((Number(item.value_left) + Number(item.value_right)) / 2)}`
                                                : formatValue(item.value_left ?? item.value_right))}
                                        <Text className="text-xs ml-1 font-bold"> {item.category === 'isometric' ? 'N' : 'kg'}</Text>
                                    </Text>
                                </View>
                            </View>
                        )}
                        {isJump && (
                            <View className="flex-row items-center justify-between bg-emerald-50 p-4 rounded-2xl dark:bg-emerald-900/20 mb-3">
                                <View>
                                    <Text className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase mb-1">{t('mobile.history.details.cmj')}</Text>
                                    <Text className="text-2xl font-black text-slate-900 dark:text-white">{formatValue(item.cmj_height)} cm</Text>
                                </View>
                                <View className="items-end">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.power')}</Text>
                                    <Text className="text-lg font-black text-emerald-600">{item.cmj_peak_power_kg ? `${formatValue(item.cmj_peak_power_kg)} w/kg` : '-'}</Text>
                                </View>
                            </View>
                        )}
                        {isField && (
                            <View className="flex-row items-center justify-between bg-orange-50 p-4 rounded-2xl dark:bg-orange-900/20 mb-3">
                                <View>
                                    <Text className="text-[10px] font-black text-orange-600 uppercase mb-1">{t('mobile.history.details.field_test')}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.history.details.speed_res')}</Text>
                                </View>
                                <View className="items-end">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.result')}</Text>
                                    <Text className="text-xl font-black text-orange-600">{formatValue(item.sprint_30m || item.ift_30_15_speed)} {item.sprint_30m ? 's' : 'km/h'}</Text>
                                </View>
                            </View>
                        )}
                        {isMobility && (
                            <View className="flex-row items-center justify-between bg-indigo-50 p-4 rounded-2xl dark:bg-indigo-900/20 mb-3">
                                <View>
                                    <Text className="text-[10px] font-black text-indigo-600 uppercase mb-1">{t('mobile.history.details.mobility')}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.history.details.dorsiflexion')}</Text>
                                </View>
                                <View className="items-end">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.left')} / {t('mobile.history.details.right')}</Text>
                                    <Text className="text-xl font-black text-indigo-600">{formatValue(item.ankle_dorsiflexion_left)}° / {formatValue(item.ankle_dorsiflexion_right)}°</Text>
                                </View>
                            </View>
                        )}
                        {isVald && (
                            <View className="flex-row items-center justify-between bg-pink-50 p-4 rounded-2xl dark:bg-pink-900/20 mb-3">
                                <View>
                                    <Text className="text-[10px] font-black text-pink-600 uppercase mb-1">{item.device}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white">{item.movement || item.test_type}</Text>
                                </View>
                                <View className="items-end">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.max_force')}</Text>
                                    <Text className="text-xl font-black text-pink-600">{formatValue(item.left_value || item.neutral_value)} {item.test_type === 'ROM' ? '°' : 'N'}</Text>
                                </View>
                            </View>
                        )}
                        {isSprint && (
                            <View className="flex-row items-center justify-between bg-yellow-50 p-4 rounded-2xl dark:bg-yellow-900/20 mb-3">
                                <View>
                                    <Text className="text-[10px] font-black text-yellow-600 uppercase mb-1">{t('mobile.history.details.biomechanics')}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white">{t('mobile.history.details.sprint_analysis')}</Text>
                                </View>
                                <View className="items-end bg-yellow-500 px-3 py-1 rounded-lg">
                                    <Text className="text-[10px] font-black text-white uppercase">{t('mobile.history.details.completed')}</Text>
                                </View>
                            </View>
                        )}
                        {isClassic && (
                            <View className="flex-row items-center justify-between bg-slate-50 p-4 rounded-2xl dark:bg-slate-800/50 mb-3">
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.classic_strength')}</Text>
                                    <Text className="text-lg font-black text-slate-900 dark:text-white leading-tight">{item.test_name}</Text>
                                </View>
                                <View className="items-end bg-slate-600 px-4 py-2 rounded-xl">
                                    <Text className="text-[10px] font-black text-slate-100 uppercase mb-0.5">{t('mobile.history.details.result')}</Text>
                                    <Text className="text-xl font-black text-white">
                                        {formatValue(item.value_bilateral || item.value_left)}
                                        <Text className="text-xs ml-1 font-bold"> kg</Text>
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>
                );
            case 'camposicion':
                const isExpanded = expandedItem === index;
                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => setExpandedItem(isExpanded ? null : index)}
                        activeOpacity={0.9}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Scale size={16} color="#EC4899" />
                                <Text className="text-xs font-black text-pink-500 uppercase tracking-widest">{t('mobile.history.details.anthropometric')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.assessment_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>

                        <View className="flex-row justify-between items-center bg-slate-50 p-4 rounded-2xl dark:bg-slate-800/50">
                            <View className="flex-1">
                                <Text className="text-[10px] font-black text-slate-400 uppercase mb-1">{t('mobile.history.details.skinfolds', { count: item.skinfold_sum || item.sum_6_folds ? '6' : '' })}</Text>
                                <Text className="text-2xl font-black text-slate-900 dark:text-white leading-tight">{formatValue(item.skinfold_sum || item.sum_6_folds)} mm</Text>
                            </View>
                            <View className="items-end bg-pink-500 px-4 py-2 rounded-xl">
                                <Text className="text-[10px] font-black text-pink-100 uppercase mb-0.5">Faulkner</Text>
                                <Text className="text-2xl font-black text-white">
                                    {item.faulkner_fat_percent || item.body_fat_percentage ? `${formatValue(item.faulkner_fat_percent || item.body_fat_percentage)}%` : '-'}
                                </Text>
                            </View>
                        </View>

                        {isExpanded && (
                            <View className="flex-row gap-2 mt-4 animate-fade-in">
                                <View className="bg-white border border-slate-100 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase">{t('mobile.history.details.weight')}</Text>
                                    <Text className="text-xs font-black text-slate-700 dark:text-slate-300">{formatValue(item.weight)} kg</Text>
                                </View>
                                <View className="bg-white border border-slate-100 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase">Carter %</Text>
                                    <Text className="text-xs font-black text-pink-500">{item.carter_fat_percent ? `${formatValue(item.carter_fat_percent)}%` : '-'}</Text>
                                </View>
                                <View className="bg-white border border-slate-100 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase">{t('mobile.history.details.muscle')}</Text>
                                    <Text className="text-xs font-black text-slate-700 dark:text-slate-300">{formatValue(item.muscle_mass || item.carter_muscle_kg)} kg</Text>
                                </View>
                            </View>
                        )}
                        {!isExpanded && (
                            <Text className="text-[9px] text-center text-slate-300 font-bold mt-2 uppercase tracking-tighter">{t('mobile.history.details.hint')}</Text>
                        )}
                    </TouchableOpacity>
                );
            case 'carga_externa':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <TrendingUp size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">Dataset Catapult</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <View className="flex-row flex-wrap gap-2">
                            {[
                                { l: t('mobile.history.details.dist'), v: item.total_distance ? `${formatValue(item.total_distance)}m` : '-' },
                                { l: t('mobile.history.details.hsr'), v: item.hsr_distance ? `${formatValue(item.hsr_distance)}m` : '-' },
                                { l: t('mobile.history.details.acc'), v: item.accelerations || '-' },
                                { l: t('mobile.history.details.vmax'), v: item.max_speed ? `${formatValue(item.max_speed)} km/h` : '-' }
                            ].map((m, i) => (
                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl dark:bg-slate-800/50 min-w-[70px]">
                                    <Text className="text-[8px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                    <Text className="text-xs font-black text-slate-900 dark:text-white">{m.v}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                );
            case 'nutricion':
                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => fetchMenuOptions(item)}
                        activeOpacity={0.8}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Apple size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.nutricion')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.week_start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-1">
                            {item.title || `${t('mobile.history.nutricion')} - ${new Date(item.week_start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}`}
                        </Text>
                        <View className="flex-row items-center gap-2 mt-2">
                            <View className="bg-emerald-50 px-3 py-1 rounded-lg dark:bg-emerald-900/30">
                                <Text className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase">Disponible</Text>
                            </View>
                            <Text className="text-xs text-slate-500 dark:text-slate-400 ml-1">Toca para seleccionar tus opciones</Text>
                        </View>
                    </TouchableOpacity>
                );
            case 'suplementacion':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Pill size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.suplementacion')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">
                                {new Date(item.start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}
                                {item.end_date ? ` - ${new Date(item.end_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}` : ''}
                            </Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-1">{item.name}</Text>
                        <View className="flex-row items-center gap-2 mb-3">
                            <View className="bg-slate-100 px-2 py-0.5 rounded dark:bg-slate-800">
                                <Text className="text-[10px] font-black text-slate-500 uppercase">{item.dosage}</Text>
                            </View>
                            <View className="bg-slate-100 px-2 py-0.5 rounded dark:bg-slate-800">
                                <Text className="text-[10px] font-black text-slate-500 uppercase">{item.frequency}</Text>
                            </View>
                        </View>
                        {item.instructions && (
                            <Text className="text-sm text-slate-500 dark:text-slate-400 mb-1">{item.instructions}</Text>
                        )}
                        {item.notes && (
                            <Text className="text-xs italic text-slate-400 dark:text-slate-500 mt-1">{item.notes}</Text>
                        )}
                    </View>
                );
            default:
                return (
                    <View key={index} className="bg-white p-4 rounded-2xl mb-3 border border-slate-100 dark:bg-slate-900 dark:border-slate-800 shadow-sm">
                        <Text className="text-slate-900 font-bold dark:text-white">{item.description || item.title || t('mobile.history.details.result')}</Text>
                        <Text className="text-slate-400 text-xs mt-1">{new Date(item.created_at || item.date || item.onset_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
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
                                if (from === 'messages') router.navigate('/(tabs)/messages');
                                else if (router.canGoBack()) router.back();
                                else router.navigate('/(tabs)/messages');
                            }}
                            className="w-10 h-10 rounded-xl bg-slate-50 items-center justify-center dark:bg-slate-800"
                        >
                            <ChevronLeft color={isDark ? '#FFF' : '#0F172A'} size={24} />
                        </TouchableOpacity>
                        <Text className="text-lg font-black text-slate-900 dark:text-white capitalize">{t(`mobile.history.${type}` as any)}</Text>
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
                        <Text className="text-slate-400 text-base font-bold dark:text-slate-500">{t('mobile.history.details.no_records')}</Text>
                    </View>
                ) : (
                    data.map((item, index) => renderItem(item, index))
                )}
            </ScrollView>

            <Modal
                visible={isMenuModalVisible}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setIsMenuModalVisible(false)}
            >
                <View className="flex-1 bg-slate-50 dark:bg-slate-950">
                    <View className="p-5 border-b border-slate-100 dark:border-slate-800 flex-row justify-between items-center bg-white dark:bg-slate-900">
                        <View>
                            <Text className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Selección de Menú</Text>
                            <Text className="text-xs font-bold text-slate-400">{selectedMenu?.title || 'Menú Semanal'}</Text>
                        </View>
                        <TouchableOpacity
                            onPress={() => setIsMenuModalVisible(false)}
                            className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
                        >
                            <X size={20} color={isDark ? '#FFF' : '#0F172A'} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView className="flex-1 p-5">
                        {menuLoading ? (
                            <ActivityIndicator size="large" color="#2563EB" className="mt-10" />
                        ) : menuOptions.length === 0 ? (
                            <Text className="text-center text-slate-400 mt-10">No hay opciones configuradas para este menú.</Text>
                        ) : (
                            [0, 1, 2, 3, 4, 5, 6].map(dayIdx => {
                                // Safer way to handle dates without timezone shifts
                                const dateParts = selectedMenu.week_start_date.split('-');
                                const dayDate = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
                                dayDate.setDate(dayDate.getDate() + dayIdx);

                                const y = dayDate.getFullYear();
                                const m = String(dayDate.getMonth() + 1).padStart(2, '0');
                                const d = String(dayDate.getDate()).padStart(2, '0');
                                const dateStr = `${y}-${m}-${d}`;

                                const dayName = dayDate.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', { weekday: 'long' });

                                const dayOptions = menuOptions.filter(o => o.day_of_week === dayIdx);
                                if (dayOptions.length === 0) return null;

                                return (
                                    <View key={dayIdx} className="mb-8">
                                        <Text className="text-lg font-black text-slate-900 dark:text-white capitalize mb-4">{dayName} {dayDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>

                                        {(['lunch', 'dinner'] as const).map(meal => {
                                            const mealData = dayOptions.find(o => o.meal_type === meal);
                                            if (!mealData || !mealData.options || mealData.options.length === 0) return null;

                                            return (
                                                <View key={meal} className="mb-4">
                                                    <View className="flex-row items-center gap-2 mb-2 ml-1">
                                                        <Clock size={12} color="#94A3B8" />
                                                        <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{meal === 'lunch' ? 'Almuerzo' : 'Cena'}</Text>
                                                    </View>
                                                    <View className="gap-2">
                                                        {mealData.options.map((opt: any) => {
                                                            const isSelected = playerSelections[`${dateStr}_${meal}`] === opt.id;
                                                            return (
                                                                <TouchableOpacity
                                                                    key={opt.id}
                                                                    onPress={() => handleSelectOption(dateStr, meal, opt.id)}
                                                                    className={`p-4 rounded-2xl border ${isSelected ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800' : 'bg-white border-slate-100 dark:bg-slate-900 dark:border-slate-800'}`}
                                                                >
                                                                    <View className="flex-row justify-between items-center">
                                                                        <View className="flex-1">
                                                                            <Text className={`font-bold ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>{opt.name}</Text>
                                                                            {opt.description && <Text className="text-xs text-slate-500 mt-1">{opt.description}</Text>}
                                                                        </View>
                                                                        {isSelected && (
                                                                            <View className="w-6 h-6 rounded-full bg-blue-600 items-center justify-center">
                                                                                <Check size={14} color="#FFF" />
                                                                            </View>
                                                                        )}
                                                                    </View>
                                                                </TouchableOpacity>
                                                            );
                                                        })}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                );
                            })
                        )}
                        <View className="h-20" />
                    </ScrollView>

                    <View className="p-5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <TouchableOpacity
                            onPress={handleSaveSelections}
                            disabled={submittingMenu}
                            className={`h-16 rounded-3xl items-center justify-center bg-blue-600 shadow-xl shadow-blue-200 dark:shadow-none ${submittingMenu ? 'opacity-50' : ''}`}
                        >
                            {submittingMenu ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <View className="flex-row items-center">
                                    <Check size={20} color="white" className="mr-2" />
                                    <Text className="text-white text-lg font-black ml-2">Confirmar Pedido</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                        <SafeAreaView edges={['bottom']} />
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({});
