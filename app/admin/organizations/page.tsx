'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Plus, Users, ShieldCheck, Mail, Calendar, Search, Trash2, ArrowRight, Settings, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { usePermissions } from '@/hooks/usePermissions'
import SwitchOrgButton from '@/components/SwitchOrgButton'
import { inviteUserToOrg, deleteOrganization, createOrganization } from '@/app/actions/admin'
import { format } from 'date-fns'
import { es, enUS, fr, ru } from 'date-fns/locale'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Organization {
    id: string
    name: string
    slug: string
    logo_url?: string | null
    subscription_plan: 'basic' | 'advanced' | 'professional' | 'enterprise'
    is_active: boolean
    created_at: string
    user_count?: number
    owner_email?: string
}

export default function AdminOrganizations() {
    const supabase = createClient()
    const { isSuperAdmin, loading: permLoading } = usePermissions()
    const { t, language } = useI18n()

    // Map language to date-fns locale
    const dateLocale = language === 'es' ? es : language === 'fr' ? fr : language === 'ru' ? ru : enUS
    const [organizations, setOrganizations] = useState<Organization[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

    // New Org Form
    const [newOrgName, setNewOrgName] = useState('')
    const [newOrgPlan, setNewOrgPlan] = useState('basic')
    const [newOrgOwnerEmail, setNewOrgOwnerEmail] = useState('')
    const [newOrgOwnerName, setNewOrgOwnerName] = useState('')
    const [creating, setCreating] = useState(false)

    useEffect(() => {
        if (isSuperAdmin) {
            fetchOrganizations()
        }
    }, [isSuperAdmin])

    const fetchOrganizations = async () => {
        try {
            // Fetch organizations directly (Relies on the new SuperAdmin View created in migration)
            // If view isn't accessible due to RLS, we might need a specific RPC
            // For now, let's try reading the 'organizations' table directly assuming RLS allows read for superadmin
            // We need to use the view 'admin_organizations_view'

            // NOTE: Since RLS might block direct table access, we rely on the VIEW if the user has permissions
            // Or we use a simple query if you are admin

            // Fetch organizations using secure RPC
            const { data, error } = await supabase.rpc('get_admin_organizations')

            if (error) {
                console.error('FULL RPC ERROR:', JSON.stringify(error, null, 2))
                console.error('Error Message:', error.message)
                console.error('Error Details:', error.details)
                console.error('Error Hint:', error.hint)
                console.error('Error Code:', error.code)
                throw error
            }

            setOrganizations((data as any) || [])
        } catch (error) {
            console.error('Error fetching organizations:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleCreateOrganization = async (e: React.FormEvent) => {
        e.preventDefault()
        setCreating(true)

        try {
            const slug = newOrgName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(Math.random() * 1000)

            // 1. Create Organization via Server Action
            const result = await createOrganization({
                name: newOrgName,
                slug: slug,
                subscription_plan: newOrgPlan
            })

            if (!result.success) throw new Error(result.message)
            const org = result.data

            // 2. Invite Owner
            if (newOrgOwnerEmail && newOrgOwnerName) {
                const inviteResult = await inviteUserToOrg(
                    newOrgOwnerEmail,
                    'admin', // Role
                    org.id,
                    newOrgOwnerName
                )

                if (!inviteResult.success) {
                    alert(t('admin.organizations.alerts_list.invite_error', { message: inviteResult.message }))
                } else {
                    alert(t('admin.organizations.alerts_list.create_success', { name: org.name, email: newOrgOwnerEmail }))
                }
            } else {
                alert(t('admin.organizations.alerts_list.create_simple_success', { name: org.name, id: org.id }))
            }

            setOrganizations([org, ...organizations])
            setIsCreateModalOpen(false)
            setNewOrgName('')
            setNewOrgOwnerEmail('')
            setNewOrgOwnerName('')
        } catch (error: any) {
            console.error('Error creating org:', error)
            alert(t('admin.organizations.alerts_list.create_error', { message: error.message || 'Error desconocido' }))
        } finally {
            setCreating(false)
        }
    }

    const handleDeleteOrg = async (id: string, name: string) => {
        if (!confirm(t('admin.organizations.alerts_list.delete_confirm', { name }))) {
            return
        }

        try {
            const result = await deleteOrganization(id)
            if (result.success) {
                setOrganizations(organizations.filter(o => o.id !== id))
                alert(t('admin.organizations.alerts_list.delete_success'))
            } else {
                alert(t('admin.organizations.alerts_list.delete_error', { message: result.message }))
            }
        } catch (error: any) {
            alert(t('admin.organizations.alerts_list.delete_error', { message: error.message }))
        }
    }

    const filteredOrgs = organizations.filter(org =>
        org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        org.slug.toLowerCase().includes(searchQuery.toLowerCase())
    )

    const getPlanBadge = (plan: string) => {
        switch (plan) {
            case 'basic': return <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold uppercase">{t('admin.organizations.plans.basic')}</span>
            case 'advanced': return <span className="bg-purple-100 text-purple-600 px-2 py-1 rounded text-xs font-bold uppercase">{t('admin.organizations.plans.advanced')}</span>
            case 'professional': return <span className="bg-amber-100 text-amber-600 px-2 py-1 rounded text-xs font-bold uppercase">{t('admin.organizations.plans.professional')}</span>
            case 'enterprise': return <span className="bg-indigo-100 text-indigo-600 px-2 py-1 rounded text-xs font-bold uppercase">{t('admin.organizations.plans.enterprise')}</span>
            default: return <span className="bg-gray-100 text-gray-500 px-2 py-1 rounded text-xs font-bold uppercase">{plan}</span>
        }
    }

    if (permLoading || (loading && isSuperAdmin)) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
        )
    }

    if (!isSuperAdmin) {
        return (
            <div className="p-8 text-center text-red-500 font-bold">
                {t('admin.organizations.access_denied')}
            </div>
        )
    }

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{t('admin.organizations.title')}</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2">{t('admin.organizations.subtitle_list')}</p>
                </div>
                <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20 transition-all hover:scale-105"
                >
                    <Plus className="w-5 h-5" />
                    {t('admin.organizations.new_org_btn')}
                </button>
            </div>

            {/* Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">{t('admin.organizations.stats.total_clubs')}</p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">{organizations.length}</h3>
                        </div>
                    </div>
                </div>
                <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl text-emerald-600 dark:text-emerald-400">
                            <Users className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">{t('admin.organizations.stats.total_users')}</p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                                {organizations.reduce((acc, curr) => acc + (curr.user_count || 0), 0)}
                            </h3>
                        </div>
                    </div>
                </div>
                <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl text-amber-600 dark:text-amber-400">
                            <Settings className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">{t('admin.organizations.stats.mrr')}</p>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">Coming Soon</h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                    type="text"
                    placeholder={t('admin.organizations.search_placeholder_list')}
                    className="w-full pl-12 pr-4 py-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all font-medium"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm overflow-hidden">
                {loading ? (
                    <div className="p-20 text-center flex flex-col items-center gap-4">
                        <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
                        <p className="text-slate-500 font-medium">{t('admin.organizations.loading_list')}</p>
                    </div>
                ) : filteredOrgs.length === 0 ? (
                    <div className="p-20 text-center">
                        <p className="text-slate-500 font-medium">{t('admin.organizations.empty_list')}</p>
                    </div>
                ) : (
                    <table className="w-full">
                        <thead className="bg-slate-50 dark:bg-zinc-950/50 border-b border-slate-200 dark:border-zinc-800">
                            <tr>
                                <th className="text-left px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.org')}</th>
                                <th className="text-left px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.status')}</th>
                                <th className="text-left px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.plan')}</th>
                                <th className="text-left px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.users')}</th>
                                <th className="text-left px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.created')}</th>
                                <th className="text-right px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('admin.organizations.table_list.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                            {filteredOrgs.map((org) => (
                                <tr key={org.id} className="hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors group">
                                    <td className="px-6 py-4">
                                        <Link href={`/admin/organizations/${org.id}`} className="block group-hover:opacity-80 transition-opacity">
                                            <p className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">{org.name}</p>
                                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">{org.id.substring(0, 8)}...</p>
                                        </Link>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${org.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                            <div className={`w-1.5 h-1.5 rounded-full ${org.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                                            {org.is_active ? t('admin.organizations.active') : t('admin.organizations.inactive')}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {getPlanBadge(org.subscription_plan)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <Users className="w-4 h-4 text-slate-400" />
                                            <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">{org.user_count || 0}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-slate-500 text-xs font-medium">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {format(new Date(org.created_at), 'dd MMM yyyy', { locale: dateLocale })}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <SwitchOrgButton orgId={org.id} mini />
                                            <Link href={`/admin/organizations/${org.id}`} className="text-slate-400 hover:text-indigo-600 transition-colors p-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg inline-flex" title="Configuración">
                                                <Settings className="w-4 h-4" />
                                            </Link>
                                            <button
                                                onClick={() => handleDeleteOrg(org.id, org.name)}
                                                className="text-slate-400 hover:text-red-600 transition-colors p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg inline-flex"
                                                title="Eliminar"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Create Org Modal */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-2xl p-8 border border-slate-200 dark:border-zinc-800 animate-in zoom-in-95">
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">{t('admin.organizations.create_modal.title')}</h2>
                        <p className="text-slate-500 text-sm mb-6">{t('admin.organizations.create_modal.subtitle')}</p>

                        <form onSubmit={handleCreateOrganization} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{t('admin.organizations.create_modal.club_name')}</label>
                                <input
                                    autoFocus
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder={t('admin.organizations.create_modal.name_placeholder')}
                                    value={newOrgName}
                                    onChange={e => setNewOrgName(e.target.value)}
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{t('admin.organizations.create_modal.plan')}</label>
                                <select
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500 outline-none appearance-none"
                                    value={newOrgPlan}
                                    onChange={e => setNewOrgPlan(e.target.value)}
                                >
                                    <option value="basic">{t('admin.organizations.plans.basic')} (49€)</option>
                                    <option value="advanced">{t('admin.organizations.plans.advanced')} (149€)</option>
                                    <option value="professional">{t('admin.organizations.plans.professional')} (299€)</option>
                                </select>
                            </div>

                            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
                                <h3 className="text-sm font-black text-slate-900 dark:text-white mb-4">{t('admin.organizations.create_modal.main_admin')}</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{t('admin.organizations.create_modal.owner_name')}</label>
                                        <input
                                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                                            placeholder={t('admin.organizations.create_modal.owner_placeholder')}
                                            value={newOrgOwnerName}
                                            onChange={e => setNewOrgOwnerName(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{t('admin.organizations.create_modal.owner_email')}</label>
                                        <input
                                            type="email"
                                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                                            placeholder={t('admin.organizations.create_modal.email_placeholder')}
                                            value={newOrgOwnerEmail}
                                            onChange={e => setNewOrgOwnerEmail(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                    {t('admin.organizations.create_modal.cancel_btn')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={creating}
                                    className="flex-1 bg-indigo-600 text-white px-4 py-3 rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
                                >
                                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : t('admin.organizations.create_modal.create_btn')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
