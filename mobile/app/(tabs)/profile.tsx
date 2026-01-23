import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Platform,
    Modal,
    Switch,
    TextInput,
    Alert,
    ActivityIndicator,
    Linking,
    Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth';
import { useI18n } from '../../context/i18n';
import { supabase } from '../../lib/supabase';
import {
    LogOut,
    User,
    Bell,
    Shield,
    ChevronRight,
    Settings,
    CreditCard,
    HelpCircle,
    X,
    Clock,
    Lock,
    Globe,
    Phone,
    Mail,
    MapPin,
    ExternalLink,
    ScanFace
} from 'lucide-react-native';
import { useBiometrics } from '../../hooks/useBiometrics';
import { useTheme } from '../../context/theme';

export default function ProfileScreen() {
    const { signOut, user, profile, player } = useAuth();
    const { t, language, setLanguage } = useI18n();
    const [loading, setLoading] = useState(false);
    const [activeModal, setActiveModal] = useState<string | null>(null);

    // Biometrics Hook
    const { isCompatible, isEnrolled, enableBiometrics, disableBiometrics, getStoredCredentials } = useBiometrics();
    const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
    const [showAuthConfirmModal, setShowAuthConfirmModal] = useState(false);
    const [authPassword, setAuthPassword] = useState('');

    useEffect(() => {
        checkBiometricsStatus();
    }, []);

    const checkBiometricsStatus = async () => {
        const creds = await getStoredCredentials();
        setIsBiometricEnabled(!!creds);
    };

    const handleEnableBiometrics = async () => {
        if (!user?.email || !authPassword) {
            Alert.alert('Error', 'Por favor introduce tu contraseña');
            return;
        }

        const success = await enableBiometrics(user.email, authPassword);
        if (success) {
            setIsBiometricEnabled(true);
            setShowAuthConfirmModal(false);
            setAuthPassword('');
            Alert.alert('Éxito', 'Acceso biométrico habilitado correctamente');
        }
    };

    // Notification states
    const [pushEnabled, setPushEnabled] = useState(profile?.push_notifications_enabled ?? true);
    const [startTime, setStartTime] = useState(profile?.notifications_start_time || '08:00');
    const [endTime, setEndTime] = useState(profile?.notifications_end_time || '22:00');

    // Security states
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const { theme, setTheme } = useTheme();

    // Club data
    const clubInfo = {
        name: 'Sport Science Club',
        address: 'Ciudad Deportiva, Calle Principal 1',
        email: 'fisioterapia@club.com',
        phone: '+34 900 000 000',
        website: 'https://medsoccer.club'
    };

    const updateProfile = async (updates: any) => {
        if (!user) return;
        setLoading(true);
        const { error } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', user.id);

        if (error) {
            Alert.alert('Error', 'No se pudieron guardar los cambios.');
        }
        setLoading(false);
    };

    const handleChangePassword = async () => {
        if (newPassword !== confirmPassword) {
            Alert.alert('Error', 'Las contraseñas no coinciden.');
            return;
        }
        if (newPassword.length < 6) {
            Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        setLoading(false);

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            Alert.alert('Éxito', 'Contraseña actualizada correctamente.');
            setActiveModal(null);
            setNewPassword('');
            setConfirmPassword('');
        }
    };

    const menuItems = [
        { id: 'notifications', icon: Bell, label: 'Notificaciones', color: '#3B82F6', bgColor: '#EFF6FF' },
        { id: 'security', icon: Shield, label: 'Seguridad y Privacidad', color: '#10B981', bgColor: '#ECFDF5' },
        { id: 'language', icon: Globe, label: 'Idioma / Language', color: '#F59E0B', bgColor: '#FFFBEB' },
        { id: 'club', icon: CreditCard, label: 'Datos del Club', color: '#8B5CF6', bgColor: '#F5F3FF' },
        { id: 'help', icon: HelpCircle, label: 'Centro de Ayuda', color: '#64748B', bgColor: '#F8FAFC' },
    ];

    return (
        <View style={styles.container}>
            <View style={styles.fixedHeader}>
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <View style={styles.profileBox}>
                            <View style={styles.avatarContainer}>
                                <View style={styles.avatar}>
                                    {player?.photo_url ? (
                                        <Image
                                            source={{ uri: player.photo_url }}
                                            style={styles.avatarImage}
                                        />
                                    ) : profile?.avatar_url ? (
                                        <Image
                                            source={{ uri: profile.avatar_url }}
                                            style={styles.avatarImage}
                                        />
                                    ) : (
                                        <User size={48} color="#3B82F6" />
                                    )}
                                </View>
                                <View style={[styles.editBadge, { width: 32, height: 32, borderRadius: 16 }]}>
                                    <Text style={{ color: 'white', fontWeight: '900', fontSize: 12 }}>
                                        #{player?.number || '-'}
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.userName}>{profile?.full_name || user?.email?.split('@')[0] || 'Jugador'}</Text>
                            <Text style={styles.userEmail}>{user?.email}</Text>
                        </View>
                    </View>
                </SafeAreaView>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                <View style={styles.headerSpacer} />

                <Text style={styles.sectionLabel}>MI CUENTA</Text>
                <View style={styles.menuContainer}>
                    {menuItems.map((item, index) => (
                        <TouchableOpacity
                            key={index}
                            style={[
                                styles.menuItem,
                                index !== menuItems.length - 1 && styles.menuItemBorder
                            ]}
                            onPress={() => setActiveModal(item.id)}
                        >
                            <View style={[styles.iconBox, { backgroundColor: item.bgColor }]}>
                                <item.icon size={20} color={item.color} />
                            </View>
                            <Text style={styles.menuLabel}>{item.label}</Text>
                            <ChevronRight size={18} color="#CBD5E1" />
                        </TouchableOpacity>
                    ))}
                </View>

                <TouchableOpacity
                    onPress={signOut}
                    style={styles.logoutBtn}
                >
                    <View style={styles.logoutIconBox}>
                        <LogOut size={20} color="#EF4444" />
                    </View>
                    <Text style={styles.logoutText}>{t('nav.logout')}</Text>
                </TouchableOpacity>

                <View style={styles.appVersion}>
                    <Text style={styles.versionText}>MedSoccer v1.0.0 (SDK 54)</Text>
                    <Text style={styles.devText}>DeepMind AI Assistant</Text>
                </View>
            </ScrollView>

            {/* MODALS */}

            {/* Notifications Modal */}
            <ModalSettings
                visible={activeModal === 'notifications'}
                onClose={() => setActiveModal(null)}
                title="Notificaciones"
            >
                <View style={styles.settingRow}>
                    <View>
                        <Text style={styles.settingTitle}>Activar Notificaciones</Text>
                        <Text style={styles.settingDesc}>Recibe avisos push en tu móvil</Text>
                    </View>
                    <Switch
                        value={pushEnabled}
                        onValueChange={(val) => {
                            setPushEnabled(val);
                            updateProfile({ push_notifications_enabled: val });
                        }}
                        trackColor={{ true: '#3B82F6', false: '#E2E8F0' }}
                    />
                </View>

                <View style={styles.divider} />

                <Text style={styles.subTitle}>HORARIO DE ACTIVACIÓN</Text>
                <Text style={styles.settingDesc}>No recibirás avisos fuera de este horario</Text>

                <View style={styles.timeGroup}>
                    <View style={styles.timeInputBox}>
                        <Clock size={16} color="#64748B" />
                        <TextInput
                            style={styles.timeInput}
                            value={startTime}
                            onChangeText={setStartTime}
                            onBlur={() => updateProfile({ notifications_start_time: startTime })}
                            placeholder="08:00"
                        />
                    </View>
                    <Text style={styles.timeLabel}>hasta</Text>
                    <View style={styles.timeInputBox}>
                        <Clock size={16} color="#64748B" />
                        <TextInput
                            style={styles.timeInput}
                            value={endTime}
                            onChangeText={setEndTime}
                            onBlur={() => updateProfile({ notifications_end_time: endTime })}
                            placeholder="22:00"
                        />
                    </View>
                </View>
            </ModalSettings>

            {/* Security Modal */}
            <ModalSettings
                visible={activeModal === 'security'}
                onClose={() => setActiveModal(null)}
                title="Seguridad"
            >
                <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Nueva Contraseña</Text>
                    <View style={styles.inputWithIcon}>
                        <Lock size={18} color="#94A3B8" />
                        <TextInput
                            style={styles.textInput}
                            secureTextEntry
                            value={newPassword}
                            onChangeText={setNewPassword}
                            placeholder="Mínimo 6 caracteres"
                        />
                    </View>
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Confirmar Contraseña</Text>
                    <View style={styles.inputWithIcon}>
                        <Lock size={18} color="#94A3B8" />
                        <TextInput
                            style={styles.textInput}
                            secureTextEntry
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder="Repite la contraseña"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.primaryBtn, loading && styles.disabledBtn]}
                    onPress={handleChangePassword}
                    disabled={loading}
                >
                    {loading ? <ActivityIndicator color="white" /> : <Text style={styles.primaryBtnText}>Actualizar Contraseña</Text>}
                </TouchableOpacity>

                <View style={styles.divider} />

                <Text style={styles.subTitle}>SEGURIDAD BIOMÉTRICA</Text>

                {isCompatible ? (
                    <View style={styles.settingRow}>
                        <View style={{ flex: 1, paddingRight: 16 }}>
                            <Text style={styles.settingTitle}>Acceso Biométrico</Text>
                            <Text style={styles.settingDesc}>
                                {isBiometricEnabled
                                    ? 'Habilitado para iniciar sesión'
                                    : 'Usa FaceID/TouchID para entrar'}
                            </Text>
                        </View>
                        <Switch
                            testID="biometric-switch"
                            value={isBiometricEnabled}
                            onValueChange={(val) => {
                                console.log('Switch toggled:', val);
                                if (val) {
                                    setShowAuthConfirmModal(true);
                                } else {
                                    disableBiometrics();
                                    setIsBiometricEnabled(false);
                                }
                            }}
                            trackColor={{ true: '#3B82F6', false: '#CBD5E1' }}
                            thumbColor={'#FFFFFF'}
                            ios_backgroundColor="#CBD5E1"
                            style={{ transform: [{ scaleX: 1 }, { scaleY: 1 }] }}
                        />
                    </View>
                ) : (
                    <Text style={styles.settingDesc}>Tu dispositivo no soporta biometría</Text>
                )}

                <View style={styles.divider} />

                <Text style={styles.subTitle}>MODO DE INTERFAZ</Text>
                <View style={styles.themeContainer}>
                    {[
                        { id: 'light', label: 'Claro', icon: Globe },
                        { id: 'dark', label: 'Oscuro', icon: Clock },
                        { id: 'automatic', label: 'Automático', icon: Settings }
                    ].map((t) => (
                        <TouchableOpacity
                            key={t.id}
                            style={[styles.themeOption, theme === t.id && styles.activeThemeOption]}
                            onPress={() => {
                                setTheme(t.id as any);
                                updateProfile({ theme: t.id });
                            }}
                        >
                            <Text style={[styles.themeLabel, theme === t.id && styles.activeThemeLabel]}>
                                {t.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Password Confirmation Modal for Biometrics */}
                <Modal
                    visible={showAuthConfirmModal}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowAuthConfirmModal(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, { height: 'auto', paddingBottom: 40 }]}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Confirmar Contraseña</Text>
                                <TouchableOpacity onPress={() => setShowAuthConfirmModal(false)} style={styles.closeBtn}>
                                    <X size={20} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            <Text style={[styles.settingDesc, { marginBottom: 20 }]}>
                                Para habilitar el acceso biométrico, necesitamos verificar y guardar tu contraseña de forma segura.
                            </Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Tu Contraseña Actual</Text>
                                <View style={styles.inputWithIcon}>
                                    <Lock size={18} color="#94A3B8" />
                                    <TextInput
                                        style={styles.textInput}
                                        secureTextEntry
                                        value={authPassword}
                                        onChangeText={setAuthPassword}
                                        placeholder="••••••••"
                                    />
                                </View>
                            </View>

                            <TouchableOpacity
                                style={styles.primaryBtn}
                                onPress={handleEnableBiometrics}
                            >
                                <Text style={styles.primaryBtnText}>Habilitar FaceID</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </ModalSettings>

            {/* Language Modal */}
            <ModalSettings
                visible={activeModal === 'language'}
                onClose={() => setActiveModal(null)}
                title="Idioma / Language"
            >
                <Text style={styles.settingDesc}>Selecciona el idioma de la aplicación / Select application language</Text>
                <View style={[styles.themeContainer, { flexDirection: 'column', height: 'auto', gap: 8, marginTop: 20 }]}>
                    {[
                        { id: 'es', label: 'Español', icon: '🇪🇸' },
                        { id: 'en', label: 'English', icon: '🇬🇧' },
                        { id: 'fr', label: 'Français', icon: '🇫🇷' },
                        { id: 'ru', label: 'Русский', icon: '🇷🇺' }
                    ].map((l) => (
                        <TouchableOpacity
                            key={l.id}
                            style={[
                                styles.themeOption,
                                { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 20, height: 60, width: '100%' },
                                language === l.id && styles.activeThemeOption,
                                language === l.id && { borderColor: '#3B82F6', borderWidth: 1 }
                            ]}
                            onPress={() => {
                                setLanguage(l.id as any);
                                setActiveModal(null);
                            }}
                        >
                            <Text style={{ fontSize: 24, marginRight: 16 }}>{l.icon}</Text>
                            <Text style={[styles.themeLabel, language === l.id && styles.activeThemeLabel, { fontSize: 16 }]}>
                                {l.label}
                            </Text>
                            {language === l.id && (
                                <View style={{ marginLeft: 'auto', backgroundColor: '#EFF6FF', padding: 6, borderRadius: 20 }}>
                                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#3B82F6' }} />
                                </View>
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </ModalSettings>

            {/* Club Data Modal */}
            <ModalSettings
                visible={activeModal === 'club'}
                onClose={() => setActiveModal(null)}
                title="Datos del Club"
            >
                <View style={styles.clubHeader}>
                    <View style={styles.clubLogo}>
                        <Globe size={32} color="#0033CC" />
                    </View>
                    <Text style={styles.clubName}>{clubInfo.name}</Text>
                </View>

                <View style={styles.infoList}>
                    <InfoItem icon={MapPin} label="Ubicación" value={clubInfo.address} />
                    <InfoItem icon={Phone} label="Teléfono" value={clubInfo.phone} />
                    <InfoItem icon={Mail} label="Email Contacto" value={clubInfo.email} />
                    <InfoItem icon={Globe} label="Sitio Web" value={clubInfo.website} isLink />
                </View>
            </ModalSettings>

            {/* Help Center Modal */}
            <ModalSettings
                visible={activeModal === 'help'}
                onClose={() => setActiveModal(null)}
                title="Centro de Ayuda"
            >
                <ScrollView showsVerticalScrollIndicator={false}>
                    <HelpSection
                        title="Registro de RPE"
                        text="Después de cada entrenamiento, verás una campana en la pantalla de inicio. Pulsa sobre ella para registrar tu nivel de esfuerzo del 1 al 10."
                    />
                    <HelpSection
                        title="Diario Wellness"
                        text="Cada mañana debes registrar tu calidad de sueño, estrés y fatiga. Es vital para prevenir lesiones."
                    />
                    <HelpSection
                        title="Citas de Fisioterapia"
                        text="Tus sesiones programadas aparecen en 'Agenda'. Si no puedes asistir, contacta directamente con el club."
                    />
                    <HelpSection
                        title="Avisos Importantes"
                        text="Los mensajes directos del staff aparecerán en la pestaña 'Avisos' con un punto rojo cuando sean nuevos."
                    />

                    <TouchableOpacity
                        style={styles.supportBtn}
                        onPress={() => Linking.openURL(`mailto:${clubInfo.email}`)}
                    >
                        <Mail size={18} color="white" />
                        <Text style={styles.supportBtnText}>Contactar con Soporte</Text>
                    </TouchableOpacity>
                </ScrollView>
            </ModalSettings>
        </View>
    );
}

function ModalSettings({ visible, onClose, title, children }: any) {
    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{title}</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color="#64748B" />
                        </TouchableOpacity>
                    </View>
                    <View style={styles.modalBody}>
                        {children}
                    </View>
                </View>
            </View>
        </Modal>
    );
}

function InfoItem({ icon: Icon, label, value, isLink }: any) {
    return (
        <View style={styles.infoItem}>
            <View style={styles.infoIconBox}>
                <Icon size={18} color="#64748B" />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>{label}</Text>
                <Text style={styles.infoValue}>{value}</Text>
            </View>
            {isLink && <ExternalLink size={14} color="#0033CC" />}
        </View>
    );
}

function HelpSection({ title, text }: any) {
    return (
        <View style={styles.helpSection}>
            <Text style={styles.helpTitle}>{title}</Text>
            <Text style={styles.helpText}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    fixedHeader: {
        backgroundColor: '#0F172A',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        paddingBottom: 40,
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
    },
    headerContent: {
        paddingHorizontal: 24,
        paddingTop: 20,
        alignItems: 'center',
    },
    headerSpacer: {
        height: Platform.OS === 'ios' ? 300 : 280,
    },
    profileBox: {
        alignItems: 'center',
    },
    avatarContainer: {
        position: 'relative',
        marginBottom: 16,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#1E293B',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 4,
        borderColor: '#334155',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 15,
        elevation: 5,
        overflow: 'hidden',
    },
    avatarImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    editBadge: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: '#3B82F6',
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: '#0F172A',
    },
    userName: {
        fontSize: 24,
        fontWeight: '900',
        color: 'white',
        textTransform: 'capitalize',
    },
    userEmail: {
        fontSize: 14,
        color: '#94A3B8',
        fontWeight: '600',
        marginTop: 4,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: '800',
        color: '#94A3B8',
        letterSpacing: 2,
        marginBottom: 16,
        marginLeft: 4,
    },
    menuContainer: {
        backgroundColor: 'white',
        borderRadius: 32,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.03,
        shadowRadius: 10,
        elevation: 2,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 18,
        paddingHorizontal: 8,
    },
    menuItemBorder: {
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    menuLabel: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700',
        color: '#1E293B',
    },
    logoutBtn: {
        backgroundColor: '#FEF2F2',
        borderRadius: 24,
        padding: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#FEE2E2',
    },
    logoutIconBox: {
        marginRight: 10,
    },
    logoutText: {
        color: '#EF4444',
        fontWeight: '900',
        fontSize: 16,
    },
    appVersion: {
        alignItems: 'center',
        marginTop: 40,
    },
    versionText: {
        fontSize: 11,
        color: '#CBD5E1',
        fontWeight: '700',
    },
    devText: {
        fontSize: 10,
        color: '#E2E8F0',
        fontWeight: '600',
        marginTop: 4,
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: 'white',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        height: '70%',
        padding: 24,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: '#0F172A',
    },
    closeBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalBody: {
        flex: 1,
    },
    settingRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    settingTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1E293B',
    },
    settingDesc: {
        fontSize: 13,
        color: '#64748B',
        marginTop: 4,
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 20,
    },
    subTitle: {
        fontSize: 11,
        fontWeight: '900',
        color: '#94A3B8',
        letterSpacing: 1.5,
        marginBottom: 8,
        marginTop: 10,
    },
    timeGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 20,
        gap: 12,
    },
    timeInputBox: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 48,
    },
    timeInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 16,
        fontWeight: '700',
        color: '#1E293B',
        textAlign: 'center',
    },
    timeLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#64748B',
    },
    inputGroup: {
        marginBottom: 20,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: '#475569',
        marginBottom: 8,
    },
    inputWithIcon: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 56,
    },
    textInput: {
        flex: 1,
        marginLeft: 12,
        fontSize: 16,
        color: '#1E293B',
    },
    primaryBtn: {
        backgroundColor: '#0033CC',
        borderRadius: 16,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
    },
    primaryBtnText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '800',
    },
    disabledBtn: {
        opacity: 0.6,
    },
    clubHeader: {
        alignItems: 'center',
        marginBottom: 30,
    },
    clubLogo: {
        width: 80,
        height: 80,
        borderRadius: 24,
        backgroundColor: '#EFF6FF',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#DBEAFE',
    },
    clubName: {
        fontSize: 22,
        fontWeight: '900',
        color: '#0F172A',
    },
    infoList: {
        gap: 16,
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 20,
    },
    infoIconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    infoLabel: {
        fontSize: 11,
        fontWeight: '800',
        color: '#94A3B8',
        textTransform: 'uppercase',
        marginBottom: 2,
    },
    infoValue: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1E293B',
    },
    helpSection: {
        marginBottom: 20,
        padding: 4,
    },
    helpTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0F172A',
        marginBottom: 6,
    },
    helpText: {
        fontSize: 14,
        color: '#64748B',
        lineHeight: 20,
    },
    supportBtn: {
        backgroundColor: '#0F172A',
        borderRadius: 16,
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        marginTop: 20,
        marginBottom: 40,
    },
    supportBtnText: {
        color: 'white',
        fontSize: 15,
        fontWeight: '700',
    },
    // Theme Styles
    themeContainer: {
        flexDirection: 'row',
        backgroundColor: '#F1F5F9',
        borderRadius: 16,
        padding: 4,
        marginTop: 12,
        gap: 4,
    },
    themeOption: {
        flex: 1,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    activeThemeOption: {
        backgroundColor: 'white',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    themeLabel: {
        fontSize: 13,
        fontWeight: '700',
        color: '#64748B',
    },
    activeThemeLabel: {
        color: '#0033CC',
    }
});
