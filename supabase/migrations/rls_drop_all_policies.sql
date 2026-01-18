-- =====================================================
-- DROP ALL EXISTING RLS POLICIES
-- =====================================================
-- Ejecutar este script PRIMERO para limpiar políticas existentes
-- =====================================================

-- Drop policies for PLAYERS
DROP POLICY IF EXISTS "players_select_policy" ON players;
DROP POLICY IF EXISTS "players_insert_policy" ON players;
DROP POLICY IF EXISTS "players_update_policy" ON players;
DROP POLICY IF EXISTS "players_delete_policy" ON players;

-- Drop policies for INJURIES
DROP POLICY IF EXISTS "injuries_select_policy" ON injuries;
DROP POLICY IF EXISTS "injuries_insert_policy" ON injuries;
DROP POLICY IF EXISTS "injuries_update_policy" ON injuries;
DROP POLICY IF EXISTS "injuries_delete_policy" ON injuries;

-- Drop policies for TREATMENTS
DROP POLICY IF EXISTS "treatments_select_policy" ON treatments;
DROP POLICY IF EXISTS "treatments_insert_policy" ON treatments;
DROP POLICY IF EXISTS "treatments_update_policy" ON treatments;
DROP POLICY IF EXISTS "treatments_delete_policy" ON treatments;

-- Drop policies for SESSIONS
DROP POLICY IF EXISTS "sessions_select_policy" ON sessions;
DROP POLICY IF EXISTS "sessions_insert_policy" ON sessions;
DROP POLICY IF EXISTS "sessions_update_policy" ON sessions;
DROP POLICY IF EXISTS "sessions_delete_policy" ON sessions;

-- Drop policies for WELLNESS_LOGS
DROP POLICY IF EXISTS "wellness_logs_select_policy" ON wellness_logs;
DROP POLICY IF EXISTS "wellness_logs_insert_policy" ON wellness_logs;
DROP POLICY IF EXISTS "wellness_logs_update_policy" ON wellness_logs;
DROP POLICY IF EXISTS "wellness_logs_delete_policy" ON wellness_logs;

-- Drop policies for RPE_LOGS
DROP POLICY IF EXISTS "rpe_logs_select_policy" ON rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_insert_policy" ON rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_update_policy" ON rpe_logs;
DROP POLICY IF EXISTS "rpe_logs_delete_policy" ON rpe_logs;

-- Drop policies for EXTERNAL_LOAD
DROP POLICY IF EXISTS "external_load_select_policy" ON external_load;
DROP POLICY IF EXISTS "external_load_insert_policy" ON external_load;
DROP POLICY IF EXISTS "external_load_update_policy" ON external_load;
DROP POLICY IF EXISTS "external_load_delete_policy" ON external_load;

-- Disable RLS temporarily (optional, uncomment if needed)
-- ALTER TABLE players DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE injuries DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE treatments DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE sessions DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE wellness_logs DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE rpe_logs DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE external_load DISABLE ROW LEVEL SECURITY;
