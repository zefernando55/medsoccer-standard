'use client'

import { useState } from 'react'
import { Plus, Search, Mail, Phone, MoreVertical, Trash2, Edit2, Shield, X, User, ArrowLeft, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import StaffForm from '@/components/StaffForm'
import { usePlan } from '@/hooks/usePlan'
import PlanLimitModal from '@/components/PlanLimitModal'
import { deleteOrgUser } from '@/app/actions/admin'
import { useOrganizationId } from '@/hooks/useOrganizationId'

interface StaffPageClientProps {
    staffList: any[]
    onRefresh?: () => void
}

export default function StaffPageClient({ staffList, onRefresh }: StaffPageClientProps) {
    const [searchTerm, setSearchTerm] = useState('')
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingStaff, setEditingStaff] = useState<any>(null)
    const [showLimitModal, setShowLimitModal] = useState(false)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    const router = useRouter()
    const supabase = createClient()
    const { plan, limits, isAtLimit } = usePlan()
    const { organizationId } = useOrganizationId()

    const filteredStaff = staffList.filter(s =>
        `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.role?.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const handleEdit = (staff: any) => {
        setEditingStaff(staff)
        setIsModalOpen(true)
    }

    const handleAdd = () => {
        if (isAtLimit('staff')) {
            setShowLimitModal(true)
            return
        }
        setEditingStaff(null)
        setIsModalOpen(true)
    }

    const handleDelete = async (staff: any) => {
        if (!confirm(`¿Eliminar a ${staff.first_name} ${staff.last_name || ''}? Esta acción borrará su cuenta de acceso definitivamente.`)) return
        if (!organizationId) { alert('No se pudo obtener la organización'); return }

        setDeletingId(staff.id)
        try {
            // Use user_id (link to auth.users) if available, else fall back to id
            const userId = staff.user_id
            if (userId) {
                // Full delete: staff row, profile, org membership and auth user
                const result = await deleteOrgUser(userId, organizationId)
                if (!result.success) throw new Error(result.message)
            } else {
                // Fallback: only delete from staff table (no auth user linked)
                const { error } = await supabase.from('staff').delete().eq('id', staff.id)
                if (error) throw error
            }
            if (onRefresh) onRefresh()
            router.refresh()
        } catch (error: any) {
            alert('Error al eliminar: ' + error.message)
        } finally {
            setDeletingId(null)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in pb-10">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Staff Técnico</h1>
                    <p className="text-gray-500 mt-1">Gestión de profesionales y roles</p>
                </div>
                <button
                    onClick={handleAdd}
                    className="bg-primary hover:bg-primary text-white px-8 py-3.5 h-14 rounded-2xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-lg flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    <span>Nuevo Miembro</span>
                </button>
            </div>

            {/* Search */}
            <div className="bg-white p-2 rounded-xl border border-gray-100 shadow-sm max-w-md flex items-center gap-2">
                <Search className="w-5 h-5 text-gray-400 ml-2" />
                <input
                    type="text"
                    placeholder="Buscar por nombre o cargo..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1 bg-transparent border-none focus:ring-0 text-sm"
                />
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredStaff.map((staff) => (
                    <div key={staff.id} className="card bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-all group relative">
                        <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                            <button onClick={() => handleEdit(staff)} className="p-2 bg-gray-100 hover:bg-primary/5 hover:text-primary rounded-full transition-colors">
                                <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => handleDelete(staff)}
                                disabled={deletingId === staff.id}
                                className="p-2 bg-gray-100 hover:bg-red-50 hover:text-red-600 rounded-full transition-colors disabled:opacity-50"
                            >
                                {deletingId === staff.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                            </button>
                        </div>

                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-16 h-16 rounded-full bg-gray-50 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden">
                                {staff.photo_url ? (
                                    <img src={staff.photo_url} alt={staff.first_name} className="w-full h-full object-cover" />
                                ) : (
                                    <User className="w-8 h-8 text-gray-300" />
                                )}
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-900 text-lg">{staff.first_name} {staff.last_name}</h3>
                                <div className="flex items-center gap-1.5 mt-1">
                                    <Shield className="w-3.5 h-3.5 text-primary/50" />
                                    <span className="text-sm font-medium text-primary bg-primary/5 px-2 py-0.5 rounded-full">
                                        {staff.role || 'Sin cargo'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3 pt-4 border-t border-gray-50 text-sm text-gray-600">
                            <div className="flex items-center gap-3">
                                <Mail className="w-4 h-4 text-gray-400" />
                                <span className="truncate">{staff.email || '—'}</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <Phone className="w-4 h-4 text-gray-400" />
                                <span>{staff.phone || '—'}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {filteredStaff.length === 0 && (
                <div className="text-center py-20 text-gray-400">
                    No hay miembros del staff que coincidan con la búsqueda.
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white z-10">
                            <h2 className="text-xl font-bold text-gray-900">{editingStaff ? 'Editar Miembro' : 'Nuevo Miembro'}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6">
                            <StaffForm
                                onSuccess={() => {
                                    setIsModalOpen(false)
                                    if (onRefresh) onRefresh()
                                }}
                                initialData={editingStaff}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Plan Limit Modal for Staff */}
            <PlanLimitModal
                isOpen={showLimitModal}
                onClose={() => setShowLimitModal(false)}
                type="staff"
                currentPlan={plan}
                currentLimit={limits.maxStaff}
            />
        </div>
    )
}
