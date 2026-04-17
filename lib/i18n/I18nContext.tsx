'use client'

import React, { createContext, useContext, useState, useEffect } from 'react'
import { Locale, locales } from './dictionaries'
import type { Dictionary } from './dictionaries/es'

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
    isLoading: boolean
}

const I18nContext = createContext<I18nContextProps | undefined>(undefined)

export function I18nProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<Locale>('es') // Default
    const [dictionary, setDictionary] = useState<Dictionary | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    const loadDictionary = async (lang: Locale) => {
        setIsLoading(true)
        try {
            const dict = await import(`./dictionaries/${lang}`).then(m => m[lang])
            setDictionary(dict)
        } catch (error) {
            console.error(`Failed to load dictionary for ${lang}:`, error)
        } finally {
            setIsLoading(false)
        }
    }

    // Initial load
    useEffect(() => {
        const saved = localStorage.getItem('app-language') as Locale
        const targetLang = (saved && locales.includes(saved)) ? saved : 'es'
        setLanguageState(targetLang)
        loadDictionary(targetLang)
    }, [])

    const setLanguage = async (lang: Locale) => {
        setLanguageState(lang)
        localStorage.setItem('app-language', lang)
        await loadDictionary(lang)
    }

    const t = (key: DeepKeys<Dictionary>, params?: Record<string, string | number>) => {
        if (!dictionary) return String(key)
        
        let value = getNestedValue(dictionary, key)

        if (params) {
            Object.entries(params).forEach(([paramKey, paramValue]) => {
                value = value.replace(new RegExp(`{${paramKey}}`, 'g'), String(paramValue))
            })
        }

        return value
    }

    return (
        <I18nContext.Provider value={{ language, setLanguage, t, isLoading }}>
            {children}
        </I18nContext.Provider>
    )
}

export function useI18n() {
    const context = useContext(I18nContext)
    if (context === undefined) {
        return { 
            language: 'es' as Locale, 
            setLanguage: () => {}, 
            t: (key: any) => key,
            isLoading: false
        }
    }
    return context
}
