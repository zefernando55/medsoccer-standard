import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, Dimensions, Platform, KeyboardAvoidingView } from 'react-native';
import { X, Moon, Brain, Battery, Smile, Activity as ActivityIcon, AlertCircle, Clock } from 'lucide-react-native';
import { supabase } from '../lib/supabase';
import { useColorScheme } from 'nativewind';
import { useI18n } from '../context/i18n';
import { useAuth } from '../context/auth';
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ModalProps {
    visible: boolean;
    onClose: () => void;
    playerId: string;
}

export const WellnessModal = ({ visible, onClose, playerId }: ModalProps) => {
    const { colorScheme } = useColorScheme();
    const { t } = useI18n();
    const { player } = useAuth();
    const [submitting, setSubmitting] = useState(false);
    const [data, setData] = useState({ sleep: 3, stress: 3, fatigue: 3, mood: 3, pain: 3 });

    useEffect(() => {
        if (visible && !playerId) {
            console.warn('WellnessModal visible but playerId is missing');
        }
    }, [visible, playerId]);

    const handleSubmit = async () => {
        if (!playerId) {
            Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'));
            return;
        }
        setSubmitting(true);
        try {
            const today = new Date().toLocaleDateString('en-CA');
            const { error } = await supabase.from('wellness_logs').upsert({
                player_id: playerId,
                organization_id: player?.organization_id,
                sleep_quality: data.sleep,
                stress_level: data.stress,
                fatigue_level: data.fatigue,
                mood_level: data.mood,
                pain_level: data.pain,
                log_date: today
            }, { onConflict: 'player_id, log_date' });

            if (error) throw error;
            Alert.alert(t('mobile.common.success'), t('mobile.wellness.success'));
            onClose();
        } catch (e: any) {
            console.error('Wellness Submit Error:', e);
            Alert.alert(t('mobile.common.error'), e.message);
        } finally {
            setSubmitting(false);
        }
    };

    const renderScale = (key: keyof typeof data, label: string, icon: any) => (
        <View className="mb-6">
            <View className="flex-row justify-between items-center mb-4 px-1">
                <View className="flex-row items-center">
                    <View className="w-8 h-8 rounded-xl bg-slate-100 items-center justify-center mr-3 dark:bg-slate-800">
                        {icon}
                    </View>
                    <Text className="text-base font-black text-slate-800 dark:text-white">{label}</Text>
                </View>
                <Text className="text-sm font-black text-blue-600 dark:text-blue-400">{data[key]} / 5</Text>
            </View>
            <View className="flex-row justify-between">
                {[1, 2, 3, 4, 5].map((val) => (
                    <TouchableOpacity
                        key={val}
                        activeOpacity={0.7}
                        onPress={() => setData({ ...data, [key]: val })}
                        style={{
                            width: '18%',
                            height: 56,
                            borderRadius: 16,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 2,
                            backgroundColor: data[key] === val ? '#2563EB' : colorScheme === 'dark' ? '#1E293B' : '#FFFFFF',
                            borderColor: data[key] === val ? '#2563EB' : colorScheme === 'dark' ? '#334155' : '#E2E8F0',
                            shadowColor: data[key] === val ? '#2563EB' : 'transparent',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: data[key] === val ? 0.2 : 0,
                            shadowRadius: 8,
                            elevation: data[key] === val ? 4 : 0,
                        }}
                    >
                        <Text style={{
                            fontSize: 20,
                            fontWeight: '900',
                            color: data[key] === val ? '#FFFFFF' : colorScheme === 'dark' ? '#64748B' : '#94A3B8'
                        }}>{val}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View className="flex-1 bg-slate-900/60 justify-end">
                <View style={{ height: SCREEN_HEIGHT * 0.85 }} className="bg-white rounded-t-[40px] p-6 shadow-2xl dark:bg-slate-900">
                    <View className="w-12 h-1.5 bg-slate-100 rounded-full self-center mb-6 dark:bg-slate-800" />
                    <View className="flex-row justify-between items-start mb-8">
                        <View>
                            <Text className="text-3xl font-black text-slate-900 dark:text-white">{t('mobile.wellness.title')}</Text>
                            <Text className="text-sm font-bold text-slate-500 mt-1 dark:text-slate-400">{t('mobile.wellness.subtitle')}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} className="bg-slate-100 p-3 rounded-full dark:bg-slate-800">
                            <X size={20} color={colorScheme === 'dark' ? '#94A3B8' : '#64748B'} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        {renderScale('sleep', t('mobile.wellness.labels.sleep'), <Moon size={16} color="#3B82F6" />)}
                        {renderScale('stress', t('mobile.wellness.labels.stress'), <Brain size={16} color="#8B5CF6" />)}
                        {renderScale('fatigue', t('mobile.wellness.labels.fatigue'), <Battery size={16} color="#F59E0B" />)}
                        {renderScale('mood', t('mobile.wellness.labels.mood'), <Smile size={16} color="#10B981" />)}
                        {renderScale('pain', t('mobile.wellness.labels.pain'), <ActivityIcon size={16} color="#EF4444" />)}

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting}
                            className={`h-16 rounded-3xl items-center justify-center mt-6 shadow-xl shadow-blue-200 dark:shadow-none bg-blue-600 ${submitting ? 'opacity-50' : ''}`}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text className="text-white text-lg font-black">{t('mobile.wellness.save_btn')}</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

export const RpeModal = ({ visible, onClose, playerId }: ModalProps) => {
    const { colorScheme } = useColorScheme();
    const { t } = useI18n();
    const { player } = useAuth();
    const [submitting, setSubmitting] = useState(false);
    const [rpe, setRpe] = useState(0);
    const [notes, setNotes] = useState('');
    const [sessions, setSessions] = useState<any[]>([]);
    const [selectedSession, setSelectedSession] = useState<any>(null);
    const [loadingSessions, setLoadingSessions] = useState(false);
    const [existingRPEs, setExistingRPEs] = useState<Record<string, any>>({});

    useEffect(() => {
        if (visible && playerId) {
            fetchTodaySessions();
        } else {
            // Reset state when modal closes
            setRpe(0);
            setNotes('');
            setSelectedSession(null);
        }
    }, [visible, playerId]);

    const fetchTodaySessions = async () => {
        setLoadingSessions(true);
        try {
            const today = new Date().toLocaleDateString('en-CA');

            // Fetch today's sessions
            const { data: sessionsData, error: sessionsError } = await supabase
                .from('calendar_events')
                .select('*')
                .eq('player_id', playerId)
                .eq('event_date', today)
                .in('event_type', ['prevention', 'readaptation', 'team_training'])
                .is('deleted_at', null)
                .order('event_time', { ascending: true });

            if (sessionsError) throw sessionsError;

            // Fetch existing RPE logs for these sessions
            const sessionIds = (sessionsData || []).map(s => s.id);
            const { data: rpeData, error: rpeError } = await supabase
                .from('rpe_logs')
                .select('*')
                .eq('player_id', playerId)
                .in('session_id', sessionIds);

            if (rpeError) throw rpeError;

            // Create a map of session_id -> rpe_log
            const rpeMap: Record<string, any> = {};
            (rpeData || []).forEach(rpe => {
                if (rpe.session_id) {
                    rpeMap[rpe.session_id] = rpe;
                }
            });

            setExistingRPEs(rpeMap);
            setSessions(sessionsData || []);

            if (sessionsData && sessionsData.length > 0) {
                // Select first session without RPE, or first session if all have RPE
                const firstUnrated = sessionsData.find(s => !rpeMap[s.id]);
                const sessionToSelect = firstUnrated || sessionsData[0];
                setSelectedSession(sessionToSelect);

                // Load existing RPE data if available
                const existingRPE = rpeMap[sessionToSelect.id];
                if (existingRPE) {
                    setRpe(existingRPE.rpe_value);
                    setNotes(existingRPE.notes || '');
                }
            }
        } catch (e) {
            console.error('Error fetching sessions for RPE:', e);
        } finally {
            setLoadingSessions(false);
        }
    };

    const handleSessionSelect = (session: any) => {
        setSelectedSession(session);

        // Load existing RPE data if available
        const existingRPE = existingRPEs[session.id];
        if (existingRPE) {
            setRpe(existingRPE.rpe_value);
            setNotes(existingRPE.notes || '');
        } else {
            setRpe(0);
            setNotes('');
        }
    };

    const handleSubmit = async () => {
        if (!playerId) {
            Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'));
            return;
        }

        if (!selectedSession) {
            Alert.alert(t('mobile.common.error'), 'Por favor selecciona una sesión');
            return;
        }

        const existingRPE = existingRPEs[selectedSession.id];

        // If RPE already exists for this session, ask for confirmation
        if (existingRPE) {
            Alert.alert(
                'Sesión ya evaluada',
                `Esta sesión ya tiene un RPE de ${existingRPE.rpe_value}/10. ¿Quieres cambiar la evaluación?`,
                [
                    {
                        text: 'Cancelar',
                        style: 'cancel'
                    },
                    {
                        text: 'Cambiar',
                        onPress: () => updateRPE(existingRPE.id)
                    }
                ]
            );
        } else {
            createRPE();
        }
    };

    const createRPE = async () => {
        setSubmitting(true);
        try {
            const { error: logError } = await supabase.from('rpe_logs').insert({
                player_id: playerId,
                organization_id: player?.organization_id,
                rpe_value: rpe,
                notes,
                session_type: selectedSession?.event_type || 'training',
                session_id: selectedSession?.id || null
            });

            if (logError) throw logError;

            // Update session table if session_id exists
            if (selectedSession?.session_id) {
                await supabase
                    .from('sessions')
                    .update({ rpe: rpe })
                    .eq('id', selectedSession.session_id);
            }

            Alert.alert(t('mobile.common.success'), t('mobile.rpe.success'));

            // Refresh sessions to update the check marks
            await fetchTodaySessions();
        } catch (e: any) {
            console.error('RPE Submit Error:', e);
            Alert.alert(t('mobile.common.error'), e.message || 'No se pudo registrar el RPE.');
        } finally {
            setSubmitting(false);
        }
    };

    const updateRPE = async (rpeId: string) => {
        setSubmitting(true);
        try {
            const { error: updateError } = await supabase
                .from('rpe_logs')
                .update({
                    rpe_value: rpe,
                    notes,
                    updated_at: new Date().toISOString()
                })
                .eq('id', rpeId);

            if (updateError) throw updateError;

            // Update session table if session_id exists
            if (selectedSession?.session_id) {
                await supabase
                    .from('sessions')
                    .update({ rpe: rpe })
                    .eq('id', selectedSession.session_id);
            }

            Alert.alert(t('mobile.common.success'), 'RPE actualizado correctamente');

            // Refresh sessions to update the data
            await fetchTodaySessions();
        } catch (e: any) {
            console.error('RPE Update Error:', e);
            Alert.alert(t('mobile.common.error'), e.message || 'No se pudo actualizar el RPE.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                className="flex-1 bg-slate-900/60 justify-end"
            >
                <View style={{ height: SCREEN_HEIGHT * 0.9 }} className="bg-white rounded-t-[40px] p-6 dark:bg-slate-900 shadow-2xl">
                    <View className="w-12 h-1.5 bg-slate-100 rounded-full self-center mb-6 dark:bg-slate-800" />
                    <View className="flex-row justify-between items-start mb-8">
                        <View>
                            <Text className="text-3xl font-black text-slate-900 dark:text-white">{t('mobile.rpe.title')}</Text>
                            <Text className="text-sm font-bold text-slate-500 mt-1 dark:text-slate-400">{t('mobile.rpe.subtitle')}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} className="bg-slate-100 p-3 rounded-full dark:bg-slate-800">
                            <X size={20} color={colorScheme === 'dark' ? '#94A3B8' : '#64748B'} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        <Text className="text-[11px] font-black text-slate-400 tracking-[2px] mb-4 mt-2 dark:text-slate-500">{t('mobile.rpe.select_session')}</Text>

                        {loadingSessions ? (
                            <ActivityIndicator size="small" color="#EF4444" style={{ marginBottom: 20 }} />
                        ) : sessions.length > 0 ? (
                            <View className="flex-row flex-wrap mb-6">
                                {sessions.map((s) => {
                                    const hasRPE = !!existingRPEs[s.id];
                                    const isSelected = selectedSession?.id === s.id;

                                    return (
                                        <TouchableOpacity
                                            key={s.id}
                                            activeOpacity={0.7}
                                            onPress={() => handleSessionSelect(s)}
                                            style={{
                                                paddingHorizontal: 16,
                                                paddingVertical: 12,
                                                borderRadius: 16,
                                                marginRight: 8,
                                                marginBottom: 8,
                                                borderWidth: 2,
                                                backgroundColor: isSelected ? '#FEF2F2' : colorScheme === 'dark' ? '#1E293B' : '#FFFFFF',
                                                borderColor: isSelected ? '#EF4444' : colorScheme === 'dark' ? '#334155' : '#E2E8F0',
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 8
                                            }}
                                        >
                                            {hasRPE && (
                                                <View style={{
                                                    width: 18,
                                                    height: 18,
                                                    borderRadius: 9,
                                                    backgroundColor: '#10B981',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}>
                                                    <Text style={{ color: 'white', fontSize: 12, fontWeight: '900' }}>✓</Text>
                                                </View>
                                            )}
                                            <Text style={{
                                                fontSize: 12,
                                                fontWeight: '900',
                                                color: isSelected ? '#DC2626' : '#64748B'
                                            }}>{s.title}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        ) : (
                            <View className="bg-slate-50 p-6 rounded-3xl mb-6 border border-dashed border-slate-200 items-center dark:bg-slate-800 dark:border-slate-700">
                                <Text className="text-slate-400 text-xs font-bold">{t('mobile.rpe.no_sessions')}</Text>
                            </View>
                        )}

                        <View className="items-center my-6">
                            <Text className={`text-[100px] font-black leading-none ${rpe <= 3 ? 'text-emerald-500' : rpe <= 6 ? 'text-amber-500' : 'text-red-600'}`}>{rpe}</Text>
                            <View className={`px-4 py-1.5 rounded-full mt-4 ${rpe <= 3 ? 'bg-emerald-50 dark:bg-emerald-900/20' : rpe <= 6 ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                                <Text className={`text-xs font-black uppercase tracking-[1.5px] ${rpe <= 3 ? 'text-emerald-600' : rpe <= 6 ? 'text-amber-600' : 'text-red-600'}`}>
                                    {rpe === 0 ? t('mobile.rpe.levels.rest') : rpe <= 2 ? t('mobile.rpe.levels.very_light') : rpe <= 4 ? t('mobile.rpe.levels.moderate') : rpe <= 6 ? t('mobile.rpe.levels.hard') : rpe <= 8 ? t('mobile.rpe.levels.very_hard') : t('mobile.rpe.levels.max')}
                                </Text>
                            </View>
                        </View>

                        <View className="flex-row flex-wrap justify-center mb-8 gap-1.5">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                                <TouchableOpacity
                                    key={val}
                                    activeOpacity={0.7}
                                    onPress={() => setRpe(val)}
                                    style={{
                                        width: 48,
                                        height: 56,
                                        borderRadius: 12,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        borderWidth: 2,
                                        backgroundColor: rpe === val ? '#DC2626' : colorScheme === 'dark' ? '#1E293B' : '#FFFFFF',
                                        borderColor: rpe === val ? '#DC2626' : colorScheme === 'dark' ? '#334155' : '#E2E8F0',
                                        shadowColor: rpe === val ? '#EF4444' : 'transparent',
                                        shadowOffset: { width: 0, height: 4 },
                                        shadowOpacity: rpe === val ? 0.2 : 0,
                                        shadowRadius: 8,
                                        elevation: rpe === val ? 4 : 0,
                                    }}
                                >
                                    <Text style={{
                                        fontSize: 20,
                                        fontWeight: '900',
                                        color: rpe === val ? '#FFFFFF' : '#94A3B8'
                                    }}>{val}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text className="text-[11px] font-black text-slate-400 tracking-[2px] mb-4 dark:text-slate-500 uppercase">{t('mobile.rpe.observations')}</Text>
                        <TextInput
                            placeholder={t('mobile.rpe.placeholder')}
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                            placeholderTextColor="#94A3B8"
                            className="bg-slate-50 rounded-3xl p-5 text-base text-slate-900 h-32 border border-slate-200 mb-6 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                            style={{ textAlignVertical: 'top' }}
                        />

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting || !selectedSession}
                            className={`h-16 rounded-3xl items-center justify-center shadow-xl shadow-red-200 dark:shadow-none bg-red-600 ${(submitting || !selectedSession) ? 'opacity-50' : ''}`}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text className="text-white text-lg font-black">{existingRPEs[selectedSession?.id] ? 'Actualizar RPE' : t('mobile.rpe.submit_btn')}</Text>}
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

export const IncidentModal = ({ visible, onClose, playerId }: ModalProps) => {
    const { colorScheme } = useColorScheme();
    const { t } = useI18n();
    const { player } = useAuth();
    const [submitting, setSubmitting] = useState(false);
    const [type, setType] = useState('discomfort');
    const [description, setDescription] = useState('');

    const handleSubmit = async () => {
        if (!description) return Alert.alert(t('mobile.common.error'), t('mobile.incidents.error_desc'));
        if (!playerId) {
            Alert.alert(t('mobile.common.error'), t('mobile.common.no_profile'));
            return;
        }
        setSubmitting(true);
        try {
            const titles: any = {
                'illness': t('mobile.incidents.types.illness'),
                'injury': t('mobile.incidents.types.injury'),
                'discomfort': t('mobile.incidents.types.discomfort'),
                'treatment_request': t('mobile.incidents.types.treatment'),
                'training_request': t('mobile.incidents.types.training'),
                'other': t('mobile.incidents.types.other')
            };

            const { error } = await supabase.from('incidents').insert({
                player_id: playerId,
                organization_id: player?.organization_id,
                type,
                title: titles[type] || 'Incidencia',
                description,
                priority: type === 'injury' || type === 'illness' ? 'high' : 'medium',
                active: true
            });

            if (error) throw error;
            Alert.alert(t('mobile.incidents.success_title'), t('mobile.incidents.success'));
            onClose();
        } catch (e: any) {
            Alert.alert(t('mobile.common.error'), e.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                className="flex-1 bg-slate-900/60 justify-end"
            >
                <View style={{ height: SCREEN_HEIGHT * 0.85 }} className="bg-white rounded-t-[40px] p-6 dark:bg-slate-900 shadow-2xl">
                    <View className="w-12 h-1.5 bg-slate-100 rounded-full self-center mb-6 dark:bg-slate-800" />
                    <View className="flex-row justify-between items-start mb-8">
                        <View>
                            <Text className="text-3xl font-black text-slate-900 dark:text-white">{t('mobile.incidents.title')}</Text>
                            <Text className="text-sm font-bold text-slate-500 mt-1 dark:text-slate-400">{t('mobile.incidents.subtitle')}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} className="bg-slate-100 p-3 rounded-full dark:bg-slate-800">
                            <X size={20} color={colorScheme === 'dark' ? '#94A3B8' : '#64748B'} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                        <Text className="text-[11px] font-black text-slate-400 tracking-[2px] mb-4 mt-2 dark:text-slate-500 uppercase">{t('mobile.incidents.type_label')}</Text>
                        <View className="flex-row flex-wrap mb-6">
                            {[
                                { id: 'discomfort', label: t('mobile.incidents.types.discomfort'), color: '#EF4444' },
                                { id: 'injury', label: t('mobile.incidents.types.injury'), color: '#EF4444' },
                                { id: 'illness', label: t('mobile.incidents.types.illness'), color: '#8B5CF6' },
                                { id: 'treatment_request', label: t('mobile.incidents.types.treatment'), color: '#F59E0B' },
                                { id: 'training_request', label: t('mobile.incidents.types.training'), color: '#3B82F6' }
                            ].map((t) => (
                                <TouchableOpacity
                                    key={t.id}
                                    onPress={() => setType(t.id)}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        paddingHorizontal: 16,
                                        paddingVertical: 12,
                                        borderRadius: 16,
                                        borderWidth: 2,
                                        marginRight: 8,
                                        marginBottom: 8,
                                        backgroundColor: type === t.id ? t.color + '15' : colorScheme === 'dark' ? '#1E293B' : '#FFFFFF',
                                        borderColor: type === t.id ? t.color : colorScheme === 'dark' ? '#334155' : '#E2E8F0',
                                    }}
                                >
                                    <View style={{
                                        width: 12,
                                        height: 12,
                                        borderRadius: 6,
                                        marginRight: 12,
                                        backgroundColor: type === t.id ? t.color : '#CBD5E1'
                                    }} />
                                    <Text style={{
                                        fontSize: 14,
                                        fontWeight: type === t.id ? '900' : '700',
                                        color: type === t.id ? t.color : '#64748B'
                                    }}>{t.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text className="text-[11px] font-black text-slate-400 tracking-[2px] mb-4 dark:text-slate-500 uppercase">{t('mobile.incidents.details_label')}</Text>
                        <TextInput
                            placeholder={t('mobile.incidents.placeholder')}
                            value={description}
                            onChangeText={setDescription}
                            multiline
                            placeholderTextColor="#94A3B8"
                            className="bg-slate-50 rounded-3xl p-5 text-base text-slate-900 h-44 border border-slate-200 mb-8 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                            style={{ textAlignVertical: 'top' }}
                        />

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={submitting}
                            className={`h-16 rounded-3xl items-center justify-center shadow-xl shadow-slate-300 dark:shadow-none bg-slate-900 dark:bg-blue-600 ${submitting ? 'opacity-50' : ''}`}
                        >
                            <View className="flex-row items-center">
                                {submitting ? (
                                    <ActivityIndicator color="white" />
                                ) : (
                                    <>
                                        <AlertCircle size={20} color="white" className="mr-2" />
                                        <Text className="text-white text-lg font-black ml-2">{t('mobile.incidents.submit_btn')}</Text>
                                    </>
                                )}
                            </View>
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

