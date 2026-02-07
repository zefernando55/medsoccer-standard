import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dictionaries, Locale, locales } from '../lib/i18n/dictionaries';
import { Dictionary } from '../lib/i18n/dictionaries/es';

type DeepKeys<T> = T extends object
    ? {
        [K in keyof T]-?: K extends string
        ? `${K}` | `${K}.${DeepKeys<T[K]>}`
        : never
    }[keyof T]
    : never

// Utility to get nested value safely
function getNestedValue(obj: any, path: string): string {
    return path.split('.').reduce((prev, curr) => {
        return prev ? prev[curr] : null
    }, obj) as string || path
}

interface I18nContextProps {
    language: Locale
    setLanguage: (lang: Locale) => void
    t: (key: DeepKeys<Dictionary>, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextProps | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<Locale>('es');

    useEffect(() => {
        loadLanguage();
    }, []);

    const loadLanguage = async () => {
        try {
            const saved = await AsyncStorage.getItem('app-language');
            if (saved && locales.includes(saved as Locale)) {
                setLanguageState(saved as Locale);
            }
        } catch (e) {
            console.error('Failed to load language', e);
        }
    };

    const setLanguage = async (lang: Locale) => {
        setLanguageState(lang);
        try {
            await AsyncStorage.setItem('app-language', lang);
        } catch (e) {
            console.error('Failed to save language', e);
        }
    };

    const t = (key: DeepKeys<Dictionary>, params?: Record<string, string | number>) => {
        const dict = dictionaries[language];
        let val = getNestedValue(dict, key);
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                val = val.replace(`{${k}}`, String(v));
            });
        }
        return val;
    };

    return (
        <I18nContext.Provider value={{ language, setLanguage, t }}>
            {children}
        </I18nContext.Provider>
    );
}

export function useI18n() {
    const context = useContext(I18nContext);
    if (context === undefined) {
        throw new Error('useI18n must be used within an I18nProvider');
    }
    return context;
}
