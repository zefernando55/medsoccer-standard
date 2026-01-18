-- =====================================================
-- RLS Policies for PLAYERS table
-- =====================================================
-- Admin/Médico: CRUD completo
-- Fisioterapeuta/Readaptador: Solo lectura
-- Jugador: Solo puede ver/editar su propio registro
-- =====================================================

-- Habilitar RLS en la tabla players
ALTER TABLE players ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Todos los staff pueden leer, jugadores solo su propio registro
CREATE POLICY "players_select_policy" ON players
FOR SELECT
USING (
  is_staff() OR (is_jugador() AND user_id = auth.uid())
);

-- Política INSERT: Solo admin y médico pueden crear jugadores
CREATE POLICY "players_insert_policy" ON players
FOR INSERT
WITH CHECK (
  is_admin() OR is_medico()
);

-- Política UPDATE: Admin/médico pueden actualizar cualquier jugador, jugadores solo su propio registro
CREATE POLICY "players_update_policy" ON players
FOR UPDATE
USING (
  is_admin() OR is_medico() OR (is_jugador() AND user_id = auth.uid())
);

-- Política DELETE: Solo admin y médico pueden eliminar jugadores
CREATE POLICY "players_delete_policy" ON players
FOR DELETE
USING (
  is_admin() OR is_medico()
);
