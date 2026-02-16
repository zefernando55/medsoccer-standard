'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Share2, Globe, Loader2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import APIConnectionsManager from './APIConnectionsManager'
import ExternalMappingsManager from './ExternalMappingsManager'

export default function IntegrationsTab() {
    const { t } = useI18n()
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(true)
    const [players, setPlayers] = useState<any[]>([])
    const [mappings, setMappings] = useState<any[]>([])

    useEffect(() => {
        if (organizationId) {
            fetchData()
        }
    }, [organizationId])

    const fetchData = async () => {
        setLoading(true)
        try {
            const [pRes, mRes] = await Promise.all([
                supabase
                    .from('players')
                    .select('id, name, number, photo_url')
                    .eq('organization_id', organizationId)
                    .order('number', { ascending: true }),
                supabase
                    .from('player_external_mapping')
                    .select('*')
                    .eq('organization_id', organizationId)
            ])

            if (pRes.data) setPlayers(pRes.data)
            if (mRes.data) setMappings(mRes.data)
        } catch (error) {
            console.error('Error fetching integrations data:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="bg-primary/5 dark:bg-blue-900/10 p-6 rounded-2xl border border-blue-100 dark:border-blue-900/30 flex items-start gap-4 mb-4">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-primary dark:text-blue-400">
                    <Share2 className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-blue-900 dark:text-blue-400">Integraciones de Datos</h3>
                    <p className="text-sm text-blue-800/70 dark:text-blue-400/60 leading-relaxed">
                        Conecta Medsoccer Pro con VALD Performance y Catapult OpenField para sincronizar métricas automáticamente.
                    </p>
                </div>
            </div>

            <APIConnectionsManager />

            <div className="pt-8 pb-4">
                <h2 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                    <Globe size={24} className="text-primary" />
                    Mapeo de Jugadores
                </h2>
                <p className="text-muted-foreground text-sm">Víncula los IDs de plataformas externas con tus jugadores locales</p>
            </div>

            <ExternalMappingsManager
                players={players}
                initialMappings={mappings}
            />
        </div>
    )
}
