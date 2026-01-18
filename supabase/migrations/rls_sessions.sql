-- =====================================================
-- RLS Policies for SESSIONS table
-- =====================================================
-- Admin: CRUD completo
-- Fisioterapeuta/Readaptador: CRUD completo
-- Médico: Solo lectura
-- Jugador: Solo puede ver sus propias sesiones
-- =====================================================

-- Habilitar RLS en la tabla sessions
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Staff puede leer todas, jugadores solo las suyas
CREATE POLICY "sessions_select_policy" ON sessions
FOR SELECT
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política INSERT: Admin, fisio y readaptador pueden crear sesiones
CREATE POLICY "sessions_insert_policy" ON sessions
FOR INSERT
WITH CHECK (
  is_admin() OR is_fisio() OR is_readaptador()
);

-- Política UPDATE: Admin, fisio y readaptador pueden actualizar sesiones
CREATE POLICY "sessions_update_policy" ON sessions
FOR UPDATE
USING (
  is_admin() OR is_fisio() OR is_readaptador()
);

-- Política DELETE: Admin, fisio y readaptador pueden eliminar sesiones
CREATE POLICY "sessions_delete_policy" ON sessions
FOR DELETE
USING (
  is_admin() OR is_fisio() OR is_readaptador()
);
