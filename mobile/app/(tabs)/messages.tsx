import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Platform, Dimensions, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useAuth } from '../../context/auth';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../context/i18n';
import {
    Activity as ActivityIcon,
    Stethoscope,
    Dumbbell,
    TrendingUp,
    Zap,
    ClipboardCheck,
    Scale,
    TrendingDown,
    ChevronRight,
    Utensils,
    Pill
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

export default function HistorialScreen() {
    const { t, language } = useI18n();
    const { colorScheme } = useColorScheme();
    const { user, player } = useAuth();
    const isPlayerGk = React.useMemo(() => {
        const pos = player?.position?.toLowerCase() || '';
        const number = Number(player?.number);
        return pos.includes('port') || 
               pos.includes('goalkeeper') || 
               pos.includes('arquero') || 
               pos.includes('gk') ||
               number === 1 || number === 13 || number === 25;
    }, [player]);

    console.log('[HistorySummary] isGk:', isPlayerGk, 'Player:', player?.name, 'Pos:', player?.position, 'Num:', player?.number);


    const isDark = colorScheme === 'dark';
    const [loading, setLoading] = useState(true);
    const [summaryData, setSummaryData] = useState({
        nutricion: { total: 0, last: '-', status: '-' },
        lesiones: { total: 0, current: t('mobile.history.no_injuries'), status: '-' },
        tratamientos: { total_mes: 0, last: t('mobile.history.no_treatments'), frequent: '-' },
        sesiones: { total_mes: 0, prevencion: 0, campo: 0 },
        carga_interna: { avg_rpe: '0.0', trend: 'stable', variation: '0' },
        carga_externa: { distancia: `0.0${t('mobile.history.units.kmh').replace('/h', '')}`, hsr: `0.0${t('mobile.history.units.m')}`, sprints: 0, velocidad_max: `0.0 ${t('mobile.history.units.kmh')}`, trend: 'stable' },
        valoraciones: { latest_name: '-', latest_value: '-', status: '-' },
        composicion: { grasa_pct: '-', pliegues: '-', evolucion: '-', trend: 'stable' },
        suplementacion: { last: '-', status: '-' }
    });

    useEffect(() => {
        if (user && player) {
            fetchSummaryData();
        }
    }, [user, player, language]); // Refetch on language change to update units/labels

    const fetchSummaryData = async () => {
        if (!player) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const now = new Date();
            const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
            const today = now.toISOString().split('T')[0];

            const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

            // Consultas concurrentes para optimizar carga
            const [
                { data: injuries },
                { data: treatments },
                { data: calendarEvents },
                { data: rpeLogs },
                { data: externalLoad },
                { data: bodyComp },
                { data: lastJump },
                { data: lastStrengthDynamic },
                { data: lastStrengthClassic },
                { data: lastField },
                { data: lastMobility },
                { data: lastVald },
                { data: lastSprint },
                { data: lastAlert },
                { data: lastMenu },
                { data: lastSupplement }
            ] = await Promise.all([
                supabase.from('injuries').select('*').eq('player_id', player.id).is('deleted_at', null).order('created_at', { ascending: false }),
                supabase.from('treatments').select('*').eq('player_id', player.id).gte('treatment_date', firstDayOfMonth).is('deleted_at', null).order('treatment_date', { ascending: false }),
                supabase.from('calendar_events').select('session_id, event_type').eq('player_id', player.id).gte('event_date', firstDayOfMonth).is('deleted_at', null).not('session_id', 'is', null),
                supabase.from('rpe_logs').select('rpe_value').eq('player_id', player.id).gte('created_at', thirtyDaysAgo).order('created_at', { ascending: false }),
                supabase.from('external_load').select('*, dive_count, total_jumps, dive_load_total, dive_load_left, dive_load_right, dive_load_center').eq('player_id', player.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('body_composition').select('*').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('jump_tests').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('performance_test_results').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('strength_assessments').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('field_tests').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('mobility_assessments').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('vald_tests').select('*, test_date').eq('player_id', player.id).order('test_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('sprint_kinematics').select('*, assessment_date').eq('player_id', player.id).order('assessment_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('assessment_alerts').select('severity').eq('player_id', player.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('weekly_menus').select('title, week_start_date').eq('organization_id', player.organization_id).eq('status', 'sent').order('week_start_date', { ascending: false }).limit(1).maybeSingle(),
                supabase.from('nutrition_supplements').select('name, start_date, supplement_names').eq('player_id', player.id).order('start_date', { ascending: false }).limit(1).maybeSingle()
            ]);

            const activeInjury = injuries?.find(i => i.status === 'active' || i.status === 'recovering');
            const lastTreatment = treatments?.[0];
            const prevencionCount = calendarEvents?.filter(e => e.event_type === 'prevention').length || 0;
            const campoCount = calendarEvents?.filter(e => e.event_type === 'team_training').length || 0;
            const readaptacionCount = calendarEvents?.filter(e => e.event_type === 'readaptation').length || 0;

            const avgRpe = rpeLogs && rpeLogs.length > 0
                ? (rpeLogs.reduce((sum, log) => sum + log.rpe_value, 0) / rpeLogs.length).toFixed(1)
                : 0;

            // Determinar cuál es la última REAL de todas las tablas posibles
            const tests = [
                { data: lastJump, type: 'Salto', date: lastJump?.assessment_date },
                { data: lastStrengthDynamic, type: 'Fuerza', date: lastStrengthDynamic?.assessment_date },
                { data: lastStrengthClassic, type: 'Fuerza Clas.', date: lastStrengthClassic?.assessment_date },
                { data: lastField, type: 'Campo', date: lastField?.assessment_date },
                { data: lastMobility, type: 'Movilidad', date: lastMobility?.assessment_date },
                { data: lastVald, type: 'VALD', date: lastVald?.test_date },
                { data: lastSprint, type: 'Biomecánica', date: lastSprint?.assessment_date }
            ].filter(t => t.data);

            tests.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            const latestTest = tests[0];

            // ...
            // ... (isGk is already defined at component scope)




            // Combined detection for the summary
            const isGk = isPlayerGk || (externalLoad && (
                (Number(externalLoad.dive_count) > 0) || 
                (Number(externalLoad.total_jumps) > 0) || 
                (Number(externalLoad.dive_load_total) > 0)
            ));

            console.log('[HistorySummary] Final decision - isGk:', isGk, 'dataSignal:', !!externalLoad, 'posSignal:', isPlayerGk);

            setSummaryData({
                nutricion: {
                    total: 0,
                    last: lastMenu?.title || (lastMenu?.week_start_date ? `Semana ${lastMenu.week_start_date}` : t('mobile.history.no_data') || 'Sin menús'),
                    status: lastMenu ? (t('mobile.history.statuses.active') || 'Activo') : '-'
                },
                lesiones: {
                    total: injuries?.length || 0,
                    current: activeInjury?.diagnosis || t('mobile.history.no_injuries'),
                    status: activeInjury?.status || '-'
                },
                tratamientos: {
                    total_mes: treatments?.length || 0,
                    last: lastTreatment?.description || t('mobile.history.no_treatments'),
                    frequent: '-'
                },
                sesiones: {
                    total_mes: readaptacionCount,
                    prevencion: prevencionCount,
                    campo: campoCount
                },
                carga_interna: {
                    avg_rpe: Number(avgRpe).toFixed(1),
                    trend: 'stable',
                    variation: '0'
                },
                carga_externa: isGk ? {
                    distancia: `${externalLoad?.dive_count || 0}`,
                    hsr: `${Math.round(Number(externalLoad?.dive_load_left || 0) + Number(externalLoad?.dive_load_right || 0) + Number(externalLoad?.dive_load_center || 0))}`,
                    sprints: externalLoad?.total_jumps || 0,
                    velocidad_max: `${Number(externalLoad?.player_load || 0).toFixed(1)} PL`,
                    trend: 'stable'
                } : {
                    distancia: externalLoad?.total_distance ? `${(Number(externalLoad.total_distance) / 1000).toFixed(1)}${t('mobile.history.units.kmh').replace('/h', '')}` : `0.0${t('mobile.history.units.kmh').replace('/h', '')}`,
                    hsr: externalLoad?.hsr_distance ? `${Number(externalLoad.hsr_distance).toFixed(1)}${t('mobile.history.units.m')}` : `0.0${t('mobile.history.units.m')}`,
                    sprints: externalLoad?.sprint_count || 0,
                    velocidad_max: externalLoad?.max_speed ? `${Number(externalLoad.max_speed).toFixed(1)} ${t('mobile.history.units.kmh')}` : `0.0 ${t('mobile.history.units.kmh')}`,
                    trend: 'stable'
                },
                valoraciones: {
                    latest_name: latestTest ? (
                        latestTest.type === 'Fuerza' ? (latestTest.data.test_type_name || t('mobile.history.details.strength')) :
                            latestTest.type === 'Salto' ? t('mobile.history.details.cmj') :
                                latestTest.type === 'Movilidad' ? t('mobile.history.details.mobility') :
                                    latestTest.type === 'VALD' ? `${latestTest.data.device} - ${latestTest.data.test_type}` :
                                        latestTest.type === 'Fuerza Clas.' ? (latestTest.data.test_name || t('mobile.history.details.classic_strength')) :
                                            latestTest.type === 'Biomecánica' ? t('mobile.history.details.biomechanics') :
                                                t('mobile.history.details.field_test')
                    ) : t('mobile.history.no_data'),
                    latest_value: latestTest
                        ? (latestTest.type === 'Fuerza'
                            ? (latestTest.data.value_bilateral !== null && latestTest.data.value_bilateral !== undefined
                                ? `${Number(latestTest.data.value_bilateral).toFixed(1)}${latestTest.data.category === 'isometric' ? t('mobile.history.units.n') : t('mobile.history.units.kg')}`
                                : (latestTest.data.value_left !== null && latestTest.data.value_right !== null
                                    ? `${((Number(latestTest.data.value_left) + Number(latestTest.data.value_right)) / 2).toFixed(1)}${latestTest.data.category === 'isometric' ? t('mobile.history.units.n') : t('mobile.history.units.kg')}`
                                    : `${Number(latestTest.data.value_left ?? latestTest.data.value_right ?? 0).toFixed(1)}${latestTest.data.category === 'isometric' ? t('mobile.history.units.n') : t('mobile.history.units.kg')}`))
                            : latestTest.type === 'Salto'
                                ? `${Number(latestTest.data.cmj_height ?? 0).toFixed(1)}${t('mobile.history.units.cm')}`
                                : latestTest.type === 'Movilidad'
                                    ? (latestTest.data.ankle_dorsiflexion_left ? `${Number(latestTest.data.ankle_dorsiflexion_left).toFixed(1)}${t('mobile.history.units.deg')}` : t('mobile.history.details.completed'))
                                    : latestTest.type === 'VALD'
                                        ? (latestTest.data.left_value ? `${Number(latestTest.data.left_value).toFixed(1)}` : t('mobile.history.details.classic_strength')) // Or synced?
                                        : (latestTest.data.sprint_30m !== null && latestTest.data.sprint_30m !== undefined
                                            ? `${Number(latestTest.data.sprint_30m).toFixed(1)}s`
                                            : (latestTest.data.ift_30_15_speed !== null && latestTest.data.ift_30_15_speed !== undefined
                                                ? `${Number(latestTest.data.ift_30_15_speed).toFixed(1)}${t('mobile.history.units.kmh')}`
                                                : '-')))
                        : '-',
                    status: lastAlert?.severity === 'high' ? t('mobile.history.alert_status') : t('mobile.history.optimal')
                },
                composicion: {
                    grasa_pct: bodyComp?.faulkner_fat_percent ? `${Number(bodyComp.faulkner_fat_percent).toFixed(1)}%` : (bodyComp?.body_fat_percentage ? `${Number(bodyComp.body_fat_percentage).toFixed(1)}%` : '-'),
                    pliegues: bodyComp?.skinfold_sum ? `${Number(bodyComp.skinfold_sum).toFixed(1)}mm` : '-',
                    evolucion: bodyComp?.weight ? `${Number(bodyComp.weight).toFixed(1)}kg` : '-',
                    trend: 'stable'
                },
                suplementacion: {
                    last: lastSupplement?.name || (lastSupplement?.supplement_names && lastSupplement.supplement_names[0]) || t('mobile.history.no_data'),
                    status: lastSupplement ? (t('mobile.history.statuses.active') || 'Activa') : '-'
                }
            });
        } catch (e) {
            console.error('Error fetching summary data:', e);
        } finally {
            setLoading(false);
        }
    };

    const navigateToDetail = (type: string) => {
        router.push({
            pathname: `/history/${type}`,
            params: { from: 'messages' }
        });
    };

    const [refreshing, setRefreshing] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString(t('common.locale' as any) === 'en' ? 'en-US' : 'es-ES', { hour: '2-digit', minute: '2-digit' }));

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchSummaryData();
        setLastUpdate(new Date().toLocaleTimeString(language === 'en' ? 'en-US' : (language === 'fr' ? 'fr-FR' : (language === 'ru' ? 'ru-RU' : 'es-ES')), { hour: '2-digit', minute: '2-digit' }));
        setRefreshing(false);
    };

    return (
        <View className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="bg-white absolute top-0 left-0 right-0 z-10 pb-5 border-b border-slate-100 dark:bg-slate-900 dark:border-slate-800">
                <SafeAreaView edges={['top']}>
                    <View className="px-6 pt-2 flex-row justify-between items-center">
                        <View>
                            <Text className="text-3xl font-black text-slate-900 dark:text-white">{t('mobile.history.title')}</Text>
                            <Text className="text-sm font-bold text-slate-500 mt-1 dark:text-slate-400">{t('mobile.history.subtitle')}</Text>
                        </View>
                        <View className="w-12 h-12 bg-blue-50 rounded-2xl items-center justify-center dark:bg-blue-900/30">
                            <ActivityIcon size={24} color="#3B82F6" />
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor="#3B82F6"
                    />
                }
            >
                <View style={{ height: Platform.OS === 'ios' ? 140 : 120 }} />

                {loading && !refreshing ? (
                    <View className="py-20">
                        <ActivityIndicator size="large" color="#3B82F6" />
                    </View>
                ) : (
                    <>
                        {/* NUTRICIÓN */}
                        <SectionCard
                            title={t('mobile.history.nutricion') || 'Nutrición'}
                            icon={<Utensils size={20} color="#F97316" />}
                            color={isDark ? 'rgba(249, 115, 22, 0.15)' : '#FFF7ED'}
                            onPress={() => navigateToDetail('nutricion')}
                        >
                            <View className="flex-row items-center justify-between">
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500 uppercase">{t('mobile.history.stats.last_menu') || 'Último menú'}</Text>
                                    <Text className="text-sm font-bold text-slate-700 dark:text-slate-300">{summaryData.nutricion.last}</Text>
                                </View>
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <StatItem label={t('mobile.history.stats.status')} value={summaryData.nutricion.status} valueColor={summaryData.nutricion.status !== '-' ? '#F97316' : undefined} />
                            </View>
                        </SectionCard>

                        {/* SUPLEMENTACIÓN */}
                        <SectionCard
                            title={t('mobile.history.suplementacion') || 'Suplementación'}
                            icon={<Pill size={20} color="#3B82F6" />}
                            color={isDark ? 'rgba(59, 130, 246, 0.15)' : '#EFF6FF'}
                            onPress={() => navigateToDetail('suplementacion')}
                        >
                            <View className="flex-row items-center justify-between">
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500 uppercase">{t('mobile.history.last_prescription')}</Text>
                                    <Text className="text-sm font-bold text-slate-700 dark:text-slate-300">{summaryData.suplementacion.last}</Text>
                                </View>
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <StatItem label={t('mobile.history.stats.status')} value={summaryData.suplementacion.status} valueColor={summaryData.suplementacion.status !== '-' ? '#3B82F6' : undefined} />
                            </View>
                        </SectionCard>

                        {/* LESIONES */}
                        <SectionCard
                            title={t('mobile.history.lesiones')}
                            icon={<ActivityIcon size={20} color="#EF4444" />}
                            color={isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2'}
                            onPress={() => navigateToDetail('lesiones')}
                        >
                            <View className="flex-row items-center justify-between">
                                <StatItem label={t('mobile.history.stats.total')} value={summaryData.lesiones.total} />
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <View className="flex-[1.5]">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500">{t('mobile.history.stats.actual')}</Text>
                                    <Text className="text-sm font-bold text-slate-700 dark:text-slate-300">{summaryData.lesiones.current}</Text>
                                </View>
                            </View>
                        </SectionCard>

                        {/* TRATAMIENTOS */}
                        <SectionCard
                            title={t('mobile.history.tratamientos')}
                            icon={<Stethoscope size={20} color="#8B5CF6" />}
                            color={isDark ? 'rgba(139, 92, 246, 0.15)' : '#F5F3FF'}
                            onPress={() => navigateToDetail('tratamientos')}
                        >
                            <View className="flex-row items-center justify-between">
                                <StatItem label={t('mobile.history.stats.this_month')} value={summaryData.tratamientos.total_mes} />
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <View className="flex-[1.5]">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500">{t('mobile.history.stats.last')}</Text>
                                    <Text className="text-sm font-bold text-slate-700 dark:text-slate-300">{summaryData.tratamientos.last}</Text>
                                </View>
                            </View>
                        </SectionCard>

                        {/* SESIONES */}
                        <SectionCard
                            title={t('mobile.history.sesiones')}
                            icon={<Dumbbell size={20} color="#10B981" />}
                            color={isDark ? 'rgba(16, 185, 129, 0.15)' : '#ECFDF5'}
                            onPress={() => navigateToDetail('sesiones')}
                        >
                            <View className="flex-row justify-between">
                                <StatItem label={t('mobile.history.stats.totals')} value={summaryData.sesiones.total_mes} />
                                <StatItem label={t('mobile.history.stats.prevention')} value={summaryData.sesiones.prevencion} />
                                <StatItem label={t('mobile.history.stats.field')} value={summaryData.sesiones.campo} />
                            </View>
                        </SectionCard>

                        <View className="flex-row gap-4 mb-4">
                            {/* CARGA INTERNA */}
                            <HalfCard
                                title={t('mobile.history.carga_interna')}
                                icon={<TrendingUp size={18} color="#F59E0B" />}
                                value={summaryData.carga_interna.avg_rpe}
                                subValue={summaryData.carga_interna.variation}
                                label={t('mobile.history.stats.avg_rpe')}
                                trend={summaryData.carga_interna.trend}
                                onPress={() => navigateToDetail('rpe')}
                            />
                            {/* CARGA EXTERNA */}
                            <HalfCard
                                title={t('mobile.history.carga_externa')}
                                icon={<Zap size={18} color="#3B82F6" />}
                                value={summaryData.carga_externa.distancia}
                                subValue={summaryData.carga_externa.hsr}
                                label={isPlayerGk ? t('mobile.history.details.gk_metrics') : t('mobile.history.stats.distance')}
                                description={t('dashboard.recent_activity')}
                                onPress={() => navigateToDetail('carga_externa')}
                            />
                        </View>

                        {/* VALORACIONES */}
                        <SectionCard
                            title={t('mobile.history.valoraciones')}
                            icon={<ClipboardCheck size={20} color="#06B6D4" />}
                            color={isDark ? 'rgba(6, 182, 212, 0.15)' : '#ECFEFF'}
                            onPress={() => navigateToDetail('valoraciones')}
                        >
                            <View className="flex-row justify-between">
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500 uppercase">{t('mobile.history.stats.last_test')}</Text>
                                    <Text className="text-sm font-black text-slate-700 dark:text-slate-200" numberOfLines={1}>{summaryData.valoraciones.latest_name}</Text>
                                </View>
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500 uppercase">{t('mobile.history.stats.result')}</Text>
                                    <Text className="text-sm font-black text-cyan-600 dark:text-cyan-400">{summaryData.valoraciones.latest_value}</Text>
                                </View>
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <StatItem label={t('mobile.history.stats.status')} value={summaryData.valoraciones.status} valueColor="#10B981" />
                            </View>
                        </SectionCard>

                        {/* COMPOSICIÓN CORPORAL */}
                        <SectionCard
                            title={t('mobile.history.composicion')}
                            icon={<Scale size={20} color="#EC4899" />}
                            color={isDark ? 'rgba(236, 72, 153, 0.15)' : '#FDF2F8'}
                            onPress={() => navigateToDetail('composicion')}
                        >
                            <View className="flex-row items-center justify-between">
                                <StatItem label={t('mobile.history.stats.fat')} value={summaryData.composicion.grasa_pct} />
                                <StatItem label={t('mobile.history.stats.skinfolds')} value={summaryData.composicion.pliegues} />
                                <View className="w-[1px] h-8 bg-slate-100 mx-4 dark:bg-slate-800" />
                                <View className="flex-1">
                                    <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500">{t('mobile.history.stats.evolution')}</Text>
                                    <View className="flex-row items-center">
                                        <Text className="text-sm font-black text-pink-500">{summaryData.composicion.evolucion}</Text>
                                        <TrendingDown size={14} color="#EC4899" style={{ marginLeft: 4 }} />
                                    </View>
                                </View>
                            </View>
                        </SectionCard>

                        <View className="items-center py-5">
                            <Text className="text-[11px] font-bold text-slate-400 dark:text-slate-600">{t('mobile.history.last_update')}, {lastUpdate}</Text>
                        </View>
                    </>
                )}
            </ScrollView>
        </View>
    );
}

function SectionCard({ title, icon, color, children, onPress }: any) {
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className="bg-white rounded-[32px] p-5 mb-4 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800"
        >
            <View className="flex-row items-center mb-4">
                <View className="w-10 h-10 rounded-2xl items-center justify-center mr-3" style={{ backgroundColor: color }}>
                    {icon}
                </View>
                <Text className="text-base font-black text-slate-800 flex-1 dark:text-slate-200">{title}</Text>
                <ChevronRight size={16} color="#CBD5E1" />
            </View>
            <View className="pl-1">
                {children}
            </View>
        </TouchableOpacity>
    );
}

function StatItem({ label, value, valueColor }: { label: string, value: string | number, valueColor?: string }) {
    return (
        <View className="flex-1">
            <Text className="text-[10px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500">{label}</Text>
            <Text className="text-lg font-black text-slate-900 dark:text-white" style={valueColor ? { color: valueColor } : {}}>{value}</Text>
        </View>
    );
}

function HalfCard({ title, icon, value, subValue, label, trend, description, onPress }: any) {
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className="flex-1 bg-white rounded-[32px] p-5 border border-slate-100 shadow-sm dark:bg-slate-900 dark:border-slate-800"
        >
            <View className="flex-row items-center gap-2 mb-4">
                {icon}
                <Text className="text-xs font-black text-slate-600 flex-1 dark:text-slate-400" numberOfLines={1}>{title}</Text>
            </View>
            <View>
                <Text className="text-[9px] font-black text-slate-400 tracking-wider mb-1 dark:text-slate-500 uppercase">{label}</Text>
                <View className="flex-row items-end gap-1">
                    <Text className="text-2xl font-black text-slate-900 dark:text-white">{value}</Text>
                    {trend && (
                        trend === 'up' ? <TrendingUp size={16} color="#EF4444" /> : <TrendingDown size={16} color="#10B981" />
                    )}
                </View>
                {description ? (
                    <Text className="text-[10px] font-bold text-slate-400 mt-1 dark:text-slate-500">{description}</Text>
                ) : (
                    <Text className={`text-[11px] font-black mt-1 ${trend === 'down' ? 'text-emerald-500' : 'text-red-500'}`}>{subValue}</Text>
                )}
            </View>
        </TouchableOpacity>
    );
}
