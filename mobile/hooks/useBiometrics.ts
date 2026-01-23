
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useState, useEffect } from 'react';
import { Alert, Platform } from 'react-native';

const SECURE_KEY_EMAIL = 'biometric_email';
const SECURE_KEY_PASSWORD = 'biometric_password';

export function useBiometrics() {
    const [isCompatible, setIsCompatible] = useState(false);
    const [isEnrolled, setIsEnrolled] = useState(false);
    const [biometricType, setBiometricType] = useState<LocalAuthentication.AuthenticationType | null>(null);

    useEffect(() => {
        checkHardware();
    }, []);

    const checkHardware = async () => {
        try {
            const compatible = await LocalAuthentication.hasHardwareAsync();
            console.log('Biometrics - Has Hardware:', compatible);
            setIsCompatible(compatible);

            if (compatible) {
                const enrolled = await LocalAuthentication.isEnrolledAsync();
                console.log('Biometrics - Is Enrolled:', enrolled);
                setIsEnrolled(enrolled);

                const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
                console.log('Biometrics - Supported Types:', types);
                if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
                    setBiometricType(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
                } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
                    setBiometricType(LocalAuthentication.AuthenticationType.FINGERPRINT);
                }
            } else {
                console.log('Biometrics - Hardware not compatible on this device');
            }
        } catch (error) {
            console.error('Error checking biometrics:', error);
            // Fallback for some environments
            setIsCompatible(false);
        }
    };

    const enableBiometrics = async (email: string, pass: string) => {
        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Confirma tu identidad para habilitar biometría',
            });

            if (result.success) {
                await SecureStore.setItemAsync(SECURE_KEY_EMAIL, email);
                await SecureStore.setItemAsync(SECURE_KEY_PASSWORD, pass);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error enabling biometrics:', error);
            Alert.alert('Error', 'No se pudo habilitar la biometría');
            return false;
        }
    };

    const disableBiometrics = async () => {
        await SecureStore.deleteItemAsync(SECURE_KEY_EMAIL);
        await SecureStore.deleteItemAsync(SECURE_KEY_PASSWORD);
    };

    const getStoredCredentials = async () => {
        try {
            const email = await SecureStore.getItemAsync(SECURE_KEY_EMAIL);
            const password = await SecureStore.getItemAsync(SECURE_KEY_PASSWORD);
            if (email && password) {
                return { email, password };
            }
            return null;
        } catch (error) {
            return null;
        }
    };

    const authenticateWithBiometrics = async () => {
        try {
            const hasCredentials = await getStoredCredentials();
            if (!hasCredentials) {
                Alert.alert('Aviso', 'No hay credenciales guardadas para biometría');
                return null;
            }

            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Inicia sesión con biometría',
                fallbackLabel: 'Usar contraseña',
            });

            if (result.success) {
                return hasCredentials;
            }
            return null;
        } catch (error) {
            console.error('Biometric auth error:', error);
            return null;
        }
    };

    return {
        isCompatible,
        isEnrolled,
        biometricType,
        enableBiometrics,
        disableBiometrics,
        authenticateWithBiometrics,
        getStoredCredentials,
    };
}
