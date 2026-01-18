-- =====================================================
-- RLS Policies for TREATMENTS table
-- =====================================================
-- Admin: CRUD completo
-- Fisioterapeuta: CRUD completo
-- Médico/Readaptador: Solo lectura
-- Jugador: Sin acceso directo
-- =====================================================

-- Habilitar RLS en la tabla treatments
ALTER TABLE treatments ENABLE ROW LEVEL SECURITY;

-- Política SELECT: Todo el staff puede leer tratamientos
CREATE POLICY "treatments_select_policy" ON treatments
FOR SELECT
USING (
  is_staff()
);

-- Política INSERT: Solo admin y fisioterapeuta pueden crear tratamientos
CREATE POLICY "treatments_insert_policy" ON treatments
FOR INSERT
WITH CHECK (
  is_admin() OR is_fisio()
);

-- Política UPDATE: Solo admin y fisioterapeuta pueden actualizar tratamientos
CREATE POLICY "treatments_update_policy" ON treatments
FOR UPDATE
USING (
  is_admin() OR is_fisio()
);

-- Política DELETE: Solo admin y fisioterapeuta pueden eliminar tratamientos
CREATE POLICY "treatments_delete_policy" ON treatments
FOR DELETE
USING (
  is_admin() OR is_fisio()
);
