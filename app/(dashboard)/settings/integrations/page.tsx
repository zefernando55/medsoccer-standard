import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Share2, Globe } from 'lucide-react'
import ExternalMappingsManager from '@/components/settings/ExternalMappingsManager'
import APIConnectionsManager from '@/components/settings/APIConnectionsManager'

export default async function IntegrationsSettingsPage() {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    // Get all players for mapping
    const { data: players } = await supabase
        .from('players')
        .select('id, name, number, photo_url')
        .order('number', { ascending: true })

    // Get existing mappings
    const { data: initialMappings } = await supabase
        .from('player_external_mapping')
        .select('*')

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link
                        href="/settings"
                        className="p-2 hover:bg-muted rounded-xl transition-all"
                    >
                        <ArrowLeft size={20} />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-black text-foreground tracking-tight">Integraciones</h1>
                        <p className="text-muted-foreground text-sm flex items-center gap-2">
                            <Share2 size={14} className="text-primary" />
                            Conecta Medsoccer Pro con tus herramientas de rendimiento
                        </p>
                    </div>
                </div>
            </div>

            <APIConnectionsManager />

            <div className="pt-4 pb-2">
                <h2 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                    <Globe size={20} className="text-primary" />
                    Mapeo de Jugadores
                </h2>
                <p className="text-muted-foreground text-xs">Víncula los IDs específicos de cada plataforma con tus jugadores</p>
            </div>

            <ExternalMappingsManager
                players={players || []}
                initialMappings={initialMappings || []}
            />
        </div>
    )
}
