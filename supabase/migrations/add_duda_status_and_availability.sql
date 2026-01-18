-- 1. Actualizar el constraint de estado para incluir 'duda'
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_status_check;
ALTER TABLE players ADD CONSTRAINT players_status_check 
  CHECK (status IN (
    'disponible', 
    'return_to_play', 
    'return_to_performance', 
    'alta_competitiva',
    'on_field_recovery',
    'return_to_training',
    'rehabilitacion',
    'lesionado',
    'duda'
  ));

-- 2. Crear tabla para informes diarios de disponibilidad
CREATE TABLE IF NOT EXISTS daily_availability (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_date DATE DEFAULT CURRENT_DATE,
    player_id UUID REFERENCES players(id) ON DELETE CASCADE,
    manual_status TEXT DEFAULT 'disponible', -- 'disponible', 'duda', 'lesionado'
    observations TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(report_date, player_id)
);

-- 3. Habilitar RLS en la nueva tabla
ALTER TABLE daily_availability ENABLE ROW LEVEL SECURITY;

-- 4. Crear políticas RLS para daily_availability
-- SELECT: Todo el staff puede leer
CREATE POLICY "daily_availability_select_policy" ON daily_availability
FOR SELECT USING (is_staff());

-- INSERT/UPDATE: Solo admin y médico pueden gestionar disponibilidad
CREATE POLICY "daily_availability_insert_policy" ON daily_availability
FOR INSERT WITH CHECK (is_admin() OR is_medico());

CREATE POLICY "daily_availability_update_policy" ON daily_availability
FOR UPDATE USING (is_admin() OR is_medico());
