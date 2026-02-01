
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
    try {
        const supabase = await createClient()

        // 1. Obtener Configuración
        const { data: config } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')
            .single()

        if (!config || !config.credentials) {
            return NextResponse.json({ error: 'Catapult config not found' }, { status: 404 })
        }

        const { api_token } = config.credentials

        // 2. Obtener una actividad reciente para ver qué parámetros devuelve
        const catapultUrl = `https://connect-eu.catapultsports.com/api/v6`
        const actRes = await fetch(`${catapultUrl}/activities?limit=1`, {
            headers: { 'Authorization': `Bearer ${api_token}` }
        })
        const activities = await actRes.json()

        if (!activities || activities.length === 0) {
            return NextResponse.json({ error: 'No activities found to detect parameters' }, { status: 404 })
        }

        const activityId = activities[0].id

        // 3. Obtener todos los parámetros disponibles (usando el endpoint de parameters o probando stats)
        // Catapult tiene un endpoint de parameters pero a veces es mejor ver qué viene en el objeto de stats
        const statsRes = await fetch(`${catapultUrl}/stats`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${api_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                filters: [{ name: 'activity_id', values: [activityId], comparison: '=' }],
                group_by: ['athlete'],
                parameters: [], // Vacio para traer los por defecto, o podríamos usar el endpoint de metadata
                source: 'cached_stats'
            })
        })

        const statsData = await statsRes.json()

        // También podemos traer la lista completa de parámetros que el sistema conoce
        const allParamsRes = await fetch(`${catapultUrl}/parameters`, {
            headers: { 'Authorization': `Bearer ${api_token}` }
        })
        const allParams = await allParamsRes.json()

        return NextResponse.json({
            available_params: allParams,
            sample_data: statsData.length > 0 ? Object.keys(statsData[0]) : [],
            current_mapping: config.mappings || {}
        })

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
