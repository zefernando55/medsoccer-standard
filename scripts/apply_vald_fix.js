
const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function applyMigration() {
    const sql = `
    DO $$ 
    BEGIN
        ALTER TABLE public.vald_tests DROP CONSTRAINT IF EXISTS vald_tests_player_date_type_device_key;

        DELETE FROM public.vald_tests
        WHERE id IN (
            SELECT id
            FROM (
                SELECT id,
                       ROW_NUMBER() OVER (
                           PARTITION BY player_id, test_date, test_time, movement
                           ORDER BY created_at DESC
                       ) as rn
                FROM public.vald_tests
            ) t
            WHERE t.rn > 1
        );

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vald_tests_sync_key') THEN
            ALTER TABLE public.vald_tests ADD CONSTRAINT vald_tests_sync_key UNIQUE (player_id, test_date, test_time, movement);
        END IF;
    END $$;
    `;

    const { error } = await supabase.rpc('exec_sql', { sql_query: sql })
    if (error) {
        console.error('Error applying migration via exec_sql:', error)
        // Try fallback if exec_sql is not available
    } else {
        console.log('✅ Migration applied successfully.')
    }
}

applyMigration()
