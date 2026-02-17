export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import SupplementsClient from './SupplementsClient'

export default async function SupplementsPage() {
    const supabase = await createClient()

    const { data: supplements } = await supabase
        .from('nutrition_supplements')
        .select('*, player:players(name, photo_url), supplement_items:nutrition_supplement_items(*)')
        .order('created_at', { ascending: false })

    const { data: players } = await supabase
        .from('players')
        .select('id, name')
        .is('deleted_at', null)
        .order('name')

    const { data: catalog } = await supabase
        .from('supplements')
        .select('*')
        .order('name')

    // Fetch methodology types - first try org specific, then global
    let { data: types } = await supabase
        .from('methodology_supplement_types')
        .select('*')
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
