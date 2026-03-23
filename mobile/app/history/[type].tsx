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
    
    const isPlayerGk = React.useMemo(() => {
        const pos = player?.position?.toLowerCase() || '';
        const number = Number(player?.number);
        return pos.includes('port') || 
               pos.includes('goalkeeper') || 
               pos.includes('arquero') || 
               pos.includes('gk') ||
               pos.includes('goalie') ||
               pos.includes('glk') ||
               number === 1 || number === 13 || number === 25;
    }, [player]);

    console.log('[HistoryDetail] Screen Init - type:', type, 'player:', player?.name, 'isGk:', isPlayerGk);

    useEffect(() => {
        // Force a re-fetch of the player profile to bypass stale cache
        const refreshProfile = async () => {
             if (user?.id) {
                 const { data } = await supabase.from('players').select('*').or(`user_id.eq.${user.id},id.eq.${user.id}`).maybeSingle();
                 if (data) {
                     console.log('[HistoryDetail] Profile refreshed from server:', data.position);
                 }
             }
        };
        
        if (type && player) {
            refreshProfile().then(() => fetchData());
        }
    }, [type, player]);


    const fetchData = async () => {
        if (!player) return;
        try {
            setLoading(true);
            let response: any;

            const typeStr = Array.isArray(type) ? type[0] : type;
            const typeKey = typeStr?.toLowerCase();
            switch (typeKey) {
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
                            .select('*, profile:staff_id(first_name, last_name)')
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
                        .limit(200);
                    break;
                case 'carga_externa':
                    if (!player?.id) {
                        response = { data: [], error: null };
                        break;
                    }
                    response = await supabase
                        .from('external_load')
                        .select('*, dive_count, total_jumps, dive_load_total, dive_load_left, dive_load_right, dive_load_center')
                        .eq('player_id', player.id)
                        .order('date', { ascending: false })
                        .order('created_at', { ascending: false })
                        .limit(500);

                    if (response.data) {
                        const aggregated: any[] = [];
                        const groups: Record<string, any[]> = {};

                        response.data.forEach((item: any) => {
                            // Extract YYYY-MM-DD safely
                            let d: string = "unknown";
                            if (item.date) {
                                d = typeof item.date === 'string' ? item.date.substring(0, 10) : new Date(item.date).toISOString().substring(0, 10);
                            } else if (item.created_at) {
                                d = typeof item.created_at === 'string' ? item.created_at.substring(0, 10) : new Date(item.created_at).toISOString().substring(0, 10);
                            }
                            
                            if (!groups[d]) groups[d] = [];
                            
                            // Robust de-duplication (Sync logic with Web App)
                            // We look for sessions that are very similar (within 5m) or have the same start time
                            const duplicateIndex = groups[d].findIndex(existing => {
                                const distDiff = Math.abs(Number(existing.total_distance || 0) - Number(item.total_distance || 0));
                                const sameTime = existing.start_time && item.start_time && existing.start_time.substring(0, 5) === item.start_time.substring(0, 5);
                                return distDiff < 5 || sameTime;
                            });

                            if (duplicateIndex !== -1) {
                                // If duplicate found, keep the one with more detailed metrics (higher "quality score")
                                const currentScore = (Number(item.accelerations) || 0) + (Number(item.hsr_total) || 0) + (Number(item.hsr_distance) || 0);
                                const existingScore = (Number(groups[d][duplicateIndex].accelerations) || 0) + (Number(groups[d][duplicateIndex].hsr_total) || 0) + (Number(groups[d][duplicateIndex].hsr_distance) || 0);
                                
                                if (currentScore > existingScore) {
                                    groups[d][duplicateIndex] = item;
                                }
                            } else {
                                groups[d].push(item);
                            }
                        });

                        Object.keys(groups).sort((a, b) => new Date(b).getTime() - new Date(a).getTime()).forEach(date => {
                            const items = groups[date];
                            const base = { ...items[0] };

                            base.total_distance = items.reduce((sum, i) => sum + (Number(i.total_distance) || 0), 0);
                            base.hsr_distance = items.reduce((sum, i) => sum + (Number(i.hsr_distance) || 0), 0);
                            base.accelerations = items.reduce((sum, i) => sum + (Number(i.accelerations) || 0), 0);
                            base.decelerations = items.reduce((sum, i) => sum + (Number(i.decelerations) || 0), 0);
                            base.max_speed = Math.max(...items.map((i: any) => Number(i.max_speed) || 0));
                            base.player_load = items.reduce((sum, i) => sum + (Number(i.player_load) || 0), 0);
                            base.total_distance_min = items.length > 0 ? items.reduce((sum, i) => sum + (Number(i.total_distance_min) || 0), 0) / items.length : 0;
                            base.hsr_21_24 = items.reduce((sum, i) => sum + (Number(i.hsr_21_24) || 0), 0);
                            base.hsr_24_28 = items.reduce((sum, i) => sum + (Number(i.hsr_24_28) || 0), 0);
                            base.hsr_plus_28 = items.reduce((sum, i) => sum + (Number(i.hsr_plus_28) || 0), 0);
                            base.hsr_total = items.reduce((sum, i) => sum + (Number(i.hsr_total) || 0), 0);
                            base.hsr_efforts = items.reduce((sum, i) => sum + (Number(i.hsr_efforts) || 0), 0);
                            base.hmld = items.reduce((sum, i) => sum + (Number(i.hmld) || 0), 0);
                            base.running_imbalance = items.length > 0 ? items.reduce((sum, i) => sum + (Number(i.running_imbalance) || 0), 0) / items.length : 0;

                            // GK Metrics
                            base.dive_count = items.reduce((sum, i) => sum + (Number(i.dive_count) || 0), 0);
                            base.dive_left_count = items.reduce((sum, i) => sum + (Number(i.dive_left_count) || 0), 0);
                            base.dive_right_count = items.reduce((sum, i) => sum + (Number(i.dive_right_count) || 0), 0);
                            base.dive_center_count = items.reduce((sum, i) => sum + (Number(i.dive_center_count) || 0), 0);
                            base.dive_load_left = items.reduce((sum, i) => sum + (Number(i.dive_load_left) || 0), 0);
                            base.dive_load_right = items.reduce((sum, i) => sum + (Number(i.dive_load_right) || 0), 0);
                            base.dive_load_center = items.reduce((sum, i) => sum + (Number(i.dive_load_center) || 0), 0);
                            base.dive_load_total = items.reduce((sum, i) => sum + (Number(i.dive_load_total) || 0), 0);
                            base.impact_dive_load_left_high = items.reduce((sum, i) => sum + (Number(i.impact_dive_load_left_high) || 0), 0);
                            base.impact_dive_load_right_high = items.reduce((sum, i) => sum + (Number(i.impact_dive_load_right_high) || 0), 0);
                            base.total_jumps = items.reduce((sum, i) => sum + (Number(i.total_jumps) || 0), 0);
                            base.ima_jump_count_high = items.reduce((sum, i) => sum + (Number(i.ima_jump_count_high) || 0), 0);
                            base.accel_b1_avg_efforts = items.reduce((sum, i) => sum + (Number(i.accel_b1_avg_efforts) || 0), 0);
                            base.decel_b1_avg_efforts = items.reduce((sum, i) => sum + (Number(i.decel_b1_avg_efforts) || 0), 0);
                            base.accel_decel_efforts = items.reduce((sum, i) => sum + (Number(i.accel_decel_efforts) || 0), 0);
                            base.dive_load_min = items.length > 0 ? items.reduce((sum, i) => sum + (Number(i.dive_load_min) || 0), 0) / items.length : 0;
                            base.avg_time_to_feet = items.length > 0 ? items.reduce((sum, i) => sum + (Number(i.avg_time_to_feet) || 0), 0) / items.length : 0;
                            
                            // A data entry is considered GK data if it has dives or specialized load
                            base._is_gk_data = items.some(i => 
                                (i.dive_count !== undefined && i.dive_count !== null && Number(i.dive_count) > 0) || 
                                (i.total_jumps !== undefined && i.total_jumps !== null && Number(i.total_jumps) > 0) ||
                                (i.dive_load_total !== undefined && i.dive_load_total !== null && Number(i.dive_load_total) > 0)
                            );



                            aggregated.push(base);
                        });
                        response.data = aggregated;
                    }
                    break;
                case 'valoraciones':
                    const [resPerf, resJump, resField, resMobility, resVald, resSprint, resStrengthClassic] = await Promise.all([
                        supabase.from('performance_test_results').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100),
                        supabase.from('jump_tests').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100),
                        supabase.from('field_tests').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100),
                        supabase.from('mobility_assessments').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100),
                        supabase.from('vald_tests').select('*').eq('player_id', player.id).order('test_date', { ascending: false }).limit(100),
                        supabase.from('sprint_kinematics').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100),
                        supabase.from('strength_assessments').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(100)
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
                case 'composicion':
                    response = await supabase
                        .from('body_composition')
                        .select('*')
                        .eq('player_id', player.id)
                        .order('assessment_date', { ascending: false });
                    break;
                case 'nutricion':
                case 'nutrición':
                    // Fetch all sent menus for the organization first
                    const { data: menuData, error: menuError } = await supabase
                        .from('weekly_menus')
                        .select('*')
                        .eq('organization_id', player.organization_id)
                        .eq('status', 'sent')
                        .order('week_start_date', { ascending: false });

                    if (menuError) throw menuError;

                    const filteredMenus = (menuData || []).filter((m: any) => {
                        if (!m.recipients) return true;
                        if (Array.isArray(m.recipients)) {
                            return m.recipients.includes(player.id) || (user && m.recipients.includes(user.id));
                        }
                        return true;
                    });

                    // Check which menus the player has already filled
                    if (filteredMenus.length > 0) {
                        const { data: selections } = await supabase
                            .from('player_menu_selections')
                            .select('weekly_menu_id')
                            .eq('player_id', player.id)
                            .in('weekly_menu_id', filteredMenus.map(m => m.id));

                        const menuWithStatus = filteredMenus.map(m => ({
                            ...m,
                            is_filled: (selections || []).some(s => s.weekly_menu_id === m.id)
                        }));
                        response = { data: menuWithStatus, error: null };
                    } else {
                        response = { data: [], error: null };
                    }
                    break;
                case 'suplementacion':
                case 'suplementación':
                    response = await supabase
                        .from('nutrition_supplements')
                        .select('*, nutrition_supplement_items(*)')
                        .eq('player_id', player.id)
                        .order('start_date', { ascending: false });

                    if (response.data) {
                        response.data = response.data.map((item: any) => ({
                            ...item,
                            items: item.nutrition_supplement_items || item.supplement_items || item.items || []
                        }));
                    }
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
            case 'composicion':
            case 'composición': return <Scale size={iconSize} color={color} />;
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
        const typeStr = Array.isArray(type) ? type[0] : type;
        const typeKey = typeStr?.toLowerCase() || '';

        switch (typeKey) {
            case 'lesiones':
            case 'lesión':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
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
            case 'tratamiento':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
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
            case 'sesión':
                const isSessionExpanded = expandedItem === index;
                let exerciseList = [];
                try {
                    if (item.exercises) {
                        exerciseList = typeof item.exercises === 'string' ? JSON.parse(item.exercises) : item.exercises;
                    }
                } catch (e) {
                    exerciseList = [];
                }

                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => setExpandedItem(isSessionExpanded ? null : index)}
                        activeOpacity={0.9}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Dumbbell size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">
                                    {item.session_type ? t(`mobile.history.types.${item.session_type.toLowerCase()}` as any) : t('mobile.history.details.training')}
                                </Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">{new Date(item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                        </View>
                        <Text className="text-base font-black text-slate-900 dark:text-white mb-1">{item.objective || t('mobile.history.details.training_session')}</Text>
                        <View className="flex-row items-center justify-between mb-3">
                            <Text className="text-xs font-semibold text-slate-500 dark:text-slate-400 capitalize">
                                {item.session_type ? t(`mobile.history.types.${item.session_type.toLowerCase()}` as any) : ''} • {item.duration_minutes} min
                            </Text>
                            {item.intensity && (
                                <View className={`px-2 py-0.5 rounded-full ${item.intensity === 'high' ? 'bg-red-100' : item.intensity === 'medium' ? 'bg-orange-100' : 'bg-emerald-100'}`}>
                                    <Text className={`text-[8px] font-black uppercase ${item.intensity === 'high' ? 'text-red-600' : item.intensity === 'medium' ? 'text-orange-600' : 'text-emerald-600'}`}>
                                        {item.intensity}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Summary metrics if available */}
                        {(item.gym_volume > 0 || item.rpe > 0) && (
                            <View className="flex-row gap-2 mb-3">
                                {item.gym_volume > 0 && (
                                    <View className="bg-slate-50 px-3 py-1.5 rounded-xl dark:bg-slate-800/50 flex-1">
                                        <Text className="text-[7px] font-black text-slate-400 uppercase mb-0.5">Gym Volume</Text>
                                        <Text className="text-xs font-black text-slate-900 dark:text-white">{item.gym_volume} kg</Text>
                                    </View>
                                )}
                                {item.rpe > 0 && (
                                    <View className="bg-slate-50 px-3 py-1.5 rounded-xl dark:bg-slate-800/50 flex-1">
                                        <Text className="text-[7px] font-black text-slate-400 uppercase mb-0.5">RPE</Text>
                                        <Text className="text-xs font-black text-slate-900 dark:text-white">{item.rpe}/10</Text>
                                    </View>
                                )}
                            </View>
                        )}

                        {isSessionExpanded && (
                            <View className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 animate-fade-in">
                                {exerciseList.length > 0 ? (
                                    <View>
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Plan de Trabajo</Text>
                                        {exerciseList.map((ex: any, i: number) => (
                                            <View key={i} className="mb-2 bg-slate-50/50 p-2 rounded-xl dark:bg-slate-800/20">
                                                <Text className="text-[11px] font-black text-slate-800 dark:text-slate-200">{ex.name || ex.exercise_name}</Text>
                                                {(ex.sets || ex.reps) && (
                                                    <Text className="text-[9px] font-bold text-slate-500 uppercase">
                                                        {ex.sets} sets x {ex.reps} reps {ex.weight ? `• ${ex.weight}kg` : ''}
                                                    </Text>
                                                )}
                                            </View>
                                        ))}
                                    </View>
                                ) : item.exercises ? (
                                    <View>
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Plan de Trabajo</Text>
                                        <Text className="text-xs text-slate-600 dark:text-slate-400">{item.exercises}</Text>
                                    </View>
                                ) : null}
                                {item.observations && (
                                    <View className="mt-3">
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">Observaciones</Text>
                                        <Text className="text-xs text-slate-600 dark:text-slate-400 italic">"{item.observations}"</Text>
                                    </View>
                                )}
                            </View>
                        )}

                        <View className="flex-row items-center gap-2.5 bg-slate-50 p-2.5 rounded-2xl dark:bg-slate-800/50 mt-1">
                            <View className="w-7 h-7 rounded-full bg-blue-100 items-center justify-center dark:bg-blue-900/50">
                                <User size={12} color={iconColor} />
                            </View>
                            <Text className="text-[10px] font-black text-slate-600 dark:text-slate-300">
                                {t('mobile.history.details.responsible' as any)}: {item.profile ? (item.profile.full_name || `${item.profile.first_name} ${item.profile.last_name}`) : t('mobile.history.details.physio_staff')}
                            </Text>
                        </View>
                        {!isSessionExpanded && (
                            <Text className="text-[9px] text-center text-slate-300 font-bold mt-2 uppercase tracking-tighter">{t('mobile.history.details.hint')}</Text>
                        )}
                    </TouchableOpacity>
                );
            case 'rpe':
            case 'carga_interna':
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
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
                            <View className="flex-1 items-end ml-2">
                                <Text className="text-[9px] font-black text-slate-400 uppercase tracking-tighter text-right" numberOfLines={2}>
                                    {t('mobile.history.details.perceived_effort')}
                                </Text>
                            </View>
                        </View>
                    </View>
                );
            case 'valoraciones':
            case 'valoración':
                const isJump = item._source === 'jump';
                const isField = item._source === 'field';
                const isPerf = item._source === 'perf';
                const isMobility = item._source === 'mobility';
                const isVald = item._source === 'vald';
                const isSprint = item._source === 'sprint';
                const isClassic = item._source === 'strength_classic';

                const typeLabel = isJump ? t('mobile.history.details.jump_short') : isField ? t('mobile.history.details.field_short') : isPerf ? t('mobile.history.details.perf_short') : isMobility ? t('mobile.history.details.mob_short') : isVald ? t('mobile.history.details.vald_short') : isSprint ? t('mobile.history.details.biomech_short') : t('mobile.history.details.strength_short');
                return (
                    <View key={index} className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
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
                                    {(item.left_value || item.l_max_rom) && (item.right_value || item.r_max_rom) &&
                                        !(item.test_type?.includes('Jump') || item.test_type?.includes('Salto') || item.test_type?.includes('CMJ')) ? (
                                        <View>
                                            <Text className="text-lg font-black text-pink-600">
                                                L: {formatValue(item.left_value || item.l_max_rom)}
                                            </Text>
                                            <Text className="text-lg font-black text-pink-600">
                                                R: {formatValue(item.right_value || item.r_max_rom)}
                                            </Text>
                                            <Text className="text-[10px] font-bold text-slate-400 text-right mt-1">
                                                {item.test_type?.includes('ROM') ? '°' : 'N'}
                                            </Text>
                                        </View>
                                    ) : (
                                        <Text className="text-xl font-black text-pink-600">
                                            {formatValue(item.value_bilateral || item.max_value || item.neutral_value || item.left_value || item.right_value)}
                                            <Text className="text-sm text-slate-400 font-bold ml-1">
                                                {item.test_type?.includes('ROM') ? '°' :
                                                    (item.test_type?.includes('Jump') || item.test_type?.includes('Salto') || item.test_type?.includes('CMJ') ? ' cm' : ' N')}
                                            </Text>
                                        </Text>
                                    )}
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
            case 'composicion':
            case 'composición':
                const isExpanded = expandedItem === index;
                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => setExpandedItem(isExpanded ? null : index)}
                        activeOpacity={0.9}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800"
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
                                <View className="bg-white border border-slate-200 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase">{t('mobile.history.details.weight')}</Text>
                                    <Text className="text-xs font-black text-slate-700 dark:text-slate-300">{formatValue(item.weight)} kg</Text>
                                </View>
                                <View className="bg-white border border-slate-200 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase">Carter %</Text>
                                    <Text className="text-xs font-black text-pink-500">{item.carter_fat_percent ? `${formatValue(item.carter_fat_percent)}%` : '-'}</Text>
                                </View>
                                <View className="bg-white border border-slate-200 p-2 rounded-xl flex-1 items-center dark:bg-slate-900 dark:border-slate-800">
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
                const isCargaExpanded = expandedItem === index;
                // Force GK view if any GK-specific data is present, even if player position is missing
                const hasGkData = (item.dive_count && Number(item.dive_count) > 0) || 
                                 (item.dive_load_total && Number(item.dive_load_total) > 0) ||
                                 (item.total_jumps && Number(item.total_jumps) > 0) ||
                                 item._is_gk_data;
                const isGk = isPlayerGk || hasGkData;
                
                if (index === 0) {
                    console.log('[HistoryDetail] Row 0 - isGk:', isGk, 'dataSignals:', { 
                        playerGk: isPlayerGk, 
                        dataGk: hasGkData,
                        diveCount: item.dive_count,
                        load: item.dive_load_total 
                    });
                }







                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => setExpandedItem(isCargaExpanded ? null : index)}
                        activeOpacity={0.9}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <TrendingUp size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{isGk ? t('mobile.history.details.gk_metrics') : t('mobile.history.details.catapult_core')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">
                                {new Date(item.date || item.created_at).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' })}
                            </Text>
                        </View>

                        {/* Summary Metrics */}
                        <View className="flex-row flex-wrap gap-2 mb-2">
                            {isGk ? (
                                [
                                    { l: t('mobile.history.details.dive_count') || 'Dives', v: item.dive_count ?? '-', c: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400' },
                                    { l: t('mobile.history.details.dive_load') || 'Dive Load', v: Math.round(Number(item.dive_load_total || (Number(item.dive_load_left || 0) + Number(item.dive_load_right || 0) + Number(item.dive_load_center || 0)))), c: 'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400' },
                                    { l: t('mobile.history.details.total_jumps') || 'Jumps', v: item.total_jumps ?? '-', c: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400' },
                                    { l: t('mobile.history.details.player_load') || 'P. Load', v: item.player_load !== undefined ? formatValue(item.player_load) : '-', c: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' }

                                ].map((m, i) => (
                                    <View key={i} className={`px-3 py-2 rounded-xl flex-1 min-w-[45%] ${m.c.split(' ').filter(x => x.includes('bg')).join(' ')}`}>
                                        <Text className={`text-[8px] font-black uppercase mb-0.5 ${m.c.split(' ').filter(x => x.includes('text')).join(' ')}`}>{m.l}</Text>
                                        <Text className="text-sm font-black text-slate-900 dark:text-white">{m.v}</Text>
                                    </View>
                                ))
                            ) : (
                                [
                                    { l: t('mobile.history.details.dist'), v: item.total_distance ? `${formatValue(item.total_distance)} m` : '-', c: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400' },
                                    { l: t('mobile.history.details.vmax'), v: item.max_speed ? `${formatValue(item.max_speed)} km/h` : '-', c: 'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400' },
                                    { l: t('mobile.history.details.player_load'), v: item.player_load ? formatValue(item.player_load) : '-', c: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400' },
                                    { l: t('mobile.history.details.dist_min'), v: item.total_distance_min ? `${formatValue(item.total_distance_min)} m/min` : '-', c: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' }
                                ].map((m, i) => (
                                    <View key={i} className={`px-3 py-2 rounded-xl flex-1 min-w-[45%] ${m.c.split(' ').filter(x => x.includes('bg')).join(' ')}`}>
                                        <Text className={`text-[8px] font-black uppercase mb-0.5 ${m.c.split(' ').filter(x => x.includes('text')).join(' ')}`}>{m.l}</Text>
                                        <Text className="text-sm font-black text-slate-900 dark:text-white">{m.v}</Text>
                                    </View>
                                ))
                            )}
                        </View>

                        {isCargaExpanded && (
                            <View className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 animate-fade-in">
                                {isGk ? (
                                    <>
                                        {/* GK Dives Section */}
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-widest">{t('mobile.history.details.dives')}</Text>
                                        <View className="flex-row flex-wrap gap-2 mb-4">
                                            {[
                                                { l: t('mobile.history.details.dive_left'), v: item.dive_left_count ?? '-' },
                                                { l: t('mobile.history.details.dive_center'), v: item.dive_center_count ?? '-' },
                                                { l: t('mobile.history.details.dive_right'), v: item.dive_right_count ?? '-' },
                                                { l: t('mobile.history.details.dive_count'), v: item.dive_count ?? '-' }
                                            ].map((m, i) => (

                                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl flex-1 min-w-[22%] dark:bg-slate-800/50">
                                                    <Text className="text-[7px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                                    <Text className="text-[11px] font-black text-slate-700 dark:text-slate-300">{m.v}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        {/* GK Dive Load Section */}
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-widest">{t('mobile.history.details.dive_load')}</Text>
                                        <View className="flex-row flex-wrap gap-2 mb-4">
                                            {[
                                                { l: t('mobile.history.details.dive_load_left'), v: formatValue(item.dive_load_left) },
                                                { l: t('mobile.history.details.dive_load_center'), v: formatValue(item.dive_load_center) },
                                                { l: t('mobile.history.details.dive_load_right'), v: formatValue(item.dive_load_right) },
                                                { l: t('mobile.history.details.impact_dive_load_left_high'), v: formatValue(item.impact_dive_load_left_high) },
                                                { l: t('mobile.history.details.impact_dive_load_right_high'), v: formatValue(item.impact_dive_load_right_high) },
                                                { l: t('mobile.history.details.dive_load_min'), v: formatValue(item.dive_load_min) }
                                            ].map((m, i) => (
                                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl flex-1 min-w-[30%] dark:bg-slate-800/50">
                                                    <Text className="text-[7px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                                    <Text className="text-[11px] font-black text-slate-700 dark:text-slate-300">{m.v}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        {/* GK Jumps & Others */}
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-widest">{t('mobile.history.details.jumps_others')}</Text>
                                        <View className="flex-row flex-wrap gap-2 mb-4">
                                            {[
                                                { l: t('mobile.history.details.total_jumps'), v: item.total_jumps ?? '-' },
                                                { l: t('mobile.history.details.ima_jump_count_high'), v: item.ima_jump_count_high ?? '-' },
                                                { l: t('mobile.history.details.avg_time_to_feet'), v: item.avg_time_to_feet ? `${formatValue(item.avg_time_to_feet)}s` : '-' },
                                                { l: t('mobile.history.details.accel_decel_efforts'), v: item.accel_decel_efforts ?? '-' }
                                            ].map((m, i) => (

                                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl flex-1 min-w-[45%] dark:bg-slate-800/50">
                                                    <Text className="text-[7px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                                    <Text className="text-[11px] font-black text-slate-700 dark:text-slate-300">{m.v}</Text>
                                                </View>
                                            ))}
                                        </View>
                                    </>
                                ) : (
                                    <>
                                        {/* HSR Section */}
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-widest">High Speed Running (HSR)</Text>
                                        <View className="flex-row flex-wrap gap-2 mb-4">
                                            {[
                                                { l: 'TOTAL', v: item.hsr_total || item.hsr_distance ? `${formatValue(item.hsr_total || item.hsr_distance)} m` : '-' },
                                                { l: '21-24 km/h', v: item.hsr_21_24 ? `${formatValue(item.hsr_21_24)} m` : '-' },
                                                { l: '24-28 km/h', v: item.hsr_24_28 ? `${formatValue(item.hsr_24_28)} m` : '-' },
                                                { l: '+28 km/h', v: item.hsr_plus_28 ? `${formatValue(item.hsr_plus_28)} m` : '-' },
                                                { l: t('mobile.history.details.efforts'), v: item.hsr_efforts || '-' }
                                            ].map((m, i) => (
                                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl flex-1 min-w-[30%] dark:bg-slate-800/50">
                                                    <Text className="text-[7px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                                    <Text className="text-[11px] font-black text-slate-700 dark:text-slate-300">{m.v}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        {/* Neuromuscular Section */}
                                        <Text className="text-[9px] font-black text-slate-400 uppercase mb-3 tracking-widest">Neuromuscular</Text>
                                        <View className="flex-row flex-wrap gap-2 mb-4">
                                            {[
                                                { l: 'HMLD', v: item.hmld ? `${formatValue(item.hmld)} m` : '-' },
                                                { l: t('mobile.history.details.acc'), v: item.accelerations || '-' },
                                                { l: t('mobile.history.details.dec'), v: item.decelerations || '-' }
                                            ].map((m, i) => (
                                                <View key={i} className="bg-slate-50 px-3 py-2 rounded-xl flex-1 min-w-[30%] dark:bg-slate-800/50">
                                                    <Text className="text-[7px] font-black text-slate-400 mb-0.5">{m.l}</Text>
                                                    <Text className="text-[11px] font-black text-slate-700 dark:text-slate-300">{m.v}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        {/* Health Section */}
                                        <View className="flex-row justify-between items-center bg-red-50 p-3 rounded-2xl dark:bg-red-900/20">
                                            <Text className="text-[9px] font-black text-red-600 uppercase">{t('mobile.history.details.imbalance')}</Text>
                                            <Text className="text-sm font-black text-red-700 dark:text-red-400">{item.running_imbalance ? `${formatValue(item.running_imbalance)}%` : '0%'}</Text>
                                        </View>
                                    </>
                                )}
                            </View>
                        )}

                        {!isCargaExpanded && (
                            <Text className="text-[9px] text-center text-slate-300 font-bold mt-2 uppercase tracking-tighter">{t('mobile.history.details.hint')}</Text>
                        )}
                    </TouchableOpacity>
                );
            case 'nutricion':
            case 'nutrición':
                const isFilled = item.is_filled;
                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => fetchMenuOptions(item)}
                        activeOpacity={0.8}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Apple size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.nutricion')}</Text>
                            </View>
                            <View className="bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-100 dark:border-slate-700">
                                <Text className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{new Date(item.week_start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}</Text>
                            </View>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-1">
                            {item.title || `${t('mobile.history.nutricion')} - ${new Date(item.week_start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}`}
                        </Text>
                        <View className="flex-row items-center justify-between mt-2">
                            <View className="flex-row items-center gap-2">
                                <View className={`${isFilled ? 'bg-emerald-50 dark:bg-emerald-900/30' : 'bg-red-50 dark:bg-red-900/30'} px-3 py-1 rounded-lg`}>
                                    <Text className={`text-[10px] font-black ${isFilled ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'} uppercase`}>
                                        {isFilled ? t('mobile.history.details.filled') : t('mobile.history.details.pending')}
                                    </Text>
                                </View>
                                {!isFilled && (
                                    <Text className="text-[10px] text-slate-500 font-bold italic">{t('mobile.history.details.hint')}</Text>
                                )}
                            </View>
                        </View>
                    </TouchableOpacity>
                );
            case 'suplementacion':
            case 'suplementación':
                const isSupExpanded = expandedItem === index;
                const groupedByTiming = {
                    pre: item.items?.filter((i: any) => i.timing === 'pre' || i.timing?.toLowerCase() === 'pre') || [],
                    during: item.items?.filter((i: any) => i.timing === 'during' || i.timing?.toLowerCase() === 'during') || [],
                    post: item.items?.filter((i: any) => i.timing === 'post' || i.timing?.toLowerCase() === 'post') || [],
                    morning: item.items?.filter((i: any) => i.timing === 'morning' || i.timing?.toLowerCase() === 'morning') || [],
                    afternoon: item.items?.filter((i: any) => i.timing === 'afternoon' || i.timing?.toLowerCase() === 'afternoon' || i.timing?.toLowerCase() === 'evening') || [],
                    night: item.items?.filter((i: any) => i.timing === 'night' || i.timing?.toLowerCase() === 'night') || [],
                    other: item.items?.filter((i: any) => !['pre', 'during', 'post', 'morning', 'afternoon', 'evening', 'night'].includes(i.timing?.toLowerCase())) || []
                };

                const daysMap = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
                const scheduledDays = item.days_of_week && Array.isArray(item.days_of_week)
                    ? item.days_of_week.sort((a: any, b: any) => a - b).map((d: any) => daysMap[d]).join(' ')
                    : '-';

                return (
                    <TouchableOpacity
                        key={index}
                        onPress={() => setExpandedItem(isSupExpanded ? null : index)}
                        activeOpacity={0.9}
                        className="bg-white p-5 rounded-[32px] mb-4 border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800"
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center gap-2">
                                <Pill size={16} color={iconColor} />
                                <Text className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{t('mobile.history.suplementacion')}</Text>
                            </View>
                            <Text className="text-xs font-bold text-slate-400">
                                {new Date(item.start_date).toLocaleDateString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')))}
                            </Text>
                        </View>
                        <Text className="text-lg font-black text-slate-900 dark:text-white mb-1">
                            {item.name || (item.supplement_names && Array.isArray(item.supplement_names) && item.supplement_names.join(', ')) || t('mobile.history.details.prescription')}
                        </Text>

                        <View className="flex-row gap-2 mt-2">
                            <View className="bg-slate-50 px-3 py-1.5 rounded-xl dark:bg-slate-800/50 flex-1">
                                <Text className="text-[7px] font-black text-slate-400 uppercase mb-0.5">{t('mobile.history.details.days')}</Text>
                                <Text className="text-[10px] font-black text-slate-900 dark:text-white">{scheduledDays}</Text>
                            </View>
                            {item.end_date && (
                                <View className="bg-slate-50 px-3 py-1.5 rounded-xl dark:bg-slate-800/50 flex-1">
                                    <Text className="text-[7px] font-black text-slate-400 uppercase mb-0.5">{t('mobile.history.details.duration')}</Text>
                                    <Text className="text-[10px] font-black text-slate-900 dark:text-white">
                                        {new Date(item.end_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {isSupExpanded && (
                            <View className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 animate-fade-in">
                                {item.items && item.items.length > 0 ? (
                                    (['pre', 'during', 'post', 'morning', 'afternoon', 'night', 'other'] as const).map(timing => {
                                        const timingItems = (groupedByTiming as any)[timing];
                                        if (!timingItems || timingItems.length === 0) return null;

                                        let label = t(`mobile.history.details.${timing}` as any);
                                        if (timing === 'morning') label = 'Mañana';
                                        if (timing === 'afternoon') label = 'Tarde';
                                        if (timing === 'night') label = 'Noche';
                                        if (timing === 'other') label = 'Otros';

                                        const timingStyles = {
                                            pre: { bg: 'bg-emerald-500', text: 'text-white', sub: 'text-emerald-100', dosageBg: 'bg-white/20', dosageText: 'text-white' },
                                            during: { bg: 'bg-white border border-slate-200', text: 'text-slate-800', sub: 'text-slate-500', dosageBg: 'bg-slate-100', dosageText: 'text-slate-700' },
                                            post: { bg: 'bg-red-500', text: 'text-white', sub: 'text-red-100', dosageBg: 'bg-white/20', dosageText: 'text-white' }
                                        }[timing as 'pre' | 'during' | 'post'] || { bg: 'bg-slate-50', text: 'text-slate-800', sub: 'text-slate-500', dosageBg: 'bg-white', dosageText: 'text-blue-600' };

                                        return (
                                            <View key={timing} className="mb-3">
                                                <Text className="text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">{label}</Text>
                                                <View className="gap-2">
                                                    {timingItems.map((sup: any, i: number) => (
                                                        <View key={i} className={`${timingStyles.bg} p-3 rounded-2xl flex-row justify-between items-center ${timing === 'during' ? 'shadow-sm' : ''} dark:bg-slate-800/50`}>
                                                            <View className="flex-1 mr-2">
                                                                <Text className={`text-xs font-black ${timingStyles.text} dark:text-slate-200`}>{sup.supplement_name}</Text>
                                                                <Text className={`text-[8px] font-bold ${timingStyles.sub} uppercase`}>{sup.type}</Text>
                                                            </View>
                                                            <View className={`${timingStyles.dosageBg} px-2 py-1 rounded-lg dark:bg-slate-900`}>
                                                                <Text className={`text-[10px] font-black ${timingStyles.dosageText} dark:text-blue-400`}>{sup.dosage}</Text>
                                                            </View>
                                                        </View>
                                                    ))}
                                                </View>
                                            </View>
                                        );
                                    })
                                ) : (
                                    /* Backward compatibility for old columns or instructions-only guidelines */
                                    <View className="mb-3">
                                        {(item.timing || item.dosage || item.type) && (
                                            <View className="flex-row flex-wrap gap-2 mb-3">
                                                {item.timing && (
                                                    <View className="bg-slate-50 px-2 py-1 rounded-lg dark:bg-slate-800/50">
                                                        <Text className="text-[8px] font-black text-slate-400 uppercase">{t('mobile.history.details.timing' as any) || 'Timing'}</Text>
                                                        <Text className="text-[10px] font-black text-slate-700 dark:text-slate-300 capitalize">{item.timing}</Text>
                                                    </View>
                                                )}
                                                {item.dosage && (
                                                    <View className="bg-slate-50 px-2 py-1 rounded-lg dark:bg-slate-800/50">
                                                        <Text className="text-[8px] font-black text-slate-400 uppercase">{t('mobile.history.details.dosage')}</Text>
                                                        <Text className="text-[10px] font-black text-slate-700 dark:text-slate-300">{item.dosage}</Text>
                                                    </View>
                                                )}
                                                {item.type && (
                                                    <View className="bg-slate-50 px-2 py-1 rounded-lg dark:bg-slate-800/50">
                                                        <Text className="text-[8px] font-black text-slate-400 uppercase">TIPO</Text>
                                                        <Text className="text-[10px] font-black text-slate-700 dark:text-slate-300 capitalize">{item.type}</Text>
                                                    </View>
                                                )}
                                            </View>
                                        )}
                                        {item.instructions && (
                                            <Text className="text-xs text-slate-600 dark:text-slate-400">{item.instructions}</Text>
                                        )}
                                    </View>
                                )}

                                {item.notes && (
                                    <View className="mt-2 p-3 bg-blue-50/30 rounded-2xl border border-blue-50 dark:bg-blue-900/10 dark:border-blue-900/20">
                                        <Text className="text-[10px] text-slate-600 dark:text-slate-400 italic">"{item.notes}"</Text>
                                    </View>
                                )}
                            </View>
                        )}

                        {!isSupExpanded && (
                            <Text className="text-[9px] text-center text-slate-300 font-bold mt-3 uppercase tracking-tighter">{t('mobile.history.details.hint')}</Text>
                        )}
                    </TouchableOpacity>
                );
            default:
                return (
                    <View key={index} className="bg-white p-4 rounded-2xl mb-3 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 shadow-sm">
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
            <View className="bg-white absolute top-0 left-0 right-0 z-10 pb-4 border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800">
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
                    <View className="p-5 border-b border-slate-200 dark:border-slate-800 flex-row justify-between items-center bg-white dark:bg-slate-900">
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
                                        <View className="flex-row items-center mb-6">
                                            <View className="bg-slate-900 dark:bg-blue-600 px-5 py-2.5 rounded-2xl shadow-lg shadow-slate-200 dark:shadow-none">
                                                <Text className="text-base font-black text-white capitalize">
                                                    {dayName} <Text className="text-slate-400 dark:text-blue-100 font-bold">{dayDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
                                                </Text>
                                            </View>
                                        </View>

                                        {(['lunch', 'dinner'] as const).map(meal => {
                                            const mealData = dayOptions.find(o => o.meal_type === meal);
                                            if (!mealData || !mealData.options || mealData.options.length === 0) return null;

                                            return (
                                                <View key={meal} className="mb-6">
                                                    <View className="flex-row items-center bg-blue-50 dark:bg-blue-900/20 self-start px-3 py-1.5 rounded-xl gap-2 mb-3 ml-1 border border-blue-100 dark:border-blue-800">
                                                        <Clock size={12} color="#3B82F6" />
                                                        <Text className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest">{meal === 'lunch' ? 'Almuerzo' : 'Cena'}</Text>
                                                    </View>
                                                    <View className="gap-2">
                                                        {mealData.options.map((opt: any) => {
                                                            const isSelected = playerSelections[`${dateStr}_${meal}`] === opt.id;
                                                            return (
                                                                <TouchableOpacity
                                                                    key={opt.id}
                                                                    onPress={() => handleSelectOption(dateStr, meal, opt.id)}
                                                                    className={`p-4 rounded-2xl border ${isSelected ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800' : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800'}`}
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

                    <View className="p-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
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
