'use client'

import { useState, useRef, useEffect } from 'react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { Locale } from '@/lib/i18n/dictionaries'
import { ChevronDown, Globe } from 'lucide-react'

const FLAGS: Record<Locale, string> = {
    es: '🇪🇸',
    en: '🇬🇧',
    fr: '🇫🇷',
    ru: '🇷🇺'
}

const LABELS: Record<Locale, string> = {
    es: 'ES',
    en: 'EN',
    fr: 'FR',
    ru: 'RU'
}

export default function LanguageSelector() {
    const { language, setLanguage } = useI18n()
    const [isOpen, setIsOpen] = useState(false)
    const dropdownRef = useRef<HTMLDivElement>(null)

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const handleSelect = (lang: Locale) => {
        setLanguage(lang)
        setIsOpen(false)
    }

    return (
        <div className="relative z-50" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-colors border border-slate-700/50"
            >
                <span className="text-xl leading-none">{FLAGS[language]}</span>
                <span className="text-xs font-bold text-slate-300">{LABELS[language]}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-32 bg-slate-900 border border-slate-700 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    <div className="p-1 space-y-0.5">
                        {(Object.keys(FLAGS) as Locale[]).map((lang) => (
                            <button
                                key={lang}
                                onClick={() => handleSelect(lang)}
                                className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors ${language === lang
                                    ? 'bg-blue-600/20 text-blue-400 font-bold'
                                    : 'hover:bg-slate-800 text-slate-300'
                                    }`}
                            >
                                <span className="text-lg leading-none">{FLAGS[lang]}</span>
                                <span>{LABELS[lang]}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
