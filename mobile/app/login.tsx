import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator, StyleSheet, Dimensions, Image } from 'react-native';
import { supabase } from '../lib/supabase';
import { Mail, Lock, ArrowRight, ScanFace } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBiometrics } from '../hooks/useBiometrics';

const { width } = Dimensions.get('window');

export default function Login() {
    const [email, setEmail] = useState('jugador@club.com');
    const [password, setPassword] = useState('Jugador123!');
    const [loading, setLoading] = useState(false);

    // Biometrics Hook
    const { isCompatible, getStoredCredentials, authenticateWithBiometrics } = useBiometrics();
    const [canUseBiometrics, setCanUseBiometrics] = useState(false);

    useEffect(() => {
        checkBiometricsAvailability();
    }, []);

    const checkBiometricsAvailability = async () => {
        if (await getStoredCredentials()) {
            setCanUseBiometrics(true);
        }
    };

    const handleBiometricLogin = async () => {
        if (loading) return;

        const credentials = await authenticateWithBiometrics();
        if (credentials) {
            setLoading(true);
            try {
                const { error } = await supabase.auth.signInWithPassword({
                    email: credentials.email,
                    password: credentials.password
                });

                if (error) {
                    Alert.alert('Error', 'Las credenciales guardadas ya no son válidas. Por favor inicia sesión manualmente.');
                    setCanUseBiometrics(false); // Disable until re-enabled
                }
            } catch (e: any) {
                Alert.alert('Error', e.message);
            } finally {
                setLoading(false);
            }
        }
    };

    async function signInWithEmail() {
        if (loading) return;
        setLoading(true);
        try {
            console.log('Intentando login con:', email);

            const loginPromise = supabase.auth.signInWithPassword({
                email,
                password,
            });

            // Timeout de 30 segundos como seguridad
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Timeout de conexión a Supabase (30s)')), 30000)
            );

            const result = await Promise.race([loginPromise, timeoutPromise]) as any;

            console.log('Resultado login:', { hasData: !!result?.data, error: result?.error });

            if (result?.error) {
                Alert.alert('Error de Autenticación', result.error.message);
            }
        } catch (e: any) {
            console.error('Login error details:', e);
            Alert.alert('Error de Red', e.message || 'No se pudo conectar con el servidor. Verifica tu conexión a internet.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                {/* Branding */}
                <View style={styles.brandContainer}>
                    <Image
                        source={require('../assets/logo.png')}
                        style={styles.logoImage}
                        resizeMode="contain"
                    />
                    <Text style={styles.brandTagline}>PORTAL DEL JUGADOR</Text>
                </View>

                {/* Form Card */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Inicia Sesión</Text>

                    <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Email</Text>
                        <View style={styles.inputWrapper}>
                            <Mail color="#94A3B8" size={20} />
                            <TextInput
                                style={styles.input}
                                onChangeText={setEmail}
                                value={email}
                                placeholder="jugador@club.com"
                                placeholderTextColor="#94A3B8"
                                autoCapitalize="none"
                                keyboardType="email-address"
                            />
                        </View>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Contraseña</Text>
                        <View style={styles.inputWrapper}>
                            <Lock color="#94A3B8" size={20} />
                            <TextInput
                                style={styles.input}
                                onChangeText={setPassword}
                                value={password}
                                placeholder="••••••••"
                                placeholderTextColor="#94A3B8"
                                secureTextEntry
                            />
                        </View>
                    </View>

                    <TouchableOpacity
                        onPress={signInWithEmail}
                        disabled={loading}
                        style={[styles.button, loading && styles.buttonDisabled]}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <>
                                <Text style={styles.buttonText}>Entrar al Sistema</Text>
                                <ArrowRight color="white" size={20} style={{ marginLeft: 8 }} />
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Biometric Button */}
                    {canUseBiometrics && (
                        <TouchableOpacity
                            onPress={handleBiometricLogin}
                            disabled={loading}
                            style={styles.biometricButton}
                        >
                            <ScanFace color="#0033CC" size={24} />
                            <Text style={styles.biometricText}>Ingresar con FaceID</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Simple test button to ensure JS is running */}
                <TouchableOpacity
                    onPress={() => Alert.alert('Test', 'JS OK')}
                    style={{ marginTop: 20, padding: 10, backgroundColor: '#333', borderRadius: 10, alignItems: 'center' }}
                >
                    <Text style={{ color: 'white' }}>Verificar JS</Text>
                </TouchableOpacity>

                {/* Test Account Helper */}
                <View style={styles.footer}>
                    <Text style={styles.footerText}>¿No conoces tu cuenta?</Text>
                    <TouchableOpacity onPress={() => { setEmail('jugador@club.com'); setPassword('Jugador123!'); }}>
                        <Text style={styles.testAccountLink}>Usar cuenta de prueba</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0F172A',
    },
    content: {
        flex: 1,
        padding: 30,
        justifyContent: 'center',
    },
    brandContainer: {
        alignItems: 'center',
        marginBottom: 50,
    },
    logoImage: {
        width: width * 0.7,
        height: 100,
    },
    brandTagline: {
        color: '#93C5FD',
        fontSize: 12,
        fontWeight: '900',
        marginTop: -10,
        letterSpacing: 2,
    },
    card: {
        backgroundColor: 'rgba(255,255,255,0.03)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 32,
        padding: 24,
    },
    cardTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: 'white',
        marginBottom: 24,
        textAlign: 'center',
    },
    inputGroup: {
        marginBottom: 20,
    },
    inputLabel: {
        color: '#93C5FD',
        fontWeight: 'bold',
        fontSize: 12,
        marginBottom: 8,
        marginLeft: 4,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    input: {
        flex: 1,
        height: 54,
        color: 'white',
        marginLeft: 12,
        fontSize: 16,
        fontWeight: '500',
    },
    button: {
        backgroundColor: '#0033CC',
        height: 60,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        shadowColor: '#0033CC',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '800',
    },
    footer: {
        marginTop: 40,
        alignItems: 'center',
    },
    footerText: {
        color: '#64748B',
        fontSize: 14,
    },
    testAccountLink: {
        color: '#3B82F6',
        fontWeight: '800',
        marginTop: 8,
        fontSize: 14,
    },
    biometricButton: {
        marginTop: 16,
        padding: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#0033CC',
    },
    biometricText: {
        color: '#0033CC',
        fontWeight: '700',
        marginLeft: 10,
        fontSize: 16,
    },
});
