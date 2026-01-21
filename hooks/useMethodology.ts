'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'

export interface MethodologyPhase {
    id: string
    name_es: string
    name_en: string
    name_fr: string
    name_ru: string
    color: string
    sort_order: number
}

export interface MethodologyExerciseType {
    id: string
    type_es: string
    type_en: string
    type_fr: string
    type_ru: string
    subtype_es: string
    subtype_en: string
    subtype_fr: string
    subtype_ru: string
    sort_order: number
}

export interface MethodologyTreatmentTechnique {
    id: string
    name_es: string
    name_en: string
    name_fr: string
    name_ru: string
    sort_order: number
}

export function useMethodology() {
    const supabase = createClient()
    const { language } = useI18n()
    const [phases, setPhases] = useState<MethodologyPhase[]>([])
    const [exerciseTypes, setExerciseTypes] = useState<MethodologyExerciseType[]>([])
    const [treatments, setTreatments] = useState<MethodologyTreatmentTechnique[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        async function load() {
            try {
                const [pRes, eRes, tRes] = await Promise.all([
                    supabase.from('methodology_phases').select('*').order('sort_order'),
                    supabase.from('methodology_exercise_types').select('*').order('sort_order'),
                    supabase.from('methodology_treatment_techniques').select('*').order('sort_order')
                ])

                if (pRes.data) setPhases(pRes.data)
                if (eRes.data) setExerciseTypes(eRes.data)
                if (tRes.data) setTreatments(tRes.data)
            } catch (e) {
                console.error('Error loading methodology:', e)
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [])

    const getTranslatedName = (item: any, field: string = 'name') => {
        if (!item) return ''
        const key = `${field}_${language}`
        // Fallback to name_es if current language is empty
        return item[key] || item[`${field}_es`] || item.name_es || item.type_es || ''
    }

    const getPhaseColor = (phaseName: string) => {
        // Try to find the phase by its translated name or original name_es
        const phase = phases.find(p =>
            getTranslatedName(p) === phaseName ||
            p.name_es === phaseName ||
            p.name_en === phaseName
        )
        return phase?.color || '#3B82F6'
    }

    return {
        phases,
        exerciseTypes,
        treatments,
        loading,
        getTranslatedName,
        getPhaseColor
    }
}
