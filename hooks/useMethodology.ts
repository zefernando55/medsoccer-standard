'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'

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
    const { organizationId } = useOrganizationId() // Assuming this hook exists and is exported
    const [phases, setPhases] = useState<MethodologyPhase[]>([])
    const [exerciseTypes, setExerciseTypes] = useState<MethodologyExerciseType[]>([])
    const [treatments, setTreatments] = useState<MethodologyTreatmentTechnique[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        async function load() {
            if (!organizationId) return

            setLoading(true)
            try {
                // 1. Try fetching Organization Specific Config
                const [pRes, eRes, tRes] = await Promise.all([
                    supabase.from('methodology_phases').select('*').eq('organization_id', organizationId).order('sort_order'),
                    supabase.from('methodology_exercise_types').select('*').eq('organization_id', organizationId).order('sort_order'),
                    supabase.from('methodology_treatment_techniques').select('*').eq('organization_id', organizationId).order('sort_order')
                ])

                let pData = pRes.data || []
                let eData = eRes.data || []
                let tData = tRes.data || []

                // 2. Fallback to Global Defaults (null organization_id)
                if (pData.length === 0 && eData.length === 0 && tData.length === 0) {
                    const [pDef, eDef, tDef] = await Promise.all([
                        supabase.from('methodology_phases').select('*').is('organization_id', null).order('sort_order'),
                        supabase.from('methodology_exercise_types').select('*').is('organization_id', null).order('sort_order'),
                        supabase.from('methodology_treatment_techniques').select('*').is('organization_id', null).order('sort_order')
                    ])

                    pData = pDef.data || []
                    eData = eDef.data || []
                    tData = tDef.data || []

                    // 3. Fallback to Specific Default Org if globals are empty (Edge case)
                    if (pData.length === 0) {
                        const [pDeportivo, eDeportivo, tDeportivo] = await Promise.all([
                            supabase.from('methodology_phases').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order'),
                            supabase.from('methodology_exercise_types').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order'),
                            supabase.from('methodology_treatment_techniques').select('*').eq('organization_id', '00000000-0000-0000-0000-000000000001').order('sort_order')
                        ]);
                        pData = pDeportivo.data || []
                        eData = eDeportivo.data || []
                        tData = tDeportivo.data || []
                    }
                }

                setPhases(pData)
                setExerciseTypes(eData)
                setTreatments(tData)
            } catch (e) {
                console.error('Error loading methodology:', e)
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [organizationId])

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
