import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { runVALDSync } from '@/lib/vald/service'

export async function GET(request: Request) {
    return handleSync(request)
}

export async function POST(request: Request) {
    return handleSync(request)
}

async function handleSync(request: Request) {
    const supabase = await createClient()

    try {
        // En la ruta API, necesitamos saber para qué organización sincronizar.
        // Por defecto, buscamos la configuración activa.
        const { data: config, error: configError } = await supabase
            .from('integrations_config')
            .select('organization_id')
            .eq('platform', 'vald')
            .single()

        if (configError || !config) {
            return NextResponse.json({ error: 'No se encontró configuración de VALD' }, { status: 400 })
        }

        const { searchParams } = new URL(request.url)
        const days = parseInt(searchParams.get('days') || '60')

        const result = await runVALDSync(config.organization_id, days, supabase)

        return NextResponse.json({
            success: true,
            syncedCount: result.count,
            summary: result.summary,
            message: result.message
        })

    } catch (error: any) {
        console.error('[VALD API] Error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
