-- =====================================================
-- RLS Helper Functions
-- =====================================================
-- Funciones auxiliares para verificar roles de usuario
-- en las políticas de Row Level Security
-- =====================================================

-- Función para obtener el rol del usuario actual
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() = 'admin'
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es médico
CREATE OR REPLACE FUNCTION is_medico()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() = 'medico'
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es fisioterapeuta
CREATE OR REPLACE FUNCTION is_fisio()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() = 'fisio'
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es readaptador
CREATE OR REPLACE FUNCTION is_readaptador()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() = 'readaptador'
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es jugador
CREATE OR REPLACE FUNCTION is_jugador()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() = 'jugador'
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para obtener el player_id del usuario actual (si es jugador)
CREATE OR REPLACE FUNCTION get_current_player_id()
RETURNS UUID AS $$
  SELECT id FROM players WHERE user_id = auth.uid() LIMIT 1
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Función para verificar si el usuario es staff (cualquier rol excepto jugador)
CREATE OR REPLACE FUNCTION is_staff()
RETURNS BOOLEAN AS $$
  SELECT get_user_role() IN ('admin', 'medico', 'fisio', 'readaptador')
$$ LANGUAGE SQL SECURITY DEFINER STABLE;
