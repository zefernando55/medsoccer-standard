import { createClient } from '@/lib/supabase/server'

/**
 * Get the current user's organization ID
 * This is used to scope all data operations to the user's organization
 */
export async function getCurrentOrganizationId(): Promise<string | null> {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return null
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('current_organization_id')
        .eq('id', user.id)
        .single()

    return profile?.current_organization_id || null
}

/**
 * Get the current user's organization details
 */
export async function getCurrentOrganization() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return null
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select(`
      current_organization_id,
      organizations:current_organization_id (
        id,
        name,
        slug,
        logo_url,
        settings
      )
    `)
        .eq('id', user.id)
        .single()

    return profile?.organizations || null
}

/**
 * Get all organizations the user is a member of
 */
export async function getUserOrganizations() {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return []
    }

    const { data: memberships } = await supabase
        .from('organization_members')
        .select(`
      role,
      organizations:organization_id (
        id,
        name,
        slug,
        logo_url
      )
    `)
        .eq('user_id', user.id)

    return memberships?.map(m => ({
        ...m.organizations,
        role: m.role
    })) || []
}

/**
 * Switch the user's current organization
 */
export async function switchOrganization(organizationId: string) {
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        throw new Error('Not authenticated')
    }

    // Verify user is a member of this organization
    const { data: membership } = await supabase
        .from('organization_members')
        .select('id')
        .eq('user_id', user.id)
        .eq('organization_id', organizationId)
        .single()

    if (!membership) {
        throw new Error('Not a member of this organization')
    }

    // Update current organization
    const { error } = await supabase
        .from('profiles')
        .update({ current_organization_id: organizationId })
        .eq('id', user.id)

    if (error) {
        throw error
    }

    return true
}
