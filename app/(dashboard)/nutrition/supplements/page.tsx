export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import SupplementsClient from './SupplementsClient'

export default async function SupplementsPage() {
    const supabase = await createClient()

    // Get current user + organization
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    const { data: profile } = await supabase
        .from('profiles')
        .select('current_organization_id')
        .eq('id', user.id)
        .single()

    const organizationId = profile?.current_organization_id
    if (!organizationId) return null

    // Only supplements belonging to THIS organization's players
    const { data: supplements } = await supabase
        .from('nutrition_supplements')
        .select('*, player:players(name, photo_url), supplement_items:nutrition_supplement_items(*)')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })

    // Only players from THIS organization
    const { data: players } = await supabase
        .from('players')
        .select('id, name')
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('name')

    // Only catalog items from THIS organization
    const { data: catalog } = await supabase
        .from('supplements')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name')

    // Methodology supplement types from THIS organization or global (null)
    const { data: types } = await supabase
        .from('methodology_supplement_types')
        .select('*')
        .or(`organization_id.eq.${organizationId},organization_id.is.null`)
        .order('sort_order')

    return (
        <SupplementsClient
            initialSupplements={supplements || []}
            players={players || []}
            catalog={catalog || []}
            methodologyTypes={types || []}
        />
    )
}
