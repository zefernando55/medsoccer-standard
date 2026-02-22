import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import VALDHub from '@/components/VALDHub'

export const dynamic = 'force-dynamic'

export default async function VALDHubPage() {
    try {
        const supabase = await createClient()

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) redirect('/login')

        // Get user profile and organization
        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('role, current_organization_id')
            .eq('id', user.id)
            .single()

        if (profileError || !profile) {
            console.error('VALDHubPage: Profile error', profileError)
            return <div className="p-8 text-center text-rose-500 font-bold">Error: No se pudo cargar tu perfil. Contacta con soporte.</div>
        }

        const organizationId = profile.current_organization_id
        if (!organizationId) {
            redirect('/assessments')
        }

        // Fetch VALD tests - REDUCED payload by excluding raw_metrics and limiting to 500
        const { data: valdTests, error: valdError } = await supabase
            .from('vald_tests')
            .select('id, player_id, test_date, test_time, device, test_type, movement, left_value, right_value, left_avg, right_avg, max_value, mean_value, imbalance_pct, l_max_rom, r_max_rom, l_avg_rom, r_avg_rom, rom_asymmetry, body_region, is_aggregated')
            .eq('organization_id', organizationId)
            .order('test_date', { ascending: false })
            .limit(2500)

        if (valdError) {
            console.error('VALDHubPage: tests fetch error', valdError)
            // Continue with empty or show error? Let's show a partial view if possible
        }

        // Fetch players summary
        const { data: players, error: playersError } = await supabase
            .from('players')
            .select('id, name, photo_url, number')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)

        if (playersError) console.error('VALDHubPage: players fetch error', playersError)

        return (
            <VALDHub
                valdTests={valdTests || []}
                players={players || []}
                organizationId={organizationId}
            />
        )
    } catch (error: any) {
        console.error('CRITICAL ERROR VALDHubPage:', error)
        return (
            <div className="p-10 text-center space-y-4">
                <h1 className="text-2xl font-black text-rose-600">Error de Renderizado en VALD Hub</h1>
                <p className="text-muted-foreground">Ocurrió un problema inesperado al cargar los datos de valoración.</p>
                <div className="bg-muted p-4 rounded-xl text-left text-xs font-mono overflow-auto max-w-2xl mx-auto border border-border">
                    {error.message}
                </div>
                <button onClick={() => redirect('/assessments')} className="btn btn-primary">Volver a Valoraciones</button>
            </div>
        )
    }
}
