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

    // Parallel fetching
    const [supplementsRes, playersRes, catalogRes, typesRes] = await Promise.all([
        supabase
            .from('nutrition_supplements')
            .select('*, player:players(name, photo_url), supplement_items:nutrition_supplement_items(*)')
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false }),
        supabase
            .from('players')
            .select('id, name')
            .eq('organization_id', organizationId)
            .is('deleted_at', null)
            .order('name'),
        supabase
            .from('supplements')
            .select('*')
            .eq('organization_id', organizationId)
            .order('name'),
        supabase
            .from('methodology_supplement_types')
            .select('*')
            .or(`organization_id.eq.${organizationId},organization_id.is.null`)
            .order('sort_order')
    ])

    const supplements = supplementsRes.data
    const players = playersRes.data
    const catalog = catalogRes.data
    const types = typesRes.data

    return (
        <SupplementsClient
            initialSupplements={supplements || []}
            players={players || []}
            catalog={catalog || []}
            methodologyTypes={types || []}
        />
    )
}
