'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { PLAN_LIMITS, PlanName } from '@/lib/plans'

/**
 * Checks if the current authenticated user is a superadmin.
 */
async function checkSuperAdmin() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return false

    // Bypass for main user
    if (user.email === 'zefernando55@gmail.com') return true

    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

    return profile?.role === 'superadmin' || profile?.role === 'admin'
}

/**
 * Checks if the current user is an admin or owner of a specific organization.
 */
async function checkOrgAdmin(orgId: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return false

    // Super admin bypass
    const isSuper = await checkSuperAdmin()
    if (isSuper) return true

    const { data: membership } = await supabase
        .from('organization_members')
        .select('role')
        .eq('organization_id', orgId)
        .eq('user_id', user.id)
        .single()

    return membership?.role === 'owner' || membership?.role === 'admin'
}

/**
 * Creates a new organization.
 */
export async function createOrganization(data: { name: string, slug: string, plan: string, logo_url?: string }) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        const { data: org, error } = await adminClient
            .from('organizations')
            .insert({
                name: data.name,
                slug: data.slug,
                plan: data.plan,
                logo_url: data.logo_url || null,
                is_active: true
            })
            .select()
            .single()

        if (error) {
            console.error('Error in createOrganization:', error)
            return { success: false, message: error.message || 'Error al crear la organización' }
        }

        revalidatePath('/admin/organizations')
        return { success: true, data: org }
    } catch (error: any) {
        console.error('Unexpected error in createOrganization:', error)
        return { success: false, message: error.message || 'Error inesperado' }
    }
}

/**
 * Invites a user to the platform and assigns them to an organization.
 * Refined to handle cases where user already exists.
 */
export async function inviteUserToOrg(
    email: string,
    role: string,
    orgId: string,
    fullName: string
) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) {
        return { success: false, message: 'No autorizado' }
    }

    const adminClient = createAdminClient()

    try {
        // 1. Check if user already exists in profiles (application level)
        const { data: existingProfile } = await adminClient
            .from('profiles')
            .select('id')
            .eq('email', email)
            .single()

        let userId: string

        if (existingProfile) {
            userId = existingProfile.id
            console.log('User already exists in profiles, using ID:', userId)
        } else {
            // 2. Try to invite user via email
            const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
                email,
                {
                    data: {
                        full_name: fullName,
                        role: role,
                        organization_id: orgId
                    },
                    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/setup-password`
                }
            )

            if (inviteError) {
                // If user already exists in Auth but not in profiles (e.g. deleted from app but not auth)
                if (inviteError.message.includes('already registered')) {
                    // Fetch user from Auth by email
                    const { data: authUsers, error: listError } = await adminClient.auth.admin.listUsers()
                    if (listError) throw listError

                    const authUser = authUsers.users.find((u: any) => u.email === email)
                    if (!authUser) throw new Error('Usuario registrado pero no encontrado en Auth')

                    userId = authUser.id
                } else {
                    throw inviteError
                }
            } else {
                userId = inviteData.user.id
            }
        }

        // 3. Upsert Profile (Ensure it exists and has the correct info)
        const { error: profileError } = await adminClient
            .from('profiles')
            .upsert({
                id: userId,
                email: email,
                full_name: fullName,
                role: role,
                current_organization_id: orgId,
                updated_at: new Date().toISOString()
            })

        if (profileError) throw profileError

        // 4. Add to organization_members
        const { error: memberError } = await adminClient
            .from('organization_members')
            .upsert({
                organization_id: orgId,
                user_id: userId,
                role: role === 'admin' ? 'owner' : 'staff'
            }, {
                onConflict: 'organization_id,user_id'
            })

        if (memberError) throw memberError

        revalidatePath('/admin/organizations/[id]', 'page')
        revalidatePath('/admin/users')

        return {
            success: true,
            message: existingProfile
                ? `El usuario ya existía y ha sido vinculado a la organización.`
                : `Invitación enviada exitosamente a ${email}. Revisa tu bandeja de entrada.`
        }
    } catch (error: any) {
        console.error('Error inviting user:', error)
        return { success: false, message: error.message || 'Error al invitar usuario' }
    }
}

/**
 * Updates an organization's details.
 */
export async function updateOrganization(orgId: string, data: any) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        const { error } = await adminClient
            .from('organizations')
            .update({
                ...data,
                updated_at: new Date().toISOString()
            })
            .eq('id', orgId)

        if (error) {
            console.error('Error updating organization:', error)
            return { success: false, message: `Error DB: ${error.message} (${error.code})` }
        }
        revalidatePath('/admin/organizations')
        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, message: 'Organización actualizada' }
    } catch (error: any) {
        console.error('Unexpected error in updateOrganization:', error)
        return { success: false, message: error.message || 'Error inesperado al actualizar' }
    }
}


/**
 * Deletes an organization and all its data.
 */
export async function deleteOrganization(orgId: string) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        const { error } = await adminClient
            .from('organizations')
            .delete()
            .eq('id', orgId)

        if (error) throw error
        revalidatePath('/admin/organizations')
        return { success: true, message: 'Organización eliminada' }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}

/**
 * Removes a user from an organization.
 */
export async function removeUserFromOrg(orgId: string, userId: string) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        const { error } = await adminClient
            .from('organization_members')
            .delete()
            .eq('organization_id', orgId)
            .eq('user_id', userId)

        if (error) throw error
        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, message: 'Usuario eliminado del club' }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}

/**
 * Updates a user's role in an organization.
 */
export async function updateUserRole(orgId: string, userId: string, role: string) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        const { error } = await adminClient
            .from('organization_members')
            .update({ role })
            .eq('organization_id', orgId)
            .eq('user_id', userId)

        if (error) throw error

        // Also update profile role to keep in sync if it's not superadmin or something special
        await adminClient.from('profiles').update({ role }).eq('id', userId)

        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, message: 'Rol actualizado' }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}

/**
 * Updates an organization member's data (email, name, role).
 */
export async function updateOrgMember(orgId: string, userId: string, data: { email: string, full_name: string, role: string }) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        // 1. Update Auth user (email)
        const { error: authError } = await adminClient.auth.admin.updateUserById(userId, {
            email: data.email,
            user_metadata: { full_name: data.full_name }
        })
        if (authError) throw authError

        // 2. Update Profile (email, name, role)
        const { error: profileError } = await adminClient
            .from('profiles')
            .update({
                email: data.email,
                full_name: data.full_name,
                role: data.role
            })
            .eq('id', userId)
        if (profileError) throw profileError

        // 3. Update Organization Member (role)
        const { error: memberError } = await adminClient
            .from('organization_members')
            .update({ role: data.role })
            .eq('organization_id', orgId)
            .eq('user_id', userId)
        if (memberError) throw memberError

        revalidatePath(`/admin/organizations/${orgId}`)
        revalidatePath('/admin/users')
        return { success: true, message: 'Miembro actualizado correctamente' }
    } catch (error: any) {
        console.error('Error updating member:', error)
        return { success: false, message: error.message || 'Error al actualizar miembro' }
    }
}

/**
 * Deletes a user from an organization by an org admin.
 * Removes from staff, organization_members, profiles AND auth.users.
 */
export async function deleteOrgUser(userId: string, orgId: string) {
    const supabase = await createClient()
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (!currentUser) return { success: false, message: 'No autenticado' }

    // Check if caller is org admin / owner / superadmin
    const { data: membership } = await supabase
        .from('organization_members')
        .select('role')
        .eq('organization_id', orgId)
        .eq('user_id', currentUser.id)
        .single()

    const { data: callerProfile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', currentUser.id)
        .single()

    const isSuperAdmin = callerProfile?.role === 'superadmin' || callerProfile?.role === 'admin' || currentUser.email === 'zefernando55@gmail.com'
    const isOrgAdmin = membership?.role === 'owner' || membership?.role === 'admin'

    if (!isSuperAdmin && !isOrgAdmin) {
        return { success: false, message: 'No tienes permisos para eliminar usuarios' }
    }

    // Prevent deleting yourself
    if (userId === currentUser.id) {
        return { success: false, message: 'No puedes eliminarte a ti mismo' }
    }

    const adminClient = createAdminClient()
    try {
        // 1. Delete from staff table.
        //    IMPORTANT: /api/users creates staff with id = auth_user_id (not a separate user_id col).
        //    So we delete matching EITHER id OR user_id to cover both patterns.
        await adminClient.from('staff')
            .delete()
            .eq('organization_id', orgId)
            .or(`id.eq.${userId},user_id.eq.${userId}`)

        // 2. Remove from organization_members
        await adminClient.from('organization_members').delete().eq('user_id', userId).eq('organization_id', orgId)

        // 3. Check if user belongs to other orgs - if not, delete profile and auth user
        const { count } = await adminClient
            .from('organization_members')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)

        if (count === 0 || count === null) {
            // User has no other orgs, delete completely
            await adminClient.from('profiles').delete().eq('id', userId)
            const { error: authError } = await adminClient.auth.admin.deleteUser(userId)
            if (authError) throw authError
        }

        revalidatePath('/settings')
        revalidatePath('/settings/staff')
        return { success: true, message: 'Usuario eliminado correctamente' }
    } catch (error: any) {
        console.error('Error deleting org user:', error)
        return { success: false, message: error.message || 'Error al eliminar usuario' }
    }
}

/**
 * Deletes a user completely from the platform (Auth and Profile).
 */
export async function deleteUser(userId: string) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        // 1. Delete from organization_members (Safety, though cascade should handle it)
        await adminClient.from('organization_members').delete().eq('user_id', userId)

        // 2. Delete from profiles (Explicit cleanup)
        await adminClient.from('profiles').delete().eq('id', userId)

        // 3. Delete from Auth (The master record)
        const { error: authError } = await adminClient.auth.admin.deleteUser(userId)
        if (authError) throw authError

        revalidatePath('/admin/users')
        return { success: true, message: 'Usuario eliminado permanentemente' }
    } catch (error: any) {
        console.error('Error deleting user:', error)
        return { success: false, message: error.message }
    }
}

/**
 * Resends an invitation email to an existing user.
 */
export async function resendInvitation(email: string) {
    const isAuthorized = await checkSuperAdmin()
    if (!isAuthorized) {
        return { success: false, message: 'No autorizado' }
    }

    const adminClient = createAdminClient()

    try {
        console.log('Attempting to resend invite to:', email)

        // Try inviting again. This triggers Supabase's invite email.
        const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
            email,
            {
                redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/setup-password`
            }
        )

        if (error) {
            console.error('Supabase invite error:', error)
            if (error.message.includes('already registered') || error.status === 422) {
                return {
                    success: false,
                    message: 'El usuario ya está registrado en el sistema. Debe usar "Olvidé mi contraseña" en la pantalla de inicio de sesión para establecer una nueva.'
                }
            }
            throw error
        }

        return { success: true, message: `Correo de invitación enviado exitosamente a ${email}.` }
    } catch (error: any) {
        console.error('Error resending invite:', error)
        return { success: false, message: error.message || 'Error al enviar el correo' }
    }
}

/**
 * Creates a new team within an organization.
 */
export async function createTeam(orgId: string, data: { name: string, color?: string, is_default?: boolean }) {
    const isAuthorized = await checkOrgAdmin(orgId) 
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        // 1. Get current count and limit
        const { data: org, error: orgError } = await adminClient
            .from('organizations')
            .select('plan, plan_max_teams')
            .eq('id', orgId)
            .single()

        if (orgError) throw orgError

        const { count, error: countError } = await adminClient
            .from('teams')
            .select('*', { count: 'exact', head: true })
            .eq('organization_id', orgId)

        if (countError) throw countError

        const limit = org.plan_max_teams || PLAN_LIMITS[org.plan as PlanName]?.maxTeams || 1

        if (count !== null && count >= limit) {
            return { success: false, message: `Límite de equipos alcanzado para este plan (${limit})` }
        }

        // 2. If this is default, unset other defaults
        if (data.is_default) {
            await adminClient
                .from('teams')
                .update({ is_default: false })
                .eq('organization_id', orgId)
        }

        // 3. Insert
        const { data: team, error } = await adminClient
            .from('teams')
            .insert({
                organization_id: orgId,
                name: data.name,
                color: data.color || '#3B82F6',
                is_default: data.is_default || false
            })
            .select()
            .single()

        if (error) throw error

        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, data: team }
    } catch (error: any) {
        console.error('Error in createTeam:', error)
        return { success: false, message: error.message || 'Error al crear el equipo' }
    }
}

/**
 * Updates a team's details.
 */
export async function updateTeam(orgId: string, teamId: string, data: { name?: string, color?: string, is_default?: boolean }) {
    const isAuthorized = await checkOrgAdmin(orgId)
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        // If setting as default, unset others
        if (data.is_default) {
            await adminClient
                .from('teams')
                .update({ is_default: false })
                .eq('organization_id', orgId)
        }

        const { error } = await adminClient
            .from('teams')
            .update({
                ...data,
                updated_at: new Date().toISOString()
            })
            .eq('id', teamId)
            .eq('organization_id', orgId)

        if (error) throw error

        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, message: 'Equipo actualizado' }
    } catch (error: any) {
        console.error('Error in updateTeam:', error)
        return { success: false, message: error.message || 'Error al actualizar el equipo' }
    }
}

/**
 * Deletes a team.
 */
export async function deleteTeam(orgId: string, teamId: string) {
    const isAuthorized = await checkOrgAdmin(orgId)
    if (!isAuthorized) return { success: false, message: 'No autorizado' }

    const adminClient = createAdminClient()
    try {
        // Prevent deleting the default team if it's the only one? 
        // Or just let it happen and handle it in the UI.
        
        const { error } = await adminClient
            .from('teams')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', teamId)
            .eq('organization_id', orgId)

        if (error) throw error

        revalidatePath(`/admin/organizations/${orgId}`)
        return { success: true, message: 'Equipo eliminado' }
    } catch (error: any) {
        console.error('Error in deleteTeam:', error)
        return { success: false, message: error.message || 'Error al eliminar el equipo' }
    }
}


