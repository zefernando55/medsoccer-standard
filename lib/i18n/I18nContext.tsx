'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import { dictionaries, Locale, locales } from './dictionaries'
import { Dictionary } from './dictionaries/es'

type DeepKeys<T> = T extends object
    ? {
        [K in keyof T]-?: K extends string
        ? `${K}` | `${K}.${DeepKeys<T[K]>}`
        : never
    }[keyof T]
    : never

// Utility to get nested value safely
function getNestedValue(obj: Record<string, any>, path: string): string {
    const value = path.split('.').reduce((prev, curr) => {
        return prev && typeof prev === 'object' ? (prev as Record<string, any>)[curr] : undefined
    }, obj)
    return typeof value === 'string' ? value : path
}

interface I18nContextProps {
    language: Locale
    setLanguage: (lang: Locale) => void
    t: (key: DeepKeys<Dictionary>, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextProps | undefined>(undefined)

export function I18nProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<Locale>('es') // Default ES

    // Load from localStorage on mount
    useEffect(() => {
        const saved = localStorage.getItem('app-language') as Locale
        if (saved && locales.includes(saved)) {
            setLanguageState(saved)
        }
    }, [])

    const setLanguage = (lang: Locale) => {
        setLanguageState(lang)
        localStorage.setItem('app-language', lang)
    }

    const t = (key: DeepKeys<Dictionary>, params?: Record<string, string | number>) => {
        const dict = dictionaries[language]
        let value = getNestedValue(dict, key)

        if (params) {
            Object.entries(params).forEach(([paramKey, paramValue]) => {
                value = value.replace(new RegExp(`{${paramKey}}`, 'g'), String(paramValue))
            })
        }

        return value
    }

    return (
        <I18nContext.Provider value={{ language, setLanguage, t }}>
            {children}
        </I18nContext.Provider>
    )
}

export function useI18n() {
    const context = useContext(I18nContext)
    if (context === undefined) {
        // Log warning in console and return fallback to prevent app crash in hydration/SSR quirks
        console.warn('⚠️ useI18n used outside provider, returning fallback. This may happen during initial SSR/Hydration.')
        return { 
            language: 'es' as Locale, 
            setLanguage: () => {}, 
            t: (key: any) => key 
        }
    }
    return context
}
