'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ArrowLeftRight, Loader2 } from 'lucide-react'

interface SwitchOrgButtonProps {
    orgId: string
    mini?: boolean
}

export default function SwitchOrgButton({ orgId, mini }: SwitchOrgButtonProps) {
    const [switching, setSwitching] = useState(false)
    const supabase = createClient()

    const handleSwitch = async (e: React.MouseEvent) => {
        e.preventDefault() // Prevent link navigation
        e.stopPropagation()
        setSwitching(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Update current org in profile
            const { error } = await supabase
                .from('profiles')
                .update({ current_organization_id: orgId })
                .eq('id', user.id)

            if (error) throw error

            // Redirect to home (dashboard) to load new context
            window.location.href = '/'
        } catch (err) {
            console.error('Error switching org:', err)
            setSwitching(false)
        }
    }

    return (
        <button
            onClick={handleSwitch}
            disabled={switching}
            className={`
                flex items-center gap-2 rounded-lg font-bold transition-all
                ${mini
                    ? 'p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm shadow-md hover:shadow-lg'}
                disabled:opacity-50 disabled:cursor-wait
            `}
            title="Acceder a esta organización"
        >
            {switching ? (
                <Loader2 className={`${mini ? 'w-4 h-4' : 'w-4 h-4'} animate-spin`} />
            ) : (
                <ArrowLeftRight className={`${mini ? 'w-4 h-4' : 'w-4 h-4'}`} />
            )}
            {!mini && <span>Acceder</span>}
        </button>
    )
}
