import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function findDuplicates() {
    console.log('🔍 Buscando sesiones duplicadas en external_load...');

    // Agrupar por player_id y date para encontrar días con más de una sesión
    const { data: records, error } = await supabase
        .from('external_load')
        .select('id, player_id, date, total_distance, start_time, session_type, accelerations, hsr_total')
        .order('date', { ascending: false });

    if (error) {
        console.error('Error fetching records:', error);
        return;
    }

    const grouped = new Map();
    const duplicatesToDelete = [];

    records.forEach(r => {
        const key = `${r.player_id}_${r.date}`;
        if (!grouped.has(key)) {
            grouped.set(key, [r]);
        } else {
            const existingInDay = grouped.get(key);

            // Comprobar si es un duplicado sospechoso (distancia muy similar o identica)
            const isDuplicate = existingInDay.some(prev =>
                Math.abs(Number(prev.total_distance) - Number(r.total_distance)) < 5 // Diferencia menor a 5 metros
            );

            if (isDuplicate) {
                console.log(`⚠️ Duplicado encontrado para ${r.date} (Player: ${r.player_id.substring(0, 8)}): Dist ${r.total_distance}m vs Existing.`);
                duplicatesToDelete.push(r.id);
            } else {
                existingInDay.push(r);
            }
        }
    });

    console.log(`\n✅ Resumen:`);
    console.log(`- Sesiones totales analizadas: ${records.length}`);
    console.log(`- Sesiones duplicadas detectadas: ${duplicatesToDelete.length}`);

    if (duplicatesToDelete.length > 0) {
        console.log(`📌 Sugerencia: Eliminar los ${duplicatesToDelete.length} IDs detectados.`);
        // No borrar automáticamente, solo informar
    }
}

findDuplicates();
