import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function migrate() {
    console.log('Creating mobility_test_types table...')

    // Check if table exists
    const { data: existingTypes } = await supabase.from('mobility_test_types').select('id').limit(1)

    if (existingTypes !== null) {
        console.log('Table mobility_test_types already exists, checking for seed data...')
        const { data: count } = await supabase.from('mobility_test_types').select('id')
        console.log(`  Found ${count?.length || 0} existing types`)

        if (!count || count.length === 0) {
            console.log('  Seeding default types...')
            const types = [
                { name: 'Flexión de Cadera', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Rotación Interna Cadera 90°', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Rotación Externa Cadera 90°', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Rotación Interna Cadera Prono', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Rotación Externa Cadera Prono', preferred_mode: 'unilateral', unit: '°' },
                { name: 'KFOT', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Aducción de Cadera', preferred_mode: 'unilateral', unit: '°' },
                { name: 'AKE Test', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Lunge Test', preferred_mode: 'unilateral', unit: 'cm' },
                { name: 'SDT Tobillo', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Jurdan Cadera', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Jurdan Rodilla', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Jurdan Ángulo', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Toe Touch', preferred_mode: 'bilateral', unit: 'OK/KO' },
                { name: 'Extensión Global', preferred_mode: 'bilateral', unit: 'OK/KO' },
                { name: 'Side Bend', preferred_mode: 'unilateral', unit: 'cm' },
                { name: 'Thomas Test', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Ober Test', preferred_mode: 'unilateral', unit: '°' },
                { name: 'SLR (Straight Leg Raise)', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Dorsiflexión Tobillo', preferred_mode: 'unilateral', unit: '°' },
                { name: 'Extensión Torácica', preferred_mode: 'bilateral', unit: '°' },
                { name: 'Rotación Torácica', preferred_mode: 'unilateral', unit: '°' },
            ]
            const { error } = await supabase.from('mobility_test_types').insert(types)
            if (error) console.error('  Error seeding:', error.message)
            else console.log(`  ✅ Seeded ${types.length} mobility test types`)
        }
    } else {
        console.log('❌ Table does not exist. Please run the SQL migration first from the Supabase dashboard.')
        console.log('   File: supabase/migrations/20260228000014_mobility_partial_assessments.sql')
    }

    // Check mobility_partial_results
    const { data: existingResults } = await supabase.from('mobility_partial_results').select('id').limit(1)
    if (existingResults !== null) {
        console.log('✅ Table mobility_partial_results exists')
    } else {
        console.log('❌ Table mobility_partial_results does not exist')
    }
}

migrate()
