'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Loader2, Mail, Shield, User, ArrowLeft, Trash2, Edit, Plus, UserPlus, X, Edit2, Save } from 'lucide-react'
import Link from 'next/link'
import { usePermissions } from '@/hooks/usePermissions'
import { inviteUserToOrg, deleteUser, resendInvitation, updateOrgMember } from '@/app/actions/admin'
import { es, enUS, fr, ru } from 'date-fns/locale'
import { useI18n } from '@/lib/i18n/I18nContext'

interface Profile {
    id: string
    email: string
    full_name: string | null
    role: string
    created_at: string
    current_organization_id: string | null
}

interface Organization {
    id: string
    name: string
}

export default function AdminUsersPage() {
    const supabase = createClient()
    const { isSuperAdmin, loading: permLoading } = usePermissions()
    const { t, language } = useI18n()

    // Map language to date-fns locale
    const dateLocale = language === 'es' ? es : language === 'fr' ? fr : language === 'ru' ? ru : enUS

    const [loading, setLoading] = useState(true)
    const [users, setUsers] = useState<Profile[]>([])
    const [organizations, setOrganizations] = useState<Organization[]>([])
    const [error, setError] = useState<string | null>(null)

    // Modal state
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false)
    const [inviteEmail, setInviteEmail] = useState('')
    const [inviteName, setInviteName] = useState('')
    const [inviteRole, setInviteRole] = useState('medico')
    const [inviteOrg, setInviteOrg] = useState('')
    const [inviting, setInviting] = useState(false)
    const [resendingId, setResendingId] = useState<string | null>(null)

    // Edit state
    const [editingUser, setEditingUser] = useState<Profile | null>(null)
    const [editName, setEditName] = useState('')
    const [editEmail, setEditEmail] = useState('')
    const [editRole, setEditRole] = useState('')
    const [updating, setUpdating] = useState(false)

    const handleEditUser = (user: Profile) => {
        setEditingUser(user)
        setEditName(user.full_name || '')
        setEditEmail(user.email)
        setEditRole(user.role)
    }

    const handleSaveMember = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingUser) return

        setUpdating(true)
        try {
            const result = await updateOrgMember(editingUser.current_organization_id || '', editingUser.id, {
                email: editEmail,
                full_name: editName,
                role: editRole
            })

            if (result.success) {
                alert(t('admin.users.alerts.update_success'))
                setEditingUser(null)
                fetchData()
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            alert(t('admin.users.alerts.update_error') + ': ' + err.message)
        } finally {
            setUpdating(false)
        }
    }

    useEffect(() => {
        if (!permLoading && isSuperAdmin) {
            fetchData()
        }
    }, [isSuperAdmin, permLoading])

    const fetchData = async () => {
        setLoading(true)
        try {
            // Fetch profiles
            const { data: profiles, error: pError } = await supabase
                .from('profiles')
                .select('*')
                .order('created_at', { ascending: false })

            if (pError) throw pError
            setUsers(profiles || [])

            // Fetch organizations for the dropdown
            const { data: orgs, error: oError } = await supabase.rpc('get_admin_organizations')
            if (oError) throw oError

            const formattedOrgs = orgs?.map((o: any) => ({ id: o.id, name: o.name })) || []
            setOrganizations(formattedOrgs)
            if (formattedOrgs.length > 0) setInviteOrg(formattedOrgs[0].id)

        } catch (err: any) {
            console.error('Error fetching data:', err)
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!inviteEmail || !inviteName || !inviteOrg) return

        setInviting(true)
        try {
            const result = await inviteUserToOrg(
                inviteEmail,
                inviteRole,
                inviteOrg,
                inviteName
            )

            if (result.success) {
                alert(result.message)
                setIsInviteModalOpen(false)
                setInviteEmail('')
                setInviteName('')
                fetchData() // Refresh
            } else {
                alert(result.message)
            }
        } catch (err: any) {
            alert('Error: ' + err.message)
        } finally {
            setInviting(false)
        }
    }

    const handleResendInvite = async (user: Profile) => {
        setResendingId(user.id)
        try {
            const result = await resendInvitation(user.email)
            alert(t('admin.users.alerts.resend_success'))
        } catch (err: any) {
            alert('Error: ' + err.message)
        } finally {
            setResendingId(null)
        }
    }

    const handleDeleteUser = async (user: Profile) => {
        if (!confirm(t('admin.users.alerts.delete_confirm', { name: user.full_name || user.email }))) {
            return
        }

        try {
            const result = await deleteUser(user.id)
            if (result.success) {
                setUsers(users.filter(u => u.id !== user.id))
                alert(result.message)
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            alert('Error al eliminar: ' + err.message)
        }
    }

    if (loading || permLoading) {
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
        <div className="space-y-6">
            <div className="flex justify-between items-end">
                <div>
                    <Link href="/admin/organizations" className="text-slate-500 hover:text-slate-900 flex items-center gap-2 mb-2 font-bold text-sm">
                        <ArrowLeft className="w-4 h-4" />
                        {t('admin.users.back_to_panel')}
                    </Link>
                    <h1 className="text-3xl font-black text-slate-900 dark:text-white leading-none">{t('admin.users.title')}</h1>
                    <p className="text-slate-500 mt-1">{t('admin.users.subtitle')}</p>
                </div>
                <button
                    onClick={() => setIsInviteModalOpen(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-100 dark:shadow-none transition-all hover:scale-105"
                >
                    <UserPlus className="w-5 h-5" />
                    {t('admin.users.new_user')}
                </button>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl flex items-center gap-3">
                    <Shield className="w-5 h-5" />
                    <p>{error}</p>
                </div>
            )}

            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                            <th className="text-left px-6 py-3 text-xs font-black text-slate-400 uppercase">{t('admin.users.table.user')}</th>
                            <th className="text-left px-6 py-3 text-xs font-black text-slate-400 uppercase">{t('admin.users.table.role')}</th>
                            <th className="text-left px-6 py-3 text-xs font-black text-slate-400 uppercase">{t('admin.users.table.reg_date')}</th>
                            <th className="text-right px-6 py-3 text-xs font-black text-slate-400 uppercase">{t('admin.users.table.actions')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {users.map(user => (
                            <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                                            <User className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-900 dark:text-white">{user.full_name || t('admin.users.table.no_name')}</p>
                                            <p className="text-xs text-slate-500 font-mono">{user.email}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${user.role === 'superadmin' ? 'bg-purple-100 text-purple-700' :
                                        user.role === 'admin' ? 'bg-indigo-100 text-indigo-700' :
                                            'bg-slate-100 text-slate-600'
                                        }`}>
                                        {t(`admin.users.roles.${user.role}` as any)}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-sm text-slate-500">
                                    {new Date(user.created_at).toLocaleDateString(language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : language === 'ru' ? 'ru' : 'en-US')}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            onClick={() => handleResendInvite(user)}
                                            disabled={resendingId === user.id}
                                            className="p-2 hover:bg-indigo-50 rounded-full text-slate-400 hover:text-indigo-600 transition-colors disabled:opacity-50"
                                            title="Reenviar Invitación"
                                        >
                                            {resendingId === user.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Mail className="w-4 h-4" />
                                            )}
                                        </button>
                                        <button
                                            onClick={() => handleEditUser(user)}
                                            className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-indigo-600 transition-colors"
                                            title="Editar"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteUser(user)}
                                            className="p-2 hover:bg-red-50 rounded-full text-slate-400 hover:text-red-500 transition-colors"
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
            </div>

            {/* Invite Modal */}
            {isInviteModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 animate-in zoom-in-95">
                        <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50 dark:bg-zinc-950/30">
                            <h2 className="text-xl font-black text-slate-900 dark:text-white">{t('admin.users.invite_modal.title')}</h2>
                            <button onClick={() => setIsInviteModalOpen(false)} className="p-2 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-full">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleInvite} className="p-8 space-y-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.invite_modal.name_label')}</label>
                                <input
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    placeholder={t('admin.organizations.create_modal.owner_placeholder')}
                                    value={inviteName}
                                    onChange={e => setInviteName(e.target.value)}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.invite_modal.email_label')}</label>
                                <input
                                    type="email"
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    placeholder={t('admin.organizations.create_modal.email_placeholder')}
                                    value={inviteEmail}
                                    onChange={e => setInviteEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.invite_modal.role_label')}</label>
                                    <select
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                                        value={inviteRole}
                                        onChange={e => setInviteRole(e.target.value)}
                                    >
                                        <option value="medico">{t('admin.users.roles.medico')}</option>
                                        <option value="fisio">{t('admin.users.roles.fisio')}</option>
                                        <option value="readaptador">{t('admin.users.roles.readaptador')}</option>
                                        <option value="nutricionista">{t('admin.users.roles.nutricionista')}</option>
                                        <option value="admin">{t('admin.users.roles.admin')}</option>
                                        <option value="superadmin">{t('admin.users.roles.superadmin')}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.invite_modal.org_label')}</label>
                                    <select
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                                        value={inviteOrg}
                                        onChange={e => setInviteOrg(e.target.value)}
                                        required
                                    >
                                        {organizations.map(org => (
                                            <option key={org.id} value={org.id}>{org.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="pt-6 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsInviteModalOpen(false)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                    {t('admin.users.invite_modal.cancel_btn')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={inviting}
                                    className="flex-1 bg-indigo-600 text-white px-4 py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
                                >
                                    {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : t('admin.users.invite_modal.send_btn')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {editingUser && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 animate-in zoom-in-95">
                        <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50 dark:bg-zinc-950/30">
                            <div>
                                <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                                    <Edit2 className="w-5 h-5 text-indigo-600" />
                                    {t('admin.users.edit_modal.title')}
                                </h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">ID: {editingUser.id}</p>
                            </div>
                            <button onClick={() => setEditingUser(null)} className="p-2 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-full">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveMember} className="p-8 space-y-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.edit_modal.name_label')}</label>
                                <input
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={editName}
                                    onChange={e => setEditName(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.edit_modal.email_label')}</label>
                                <input
                                    type="email"
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    value={editEmail}
                                    onChange={e => setEditEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 ml-1">{t('admin.users.edit_modal.role_label')}</label>
                                <select
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                                    value={editRole}
                                    onChange={e => setEditRole(e.target.value)}
                                >
                                    <option value="owner">{t('admin.users.roles.owner')}</option>
                                    <option value="admin">{t('admin.users.roles.admin')}</option>
                                    <option value="staff">{t('admin.users.roles.staff')}</option>
                                    <option value="medico">{t('admin.users.roles.medico')}</option>
                                    <option value="fisio">{t('admin.users.roles.fisio')}</option>
                                    <option value="readaptador">{t('admin.users.roles.readaptador')}</option>
                                    <option value="preparador">{t('admin.users.roles.preparador')}</option>
                                    <option value="nutricionista">{t('admin.users.roles.nutricionista')}</option>
                                    <option value="analista">{t('admin.users.roles.analista')}</option>
                                    <option value="jugador">{t('admin.users.roles.jugador')}</option>
                                    <option value="superadmin">{t('admin.users.roles.superadmin')}</option>
                                </select>
                            </div>

                            <div className="pt-6 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                    {t('admin.users.edit_modal.cancel_btn')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={updating}
                                    className="flex-1 bg-indigo-600 text-white px-4 py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 dark:shadow-none hover:bg-black transition-all flex items-center justify-center gap-2"
                                >
                                    {updating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    {updating ? t('admin.users.edit_modal.saving') : t('admin.users.edit_modal.save_btn')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
