'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'

/**
 * Hook to manage team selection state via URL search parameters.
 * This ensures the selection is global, shareable, and survives refreshes.
 */
export function useTeamSelection() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()

    const selectedTeamId = searchParams.get('teamId')

    const setSelectedTeamId = useCallback((teamId: string | null) => {
        const params = new URLSearchParams(searchParams.toString())
        if (teamId) {
            params.set('teamId', teamId)
            localStorage.setItem('selectedTeamId', teamId)
        } else {
            params.delete('teamId')
            localStorage.removeItem('selectedTeamId')
        }
        
        router.push(`${pathname}?${params.toString()}`)
    }, [pathname, router, searchParams])

    // Load from localStorage on mount if not in URL
    useEffect(() => {
        const storedTeamId = localStorage.getItem('selectedTeamId')
        if (storedTeamId && !selectedTeamId) {
            const params = new URLSearchParams(window.location.search)
            params.set('teamId', storedTeamId)
            router.replace(`${window.location.pathname}?${params.toString()}`)
        }
    }, [selectedTeamId, router])

    return {
        selectedTeamId,
        setSelectedTeamId,
        isAllTeams: !selectedTeamId
    }
}
