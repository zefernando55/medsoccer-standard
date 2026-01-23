import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, StyleSheet, Dimensions, Platform } from 'react-native';
import { X, Thermometer, Activity as ActivityIcon, AlertCircle, Check, ChevronDown, Calendar } from 'lucide-react-native';
import { supabase } from '../lib/supabase';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ModalProps {
    visible: boolean;
    onClose: () => void;
    playerId: string;
}

export const WellnessModal = ({ visible, onClose, playerId }: ModalProps) => {
    const [submitting, setSubmitting] = useState(false);
    const [data, setData] = useState({ sleep: 3, stress: 3, fatigue: 3, pain: 3 });

    const handleSubmit = async () => {
        if (!playerId) {
            Alert.alert('Error', 'No se ha encontrado un perfil de jugador vinculado.');
            return;
        }
        setSubmitting(true);
        try {
            const today = new Date().toISOString().split('T')[0];
            const { error } = await supabase.from('wellness_logs').upsert({
                player_id: playerId,
                sleep_quality: data.sleep,
                stress_level: data.stress,
                fatigue_level: data.fatigue,
                pain_level: data.pain,
                log_date: today
            }, { onConflict: 'player_id, log_date' });

            if (error) throw error;
            Alert.alert('Éxito ✨', 'Registro wellness guardado correctamente');
            onClose();
        } catch (e: any) {
            Alert.alert('Error', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const renderScale = (key: keyof typeof data, label: string, icon: any) => (
        <View style={styles.scaleContainer}>
            <View style={styles.scaleHeader}>
                <View style={styles.scaleLabelRow}>
                    <View style={styles.miniIconBox}>{icon}</View>
                    <Text style={styles.scaleLabel}>{label}</Text>
                </View>
                <Text style={styles.scaleValueText}>{data[key]} / 5</Text>
            </View>
            <View style={styles.scaleButtons}>
                {[1, 2, 3, 4, 5].map((val) => (
                    <TouchableOpacity
                        key={val}
                        onPress={() => setData({ ...data, [key]: val })}
                        style={[
                            styles.scaleButton,
                            data[key] === val ? styles.scaleActiveBtn : styles.scaleInactiveBtn
                        ]}
                    >
                        <Text style={[
                            styles.scaleButtonText,
                            data[key] === val ? styles.scaleActiveText : styles.scaleInactiveText
                        ]}>{val}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { height: SCREEN_HEIGHT * 0.85 }]}>
                    <View style={styles.dragHandle} />
                    <View style={styles.header}>
                        <View>
                            <Text style={styles.modalTitle}>Wellness</Text>
                            <Text style={styles.modalSubtitle}>Reporte de salud diario</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        {renderScale('sleep', 'Calidad del Sueño', <ActivityIcon size={14} color="#3B82F6" />)}
                        {renderScale('stress', 'Nivel de Estrés', <ActivityIcon size={14} color="#8B5CF6" />)}
                        {renderScale('fatigue', 'Nivel de Fatiga', <ActivityIcon size={14} color="#F59E0B" />)}
                        {renderScale('pain', 'Dolor Muscular', <ActivityIcon size={14} color="#EF4444" />)}

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting}
                            style={[styles.submitBtn, { backgroundColor: '#3B82F6' }]}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.submitBtnText}>Guardar Registro</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

export const RpeModal = ({ visible, onClose, playerId }: ModalProps) => {
    const [submitting, setSubmitting] = useState(false);
    const [rpe, setRpe] = useState(5);
    const [notes, setNotes] = useState('');
    const [sessions, setSessions] = useState<any[]>([]);
    const [selectedSession, setSelectedSession] = useState<any>(null);
    const [loadingSessions, setLoadingSessions] = useState(false);

    useEffect(() => {
        if (visible && playerId) {
            fetchTodaySessions();
        }
    }, [visible, playerId]);

    const fetchTodaySessions = async () => {
        setLoadingSessions(true);
        try {
            const today = new Date().toISOString().split('T')[0];
            const { data, error } = await supabase
                .from('calendar_events')
                .select('*')
                .eq('player_id', playerId)
                .eq('event_date', today)
                .in('event_type', ['prevention', 'readaptation'])
                .is('deleted_at', null)
                .order('event_time', { ascending: true });

            if (error) throw error;
            setSessions(data || []);
            if (data && data.length > 0) {
                setSelectedSession(data[0]);
            }
        } catch (e) {
            console.error('Error fetching sessions for RPE:', e);
        } finally {
            setLoadingSessions(false);
        }
    };

    const handleSubmit = async () => {
        if (!playerId) {
            Alert.alert('Error', 'No se ha encontrado un perfil de jugador vinculado.');
            return;
        }
        setSubmitting(true);
        try {
            // 1. Insert into rpe_logs (stand-alone record for stats)
            const { error: logError } = await supabase.from('rpe_logs').insert({
                player_id: playerId,
                rpe_value: rpe,
                notes,
                session_type: selectedSession?.event_type || 'training',
                session_id: selectedSession?.id || null
            });

            if (logError) throw logError;

            // 2. If the event is linked to a session, update the session table too
            if (selectedSession?.session_id) {
                const { error: sessionUpdateError } = await supabase
                    .from('sessions')
                    .update({ rpe: rpe })
                    .eq('id', selectedSession.session_id);

                if (sessionUpdateError) {
                    console.error('Error updating session RPE:', sessionUpdateError);
                    // We don't throw here to avoid failing the whole process if log was saved
                }
            }

            Alert.alert('Éxito ⚡', 'RPE registrado correctamente');
            onClose();
        } catch (e: any) {
            console.error('RPE Submit Error:', e);
            Alert.alert('Error', e.message || 'No se pudo registrar el RPE. Asegúrate de que el valor sea entre 0 y 10.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { height: SCREEN_HEIGHT * 0.9 }]}>
                    <View style={styles.dragHandle} />
                    <View style={styles.header}>
                        <View>
                            <Text style={styles.modalTitle}>Esfuerzo (RPE)</Text>
                            <Text style={styles.modalSubtitle}>Escala de Borg (0-10)</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        <Text style={styles.sectionTitle}>SESIÓN DEL DÍA</Text>

                        {loadingSessions ? (
                            <ActivityIndicator size="small" color="#8B5CF6" style={{ marginBottom: 20 }} />
                        ) : sessions.length > 0 ? (
                            <View style={styles.sessionGrid}>
                                {sessions.map((s) => (
                                    <TouchableOpacity
                                        key={s.id}
                                        onPress={() => setSelectedSession(s)}
                                        style={[
                                            styles.sessionChip,
                                            selectedSession?.id === s.id ? styles.sessionChipActive : styles.sessionChipInactive
                                        ]}
                                    >
                                        <Text style={[
                                            styles.sessionChipText,
                                            selectedSession?.id === s.id ? styles.sessionChipTextActive : styles.sessionChipTextInactive
                                        ]}>{s.title}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        ) : (
                            <View style={styles.noSessionsBox}>
                                <Text style={styles.noSessionsText}>No hay sesiones grupales hoy.</Text>
                            </View>
                        )}

                        <View style={styles.rpeDisplay}>
                            <Text style={[
                                styles.rpeNumber,
                                { color: rpe <= 3 ? '#22C55E' : rpe <= 7 ? '#F59E0B' : '#EF4444' }
                            ]}>{rpe}</Text>
                            <Text style={styles.rpeStatusLabel}>
                                {rpe <= 2 ? 'Muy suave' : rpe <= 4 ? 'Moderado' : rpe <= 6 ? 'Duro' : rpe <= 8 ? 'Muy duro' : 'Máximo'}
                            </Text>
                        </View>

                        <View style={styles.rpeSelector}>
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                                <TouchableOpacity
                                    key={val}
                                    onPress={() => setRpe(val)}
                                    style={[
                                        styles.rpeBtn,
                                        rpe === val ? styles.rpeBtnActive : styles.rpeBtnInactive
                                    ]}
                                >
                                    <Text style={[
                                        styles.rpeBtnText,
                                        rpe === val ? styles.rpeActiveText : styles.rpeInactiveText
                                    ]}>{val}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.sectionTitle}>OBSERVACIONES</Text>
                        <TextInput
                            placeholder="¿Algo que destacar de la sesión?"
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                            placeholderTextColor="#94A3B8"
                            style={styles.textArea}
                        />

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting}
                            style={[styles.submitBtn, { backgroundColor: '#EF4444' }]}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.submitBtnText}>Enviar Registro</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

export const IncidentModal = ({ visible, onClose, playerId }: ModalProps) => {
    const [submitting, setSubmitting] = useState(false);
    const [type, setType] = useState('discomfort');
    const [description, setDescription] = useState('');

    const handleSubmit = async () => {
        if (!description) return Alert.alert('Error', 'Por favor describe la incidencia');
        if (!playerId) {
            Alert.alert('Error', 'No se ha encontrado un perfil de jugador vinculado.');
            return;
        }
        setSubmitting(true);
        try {
            const titles: any = {
                'illness': 'Enfermedad',
                'injury': 'Lesión',
                'discomfort': 'Molestia',
                'treatment_request': 'Solicitud Tratamiento',
                'other': 'Otro'
            };

            const { error } = await supabase.from('incidents').insert({
                player_id: playerId,
                type,
                title: titles[type] || 'Incidencia',
                description,
                priority: type === 'injury' || type === 'illness' ? 'high' : 'medium',
                active: true
            });

            if (error) throw error;
            Alert.alert('Alerta Enviada 🚨', 'El cuerpo médico ha sido notificado');
            onClose();
        } catch (e: any) {
            Alert.alert('Error', e.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { height: SCREEN_HEIGHT * 0.8 }]}>
                    <View style={styles.dragHandle} />
                    <View style={styles.header}>
                        <View>
                            <Text style={styles.modalTitle}>Nueva Incidencia</Text>
                            <Text style={styles.modalSubtitle}>Notifica al cuerpo médico</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color="#64748B" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        <Text style={styles.sectionTitle}>TIPO DE INCIDENCIA</Text>
                        <View style={styles.typeSelector}>
                            {[
                                { id: 'discomfort', label: 'Molestia', color: '#F59E0B' },
                                { id: 'injury', label: 'Lesión', color: '#EF4444' },
                                { id: 'illness', label: 'Enfermedad', color: '#8B5CF6' },
                                { id: 'treatment_request', label: 'Tratamiento', color: '#3B82F6' }
                            ].map((t) => (
                                <TouchableOpacity
                                    key={t.id}
                                    onPress={() => setType(t.id)}
                                    style={[
                                        styles.typeOption,
                                        type === t.id ? { borderColor: t.color, backgroundColor: t.color + '10' } : styles.typeInactive
                                    ]}
                                >
                                    <View style={[styles.typeDot, { backgroundColor: type === t.id ? t.color : '#CBD5E1' }]} />
                                    <Text style={[
                                        styles.typeLabelText,
                                        type === t.id ? { color: t.color, fontWeight: '800' } : { color: '#64748B' }
                                    ]}>{t.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.sectionTitle}>DESCRIPCIÓN</Text>
                        <TextInput
                            placeholder="Describe qué sientes, dónde te duele o qué necesitas..."
                            value={description}
                            onChangeText={setDescription}
                            multiline
                            placeholderTextColor="#94A3B8"
                            style={[styles.textArea, { height: 180 }]}
                        />

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting}
                            style={[styles.submitBtn, { backgroundColor: '#1E293B' }]}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.submitBtnText}>Enviar Alerta Urgente</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: 'white',
        borderTopLeftRadius: 40,
        borderTopRightRadius: 40,
        padding: 24,
    },
    dragHandle: {
        width: 40,
        height: 5,
        backgroundColor: '#E2E8F0',
        borderRadius: 3,
        alignSelf: 'center',
        marginBottom: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 30,
    },
    modalTitle: {
        fontSize: 26,
        fontWeight: '900',
        color: '#0F172A',
    },
    modalSubtitle: {
        fontSize: 14,
        color: '#64748B',
        fontWeight: '600',
        marginTop: 2,
    },
    closeBtn: {
        backgroundColor: '#F1F5F9',
        padding: 10,
        borderRadius: 20,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: '900',
        color: '#94A3B8',
        letterSpacing: 1.5,
        marginBottom: 16,
        marginTop: 10,
    },
    scaleContainer: {
        marginBottom: 24,
    },
    scaleHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    scaleLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    miniIconBox: {
        width: 28,
        height: 28,
        borderRadius: 10,
        backgroundColor: '#F8FAFC',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    scaleLabel: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1E293B',
    },
    scaleValueText: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0033CC',
    },
    scaleButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    scaleButton: {
        width: '18%',
        height: 54,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
    },
    scaleActiveBtn: {
        backgroundColor: '#0033CC',
        borderColor: '#0033CC',
    },
    scaleInactiveBtn: {
        backgroundColor: 'white',
        borderColor: '#F1F5F9',
    },
    scaleButtonText: {
        fontSize: 18,
        fontWeight: '800',
    },
    scaleActiveText: {
        color: 'white',
    },
    scaleInactiveText: {
        color: '#94A3B8',
    },
    sessionGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 20,
    },
    sessionChip: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        marginRight: 8,
        marginBottom: 8,
        borderWidth: 2,
    },
    sessionChipActive: {
        backgroundColor: '#F5F3FF',
        borderColor: '#8B5CF6',
    },
    sessionChipInactive: {
        backgroundColor: 'white',
        borderColor: '#F1F5F9',
    },
    sessionChipText: {
        fontSize: 12,
        fontWeight: '700',
    },
    sessionChipTextActive: {
        color: '#7E22CE',
    },
    sessionChipTextInactive: {
        color: '#64748B',
    },
    noSessionsBox: {
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#CBD5E1',
        alignItems: 'center',
    },
    noSessionsText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    rpeDisplay: {
        alignItems: 'center',
        marginVertical: 30,
    },
    rpeNumber: {
        fontSize: 90,
        fontWeight: '900',
    },
    rpeStatusLabel: {
        fontSize: 14,
        fontWeight: '900',
        color: '#64748B',
        textTransform: 'uppercase',
        letterSpacing: 2,
        marginTop: 10,
    },
    rpeSelector: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        marginBottom: 30,
    },
    rpeBtn: {
        width: 48,
        height: 48,
        borderRadius: 12,
        margin: 4,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
    },
    rpeBtnActive: {
        backgroundColor: '#EF4444',
        borderColor: '#EF4444',
    },
    rpeBtnInactive: {
        backgroundColor: 'white',
        borderColor: '#F1F5F9',
    },
    rpeBtnText: {
        fontSize: 18,
        fontWeight: '900',
    },
    rpeActiveText: {
        color: 'white',
    },
    rpeInactiveText: {
        color: '#94A3B8',
    },
    textArea: {
        backgroundColor: '#F8FAFC',
        borderRadius: 24,
        padding: 20,
        fontSize: 16,
        color: '#0F172A',
        textAlignVertical: 'top',
        height: 120,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        marginBottom: 20,
    },
    typeSelector: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 20,
    },
    typeOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 2,
        marginRight: 10,
        marginBottom: 10,
    },
    typeInactive: {
        backgroundColor: 'white',
        borderColor: '#F1F5F9',
    },
    typeDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: 8,
    },
    typeLabelText: {
        fontSize: 13,
    },
    submitBtn: {
        height: 64,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
    },
    submitBtnText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '900',
    }
});
