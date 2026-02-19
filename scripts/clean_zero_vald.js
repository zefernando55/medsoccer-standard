require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function cleanZeroValdTests() {
    console.log('--- LIMPIANDO VALD_TESTS CON VALOR 0 O NULL ---');

    // Eliminamos registros donde max_value sea 0 o NULL, o donde ambos valores laterales sean 0/NULL
    const { data, count, error } = await supabase
        .from('vald_tests')
        .delete({ count: 'exact' })
        .or('max_value.is.null,max_value.eq.0,left_value.is.null,left_value.eq.0,right_value.is.null,right_value.eq.0');

    if (error) {
        console.error('Error al limpiar:', error);
    } else {
        console.log(`Limpieza completada. Registros eliminados: ${count}`);
    }
}

cleanZeroValdTests();
