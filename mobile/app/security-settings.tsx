import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Alert, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Shield, Fingerprint, Lock, ChevronLeft, Trash2 } from 'lucide-react-native';
import { useBiometrics } from '../hooks/useBiometrics';
import { useI18n } from '../context/i18n';
import { useAuth } from '../context/auth';
import { supabase } from '../lib/supabase';
import { router } from 'expo-router';

export default function SecuritySettings() {
    const { t } = useI18n();
    const { signOut } = useAuth();
    const {
        isCompatible,
        isEnrolled,
        biometricType,
        enableBiometrics,
        disableBiometrics,
        getStoredCredentials
    } = useBiometrics();

    const [biometricEnabled, setBiometricEnabled] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        checkBiometricStatus();
    }, []);

    const checkBiometricStatus = async () => {
        const credentials = await getStoredCredentials();
        setBiometricEnabled(!!credentials);
    };

    const handleToggleBiometric = async (value: boolean) => {
        if (!isCompatible || !isEnrolled) {
            Alert.alert(
                t('common.error'),
                'Tu dispositivo no soporta autenticación biométrica o no tienes configurada Face ID/Touch ID.'
            );
            return;
        }

        setLoading(true);
        try {
            if (value) {
                // Habilitar - necesitamos las credenciales
                Alert.alert(
                    t('auth.biometric_setup_title'),
                    'Para habilitar la autenticación biométrica, necesitas ingresar tus credenciales.',
                    [
                        {
                            text: t('common.cancel'),
                            style: 'cancel',
                            onPress: () => setLoading(false)
                        },
                        {
                            text: 'Continuar',
                            onPress: () => {
                                // Aquí deberías mostrar un modal para ingresar email y contraseña
                                // Por ahora, mostramos un mensaje
                                Alert.alert(
                                    'Información',
                                    'Cierra sesión y vuelve a iniciar sesión para habilitar la biometría.',
                                    [{ text: 'OK', onPress: () => setLoading(false) }]
                                );
                            }
                        }
                    ]
                );
            } else {
                // Deshabilitar
                Alert.alert(
                    'Confirmar',
                    '¿Estás seguro de deshabilitar la autenticación biométrica?',
                    [
                        {
                            text: t('common.cancel'),
                            style: 'cancel',
                            onPress: () => setLoading(false)
                        },
                        {
                            text: 'Deshabilitar',
                            style: 'destructive',
                            onPress: async () => {
                                await disableBiometrics();
                                setBiometricEnabled(false);
                                setLoading(false);
                                Alert.alert(t('common.success'), 'Autenticación biométrica deshabilitada.');
                            }
                        }
                    ]
                );
            }
        } catch (error) {
            console.error('Error toggling biometric:', error);
            setLoading(false);
        }
    };

    const getBiometricTypeName = () => {
        if (biometricType === 1) return 'Touch ID';
        if (biometricType === 2) return 'Face ID';
        return 'Biometría';
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            t('mobile.profile.security.delete_confirm_title'),
            t('mobile.profile.security.delete_confirm_desc'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: t('common.delete'),
                    style: 'destructive',
                    onPress: async () => {
                        setLoading(true);
                        try {
                            // Mark for deletion in metadata
                            await supabase.auth.updateUser({
                                data: { delete_requested_at: new Date().toISOString() }
                            });

                            // Sign out
                            await signOut();

                            Alert.alert(
                                t('common.success'),
                                'Tu cuenta ha sido marcada para eliminación. No podrás volver a acceder.'
                            );

                            router.replace('/login');
                        } catch (error: any) {
                            Alert.alert('Error', error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            {/* Header */}
            <View className="flex-row items-center px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <TouchableOpacity onPress={() => router.back()} className="mr-4">
                    <ChevronLeft size={24} className="text-slate-900 dark:text-white" />
                </TouchableOpacity>
                <View className="flex-row items-center">
                    <Shield size={24} className="text-blue-600 dark:text-blue-400 mr-2" />
                    <Text className="text-xl font-black text-slate-900 dark:text-white">
                        Seguridad
                    </Text>
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                <View className="p-6">
                    {/* Biometric Authentication Card */}
                    <View className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 mb-4">
                        <View className="flex-row items-center mb-4">
                            <View className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-2xl items-center justify-center mr-4">
                                <Fingerprint size={24} className="text-blue-600 dark:text-blue-400" />
                            </View>
                            <View className="flex-1">
                                <Text className="text-lg font-black text-slate-900 dark:text-white">
                                    {getBiometricTypeName()}
                                </Text>
                                <Text className="text-sm text-slate-500 dark:text-slate-400">
                                    Acceso rápido y seguro
                                </Text>
                            </View>
                            <Switch
                                value={biometricEnabled}
                                onValueChange={handleToggleBiometric}
                                disabled={loading || !isCompatible || !isEnrolled}
                                trackColor={{ false: '#cbd5e1', true: '#3b82f6' }}
                                thumbColor={biometricEnabled ? '#ffffff' : '#f1f5f9'}
                            />
                        </View>

                        {!isCompatible && (
                            <View className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-200 dark:border-amber-800">
                                <Text className="text-sm text-amber-800 dark:text-amber-400">
                                    ⚠️ Tu dispositivo no soporta autenticación biométrica
                                </Text>
                            </View>
                        )}

                        {isCompatible && !isEnrolled && (
                            <View className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl border border-amber-200 dark:border-amber-800">
                                <Text className="text-sm text-amber-800 dark:text-amber-400">
                                    ⚠️ Configura {getBiometricTypeName()} en los ajustes de tu dispositivo
                                </Text>
                            </View>
                        )}

                        {biometricEnabled && (
                            <View className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl border border-green-200 dark:border-green-800 mt-4">
                                <Text className="text-sm font-bold text-green-800 dark:text-green-400">
                                    ✅ Autenticación biométrica activa
                                </Text>
                                <Text className="text-xs text-green-700 dark:text-green-500 mt-1">
                                    Podrás iniciar sesión con {getBiometricTypeName()} en tu próximo acceso
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* 2FA Info Card */}
                    <View className="bg-blue-50 dark:bg-blue-900/20 rounded-3xl p-6 border border-blue-200 dark:border-blue-800">
                        <View className="flex-row items-start">
                            <Lock size={20} className="text-blue-600 dark:text-blue-400 mr-3 mt-1" />
                            <View className="flex-1">
                                <Text className="text-sm font-bold text-blue-900 dark:text-blue-400 mb-2">
                                    Autenticación de Dos Factores (2FA)
                                </Text>
                                <Text className="text-xs text-blue-800 dark:text-blue-500 leading-relaxed">
                                    La autenticación biométrica cumple con los requisitos de seguridad 2FA,
                                    proporcionando una capa adicional de protección sin complicar el acceso.
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Benefits List */}
                    <View className="mt-6">
                        <Text className="text-sm font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4 px-2">
                            Beneficios
                        </Text>

                        {[
                            { icon: '🚀', title: 'Acceso instantáneo', desc: 'Inicia sesión en segundos' },
                            { icon: '🔐', title: 'Máxima seguridad', desc: 'Protección biométrica avanzada' },
                            { icon: '✨', title: 'Sin contraseñas', desc: 'No necesitas recordar tu contraseña' },
                        ].map((benefit, index) => (
                            <View
                                key={index}
                                className="bg-white dark:bg-slate-900 rounded-2xl p-4 mb-3 border border-slate-200 dark:border-slate-800 flex-row items-center"
                            >
                                <Text className="text-2xl mr-4">{benefit.icon}</Text>
                                <View className="flex-1">
                                    <Text className="text-sm font-bold text-slate-900 dark:text-white">
                                        {benefit.title}
                                    </Text>
                                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                                        {benefit.desc}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>

                    {/* Danger Zone */}
                    <View className="mt-8 mb-10">
                        <Text className="text-sm font-black text-red-500 uppercase tracking-wider mb-4 px-2">
                            {t('mobile.profile.security.delete_account_title')}
                        </Text>
                        <View className="bg-red-50 dark:bg-red-900/10 rounded-3xl p-6 border border-red-100 dark:border-red-900/30">
                            <View className="flex-row items-start mb-4">
                                <Trash2 size={24} className="text-red-500 mr-4" />
                                <View className="flex-1">
                                    <Text className="text-base font-bold text-red-600 dark:text-red-400">
                                        Borrar Cuenta
                                    </Text>
                                    <Text className="text-sm text-red-500/80 dark:text-red-400/60 leading-relaxed mt-1">
                                        {t('mobile.profile.security.delete_account_desc')}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                onPress={handleDeleteAccount}
                                className="bg-red-500 py-4 rounded-2xl items-center shadow-lg shadow-red-200 dark:shadow-none"
                            >
                                <Text className="text-white font-black text-sm uppercase">
                                    {t('mobile.profile.security.delete_account_btn')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
