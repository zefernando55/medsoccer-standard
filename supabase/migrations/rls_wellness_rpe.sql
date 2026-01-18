-- =====================================================
-- RLS Policies for WELLNESS_LOGS and RPE_LOGS tables
-- =====================================================
-- Admin: CRUD completo
-- Staff: Solo lectura
-- Jugador: CRUD solo de sus propios registros
-- =====================================================

-- ============ WELLNESS_LOGS ============

-- Habilitar RLS en la tabla wellness_logs
ALTER TABLE wellness_logs ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Staff puede leer todos, jugadores solo los suyos
CREATE POLICY "wellness_logs_select_policy" ON wellness_logs
FOR SELECT
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política INSERT: Admin puede crear cualquiera, jugadores solo los suyos
CREATE POLICY "wellness_logs_insert_policy" ON wellness_logs
FOR INSERT
WITH CHECK (
  is_admin() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política UPDATE: Admin puede actualizar cualquiera, jugadores solo los suyos
CREATE POLICY "wellness_logs_update_policy" ON wellness_logs
FOR UPDATE
USING (
  is_admin() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política DELETE: Solo admin puede eliminar
CREATE POLICY "wellness_logs_delete_policy" ON wellness_logs
FOR DELETE
USING (
  is_admin()
);

-- ============ RPE_LOGS ============

-- Habilitar RLS en la tabla rpe_logs
ALTER TABLE rpe_logs ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Staff puede leer todos, jugadores solo los suyos
CREATE POLICY "rpe_logs_select_policy" ON rpe_logs
FOR SELECT
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política INSERT: Admin puede crear cualquiera, jugadores solo los suyos
CREATE POLICY "rpe_logs_insert_policy" ON rpe_logs
FOR INSERT
WITH CHECK (
  is_admin() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política UPDATE: Admin puede actualizar cualquiera, jugadores solo los suyos
CREATE POLICY "rpe_logs_update_policy" ON rpe_logs
FOR UPDATE
USING (
  is_admin() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política DELETE: Solo admin puede eliminar
CREATE POLICY "rpe_logs_delete_policy" ON rpe_logs
FOR DELETE
USING (
  is_admin()
);
