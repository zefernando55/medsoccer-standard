'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import StaffPageClient from '../StaffPageClient'

export default function StaffTab() {
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const [loading, setLoading] = useState(true)
    const [staffList, setStaffList] = useState<any[]>([])

    useEffect(() => {
        if (organizationId) {
            fetchStaff()
        }
    }, [organizationId])

    const fetchStaff = async () => {
        setLoading(true)
        try {
            const { data } = await supabase
                .from('staff')
                .select('*')
                .eq('organization_id', organizationId)
                .order('first_name', { ascending: true })

            if (data) setStaffList(data)
        } catch (error) {
            console.error('Error fetching staff:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
            </div>
        )
    }

    return (
        <div className="animate-fade-in">
            {/* We reuse the Client component but we might need to hide its own header if it feels redundant */}
            <StaffPageClient staffList={staffList} onRefresh={fetchStaff} />
        </div>
    )
}
