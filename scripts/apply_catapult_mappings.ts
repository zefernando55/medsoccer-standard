
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

// Mapeo manual basado en la comparación de nombres
const CATAPULT_MAPPINGS = [
    { name: 'Charlie Patiño', catapult_id: 'ddf4455a-2942-4ef4-95d5-0be4559f3aec' },
    { name: 'Mulattieri', catapult_id: '84b143ed-4e23-4fa3-a0d4-4add5e569720' }, // Samuele Mulattieri
    { name: 'Sergio Escudero', catapult_id: 'bc573a14-516b-4b3c-bfd2-50ea3ddbe49d' },
    { name: 'German Parreño', catapult_id: 'a72cb652-9f35-4bb8-be4a-c57c09e56aad' },
    { name: 'Dani Barcia', catapult_id: '5d8139d4-1b10-4984-900c-5904334ad793' },
    { name: 'Diego Villares', catapult_id: 'f0f09005-0ab2-4373-81d0-2da070c22694' },
    { name: 'Eric Puerto', catapult_id: 'e8ca4613-0b33-4faf-bb58-b2462499cc8b' },
    { name: 'Altimira', catapult_id: 'd27889fe-246d-4384-a959-aecee0495954' }, // Adriá Altimira
    { name: 'Arnau Comas', catapult_id: 'e7f6baac-b114-4cb0-a09b-41dc427d3e00' },
    { name: 'Lucas Noubi', catapult_id: 'aaa56032-0088-4c2d-b751-40c79d6e6cc9' },
    { name: 'Yeremay', catapult_id: 'bfff8758-1a3e-476f-941b-494bb506603f' }, // Yeremay Hernandez
    { name: 'Mella', catapult_id: '27f79fb6-3242-4446-ae4e-8b5c609fec4b' }, // David Mella
    { name: 'Quagliata', catapult_id: 'b45c6e49-d11b-4416-ada7-2cfc769b88ae' }, // Giacomo Quagliata
    { name: 'Loureiro', catapult_id: 'bc354f1e-66e2-4a4f-8f94-c118cf02e998' }, // Miguel Loureiro
    { name: 'Gragera', catapult_id: 'e4dfa289-7cf6-4102-bbda-d01f110306aa' }, // Jose Gragera
    { name: 'Cristian Herrera', catapult_id: 'cdb8d78d-6812-496b-a106-8e2beb3ceee2' },
    { name: 'Luismi', catapult_id: 'acd21173-498d-49d9-befc-72b88f819077' }, // Luismi Cruz
    { name: 'Jose Angel', catapult_id: '6d11f385-9d58-4d5f-8dc2-3162cb4fe5f8' },
    { name: 'Mario Soriano', catapult_id: '04d916cb-66e0-412d-830a-7a722858e453' },
    { name: 'Stoichkov', catapult_id: 'a0360cba-2ca0-46f0-b511-e70addb99b56' }, // Juan Stoichkov
    { name: 'Ximo', catapult_id: '2c3039c3-87ec-47d2-8daf-af5a82614dea' }, // Ximo Navarro
    { name: 'Zaka', catapult_id: 'f9b2820c-c68c-4b64-b630-e24520f08dd5' }  // Zakaria Eddahchouri
]

async function applyMappings() {
    try {
        console.log('Aplicando mapeos de Catapult...')
        const { data: players } = await supabase.from('players').select('id, name').is('deleted_at', null)

        const upsertData = []
        for (const m of CATAPULT_MAPPINGS) {
            const player = players?.find(p => p.name === m.name)
            if (player) {
                upsertData.push({
                    player_id: player.id,
                    platform_name: 'catapult',
                    external_id: m.catapult_id,
                    external_name: m.name
                })
            }
        }

        if (upsertData.length > 0) {
            const { error } = await supabase.from('player_external_mapping').upsert(upsertData, {
                onConflict: 'player_id, platform_name'
            })
            if (error) console.error('Error:', error)
            else console.log(`Se han actualizado ${upsertData.length} mapeos de Catapult.`)
        }

    } catch (e) {
        console.error(e)
    }
}

applyMappings()
