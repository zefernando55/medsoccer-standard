import { importVALDData } from '@/lib/vald/import'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: Request) {
    try {
        const formData = await req.formData()

        // Llamamos directamente a la función de lógica que ya tenemos refinada
        // Casting a any debido a discrepancias entre tipos globales de FormData en Next.js
        const result = await importVALDData(formData as any)

        if (!result.success) {
            console.error('[API VALD IMPORT] Error result:', result.errors);
        }

        return NextResponse.json(result)

    } catch (error: any) {
        console.error('[API VALD IMPORT] Crash:', error)
        return NextResponse.json({
            success: false,
            count: 0,
            errors: [`Error crítico en API: ${error.message}`]
        }, { status: 500 })
    }
}
