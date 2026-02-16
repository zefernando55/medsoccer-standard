'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { usePermissions } from '@/hooks/usePermissions'
import { ChevronsUpDown, Check, Building2, ShieldCheck, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface Organization {
    id: string
    name: string
    logo_url: string | null
    slug: string
    role?: string // Role in that org
}

export default function OrganizationSwitcher() {
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const { isSuperAdmin, loading: permLoading } = usePermissions()
    const supabase = createClient()
    const router = useRouter()

    const [isOpen, setIsOpen] = useState(false)
    const [organizations, setOrganizations] = useState<Organization[]>([])
    const [switching, setSwitching] = useState(false)

    useEffect(() => {
        if (!isOpen) return // Only load when opened

        async function loadOrgs() {
            // If Super Admin, fetch ALL active organizations using our RPC
            if (isSuperAdmin) {
                const { data, error } = await supabase.rpc('get_admin_organizations')
                if (!error && data) {
                    setOrganizations(data)
                }
            } else {
                // Normal user: fetch my memberships
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) return

                const { data, error } = await supabase
                    .from('organization_members')
                    .select('organization:organizations(id, name, logo_url, slug), role')
                    .eq('user_id', user.id)

                if (!error && data) {
                    const orgs = data.map((item: any) => ({
                        ...item.organization,
                        role: item.role
                    }))
                    setOrganizations(orgs)
                }
            }
        }

        loadOrgs()
    }, [isOpen, isSuperAdmin, supabase])

    const handleSwitch = async (orgId: string) => {
        setSwitching(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Update profile's current organization
            const { error } = await supabase
                .from('profiles')
                .update({ current_organization_id: orgId })
                .eq('id', user.id)

            if (error) throw error

            // Update local state and reload
            setIsOpen(false)
            window.location.href = '/' // Hard reload to ensure context refresh
        } catch (error) {
            console.error('Error switching organization:', error)
            setSwitching(false)
        }
    }

    if (orgLoading || permLoading) return null

    return (
        <div className="relative px-4 pb-4">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-sidebar-accent transition-colors border border-sidebar-border group"
            >
                <div className="flex items-center gap-2 overflow-hidden">
                    <div className="w-8 h-8 rounded-md bg-sidebar-primary/10 flex items-center justify-center shrink-0">
                        {organization?.logo_url ? (
                            <img src={organization.logo_url} alt={organization.name} className="w-6 h-6 object-contain" />
                        ) : (
                            <Building2 className="w-4 h-4 text-sidebar-primary" />
                        )}
                    </div>
                    <div className="flex flex-col items-start min-w-0">
                        <span className="text-xs font-medium text-sidebar-foreground truncate max-w-[120px]">
                            {organization?.name || 'Seleccionar Club'}
                        </span>
                        {isSuperAdmin && (
                            <span className="text-[10px] text-indigo-500 font-bold flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" /> Super Admin
                            </span>
                        )}
                    </div>
                </div>
                <ChevronsUpDown className="w-4 h-4 text-sidebar-foreground/50 group-hover:text-sidebar-foreground" />
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className="absolute left-4 right-4 top-full mt-2 z-50 bg-popover border border-border rounded-lg shadow-lg overflow-hidden max-h-[300px] overflow-y-auto">
                        <div className="p-2 border-b border-border bg-muted/30">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-2">
                                {isSuperAdmin ? 'Todas las Organizaciones' : 'Mis Clubes'}
                            </span>
                        </div>

                        {organizations.length === 0 ? (
                            <div className="p-4 text-center text-xs text-muted-foreground flex justify-center">
                                <Loader2 className="w-4 h-4 animate-spin" />
                            </div>
                        ) : (
                            <div className="p-1 space-y-1">
                                {organizations.map((org) => (
                                    <button
                                        key={org.id}
                                        onClick={() => handleSwitch(org.id)}
                                        disabled={switching}
                                        className={`
                                            w-full flex items-center gap-2 p-2 rounded-md text-sm transition-colors
                                            ${organization?.id === org.id
                                                ? 'bg-accent text-accent-foreground'
                                                : 'hover:bg-muted text-foreground'}
                                        `}
                                    >
                                        <div className="w-6 h-6 rounded bg-muted flex items-center justify-center shrink-0">
                                            {org.logo_url ? (
                                                <img src={org.logo_url} className="w-4 h-4 object-contain" />
                                            ) : (
                                                <span className="text-[10px] font-bold">{org.name.charAt(0)}</span>
                                            )}
                                        </div>
                                        <span className="truncate flex-1 text-left">{org.name}</span>
                                        {organization?.id === org.id && (
                                            <Check className="w-4 h-4 text-primary shrink-0" />
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    )
}
