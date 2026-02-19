require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkVillares() {
    console.log('--- BUSCANDO A DIEGO VILLARES Y SUS DATOS DEL 18/02/2026 ---');

    // 1. Encontrar al jugador
    const { data: players, error: pError } = await supabase
        .from('players')
        .select('id, name')
        .ilike('name', '%Villares%');

    if (pError || !players.length) {
        console.log('No se encontró a Villares', pError || '');
        return;
    }

    const villares = players[0];
    console.log(`Jugador encontrado: ${villares.name} (${villares.id})`);

    // 2. Ver sesiones del 18 de febrero de 2026
    const targetDate = '2026-02-18';

    const { data: sessions, error: sError } = await supabase
        .from('external_load')
        .select('*')
        .eq('player_id', villares.id)
        .eq('date', targetDate);

    if (sError) {
        console.error('Error buscando sesiones:', sError);
        return;
    }

    console.log(`\nSesiones encontradas para el ${targetDate}: ${sessions.length}`);

    let totalDist = 0;
    sessions.forEach((s, i) => {
        console.log(`[Sesión ${i + 1}]`);
        console.log(`  ID: ${s.id}`);
        console.log(`  Inicio: ${s.start_time}`);
        console.log(`  Tipo: ${s.session_type}`);
        console.log(`  Distancia: ${s.total_distance} m`);
        totalDist += s.total_distance;
    });

    console.log(`\nSuma total en base de datos: ${totalDist} m`);
    if (totalDist > 6000) {
        console.log('⚠️ ALERTA: La suma es mayor a los 5936m reportados. Probablemente haya duplicados.');
    }
}

checkVillares();
