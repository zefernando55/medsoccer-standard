'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Building2, Check, RefreshCw, Plus, ArrowRight, Shield } from 'lucide-react'
import { useI18n } from '@/lib/i18n/I18nContext'
import { usePermissions } from '@/hooks/usePermissions'

export default function OrganizationSelector() {
    const { t } = useI18n()
    const supabase = createClient()
    const { isSuperAdmin, loading: permLoading } = usePermissions()
    const [organizations, setOrganizations] = useState<any[]>([])
    const [currentOrgId, setCurrentOrgId] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [switching, setSwitching] = useState<string | null>(null)
    const [showCreate, setShowCreate] = useState(false)
    const [newOrgName, setNewOrgName] = useState('')

    useEffect(() => {
        fetchOrganizations()
    }, [])

    const fetchOrganizations = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Get profile for current org
            const { data: profile } = await supabase
                .from('profiles')
                .select('current_organization_id')
                .eq('id', user.id)
                .single()

            setCurrentOrgId(profile?.current_organization_id)

            if (isSuperAdmin) {
                // SuperAdmin: Fetch all organizations
                const { data, error } = await supabase.rpc('get_admin_organizations')
                if (error) throw error

                // Map to the same format
                const formattedOrgs = data.map((o: any) => ({
                    role: 'superadmin',
                    organizations: {
                        id: o.id,
                        name: o.name,
                        slug: o.slug
                    }
                }))
                setOrganizations(formattedOrgs)
            } else {
                // Normal user: Get all orgs user is member of
                const { data, error } = await supabase
                    .from('organization_members')
                    .select(`
                        role,
                        organizations (
                            id,
                            name,
                            slug
                        )
                    `)
                    .eq('user_id', user.id)

                if (error) throw error
                setOrganizations(data || [])
            }
        } catch (error) {
            console.error('Error fetching organizations:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleSwitch = async (orgId: string) => {
        setSwitching(orgId)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { error } = await supabase
                .from('profiles')
                .update({ current_organization_id: orgId })
                .eq('id', user.id)

            if (error) throw error

            // Refresh to apply new context
            window.location.reload()
        } catch (error) {
            console.error('Error switching organization:', error)
            alert(t('common.error'))
        } finally {
            setSwitching(null)
        }
    }

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newOrgName) return

        setLoading(true)
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const slug = newOrgName.toLowerCase().replace(/\s+/g, '-') + '-' + Math.floor(Math.random() * 1000)

            // Use the atomic RPC to create org + member + update profile
            const { data: orgId, error: rpcError } = await supabase
                .rpc('create_new_organization', {
                    p_name: newOrgName,
                    p_slug: slug
                })

            if (rpcError) throw rpcError

            // Refresh to apply new context
            window.location.reload()
        } catch (error: any) {
            console.error('Error creating organization:', error)
            alert('Error: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8">
                <RefreshCw className="w-6 h-6 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-slate-100 dark:border-zinc-800 p-8">
                <div className="flex items-center justify-between mb-8 border-b border-gray-100 dark:border-zinc-800 pb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl text-indigo-600 dark:text-indigo-400">
                            <Building2 className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('settings.organizations.title')}</h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.organizations.subtitle')}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                    {organizations.map((item) => {
                        const org = item.organizations
                        const isActive = org.id === currentOrgId
                        return (
                            <div
                                key={org.id}
                                className={`
                                    p-6 rounded-2xl border-2 transition-all flex items-center justify-between
                                    ${isActive
                                        ? 'border-primary bg-primary/5 dark:bg-primary/10'
                                        : 'border-slate-100 dark:border-zinc-800 hover:border-slate-200 dark:hover:border-zinc-700 bg-slate-50/30 dark:bg-zinc-800/30'}
                                `}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl ${isActive ? 'bg-primary text-white' : 'bg-slate-200 dark:bg-zinc-700 text-slate-500'}`}>
                                        {org.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-gray-900 dark:text-white">{org.name}</h3>
                                            {isActive && (
                                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary text-white font-black uppercase tracking-widest">
                                                    {t('settings.organizations.current')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1">
                                            <Shield className="w-3 h-3 text-slate-400" />
                                            <p className="text-xs text-slate-500 capitalize">{item.role}</p>
                                        </div>
                                    </div>
                                </div>

                                {!isActive && (
                                    <button
                                        onClick={() => handleSwitch(org.id)}
                                        disabled={switching !== null}
                                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-all shadow-sm group"
                                    >
                                        {switching === org.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                                        {t('settings.organizations.switch')}
                                    </button>
                                )}

                                {isActive && (
                                    <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                        <Check className="w-5 h-5" />
                                    </div>
                                )}
                            </div>
                        )
                    })}

                    {!showCreate ? (
                        <button
                            onClick={() => setShowCreate(true)}
                            className="p-6 rounded-2xl border-2 border-dashed border-slate-200 dark:border-zinc-800 text-slate-400 hover:text-primary hover:border-primary transition-all flex items-center justify-center gap-3 font-bold group"
                        >
                            <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            {t('settings.organizations.create_new')}
                        </button>
                    ) : (
                        <form onSubmit={handleCreate} className="p-8 rounded-2xl border-2 border-primary bg-slate-50 dark:bg-zinc-900 animate-fade-in space-y-4">
                            <h3 className="font-bold text-gray-900 dark:text-white">{t('settings.organizations.create_title')}</h3>
                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2">{t('settings.organizations.name_label')}</label>
                                <input
                                    type="text"
                                    value={newOrgName}
                                    onChange={(e) => setNewOrgName(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-2 focus:ring-primary/20 outline-none"
                                    placeholder="Ej. Mi Nuevo Club"
                                    autoFocus
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="submit"
                                    disabled={loading || !newOrgName}
                                    className="px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:scale-105 transition-all disabled:opacity-50"
                                >
                                    {t('settings.organizations.create_btn')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowCreate(false)}
                                    className="px-6 py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-400 font-bold text-sm"
                                >
                                    {t('common.cancel')}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}
