'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Pencil, Trash2, AlertTriangle } from 'lucide-react'
import { usePermissions } from '@/hooks/usePermissions'

interface PlayerHeaderActionsProps {
    playerId: string
    userId: string
    userRole?: string | null
}

export default function PlayerHeaderActions({ playerId, userId, userRole }: PlayerHeaderActionsProps) {
    const router = useRouter()
    const supabase = createClient()
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)

    const handleDelete = async () => {
        setIsDeleting(true)
        try {
            // Soft delete or hard delete? Usually soft delete is better but for now let's try row deletion
            // If there are foreign keys (injuries, logs), we might need cascade or soft delete.
            // Let's assume soft delete for safety if scaffolding allows, or just delete.
            // Given the prompt "papelera para borrar", let's try soft delete locally if column exists, or DELETE.
            // Check usage: queries filter 'deleted_at' is null usually.
            // Let's try soft delete 'deleted_at' first.

            const { error } = await supabase
                .from('players')
                .update({ deleted_at: new Date().toISOString() })
                .eq('id', playerId)

            if (error) throw error

            router.push('/players')
            router.refresh()
        } catch (err) {
            console.error('Error deleting player:', err)
            alert('Error al eliminar el jugador')
            setIsDeleting(false)
        }
    }

    const { canUpdate, canDelete } = usePermissions()

    if (!canUpdate('players') && !canDelete('players')) return null

    return (
        <div className="flex gap-2">
            {canUpdate('players') && (
                <Link
                    href={`/players/${playerId}/edit`}
                    className="bg-primary hover:bg-primary text-white px-5 py-2 rounded-xl transition-all shadow-primary/20 shadow-lg hover:shadow-xl hover:scale-105 font-bold text-sm flex items-center gap-2"
                >
                    <Pencil className="w-4 h-4" />
                    Editar
                </Link>
            )}

            {canDelete('players') && (
                <button
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="btn btn-ghost hover:bg-red-50 hover:text-red-600 text-text-secondary flex items-center gap-2 text-sm"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            )}

            {/* Delete Confirmation Modal */}
            {isDeleteModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl scale-100 animate-in zoom-in-95 duration-200">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
                                <AlertTriangle className="w-6 h-6 text-red-600" />
                            </div>
                            <h3 className="text-lg font-bold text-text-primary mb-2">¿Eliminar jugador?</h3>
                            <p className="text-sm text-text-secondary mb-6">
                                Esta acción no se puede deshacer. Se archivará la ficha y su historial.
                            </p>

                            <div className="flex gap-3 w-full">
                                <button
                                    onClick={() => setIsDeleteModalOpen(false)}
                                    className="btn btn-secondary flex-1"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleDelete}
                                    disabled={isDeleting}
                                    className="btn bg-red-600 hover:bg-red-700 text-white flex-1"
                                >
                                    {isDeleting ? 'Eliminando...' : 'Eliminar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
