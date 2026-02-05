
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function seedAssessments() {
    console.log('🚀 Iniciando seeding de valoraciones...')

    const { data: players, error: playersError } = await supabase
        .from('players')
        .select('id, name')

    if (playersError || !players) {
        console.error('❌ Error obteniendo jugadores:', playersError)
        return
    }

    console.log(`✅ ${players.length} jugadores encontrados.`)

    const dates = ['2026-01-10', '2026-02-04']

    for (const player of players) {
        console.log(`\n👤 Procesando: ${player.name}...`)

        for (const date of dates) {
            const isSecond = date === dates[1]
            const factor = isSecond ? 1.05 : 1

            // A. Field Tests
            await supabase.from('field_tests').upsert({
                player_id: player.id,
                assessment_date: date,
                sprint_10m: (1.65 / factor).toFixed(2),
                sprint_20m: (2.95 / factor).toFixed(2),
                yo_yo_ir1_distance: Math.floor(2000 * factor),
                ift_30_15_speed: (19.5 * factor).toFixed(1)
            }, { onConflict: 'player_id, assessment_date' })

            // B. Jump Tests
            await supabase.from('jump_tests').upsert({
                player_id: player.id,
                assessment_date: date,
                cmj_height: (38 * factor).toFixed(1),
                cmj_peak_power_kg: (52 * factor).toFixed(1),
                sj_height: (34 * factor).toFixed(1)
            }, { onConflict: 'player_id, assessment_date' })

            // C. Body Composition
            const weight = isSecond ? 74.5 : 75.2
            const skinfolds = {
                triceps: isSecond ? 8.2 : 9.5,
                subscapular: isSecond ? 10.5 : 12.2,
                suprailiac: isSecond ? 7.8 : 9.2,
                abdominal: isSecond ? 12.4 : 15.6,
                thigh: isSecond ? 9.5 : 11.2,
                calf: isSecond ? 6.2 : 7.5
            }
            const sum6 = Object.values(skinfolds).reduce((a, b) => a + b, 0)
            const fatPct = isSecond ? 10.8 : 11.5
            const musclePct = 45.5
            const bonePct = 15.2
            const residualPct = 100 - fatPct - musclePct - bonePct

            await supabase.from('body_composition').upsert({
                player_id: player.id,
                assessment_date: date,
                weight,
                height: 180,
                bmi: (weight / (1.8 * 1.8)).toFixed(2),
                skinfold_triceps_mean: skinfolds.triceps,
                skinfold_subscapular_mean: skinfolds.subscapular,
                skinfold_suprailiac_mean: skinfolds.suprailiac,
                skinfold_abdominal_mean: skinfolds.abdominal,
                skinfold_thigh_anterior_mean: skinfolds.thigh,
                skinfold_medial_calf_mean: skinfolds.calf,
                skinfold_sum: sum6.toFixed(1),

                // Carter
                carter_fat_percent: isSecond ? 9.5 : 10.2,
                carter_fat_kg: (weight * (isSecond ? 0.095 : 0.102)).toFixed(2),
                carter_muscle_percent: 44.2,
                carter_muscle_kg: (weight * 0.442).toFixed(2),

                // Faulkner
                faulkner_fat_percent: fatPct,
                faulkner_fat_kg: (weight * (fatPct / 100)).toFixed(2),
                faulkner_muscle_percent: musclePct,
                faulkner_muscle_kg: (weight * (musclePct / 100)).toFixed(2),
                faulkner_bone_percent: bonePct,
                faulkner_bone_kg: (weight * (bonePct / 100)).toFixed(2),
                faulkner_residual_percent: residualPct.toFixed(1),
                faulkner_residual_kg: (weight * (residualPct / 100)).toFixed(2),

                notes: 'Seed data complete'
            }, { onConflict: 'player_id, assessment_date' })

            // D. Strength
            const strengthResults = [
                { player_id: player.id, assessment_date: date, test_type_name: 'Sentadilla (Squat)', category: 'max_strength', value_bilateral: 120 * factor },
                { player_id: player.id, assessment_date: date, test_type_name: 'Extensión de Rodilla', category: 'isometric', is_unilateral: true, value_left: 450 * factor, value_right: 460 * factor }
            ]
            await supabase.from('performance_test_results').insert(strengthResults)

            // E. Mobility
            await supabase.from('mobility_assessments').upsert({
                player_id: player.id,
                assessment_date: date,
                hip_flexion_left: 115,
                hip_flexion_right: 112,
                ankle_dorsiflexion_left: 15,
                ankle_dorsiflexion_right: 14
            }, { onConflict: 'player_id, assessment_date' })

            // F. Sprint Kinematics
            await supabase.from('sprint_kinematics').upsert({
                player_id: player.id,
                assessment_date: date,
                trunk_inclination_left: 15,
                alpha_tandem_left: 42
            }, { onConflict: 'player_id, assessment_date' })
        }
        console.log(`   ✅ Registros creados para ${player.name}`)
    }

    console.log('\n✨ Seeding completado con éxito.')
}

seedAssessments()
