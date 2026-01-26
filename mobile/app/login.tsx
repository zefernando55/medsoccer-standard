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
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="flex-1 px-8 justify-center">
                {/* Branding */}
                <View className="items-center mb-12">
                    <Image
                        source={require('../assets/logo.png')}
                        style={{ width: width * 0.7, height: 100 }}
                        resizeMode="contain"
                    />
                    <Text className="text-blue-500 font-black text-xs tracking-[2px] -mt-2 uppercase dark:text-blue-300">PORTAL DEL JUGADOR</Text>
                </View>

                {/* Form Card */}
                <View className="bg-white border border-slate-200 rounded-[32px] p-6 shadow-xl shadow-slate-200 dark:bg-white/5 dark:border-white/10 dark:shadow-none">
                    <Text className="text-xl font-extrabold text-slate-900 mb-6 text-center dark:text-white">Inicia Sesión</Text>

                    <View className="mb-5">
                        <Text className="text-slate-500 font-bold text-xs mb-2 ml-1 dark:text-blue-300">Email</Text>
                        <View className="flex-row items-center bg-slate-50 rounded-2xl px-4 border border-slate-200 dark:bg-white/5 dark:border-white/5">
                            <Mail color="#94A3B8" size={20} />
                            <TextInput
                                className="flex-1 h-[54px] ml-3 text-base text-slate-900 font-medium dark:text-white"
                                onChangeText={setEmail}
                                value={email}
                                placeholder="jugador@club.com"
                                placeholderTextColor="#94A3B8"
                                autoCapitalize="none"
                                keyboardType="email-address"
                            />
                        </View>
                    </View>

                    <View className="mb-5">
                        <Text className="text-slate-500 font-bold text-xs mb-2 ml-1 dark:text-blue-300">Contraseña</Text>
                        <View className="flex-row items-center bg-slate-50 rounded-2xl px-4 border border-slate-200 dark:bg-white/5 dark:border-white/5">
                            <Lock color="#94A3B8" size={20} />
                            <TextInput
                                className="flex-1 h-[54px] ml-3 text-base text-slate-900 font-medium dark:text-white"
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
                        className={`bg-blue-600 h-[60px] rounded-2xl flex-row items-center justify-center mt-2 shadow-lg shadow-blue-300 dark:shadow-blue-900/40 ${loading ? 'opacity-60' : ''}`}
                    >
                        {loading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <>
                                <Text className="text-white text-lg font-black">Entrar al Sistema</Text>
                                <ArrowRight color="white" size={20} style={{ marginLeft: 8 }} />
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Biometric Button */}
                    {canUseBiometrics && (
                        <TouchableOpacity
                            onPress={handleBiometricLogin}
                            disabled={loading}
                            className="mt-4 py-3 bg-blue-50 rounded-2xl flex-row items-center justify-center border border-blue-100 dark:bg-white/10 dark:border-blue-500/50"
                        >
                            <ScanFace color="#2563EB" size={24} />
                            <Text className="text-blue-600 font-bold text-base ml-2 dark:text-blue-400">Ingresar con FaceID</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Test Account Helper */}
                <View className="mt-10 items-center">
                    <Text className="text-slate-400 text-sm dark:text-slate-500">¿No conoces tu cuenta?</Text>
                    <TouchableOpacity onPress={() => { setEmail('jugador@club.com'); setPassword('Jugador123!'); }}>
                        <Text className="text-blue-500 font-extrabold mt-2 text-sm dark:text-blue-400">Usar cuenta de prueba</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({});
