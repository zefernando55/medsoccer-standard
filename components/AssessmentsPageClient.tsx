'use client'

import { useState } from 'react'
import { Plus, Search, Filter, ClipboardCheck, Calendar, User, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'

interface AssessmentsPageClientProps {
    initialAssessments: any[]
    players: any[]
}

import { usePermissions } from '@/hooks/usePermissions'

export default function AssessmentsPageClient({ initialAssessments, players }: AssessmentsPageClientProps) {
    const { can } = usePermissions()
    const canCreate = can('assessments', 'create')
    const [searchTerm, setSearchTerm] = useState('')
    const [selectedPlayer, setSelectedPlayer] = useState('all')

    const filteredAssessments = initialAssessments.filter(a => {
        const matchesPlayer = selectedPlayer === 'all' || a.player_id === selectedPlayer
        const matchesSearch = a.players?.name.toLowerCase().includes(searchTerm.toLowerCase())
        return matchesPlayer && matchesSearch
    })

    return (
        <div className="space-y-6 animate-fade-in max-w-7xl mx-auto pb-12">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
                        <ClipboardCheck className="w-8 h-8 text-primary" />
                        Historial de Valoraciones
                    </h1>
                    <p className="text-muted-foreground mt-1">Gestión de pruebas físicas y biomecánicas</p>
                </div>

                {canCreate && (
                    <Link
                        href="/assessments/new"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center justify-center gap-2"
                    >
                        <Plus className="w-5 h-5" /> Nueva Valoración
                    </Link>
                )}
            </div>


            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-card p-4 rounded-2xl border border-border shadow-sm">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <input
                        type="text"
                        placeholder="Buscar por jugador..."
                        className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="relative">
                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <select
                        className="w-full bg-background border border-border rounded-xl pl-10 pr-10 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none appearance-none font-medium cursor-pointer"
                        value={selectedPlayer}
                        onChange={(e) => setSelectedPlayer(e.target.value)}
                    >
                        <option value="all">Todos los jugadores</option>
                        {players.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Assessment List */}
            < div className="grid grid-cols-1 gap-4" >
                {
                    filteredAssessments.length > 0 ? (
                        filteredAssessments.map(assessment => (
                            <Link
                                key={assessment.id}
                                href={`/assessments/${assessment.id}`}
                                className="bg-card p-4 rounded-2xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all group"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-full bg-muted overflow-hidden relative border border-border">
                                            {assessment.players?.photo_url ? (
                                                <Image
                                                    src={assessment.players.photo_url}
                                                    alt={assessment.players.name}
                                                    fill
                                                    className="object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-muted">
                                                    <User className="w-6 h-6" />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-black text-foreground text-lg uppercase">
                                                    {assessment.players?.name}
                                                </span>
                                                <span className="text-primary bg-primary/10 px-2 py-0.5 rounded-full text-xs font-bold text-center min-w-[32px]">
                                                    {assessment.players?.number ? `#${assessment.players.number}` : '-'}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-4 mt-0.5 text-xs text-muted-foreground font-medium tracking-wide">
                                                <span className="flex items-center gap-1">
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {new Date(assessment.assessment_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="hidden md:flex flex-col items-end">
                                            <span className="text-[10px] text-muted-foreground/70 font-bold uppercase tracking-widest leading-none mb-1">Última Actualización</span>
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {new Date(assessment.updated_at).toLocaleDateString('es-ES')}
                                            </span>
                                        </div>
                                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all shadow-inner border border-border">
                                            <ChevronRight className="w-5 h-5" />
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))
                    ) : (
                        <div className="text-center py-20 bg-card rounded-3xl border border-dashed border-border">
                            <ClipboardCheck className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                            <h3 className="text-lg font-bold text-foreground">No se encontraron valoraciones</h3>
                            <p className="text-muted-foreground">Prueba con otros filtros o crea una nueva.</p>
                        </div>
                    )
                }
            </div >
        </div >
    )
}
