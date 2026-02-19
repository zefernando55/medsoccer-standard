require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function cleanAllCatapultDuplicates() {
    console.log('--- BUSCANDO TODOS LOS DUPLICADOS DE CATAPULT ---');

    // Obtener todas las sesiones de carga externa
    const { data: allSessions, error } = await supabase
        .from('external_load')
        .select('id, player_id, date, total_distance, start_time')
        .order('date', { ascending: false });

    if (error) {
        console.error('Error al obtener sesiones:', error);
        return;
    }

    console.log(`Total de registros analizados: ${allSessions.length}`);

    const seen = new Map();
    const idsToDelete = [];

    allSessions.forEach(session => {
        // Creamos una clave única: jugador + fecha + distancia (redondeada para evitar fallos de precisión)
        const distanceKey = Math.round(session.total_distance);
        const uniqueKey = `${session.player_id}_${session.date}_${distanceKey}`;

        if (seen.has(uniqueKey)) {
            // Ya hemos visto una sesión idéntica para este jugador este día
            idsToDelete.push(session.id);
        } else {
            seen.set(uniqueKey, session.id);
        }
    });

    console.log(`Se han encontrado ${idsToDelete.length} registros duplicados.`);

    if (idsToDelete.length > 0) {
        // Borrar en bloques de 100 para evitar límites de la URL o base de datos
        const chunkSize = 100;
        for (let i = 0; i < idsToDelete.length; i += chunkSize) {
            const chunk = idsToDelete.slice(i, i + chunkSize);
            const { error: deleteError } = await supabase
                .from('external_load')
                .delete()
                .in('id', chunk);

            if (deleteError) {
                console.error(`Error al borrar bloque ${i}:`, deleteError);
            } else {
                console.log(`✅ Bloque ${i / chunkSize + 1} eliminado.`);
            }
        }
        console.log('--- LIMPIEZA COMPLETADA ---');
    } else {
        console.log('No se encontraron duplicados.');
    }
}

cleanAllCatapultDuplicates();
