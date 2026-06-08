import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import { runVALDSync } from '../lib/vald/service.js'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function syncValdFinal() {
    try {
        console.log('🚀 Iniciando Sincronización DEFINITIVA de VALD utilizando el servicio unificado...')

        const { data: configs, error: configError } = await supabase
            .from('integrations_config')
            .select('organization_id')
            .eq('platform', 'vald')

        if (configError || !configs || configs.length === 0) {
            console.log('⚠️ No se encontraron organizaciones con configuración de VALD.')
            return
        }

        for (const config of configs) {
            const orgId = config.organization_id
            console.log(`\n🏢 Sincronizando organización: ${orgId}...`)
            const result = await runVALDSync(orgId, 2000, supabase)
            console.log(`   Result: ${result.message}`)
            console.log(`   Summary:`, result.summary)
        }

        console.log('\n✨ Proceso de sincronización finalizado.')
    } catch (e: any) {
        console.error('Error Crítico en script:', e.message)
    }
}

syncValdFinal()
