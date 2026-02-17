'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Users, Shield, Plus, Mail, Loader2, Save, UserPlus, Upload, ImageIcon, Trash2, Edit2, X } from 'lucide-react'
import { usePermissions } from '@/hooks/usePermissions'
import Link from 'next/link'
import Image from 'next/image'
import imageCompression from 'browser-image-compression'
import { inviteUserToOrg, updateOrganization, removeUserFromOrg, updateUserRole, resendInvitation, updateOrgMember } from '@/app/actions/admin'

interface OrgMember {
    user_id: string
    email: string
    role: string
    full_name: string | null
    joined_at: string
}

export default function OrganizationDetailPage() {
    const params = useParams()
    const router = useRouter()
    const supabase = createClient()
    const { isSuperAdmin, loading: permLoading } = usePermissions()
    const orgId = params.id as string

    const [loading, setLoading] = useState(true)
    const [organization, setOrganization] = useState<any>(null)
    const [members, setMembers] = useState<OrgMember[]>([])
    const [newMemberEmail, setNewMemberEmail] = useState('')
    const [newMemberName, setNewMemberName] = useState('')
    const [addingMember, setAddingMember] = useState(false)
    const [resendingId, setResendingId] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    // Edit state
    const [editName, setEditName] = useState('')
    const [editPlan, setEditPlan] = useState('')
    const [editIsActive, setEditIsActive] = useState(true)
    const [editLogoUrl, setEditLogoUrl] = useState('')
    const [editMaxUsers, setEditMaxUsers] = useState(5)
    const [editSlug, setEditSlug] = useState('')
    const [saving, setSaving] = useState(false)
    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)

    // Member Edit state
    const [editingMember, setEditingMember] = useState<OrgMember | null>(null)
    const [editMemberName, setEditMemberName] = useState('')
    const [editMemberEmail, setEditMemberEmail] = useState('')
    const [editMemberRole, setEditMemberRole] = useState('')
    const [updatingMember, setUpdatingMember] = useState(false)

    const handleEditMember = (member: OrgMember) => {
        setEditingMember(member)
        setEditMemberName(member.full_name || '')
        setEditMemberEmail(member.email)
        setEditMemberRole(member.role)
    }

    const handleSaveMember = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingMember) return

        setUpdatingMember(true)
        try {
            const result = await updateOrgMember(orgId, editingMember.user_id, {
                email: editMemberEmail,
                full_name: editMemberName,
                role: editMemberRole
            })

            if (result.success) {
                alert('Miembro actualizado correctamente')
                setEditingMember(null)
                fetchDetails()
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            alert('Error al actualizar: ' + err.message)
        } finally {
            setUpdatingMember(false)
        }
    }

    useEffect(() => {
        if (orgId && isSuperAdmin) {
            fetchDetails()
        }
    }, [orgId, isSuperAdmin])

    const fetchDetails = async () => {
        setLoading(true)
        setError(null)
        try {
            const { data: orgs, error: orgError } = await supabase.rpc('get_org_details_admin', { target_org_id: orgId })

            if (orgError) throw orgError
            if (!orgs || orgs.length === 0) throw new Error('Organization not found')

            setOrganization(orgs[0])

            const { data: mems, error: memError } = await supabase.rpc('get_org_members_admin', { target_org_id: orgId })

            if (memError) throw memError
            setMembers(mems || [])

        } catch (err: any) {
            console.error('Error fetching org details:', err)
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (organization) {
            setEditName(organization.name)
            setEditPlan(organization.subscription_plan)
            setEditIsActive(organization.is_active)
            setEditLogoUrl(organization.logo_url || '')
            setEditMaxUsers(organization.max_users || 5)
            setEditSlug(organization.slug || '')
        }
    }, [organization])

    const handleUpdateOrg = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaving(true)
        try {
            let finalLogoUrl = editLogoUrl

            // 1. Upload and compress logo if file selected
            if (logoFile) {
                const fileExt = logoFile.name.split('.').pop()
                const fileName = `org-logo-${orgId}-${Date.now()}.${fileExt}`

                const { error: uploadError } = await supabase.storage
                    .from('images')
                    .upload(fileName, logoFile)

                if (uploadError) throw uploadError

                const { data: { publicUrl } } = supabase.storage
                    .from('images')
                    .getPublicUrl(fileName)

                finalLogoUrl = publicUrl
            }

            // 2. Update via server action
            const result = await updateOrganization(orgId, {
                name: editName,
                slug: editSlug,
                subscription_plan: editPlan,
                is_active: editIsActive,
                logo_url: finalLogoUrl,
                max_users: editMaxUsers
            })

            if (result.success) {
                alert('Organización actualizada correctamente')
                setLogoFile(null)
                fetchDetails()
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            console.error('Error in handleUpdateOrg:', err)
            alert('Error al guardar: ' + (err.message || 'Error desconocido'))
        } finally {
            setSaving(false)
        }
    }

    const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0]

            const options = {
                maxSizeMB: 0.2, // 200KB limit
                maxWidthOrHeight: 1024,
                useWebWorker: true
            }

            try {
                const compressedFile = await imageCompression(file, options)
                setLogoFile(compressedFile)
                setLogoPreviewUrl(URL.createObjectURL(compressedFile))
            } catch (error) {
                console.error('Compression error:', error)
                setLogoFile(file)
                setLogoPreviewUrl(URL.createObjectURL(file))
            }
        }
    }

    const handleRemoveMember = async (userId: string, email: string) => {
        if (!confirm(`¿Estás seguro de quitar a ${email} de esta organización?`)) return

        try {
            const result = await removeUserFromOrg(orgId, userId)
            if (result.success) {
                setMembers(members.filter(m => m.user_id !== userId))
                alert('Usuario eliminado correctamente')
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            alert('Error: ' + err.message)
        }
    }

    const handleUpdateRole = async (userId: string, newRole: string) => {
        try {
            const result = await updateUserRole(orgId, userId, newRole)
            if (result.success) {
                setMembers(members.map(m => m.user_id === userId ? { ...m, role: newRole } : m))
            } else {
                alert('Error: ' + result.message)
            }
        } catch (err: any) {
            alert('Error: ' + err.message)
        }
    }

    const handleResendInvite = async (member: OrgMember) => {
        setResendingId(member.user_id)
        try {
            const result = await resendInvitation(member.email)
            alert(result.message)
        } catch (err: any) {
            alert('Error: ' + err.message)
        } finally {
            setResendingId(null)
        }
    }

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newMemberEmail || !newMemberName) return

        setAddingMember(true)
        try {
            const result = await inviteUserToOrg(
                newMemberEmail,
                'admin',
                orgId,
                newMemberName
            )

            if (result.success) {
                alert(result.message)
                setNewMemberEmail('')
                setNewMemberName('')
                fetchDetails()
            } else {
                alert(result.message)
            }
        } catch (err: any) {
            console.error('Error adding user:', err)
            alert('Error al añadir usuario: ' + err.message)
        } finally {
            setAddingMember(false)
        }
    }

    if (loading || permLoading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
        )
    }

    if (!isSuperAdmin) {
        return (
            <div className="p-8 text-center text-red-500 font-bold">
                Acceso denegado. Solo Super Admins.
            </div>
        )
    }

    if (!organization) {
        return (
            <div className="p-8 text-center">
                <h2 className="text-xl font-bold text-slate-900 font-black">Organización no encontrada</h2>
                <Link href="/admin/organizations" className="text-indigo-600 hover:underline mt-4 block font-bold">
                    Volver al listado
                </Link>
            </div>
        )
    }

    return (
        <div className="space-y-8 max-w-5xl mx-auto">
            {/* Header */}
            <div>
                <Link href="/admin/organizations" className="text-slate-500 hover:text-slate-900 flex items-center gap-2 mb-4 font-bold text-sm transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                    Volver a Organizaciones
                </Link>
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">{organization.name}</h1>
                        <p className="text-slate-500 font-mono text-sm mt-1 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded w-fit">ID: {organization.id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider shadow-sm ${organization.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                            {organization.is_active ? 'Activa' : 'Inactiva'}
                        </span>
                        <span className="px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm">
                            {organization.subscription_plan}
                        </span>
                    </div>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Edit Form & Members */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-slate-200 shadow-xl shadow-slate-200/50 dark:shadow-none p-10">
                        <div className="flex items-center gap-3 mb-10 border-b border-slate-100 dark:border-zinc-800 pb-8">
                            <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl">
                                <Shield className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 dark:text-white">Configuración General</h2>
                                <p className="text-slate-500 font-medium">Gestiona la identidad y el plan del club.</p>
                            </div>
                        </div>

                        <form onSubmit={handleUpdateOrg} className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Nombre Completo</label>
                                    <input
                                        type="text"
                                        value={editName}
                                        onChange={e => setEditName(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Identificador (Slug)</label>
                                    <input
                                        type="text"
                                        value={editSlug}
                                        onChange={e => setEditSlug(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-4 font-mono text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Plan de Suscripción</label>
                                    <select
                                        value={editPlan}
                                        onChange={e => setEditPlan(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500 appearance-none shadow-sm cursor-pointer"
                                    >
                                        <option value="basic">Plan Básico (49€)</option>
                                        <option value="advanced">Plan Avanzado (149€)</option>
                                        <option value="professional">Plan Profesional (299€)</option>
                                        <option value="enterprise">Plan Enterprise / Custom</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Límite de Usuarios</label>
                                    <input
                                        type="number"
                                        value={editMaxUsers}
                                        onChange={e => setEditMaxUsers(parseInt(e.target.value))}
                                        className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm"
                                        min={1}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Escudo / Identidad Visual</label>
                                <div className="flex gap-6 items-center">
                                    <div className="relative group shrink-0">
                                        <div className="w-24 h-24 rounded-3xl bg-slate-50 dark:bg-zinc-800 border-2 border-dashed border-slate-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shadow-inner group-hover:border-indigo-400 transition-colors">
                                            {logoPreviewUrl || editLogoUrl ? (
                                                <Image
                                                    src={logoPreviewUrl || editLogoUrl}
                                                    alt="Logo Preview"
                                                    width={96}
                                                    height={96}
                                                    className="object-contain p-2"
                                                />
                                            ) : (
                                                <ImageIcon className="w-10 h-10 text-slate-300" />
                                            )}
                                        </div>
                                        <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-indigo-600/80 opacity-0 group-hover:opacity-100 transition-all rounded-3xl backdrop-blur-sm">
                                            <Upload className="w-6 h-6 text-white" />
                                            <input type="file" accept="image/*" className="hidden" onChange={handleLogoFileChange} />
                                        </label>
                                    </div>
                                    <div className="flex-1 space-y-3">
                                        <input
                                            type="text"
                                            value={editLogoUrl}
                                            onChange={e => setEditLogoUrl(e.target.value)}
                                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                                            placeholder="O pega una URL directa del escudo..."
                                        />
                                        {logoFile && (
                                            <p className="text-[11px] text-emerald-600 font-black flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-full w-fit">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                Imagen comprimida: {(logoFile.size / 1024).toFixed(0)}KB ready
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase ml-1 tracking-widest">Estado del Club</label>
                                <div className="flex gap-4 p-1.5 bg-slate-100 dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 w-fit">
                                    <button
                                        type="button"
                                        onClick={() => setEditIsActive(true)}
                                        className={`py-2 px-8 rounded-xl text-xs font-black transition-all ${editIsActive ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-md' : 'text-slate-500'}`}
                                    >
                                        ACTIVO
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditIsActive(false)}
                                        className={`py-2 px-8 rounded-xl text-xs font-black transition-all ${!editIsActive ? 'bg-white dark:bg-zinc-700 text-red-600 shadow-md' : 'text-slate-500'}`}
                                    >
                                        INACTIVO
                                    </button>
                                </div>
                            </div>

                            <div className="flex justify-between items-center pt-10 border-t border-slate-100 dark:border-zinc-800">
                                <Link
                                    href="/admin/organizations"
                                    className="text-xs font-black text-slate-400 hover:text-slate-600 transition-colors uppercase tracking-widest"
                                >
                                    Cancelar
                                </Link>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="bg-indigo-600 hover:bg-black text-white px-10 py-4 rounded-2xl font-black transition-all flex items-center gap-3 shadow-xl shadow-indigo-100 dark:shadow-none disabled:opacity-50 active:scale-95"
                                >
                                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                    GUARDAR CAMBIOS
                                </button>
                            </div>
                        </form>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] border border-slate-200 shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden">
                        <div className="px-10 py-8 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/50 flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 dark:text-white">Staff Técnico</h2>
                                <p className="text-slate-500 text-sm font-medium">Control de accesos y roles del equipo.</p>
                            </div>
                            <span className="bg-indigo-600 text-white px-5 py-2 rounded-2xl text-sm font-black shadow-lg shadow-indigo-100">{members.length} MIEMBROS</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-50/50 border-b border-slate-100 dark:border-zinc-800">
                                    <tr>
                                        <th className="text-left px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Colaborador</th>
                                        <th className="text-left px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Rol Asignado</th>
                                        <th className="text-right px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Gestión</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                                    {members.map(member => (
                                        <tr key={member.user_id} className="hover:bg-slate-50/30 transition-colors">
                                            <td className="px-10 py-6">
                                                <p className="font-black text-slate-900 dark:text-white">{member.full_name || 'Sin nombre'}</p>
                                                <p className="text-xs text-slate-500 font-medium">{member.email}</p>
                                            </td>
                                            <td className="px-10 py-6">
                                                <select
                                                    value={member.role}
                                                    onChange={(e) => handleUpdateRole(member.user_id, e.target.value)}
                                                    className={`bg-indigo-50/50 dark:bg-indigo-900/10 border-none text-[10px] font-black uppercase rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-sm transition-all ${member.role === 'owner' || member.role === 'admin' ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'
                                                        }`}
                                                >
                                                    <option value="owner">Owner (Admin Club)</option>
                                                    <option value="admin">Admin (Club)</option>
                                                    <option value="staff">Staff Técnico</option>
                                                    <option value="medico">Médico</option>
                                                    <option value="fisio">Fisio</option>
                                                    <option value="readaptador">Readaptador</option>
                                                    <option value="preparador">Prep. Físico</option>
                                                    <option value="nutricionista">Nutricionista</option>
                                                    <option value="analista">Analista</option>
                                                    <option value="jugador">Jugador</option>
                                                </select>
                                            </td>
                                            <td className="px-10 py-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => handleEditMember(member)}
                                                        className="p-3 hover:bg-slate-100 rounded-2xl text-slate-400 hover:text-indigo-600 transition-all shadow-sm"
                                                        title="Editar Datos de Usuario"
                                                    >
                                                        <Edit2 className="w-5 h-5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleResendInvite(member)}
                                                        disabled={resendingId === member.user_id}
                                                        className="p-3 hover:bg-indigo-50 rounded-2xl text-slate-400 hover:text-indigo-600 transition-all disabled:opacity-50 shadow-sm"
                                                        title="Reenviar Invitación de Acceso"
                                                    >
                                                        {resendingId === member.user_id ? (
                                                            <Loader2 className="w-5 h-5 animate-spin" />
                                                        ) : (
                                                            <Mail className="w-5 h-5" />
                                                        )}
                                                    </button>
                                                    <button
                                                        onClick={() => handleRemoveMember(member.user_id, member.email)}
                                                        className="bg-red-50 hover:bg-red-500 text-red-500 hover:text-white p-3 rounded-2xl transition-all shadow-sm active:scale-90"
                                                    >
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {members.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="px-10 py-12 text-center text-slate-400 font-medium italic">
                                                No hay personal registrado en este club.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Right Column: Actions */}
                <div className="space-y-8">
                    <div className="bg-slate-900 dark:bg-zinc-900 rounded-[2.5rem] p-10 text-white shadow-2xl shadow-indigo-100/50 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-500">
                            <UserPlus className="w-24 h-24" />
                        </div>
                        <div className="relative z-10">
                            <h2 className="text-2xl font-black mb-2">Añadir Staff</h2>
                            <p className="text-slate-400 text-xs font-medium mb-10 leading-relaxed uppercase tracking-widest">Expande el equipo del club.</p>

                            <form onSubmit={handleAddUser} className="space-y-6">
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Nombre Completo</label>
                                        <input
                                            type="text"
                                            className="w-full bg-slate-800/50 border border-slate-700 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
                                            placeholder="Ej. Carlos Alcaraz"
                                            value={newMemberName}
                                            onChange={e => setNewMemberName(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email Técnico</label>
                                        <input
                                            type="email"
                                            className="w-full bg-slate-800/50 border border-slate-700 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-slate-600"
                                            placeholder="carlos@club.com"
                                            value={newMemberEmail}
                                            onChange={e => setNewMemberEmail(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    disabled={addingMember}
                                    className="w-full bg-indigo-600 hover:bg-white hover:text-indigo-600 text-white px-8 py-4 rounded-2xl font-black transition-all flex items-center justify-center gap-3 disabled:opacity-50 mt-4 shadow-xl shadow-indigo-900/20"
                                >
                                    {addingMember ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mail className="w-5 h-5" />}
                                    ENVIAR ACCESO
                                </button>
                                <p className="text-[10px] text-slate-500 text-center font-bold px-4">Recibirán un enlace oficial para activar su perfil médico/técnico.</p>
                            </form>
                        </div>
                    </div>

                    <div className="bg-indigo-600 rounded-[2.5rem] p-10 text-white shadow-xl shadow-indigo-100 dark:shadow-none space-y-8">
                        <div>
                            <div className="flex items-center gap-3 mb-6">
                                <div className="p-3 bg-indigo-500/50 rounded-2xl backdrop-blur-sm">
                                    <Users className="w-6 h-6 text-white" />
                                </div>
                                <h3 className="font-black text-xl tracking-tight">Capacidad</h3>
                            </div>
                            <div className="space-y-3">
                                <div className="flex justify-between items-end">
                                    <span className="text-3xl font-black">{members.length}</span>
                                    <span className="text-indigo-200 text-xs font-black uppercase tracking-widest mb-1">/ {organization.max_users || '∞'} MIEMBROS</span>
                                </div>
                                <div className="h-4 bg-indigo-500/30 rounded-full overflow-hidden p-1 shadow-inner">
                                    <div
                                        className="h-full bg-white rounded-full shadow-lg transition-all duration-1000 ease-out"
                                        style={{ width: `${Math.min((members.length / (organization.max_users || 100)) * 100, 100)}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pt-8 border-t border-indigo-500/50 space-y-4">
                            <div className="flex justify-between items-center bg-indigo-700/30 p-4 rounded-2xl">
                                <span className="text-xs font-bold text-indigo-100">Plan Actual</span>
                                <span className="text-xs font-black uppercase bg-white text-indigo-600 px-3 py-1 rounded-lg shadow-sm">{organization.subscription_plan}</span>
                            </div>
                            <div className="flex justify-between items-center bg-indigo-700/30 p-4 rounded-2xl">
                                <span className="text-xs font-bold text-indigo-100">Estado</span>
                                <span className="text-xs font-black uppercase bg-indigo-400 text-white px-3 py-1 rounded-lg shadow-sm">Auditado</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Member Modal */}
            {editingMember && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-[2.5rem] shadow-2xl border border-border animate-in zoom-in-95 duration-200 overflow-hidden">
                        <div className="flex justify-between items-center bg-slate-50 dark:bg-zinc-800 p-8 border-b border-border">
                            <div>
                                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
                                    <Edit2 className="w-5 h-5 text-indigo-600" />
                                    Editar Perfil
                                </h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">ID: {editingMember.user_id}</p>
                            </div>
                            <button onClick={() => setEditingMember(null)} className="p-2 hover:bg-slate-200 dark:hover:bg-zinc-700 rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveMember} className="p-8 space-y-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black tracking-widest uppercase text-slate-400 ml-1">Nombre Completo</label>
                                <input
                                    required
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-3.5 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                                    value={editMemberName}
                                    onChange={e => setEditMemberName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black tracking-widest uppercase text-slate-400 ml-1">Email Técnico</label>
                                <input
                                    required
                                    type="email"
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-3.5 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                                    value={editMemberEmail}
                                    onChange={e => setEditMemberEmail(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black tracking-widest uppercase text-slate-400 ml-1">Rol Asignado</label>
                                <select
                                    value={editMemberRole}
                                    onChange={e => setEditMemberRole(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-5 py-3.5 font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all appearance-none cursor-pointer"
                                >
                                    <option value="owner">Owner (Admin Club)</option>
                                    <option value="admin">Admin (Club)</option>
                                    <option value="staff">Staff Técnico</option>
                                    <option value="medico">Médico</option>
                                    <option value="fisio">Fisio</option>
                                    <option value="readaptador">Readaptador</option>
                                    <option value="preparador">Prep. Físico</option>
                                    <option value="nutricionista">Nutricionista</option>
                                    <option value="analista">Analista</option>
                                    <option value="jugador">Jugador</option>
                                </select>
                            </div>
                            <button
                                type="submit"
                                disabled={updatingMember}
                                className="w-full bg-indigo-600 hover:bg-black text-white py-4 rounded-2xl font-black uppercase tracking-widest mt-4 shadow-xl shadow-indigo-100 dark:shadow-none flex items-center justify-center gap-2 transition-all active:scale-95"
                            >
                                {updatingMember ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                {updatingMember ? 'Actualizando...' : 'Guardar Cambios'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
