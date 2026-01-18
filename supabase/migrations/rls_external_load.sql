-- =====================================================
-- RLS Policies for EXTERNAL_LOAD table (GPS data)
-- =====================================================
-- Admin/Readaptador: CRUD completo
-- Médico/Fisioterapeuta: Solo lectura
-- Jugador: Solo puede ver sus propios datos
-- =====================================================

-- Habilitar RLS en la tabla external_load
ALTER TABLE external_load ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Staff puede leer todos, jugadores solo los suyos
CREATE POLICY "external_load_select_policy" ON external_load
FOR SELECT
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Política INSERT: Solo admin y readaptador pueden crear datos GPS
CREATE POLICY "external_load_insert_policy" ON external_load
FOR INSERT
WITH CHECK (
  is_admin() OR is_readaptador()
);

-- Política UPDATE: Solo admin y readaptador pueden actualizar datos GPS
CREATE POLICY "external_load_update_policy" ON external_load
FOR UPDATE
USING (
  is_admin() OR is_readaptador()
);

-- Política DELETE: Solo admin y readaptador pueden eliminar datos GPS
CREATE POLICY "external_load_delete_policy" ON external_load
FOR DELETE
USING (
  is_admin() OR is_readaptador()
);
