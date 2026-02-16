'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
    type Role,
    type Resource,
    type Action,
    hasPermission,
    canCreate,
    canRead,
    canUpdate,
    canDelete,
    canEdit,
    getPermissions,
} from '@/lib/permissions'

interface UsePermissionsReturn {
    role: Role | null
    loading: boolean
    can: (resource: Resource, action: Action) => boolean
    canCreate: (resource: Resource) => boolean
    canRead: (resource: Resource) => boolean
    canUpdate: (resource: Resource) => boolean
    canDelete: (resource: Resource) => boolean
    canEdit: (resource: Resource) => boolean
    getPermissions: (resource: Resource) => Action[]
    isAdmin: boolean
    isSuperAdmin: boolean // New Flag
    isMedico: boolean
    isFisio: boolean
    isReadaptador: boolean
    isJugador: boolean
    isNutricionista: boolean
    isOwner: boolean
}

/**
 * Hook para verificar permisos del usuario actual
 * Obtiene el rol del usuario y expone funciones de verificación
 */
export function usePermissions(): UsePermissionsReturn {
    const [role, setRole] = useState<Role | null>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        async function fetchUserRole() {
            try {
                const { data: { user } } = await supabase.auth.getUser()

                if (!user) {
                    setRole(null)
                    setLoading(false)
                    return
                }

                // SUPER ADMIN BYPASS - RESTORED & UPGRADED
                if (user.email === 'zefernando55@gmail.com' || user.email === 'zefernando55@icloud.com') {
                    setRole('superadmin')
                    setLoading(false)
                    return
                }
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single()

                setRole(profile?.role as Role || null)
            } catch (error) {
                console.error('Error fetching user role:', error)
                setRole(null)
            } finally {
                setLoading(false)
            }
        }

        fetchUserRole()
    }, [supabase])

    return {
        role,
        loading,
        can: (resource: Resource, action: Action) => hasPermission(role, resource, action),
        canCreate: (resource: Resource) => canCreate(role, resource),
        canRead: (resource: Resource) => canRead(role, resource),
        canUpdate: (resource: Resource) => canUpdate(role, resource),
        canDelete: (resource: Resource) => canDelete(role, resource),
        canEdit: (resource: Resource) => canEdit(role, resource),
        getPermissions: (resource: Resource) => getPermissions(role, resource),
        isAdmin: role === 'admin' || role === 'superadmin',
        isSuperAdmin: role === 'superadmin',
        isMedico: role === 'medico',
        isFisio: role === 'fisio',
        isReadaptador: role === 'readaptador',
        isJugador: role === 'jugador',
        isNutricionista: role === 'nutricionista',
        isOwner: role === 'owner',
    }
}
