import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator, StyleSheet, Dimensions, Image, KeyboardAvoidingView, ScrollView, Platform, Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../lib/supabase';
import { Mail, Lock, ArrowRight, ScanFace, RefreshCw } from 'lucide-react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBiometrics } from '../hooks/useBiometrics';
import { useI18n } from '../context/i18n';

const { width } = Dimensions.get('window');

export default function Login() {
    const { t } = useI18n();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    // Biometrics Hook
    const { isCompatible, getStoredCredentials, authenticateWithBiometrics, enableBiometrics } = useBiometrics();
    const [canUseBiometrics, setCanUseBiometrics] = useState(false);

    useEffect(() => {
        checkBiometricsAvailability();
        checkForUpdates();
    }, []);

    const checkBiometricsAvailability = async () => {
        if (await getStoredCredentials()) {
            setCanUseBiometrics(true);
        }
    };

    const checkForUpdates = async () => {
        try {
            const update = await Updates.checkForUpdateAsync();
            if (update.isAvailable) {
                await Updates.fetchUpdateAsync();
                Alert.alert(
                    'Actualización disponible',
                    'Se ha descargado una nueva versión. La aplicación se reiniciará para aplicarla.',
                    [{ text: 'Reiniciar', onPress: () => Updates.reloadAsync() }]
                );
            }
        } catch (e) {
            console.log('Update check skipped or failed:', e);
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
                    Alert.alert(t('common.error'), t('auth.biometric_invalid'));
                    setCanUseBiometrics(false); // Disable until re-enabled
                }
            } catch (e: any) {
                Alert.alert(t('common.error'), e.message);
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
                Alert.alert(t('auth.error_title'), result.error.message);
            } else if (result?.data?.user) {
                // Login exitoso - ofrecer habilitar biometría si está disponible y no está ya habilitada
                if (isCompatible && !canUseBiometrics) {
                    Alert.alert(
                        t('auth.biometric_setup_title') || '🔐 Seguridad Mejorada',
                        t('auth.biometric_setup_message') || '¿Quieres habilitar Face ID/Touch ID para acceder más rápido y de forma segura?',
                        [
                            {
                                text: t('common.cancel') || 'Ahora no',
                                style: 'cancel'
                            },
                            {
                                text: t('auth.enable_biometric') || 'Habilitar',
                                onPress: async () => {
                                    const enabled = await enableBiometrics(email, password);
                                    if (enabled) {
                                        setCanUseBiometrics(true);
                                        Alert.alert(
                                            t('common.success') || '✅ Listo',
                                            t('auth.biometric_enabled') || 'Biometría habilitada. La próxima vez podrás acceder con Face ID/Touch ID.'
                                        );
                                    }
                                }
                            }
                        ]
                    );
                }
            }
        } catch (e: any) {
            console.error('Login error details:', e);
            Alert.alert(t('auth.network_error'), e.message || t('auth.network_error_desc'));
        } finally {
            setLoading(false);
        }
    }

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                className="flex-1"
                keyboardVerticalOffset={0}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="flex-1 px-8 justify-center py-8">
                        {/* Branding */}
                        <View className="items-center mb-8">
                            <Image
                                source={require('../assets/logo.png')}
                                style={{ width: width * 0.7, height: 100 }}
                                resizeMode="contain"
                            />
                            <Text className="text-blue-500 font-black text-[10px] tracking-[4px] mt-12 mb-2 uppercase dark:text-blue-300">{t('auth.subtitle')}</Text>
                        </View>

                        <View className="bg-white border border-slate-200 rounded-[32px] p-6 shadow-xl shadow-slate-200 dark:bg-white/5 dark:border-white/10 dark:shadow-none">
                            <Text className="text-xl font-extrabold text-slate-900 mb-6 text-center dark:text-white">{t('auth.title')}</Text>

                            <View className="mb-5">
                                <Text className="text-slate-500 font-bold text-xs mb-2 ml-1 dark:text-blue-300">{t('auth.email')}</Text>
                                <View className="flex-row items-center bg-slate-50 rounded-2xl px-4 border border-slate-200 dark:bg-white/5 dark:border-white/5">
                                    <Mail color="#94A3B8" size={20} />
                                    <TextInput
                                        className="flex-1 h-[54px] ml-3 text-base text-slate-900 font-medium dark:text-white"
                                        onChangeText={setEmail}
                                        value={email}
                                        placeholder={t('auth.email_placeholder') || 'jugador@club.com'}
                                        placeholderTextColor="#94A3B8"
                                        autoCapitalize="none"
                                        keyboardType="email-address"
                                        returnKeyType="next"
                                    />
                                </View>
                            </View>

                            <View className="mb-5">
                                <Text className="text-slate-500 font-bold text-xs mb-2 ml-1 dark:text-blue-300">{t('auth.password')}</Text>
                                <View className="flex-row items-center bg-slate-50 rounded-2xl px-4 border border-slate-200 dark:bg-white/5 dark:border-white/5">
                                    <Lock color="#94A3B8" size={20} />
                                    <TextInput
                                        className="flex-1 h-[54px] ml-3 text-base text-slate-900 font-medium dark:text-white"
                                        onChangeText={setPassword}
                                        value={password}
                                        placeholder={t('auth.password_placeholder') || '••••••••'}
                                        placeholderTextColor="#94A3B8"
                                        secureTextEntry
                                        returnKeyType="done"
                                        onSubmitEditing={signInWithEmail}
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
                                        <Text className="text-white text-lg font-black">{t('auth.login_btn')}</Text>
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
                                    <Text className="text-blue-600 font-bold text-base ml-2 dark:text-blue-400">{t('auth.biometric_login')}</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Test Account Helper */}
                        <View className="mt-8 items-center">
                            <Text className="text-slate-400 text-sm dark:text-slate-500">{t('auth.unknown_account')}</Text>
                            <TouchableOpacity onPress={() => { setEmail('demo@medsoccerpro.com'); setPassword('Demo123!'); }}>
                                <Text className="text-blue-500 font-extrabold mt-2 text-sm dark:text-blue-400">{t('auth.test_account')}</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Version Info & Update Check */}
                        <View className="mt-8 mb-8 items-center bg-slate-100/50 p-4 rounded-2xl dark:bg-white/5 border border-slate-200 dark:border-white/10">
                            <Text className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">
                                Sistema v{Constants.expoConfig?.version} • SDK {Constants.expoConfig?.sdkVersion}
                            </Text>
                            <Text className="text-[8px] font-bold text-slate-400 dark:text-slate-600 mb-1">
                                Update ID: {Updates.updateId?.substring(0, 8) || 'N/A'} • Channel: {Updates.channel || 'N/A'}
                            </Text>
                            <TouchableOpacity 
                                onPress={checkForUpdates}
                                className="flex-row items-center mt-2 px-3 py-1 bg-white border border-slate-200 rounded-lg dark:bg-slate-800 dark:border-slate-700"
                            >
                                <RefreshCw size={10} color="#64748B" />
                                <Text className="text-[10px] font-bold text-slate-500 ml-1">Check Updates</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Legal Links */}
                        <View className="mb-8 items-center">
                            <TouchableOpacity onPress={() => WebBrowser.openBrowserAsync('https://medsoccer-pro.vercel.app/privacy')}>
                                <Text className="text-slate-400 text-xs dark:text-slate-500 underline">
                                    {t('mobile.profile.privacy.policy_btn')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({});
