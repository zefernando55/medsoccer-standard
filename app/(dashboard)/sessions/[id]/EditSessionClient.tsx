'use client'

import { Activity, TrendingUp, Zap, Gauge } from 'lucide-react'
import ReadaptationSessionForm from '@/components/ReadaptationSessionForm'
import SessionForm from '@/components/SessionForm'
import { usePermissions } from '@/hooks/usePermissions'

interface EditSessionClientProps {
    session: any
    players: any[]
    activeInjuries: any[]
    exercises: any[]
    staff: any[]
    externalLoad?: any
    wellness?: any[]
}

export default function EditSessionClient({
    session,
    players,
    activeInjuries,
    exercises,
    staff,
    externalLoad,
    wellness = []
}: EditSessionClientProps) {
    const { can } = usePermissions()

    const isReadaptation = session.session_type === 'readaptation'
    const canEdit = isReadaptation
        ? can('sessions_readaptation', 'update')
        : can('sessions_prevention', 'update')

    // Si NO puede editar, readOnly es true
    const readOnly = !canEdit

    return (
        <div className="max-w-7xl mx-auto pb-12">
            <h1 className="text-2xl font-black mb-10 text-gray-900 dark:text-white uppercase tracking-tight">
                {session.session_type === 'readaptation' ? 'Sesión de Readaptación' : 'Sesión de Prevención'}
            </h1>

            {session.session_type === 'readaptation' ? (
                <ReadaptationSessionForm
                    players={players}
                    activeInjuries={activeInjuries}
                    exercises={exercises}
                    staff={staff}
                    initialData={session}
                    isEditing={true}
                    externalLoad={externalLoad}
                    readOnly={readOnly}
                    wellness={wellness}
                />
            ) : (
                <SessionForm
                    type="prevention"
                    players={players}
                    activeInjuries={activeInjuries}
                    exercises={exercises}
                    staff={staff}
                    initialData={session}
                    onSuccess={() => window.location.href = '/sessions'}
                    externalLoad={externalLoad}
                    readOnly={readOnly}
                    wellness={wellness}
                />
            )}
        </div>
    )
}
