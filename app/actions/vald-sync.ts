'use server'

import { runVALDSync } from '@/lib/vald/service'
import { revalidatePath } from 'next/cache'

export async function syncVALDPerformance(organizationId: string, days: number = 60) {
    try {
        const result = await runVALDSync(organizationId, days)

        revalidatePath('/assessments/vald')

        return {
            success: true,
            syncedCount: result.count,
            summary: result.summary,
            message: result.message
        }
    } catch (error: any) {
        console.error('[VALD Action] Error:', error.message)
        return { success: false, error: error.message }
    }
}
