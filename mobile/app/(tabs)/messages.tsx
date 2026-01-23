import React from 'react';
import { View, Text, ScrollView, StyleSheet, Platform, Dimensions, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    Activity,
    Stethoscope,
    Dumbbell,
    TrendingUp,
    Zap,
    ClipboardCheck,
    Scale,
    TrendingDown,
    ChevronRight
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

const SUMMARY_DATA = {
    lesiones: {
        total: 2,
        current: 'Rotura Fibrilar Isquios',
        status: 'En fase 2',
    },
    tratamientos: {
        total_mes: 12,
        last: 'Masaje descargar (Cuádriceps)',
        frequent: 'Fisioterapia Manual',
    },
    sesiones: {
        total_mes: 15,
        prevencion: 8,
        campo: 7,
    },
    carga_interna: {
        avg_rpe: 7.2,
        trend: 'up', // 'up' | 'down' | 'stable'
        variation: '+0.5',
    },
    carga_externa: {
        distancia: '5.2km',
        hsr: '450m',
        sprints: 12,
        velocidad_max: '31.2 km/h',
        trend: 'stable',
    },
    valoraciones: {
        salto_cmj: '38.5cm',
        fuerza_isquios: '240N',
        status: 'Óptimo',
    },
    camposicion: {
        grasa_pct: '10.2%',
        pliegues: '42mm',
        evolucion: '-1.5%',
        trend: 'down',
    }
};

export default function HistorialScreen() {
    const router = useRouter();

    const navigateToDetail = (type: string) => {
        router.push({
            pathname: `/history/${type}`,
            params: { from: 'messages' }
        });
    };

    return (
        <View style={styles.container}>
            <View style={styles.fixedHeader}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <View>
                            <Text style={styles.headerTitle}>Historial</Text>
                            <Text style={styles.headerSubtitle}>Tu evolución y registros médicos</Text>
                        </View>
                        <View style={styles.iconBox}>
                            <Activity size={24} color="#0033CC" />
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                <View style={styles.headerSpacer} />

                {/* LESIONES */}
                <SectionCard
                    title="Lesiones Históricas"
                    icon={<Activity size={20} color="#EF4444" />}
                    color="#FEF2F2"
                    onPress={() => navigateToDetail('lesiones')}
                >
                    <View style={styles.statRow}>
                        <StatItem label="TOTAL" value={SUMMARY_DATA.lesiones.total} />
                        <View style={styles.divider} />
                        <View style={{ flex: 1.5, marginLeft: 15 }}>
                            <Text style={styles.statLabel}>ACTUAL</Text>
                            <Text style={styles.statValueSmall}>{SUMMARY_DATA.lesiones.current}</Text>
                        </View>
                    </View>
                </SectionCard>

                {/* TRATAMIENTOS */}
                <SectionCard
                    title="Tratamientos"
                    icon={<Stethoscope size={20} color="#8B5CF6" />}
                    color="#F5F3FF"
                    onPress={() => navigateToDetail('tratamientos')}
                >
                    <View style={styles.statRow}>
                        <StatItem label="ESTE MES" value={SUMMARY_DATA.tratamientos.total_mes} />
                        <View style={styles.divider} />
                        <View style={{ flex: 1.5, marginLeft: 15 }}>
                            <Text style={styles.statLabel}>ÚLTIMO</Text>
                            <Text style={styles.statValueSmall}>{SUMMARY_DATA.tratamientos.last}</Text>
                        </View>
                    </View>
                </SectionCard>

                {/* SESIONES */}
                <SectionCard
                    title="Sesiones Readaptación"
                    icon={<Dumbbell size={20} color="#10B981" />}
                    color="#ECFDF5"
                    onPress={() => navigateToDetail('sesiones')}
                >
                    <View style={styles.statRow}>
                        <StatItem label="TOTALES" value={SUMMARY_DATA.sesiones.total_mes} />
                        <StatItem label="PREVENCIÓN" value={SUMMARY_DATA.sesiones.prevencion} />
                        <StatItem label="CAMPO" value={SUMMARY_DATA.sesiones.campo} />
                    </View>
                </SectionCard>

                <View style={styles.gridRow}>
                    {/* CARGA INTERNA */}
                    <HalfCard
                        title="Carga Interna"
                        icon={<TrendingUp size={18} color="#F59E0B" />}
                        value={SUMMARY_DATA.carga_interna.avg_rpe}
                        subValue={SUMMARY_DATA.carga_interna.variation}
                        label="MEDIA RPE"
                        trend={SUMMARY_DATA.carga_interna.trend}
                        onPress={() => navigateToDetail('rpe')}
                    />
                    {/* CARGA EXTERNA */}
                    <HalfCard
                        title="Carga Externa"
                        icon={<Zap size={18} color="#3B82F6" />}
                        value={SUMMARY_DATA.carga_externa.distancia}
                        subValue={SUMMARY_DATA.carga_externa.hsr}
                        label="DISTANCIA"
                        description="Media semanal"
                        onPress={() => navigateToDetail('carga_externa')}
                    />
                </View>

                {/* VALORACIONES */}
                <SectionCard
                    title="Valoraciones"
                    icon={<ClipboardCheck size={20} color="#06B6D4" />}
                    color="#ECFEFF"
                    onPress={() => navigateToDetail('valoraciones')}
                >
                    <View style={styles.statRow}>
                        <StatItem label="SALTO CMJ" value={SUMMARY_DATA.valoraciones.salto_cmj} />
                        <StatItem label="FUERZA ISQ" value={SUMMARY_DATA.valoraciones.fuerza_isquios} />
                        <StatItem label="ESTADO" value={SUMMARY_DATA.valoraciones.status} valueColor="#059669" />
                    </View>
                </SectionCard>

                {/* COMPOSICIÓN CORPORAL */}
                <SectionCard
                    title="Composición Corporal"
                    icon={<Scale size={20} color="#EC4899" />}
                    color="#FDF2F8"
                    onPress={() => navigateToDetail('camposicion')}
                >
                    <View style={styles.statRow}>
                        <StatItem label="GRASA %" value={SUMMARY_DATA.camposicion.grasa_pct} />
                        <StatItem label="PLIEGUES" value={SUMMARY_DATA.camposicion.pliegues} />
                        <View style={styles.divider} />
                        <View style={{ flex: 1, marginLeft: 15 }}>
                            <Text style={styles.statLabel}>EVOLUCIÓN</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Text style={[styles.statValueSmall, { color: '#EC4899' }]}>{SUMMARY_DATA.camposicion.evolucion}</Text>
                                <TrendingDown size={14} color="#EC4899" style={{ marginLeft: 4 }} />
                            </View>
                        </View>
                    </View>
                </SectionCard>

                <View style={styles.footerInfo}>
                    <Text style={styles.footerText}>Última actualización: Hoy, 12:45</Text>
                </View>
            </ScrollView>
        </View>
    );
}

interface SectionCardProps {
    title: string;
    icon: React.ReactNode;
    color: string;
    children: React.ReactNode;
    onPress: () => void;
}

function SectionCard({ title, icon, color, children, onPress }: SectionCardProps) {
    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
            <View style={styles.cardHeader}>
                <View style={[styles.iconContainer, { backgroundColor: color }]}>
                    {icon}
                </View>
                <Text style={styles.cardTitle}>{title}</Text>
                <ChevronRight size={16} color="#CBD5E1" />
            </View>
            <View style={styles.cardContent}>
                {children}
            </View>
        </TouchableOpacity>
    );
}

function StatItem({ label, value, valueColor }: { label: string, value: string | number, valueColor?: string }) {
    return (
        <View style={styles.statItem}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={[styles.statValue, valueColor ? { color: valueColor } : {}]}>{value}</Text>
        </View>
    );
}

function HalfCard({ title, icon, value, subValue, label, trend, description, onPress }: any) {
    return (
        <TouchableOpacity style={styles.halfCard} onPress={onPress} activeOpacity={0.7}>
            <View style={styles.halfHeader}>
                {icon}
                <Text style={styles.halfTitle} numberOfLines={1}>{title}</Text>
            </View>
            <View style={styles.halfBody}>
                <Text style={styles.halfLabel}>{label}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
                    <Text style={styles.halfValue}>{value}</Text>
                    {trend && (
                        trend === 'up' ? <TrendingUp size={16} color="#EF4444" /> : <TrendingDown size={16} color="#10B981" />
                    )}
                </View>
                {description ? (
                    <Text style={styles.halfDesc}>{description}</Text>
                ) : (
                    <Text style={[styles.halfSub, { color: trend === 'down' ? '#10B981' : '#EF4444' }]}>{subValue}</Text>
                )}
            </View>
        </TouchableOpacity>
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
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    headerContent: {
        paddingHorizontal: 24,
        paddingTop: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerSpacer: {
        height: Platform.OS === 'ios' ? 130 : 110,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: '900',
        color: '#0F172A',
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748B',
        marginTop: 2,
    },
    iconBox: {
        width: 48,
        height: 48,
        backgroundColor: '#EFF6FF',
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    cardTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: '#1E293B',
        flex: 1,
    },
    cardContent: {
        paddingLeft: 4,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    statItem: {
        flex: 1,
    },
    statLabel: {
        fontSize: 10,
        fontWeight: '900',
        color: '#94A3B8',
        letterSpacing: 1,
        marginBottom: 4,
    },
    statValue: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
    },
    statValueSmall: {
        fontSize: 14,
        fontWeight: '800',
        color: '#334155',
    },
    divider: {
        width: 1,
        height: 30,
        backgroundColor: '#F1F5F9',
        marginHorizontal: 10,
    },
    gridRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 16,
    },
    halfCard: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
    },
    halfHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    halfTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: '#475569',
        flex: 1,
    },
    halfBody: {
        marginTop: 4,
    },
    halfLabel: {
        fontSize: 9,
        fontWeight: '900',
        color: '#94A3B8',
        letterSpacing: 0.5,
        marginBottom: 2,
    },
    halfValue: {
        fontSize: 22,
        fontWeight: '900',
        color: '#0F172A',
    },
    halfSub: {
        fontSize: 11,
        fontWeight: '800',
        marginTop: 2,
    },
    halfDesc: {
        fontSize: 10,
        color: '#64748B',
        fontWeight: '600',
        marginTop: 2,
    },
    footerInfo: {
        alignItems: 'center',
        paddingVertical: 20,
    },
    footerText: {
        fontSize: 11,
        color: '#94A3B8',
        fontWeight: '600',
    }
});
