'use client'

import { type ReactNode } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { type Resource, type Action } from '@/lib/permissions'

interface PermissionGateProps {
    resource: Resource
    action: Action
    children: ReactNode
    fallback?: ReactNode
}

/**
 * Componente que controla la visibilidad de elementos según permisos
 * Solo renderiza children si el usuario tiene el permiso requerido
 */
export function PermissionGate({ resource, action, children, fallback = null }: PermissionGateProps) {
    const { can, loading } = usePermissions()

    if (loading) {
        return null
    }

    if (!can(resource, action)) {
        return <>{fallback}</>
    }

    return <>{children}</>
}
