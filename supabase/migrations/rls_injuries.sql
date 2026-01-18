-- =====================================================
-- RLS Policies for INJURIES table
-- =====================================================
-- Admin/Médico: CRUD completo
-- Fisioterapeuta/Readaptador: Solo lectura
-- Jugador: Sin acceso
-- =====================================================

-- Habilitar RLS en la tabla injuries
ALTER TABLE injuries ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Solo staff puede leer lesiones
CREATE POLICY "injuries_select_policy" ON injuries
FOR SELECT
USING (
  is_staff()
);

-- Política INSERT: Solo admin y médico pueden crear lesiones
CREATE POLICY "injuries_insert_policy" ON injuries
FOR INSERT
WITH CHECK (
  is_admin() OR is_medico()
);

-- Política UPDATE: Solo admin y médico pueden actualizar lesiones
CREATE POLICY "injuries_update_policy" ON injuries
FOR UPDATE
USING (
  is_admin() OR is_medico()
);

-- Política DELETE: Solo admin y médico pueden eliminar lesiones
CREATE POLICY "injuries_delete_policy" ON injuries
FOR DELETE
USING (
  is_admin() OR is_medico()
);
