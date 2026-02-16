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

    // Get user profile - This logic is identical to players/page.tsx
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Fallback for Super Admin (Same as players/page.tsx)
    const isMasterAdmin = ['zefernando55@gmail.com', 'zefernando55@icloud.com'].includes(user.email || '')
    const isSuperAdmin = profile?.role === 'superadmin' || isMasterAdmin

    if (!organizationId && isSuperAdmin) {
        const { data: firstOrg } = await supabase.from('organizations').select('id').limit(1).single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return (
            <div className="p-8 space-y-4">
                <Link href="/settings" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                    <ArrowLeft size={16} /> Volver
                </Link>
                <div className="bg-card border border-border p-12 rounded-[2rem] text-center">
                    <p className="text-muted-foreground font-bold">No hay una organización activa vinculada a tu perfil.</p>
                    <p className="text-xs text-muted-foreground mt-2">Por favor, selecciona una organización en tu perfil antes de configurar integraciones.</p>
                </div>
            </div>
        )
    }

    // FETCH PLAYERS (Using the same organizationId as players screen)
    let playersQuery = supabase
        .from('players')
        .select('id, name, number, photo_url, organization_id')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)

    // If user is a player, only show them (unlikely for settings but good for safety)
    if (profile?.role === 'jugador') {
        playersQuery = playersQuery.eq('user_id', user.id)
    }

    const { data: players, error: playersError } = await playersQuery.order('name', { ascending: true })

    if (playersError) {
        console.error('[Integrations] Error fetching players:', playersError)
    }

    // FETCH MAPPINGS
    const { data: initialMappings } = await supabase
        .from('player_external_mapping')
        .select('*')
        .eq('organization_id', organizationId)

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

            <APIConnectionsManager players={players || []} />

            <div className="pt-4 pb-2">
                <h2 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                    <Globe size={20} className="text-primary" />
                    Mapeo de Jugadores
                </h2>
                <p className="text-muted-foreground text-xs">Víncula los IDs específicos de cada plataforma con tus jugadores de la organización actual</p>
            </div>

            <ExternalMappingsManager
                players={players || []}
                initialMappings={initialMappings || []}
            />
        </div>
    )
}
