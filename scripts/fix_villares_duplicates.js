require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function fixVillaresDuplicates() {
    console.log('--- LIMPIANDO DUPLICADOS DE DIEGO VILLARES (18/02/2026) ---');

    // 1. Encontrar al jugador
    const { data: players } = await supabase.from('players').select('id').ilike('name', '%Villares%');
    if (!players?.length) return;
    const villaresId = players[0].id;

    // 2. Buscar sesiones del día 2026-02-18
    const { data: sessions } = await supabase
        .from('external_load')
        .select('id, start_time, total_distance')
        .eq('player_id', villaresId)
        .eq('date', '2026-02-18');

    if (!sessions || sessions.length < 2) {
        console.log('No se encontraron duplicados que limpiar.');
        return;
    }

    console.log(`Se encontraron ${sessions.length} sesiones.`);

    // Quedarnos con la primera y borrar el resto si tienen la misma distancia
    const firstDist = sessions[0].total_distance;
    const toDelete = sessions.slice(1).filter(s => s.total_distance === firstDist).map(s => s.id);

    if (toDelete.length > 0) {
        console.log(`Borrando ${toDelete.length} registros duplicados...`);
        const { error } = await supabase.from('external_load').delete().in('id', toDelete);
        if (error) console.error('Error al borrar:', error);
        else console.log('✅ Duplicados eliminados con éxito.');
    } else {
        console.log('Las sesiones tienen distancias diferentes, no se borró nada por seguridad.');
    }
}

fixVillaresDuplicates();
