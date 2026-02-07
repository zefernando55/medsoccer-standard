'use client'

import { useEffect } from 'react'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

/**
 * Component that dynamically injects the organization's primary color
 * into the CSS variables for Tailwind to use.
 */
export default function ThemeColorManager() {
    const { organization } = useCurrentOrganization()

    useEffect(() => {
        const root = document.documentElement

        if (organization?.primary_color && organization.primary_color.startsWith('#')) {
            const color = organization.primary_color
            const hex = color.replace('#', '')

            // Standard HEX
            root.style.setProperty('--primary', color)
            root.style.setProperty('--sidebar-primary', color)

            // RGB space-separated for Tailwind opacity (modern standard compatible with Safari 16+)
            const r = parseInt(hex.substring(0, 2), 16)
            const g = parseInt(hex.substring(2, 4), 16)
            const b = parseInt(hex.substring(4, 6), 16)

            if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
                root.style.setProperty('--primary-rgb', `${r} ${g} ${b}`)
                root.style.setProperty('--ring', `${r} ${g} ${b}`)
            }
        } else {
            // Drop back to defaults from globals.css
            root.style.removeProperty('--primary-rgb')
            root.style.removeProperty('--primary')
            root.style.removeProperty('--sidebar-primary')
            root.style.removeProperty('--ring')
        }
    }, [organization])

    return null // This component doesn't render anything
}
