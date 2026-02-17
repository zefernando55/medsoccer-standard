import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function checkCatapultConfig() {
    console.log('🔍 Verificando configuración de Catapult...\n')

    try {
        // Buscar configuración de Catapult
        const { data: configs, error } = await supabase
            .from('integrations_config')
            .select('*')
            .eq('platform', 'catapult')

        if (error) throw error

        if (!configs || configs.length === 0) {
            console.log('❌ NO HAY CONFIGURACIÓN DE CATAPULT en la base de datos')
            console.log('   Debes configurar la integración en Settings > Integraciones\n')
            return
        }

        console.log(`✅ Configuraciones de Catapult encontradas (${configs.length}):\n`)
        configs.forEach(c => {
            console.log(`   - ID: ${c.id}`)
            console.log(`     Organización: ${c.organization_id}`)
            console.log(`     API Key: ${c.api_key ? '***' + c.api_key.slice(-8) : 'NO CONFIGURADA'}`)
            console.log(`     Activa: ${c.is_active ? 'Sí' : 'No'}`)
            console.log(`     Creada: ${c.created_at}\n`)
        })

        // Verificar mapeos de jugadores
        const { data: mappings } = await supabase
            .from('player_external_mapping')
            .select('*, players(name, number)')
            .eq('platform_name', 'catapult')

        console.log(`📋 Mapeos de jugadores con Catapult (${mappings?.length || 0}):\n`)
        mappings?.forEach(m => {
            console.log(`   - ${(m.players as any)?.name} (#${(m.players as any)?.number})`)
            console.log(`     External ID: ${m.external_id}`)
            console.log(`     External Name: ${m.external_name || 'N/A'}\n`)
        })

    } catch (error: any) {
        console.error('❌ Error:', error.message)
    }
}

checkCatapultConfig()
