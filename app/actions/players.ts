'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

/**
 * Assigns a player to multiple teams.
 */
export async function assignPlayerToTeams(playerId: string, teamIds: string[]) {
    const supabase = await createClient()
    
    // 1. Delete existing assignments
    const { error: deleteError } = await supabase
        .from('player_teams')
        .delete()
        .eq('player_id', playerId)

    if (deleteError) throw deleteError

    if (teamIds.length === 0) return { success: true }

    // 2. Insert new assignments
    const assignments = teamIds.map((teamId, index) => ({
        player_id: playerId,
        team_id: teamId,
        is_primary: index === 0 // First one is primary by default
    }))

    const { error: insertError } = await supabase
        .from('player_teams')
        .insert(assignments)

    if (insertError) throw insertError

    return { success: true }
}

/**
 * Gets the teams assigned to a player.
 */
export async function getPlayerTeams(playerId: string) {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('player_teams')
        .select('team_id')
        .eq('player_id', playerId)

    if (error) throw error
    return data.map(d => d.team_id)
}
