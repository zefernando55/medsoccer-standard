require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function cleanZeroValdTests() {
    console.log('--- LIMPIANDO VALD_TESTS CON VALOR 0 ---');

    const { count, error } = await supabase
        .from('vald_tests')
        .delete()
        .or('max_value.eq.0,left_value.eq.0,right_value.eq.0');

    if (error) {
        console.error('Error al limpiar:', error);
    } else {
        console.log('Limpieza completada.');
    }
}

cleanZeroValdTests();
