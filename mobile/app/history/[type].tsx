import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import {
    ChevronLeft,
    Activity,
    Stethoscope,
    Dumbbell,
    TrendingUp,
    Zap,
    ClipboardCheck,
    Scale,
    Calendar,
    Clock,
    User
} from 'lucide-react-native';

export default function HistoryDetailScreen() {
    const { type, from } = useLocalSearchParams();
    const router = useRouter();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [data, setData] = useState<any[]>([]);
    const [playerId, setPlayerId] = useState<string | null>(null);

    const getTitle = () => {
        switch (type) {
            case 'lesiones': return 'Historial de Lesiones';
            case 'tratamientos': return 'Historial de Tratamientos';
            case 'sesiones': return 'Sesiones de Readaptación';
            case 'rpe': return 'Carga Interna (RPE)';
            case 'carga_externa': return 'Carga Externa';
            case 'valoraciones': return 'Valoraciones Físicas';
            case 'camposicion': return 'Composición Corporal';
            default: return 'Detalle de Historial';
        }
    };

    const getIcon = () => {
        const size = 24;
        const color = "#0033CC";
        switch (type) {
            case 'lesiones': return <Activity size={size} color={color} />;
            case 'tratamientos': return <Stethoscope size={size} color={color} />;
            case 'sesiones': return <Dumbbell size={size} color={color} />;
            case 'rpe': return <TrendingUp size={size} color={color} />;
            case 'carga_externa': return <Zap size={size} color={color} />;
            case 'valoraciones': return <ClipboardCheck size={size} color={color} />;
            case 'camposicion': return <Scale size={size} color={color} />;
            default: return <Activity size={size} color={color} />;
        }
    };

    const fetchData = async () => {
        if (!user) return;
        try {
            setLoading(true);

            // 1. Get player ID
            let pId = playerId;
            if (!pId) {
                const { data: player } = await supabase
                    .from('players')
                    .select('id')
                    .or(`user_id.eq.${user.id},id.eq.${user.id}`)
                    .is('deleted_at', null)
                    .maybeSingle();

                if (!player) return;
                pId = player.id;
                setPlayerId(pId);
            }

            // 2. Fetch data based on type
            let query: any;
            switch (type) {
                case 'lesiones':
                    query = supabase.from('injuries').select('*').eq('player_id', pId).order('created_at', { ascending: false });
                    break;
                case 'tratamientos':
                    query = supabase.from('treatments').select('*, fisio:profiles(full_name)').eq('player_id', pId).order('treatment_date', { ascending: false });
                    break;
                case 'sesiones':
                    query = supabase.from('sessions').select('*, staff:staff(first_name, last_name)').eq('player_id', pId).order('session_date', { ascending: false });
                    break;
                case 'rpe':
                    query = supabase.from('rpe_logs').select('*').eq('player_id', pId).order('created_at', { ascending: false });
                    break;
                case 'carga_externa':
                    query = supabase
                        .from('sessions')
                        .select('*, external_load(*)')
                        .eq('player_id', pId)
                        .or('gym_volume.gt.0,external_load.not.is.null')
                        .order('session_date', { ascending: false });
                    break;
                case 'valoraciones':
                    query = supabase.from('assessments').select('*').eq('player_id', pId).order('created_at', { ascending: false });
                    break;
                case 'camposicion':
                    query = supabase.from('body_composition').select('*').eq('player_id', pId).order('assessment_date', { ascending: false });
                    break;
                default:
                    setLoading(false);
                    return;
            }

            const { data: result, error } = await query;
            if (error) throw error;
            setData(result || []);

        } catch (error) {
            console.error('Error fetching history detail:', error);
            setData([]); // Prevent crashes with null data
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [type, user]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const renderItem = (item: any, index: number) => {
        switch (type) {
            case 'lesiones':
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#EF4444' }]} />
                        <View style={styles.itemContent}>
                            <Text style={styles.itemTitle}>{item.injury_type || 'Lesión'}</Text>
                            <Text style={styles.itemSubtitle}>{item.body_zone || 'Zona por definir'} - {item.severity || 'Leve'}</Text>
                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>Inicio: {item.injury_date}</Text>
                                <View style={[styles.statusBadge, { backgroundColor: item.status === 'Recuperado' ? '#ECFDF5' : '#FFF7ED' }]}>
                                    <Text style={[styles.statusText, { color: item.status === 'Recuperado' ? '#10B981' : '#F97316' }]}>{item.status}</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                );
            case 'tratamientos':
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#8B5CF6' }]} />
                        <View style={styles.itemContent}>
                            <Text style={styles.itemTitle}>{item.technique}</Text>
                            <Text style={styles.itemSubtitle}>{item.body_zone}</Text>
                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>{item.treatment_date ? new Date(item.treatment_date).toLocaleDateString() : '--/--/----'}</Text>
                                <User size={12} color="#94A3B8" style={{ marginLeft: 10 }} />
                                <Text style={styles.footerText}>{item.fisio?.full_name || 'Staff'}</Text>
                            </View>
                        </View>
                    </View>
                );
            case 'sesiones':
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#10B981' }]} />
                        <View style={styles.itemContent}>
                            <Text style={styles.itemTitle}>{item.objective || 'Sesión'}</Text>
                            <Text style={styles.itemSubtitle}>{item.session_type === 'readaptation' ? 'Readaptación' : 'Prevención'}</Text>
                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>{item.session_date ? new Date(item.session_date).toLocaleDateString() : '--/--/----'}</Text>
                                <Clock size={12} color="#94A3B8" style={{ marginLeft: 10 }} />
                                <Text style={styles.footerText}>{item.duration_minutes || 0} min</Text>
                            </View>
                        </View>
                    </View>
                );
            case 'rpe':
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#F59E0B' }]} />
                        <View style={styles.itemContent}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={styles.itemTitle}>Esfuerzo Percibido</Text>
                                <View style={[styles.rpeCircle, { backgroundColor: (item.rpe_value || 0) > 7 ? '#FEF2F2' : (item.rpe_value || 0) > 4 ? '#FFFBEB' : '#ECFDF5' }]}>
                                    <Text style={[styles.rpeValueText, { color: (item.rpe_value || 0) > 7 ? '#EF4444' : (item.rpe_value || 0) > 4 ? '#F59E0B' : '#10B981' }]}>{item.rpe_value || 0}</Text>
                                </View>
                            </View>
                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>{new Date(item.created_at).toLocaleDateString()}</Text>
                            </View>
                        </View>
                    </View>
                );
            case 'carga_externa':
                const hasGPS = item.external_load && item.external_load.length > 0;
                const gps = hasGPS ? item.external_load[0] : null;
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#3B82F6' }]} />
                        <View style={styles.itemContent}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                <Text style={styles.itemTitle}>{item.objective || 'Carga Trabajo'}</Text>
                                {item.gym_volume > 0 && (
                                    <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                                        <Text style={{ fontSize: 10, fontWeight: '900', color: '#4F46E5' }}>{item.gym_volume} kg</Text>
                                    </View>
                                )}
                            </View>

                            {hasGPS ? (
                                <View style={styles.gpsGrid}>
                                    <View style={styles.gpsItem}>
                                        <Text style={styles.gpsLabel}>DIST</Text>
                                        <Text style={styles.gpsValue}>{gps.total_distance?.toLocaleString()}m</Text>
                                    </View>
                                    <View style={styles.gpsItem}>
                                        <Text style={styles.gpsLabel}>HSR</Text>
                                        <Text style={styles.gpsValue}>{gps.hsr_distance?.toLocaleString()}m</Text>
                                    </View>
                                    <View style={styles.gpsItem}>
                                        <Text style={styles.gpsLabel}>SPRINTS</Text>
                                        <Text style={styles.gpsValue}>{gps.sprint_distance?.toLocaleString()}m</Text>
                                    </View>
                                    <View style={styles.gpsItem}>
                                        <Text style={styles.gpsLabel}>MAX</Text>
                                        <Text style={styles.gpsValue}>{gps.max_speed}km/h</Text>
                                    </View>
                                </View>
                            ) : (
                                <View style={{ marginVertical: 8, padding: 10, backgroundColor: '#F8FAFC', borderRadius: 12, borderStyle: 'dashed', borderWidth: 1, borderColor: '#CBD5E1' }}>
                                    <Text style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic' }}>Sin datos GPS registrados</Text>
                                </View>
                            )}

                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>{new Date(item.session_date).toLocaleDateString()}</Text>
                                <Clock size={12} color="#94A3B8" style={{ marginLeft: 10 }} />
                                <Text style={styles.footerText}>{item.duration_minutes} min</Text>
                            </View>
                        </View>
                    </View>
                );
            case 'camposicion':
                return (
                    <View key={item.id} style={styles.listItem}>
                        <View style={[styles.typeLine, { backgroundColor: '#EC4899' }]} />
                        <View style={styles.itemContent}>
                            <Text style={styles.itemTitle}>Evaluación Antropométrica</Text>
                            <View style={styles.statRow}>
                                <View style={styles.statBox}>
                                    <Text style={styles.statLabel}>GRASA</Text>
                                    <Text style={styles.statValue}>{item.fat_percentage_carter || '--'}%</Text>
                                </View>
                                <View style={styles.statBox}>
                                    <Text style={styles.statLabel}>MUSCULO</Text>
                                    <Text style={styles.statValue}>{item.muscle_mass_kg || '--'}kg</Text>
                                </View>
                                <View style={styles.statBox}>
                                    <Text style={styles.statLabel}>PESO</Text>
                                    <Text style={styles.statValue}>{item.weight || '--'}kg</Text>
                                </View>
                            </View>
                            <View style={styles.itemFooter}>
                                <Calendar size={12} color="#94A3B8" />
                                <Text style={styles.footerText}>{item.assessment_date ? new Date(item.assessment_date).toLocaleDateString() : '--/--/----'}</Text>
                            </View>
                        </View>
                    </View>
                );
            default:
                return (
                    <View key={index} style={styles.listItem}>
                        <Text>Registro {index + 1}</Text>
                    </View>
                );
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.fixedHeader}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <TouchableOpacity
                            onPress={() => {
                                if (from === 'messages') {
                                    router.navigate('/(tabs)/messages');
                                } else if (router.canGoBack()) {
                                    router.back();
                                } else {
                                    router.replace('/(tabs)/messages');
                                }
                            }}
                            style={styles.backBtn}
                        >
                            <ChevronLeft size={24} color="#0F172A" />
                        </TouchableOpacity>
                        <View style={styles.titleContainer}>
                            <Text style={styles.headerTitle}>{getTitle()}</Text>
                        </View>
                        <View style={styles.iconBox}>
                            {getIcon()}
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <View style={styles.headerSpacer} />

                {loading ? (
                    <View style={styles.centerContainer}>
                        <ActivityIndicator size="large" color="#0033CC" />
                    </View>
                ) : data.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No hay registros todavía</Text>
                    </View>
                ) : (
                    data.map((item, index) => renderItem(item, index))
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    fixedHeader: {
        backgroundColor: '#FFFFFF',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    headerContent: {
        paddingHorizontal: 20,
        paddingTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerSpacer: {
        height: Platform.OS === 'ios' ? 120 : 100,
    },
    backBtn: {
        padding: 8,
        marginLeft: -10,
    },
    titleContainer: {
        flex: 1,
        marginLeft: 10,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
    },
    iconBox: {
        width: 40,
        height: 40,
        backgroundColor: '#EFF6FF',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        padding: 20,
    },
    centerContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 100,
    },
    listItem: {
        backgroundColor: 'white',
        borderRadius: 20,
        flexDirection: 'row',
        marginBottom: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 10,
        elevation: 1,
    },
    typeLine: {
        width: 5,
        height: '100%',
    },
    itemContent: {
        flex: 1,
        padding: 16,
    },
    itemTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 4,
    },
    itemSubtitle: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '600',
        marginBottom: 12,
    },
    itemFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    footerText: {
        fontSize: 11,
        color: '#94A3B8',
        fontWeight: '700',
        marginLeft: 4,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginLeft: 'auto',
    },
    statusText: {
        fontSize: 10,
        fontWeight: '900',
    },
    rpeCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rpeValueText: {
        fontSize: 14,
        fontWeight: '900',
    },
    gpsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 12,
    },
    gpsItem: {
        width: '45%',
    },
    gpsLabel: {
        fontSize: 9,
        fontWeight: '900',
        color: '#94A3B8',
        marginBottom: 2,
    },
    gpsValue: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0F172A',
    },
    statRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    statBox: {
        alignItems: 'center',
    },
    statLabel: {
        fontSize: 9,
        fontWeight: '900',
        color: '#94A3B8',
    },
    statValue: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0F172A',
    },
    emptyState: {
        alignItems: 'center',
        marginTop: 100,
    },
    emptyText: {
        color: '#94A3B8',
        fontSize: 16,
        fontWeight: '600',
    }
});
