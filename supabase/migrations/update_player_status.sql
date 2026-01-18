-- Update Player Status Check Constraint
-- This script removes the old check constraint and adds a new one with the expanded phases

-- 1. Drop existing check constraint
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_status_check;

-- 2. Add new check constraint with expanded phases
ALTER TABLE players ADD CONSTRAINT players_status_check 
  CHECK (status IN (
    'disponible', 
    'return_to_play', 
    'return_to_performance', 
    'alta_competitiva',
    'on_field_recovery',
    'return_to_training',
    'rehabilitacion',
    'lesionado'
  ));

-- 3. Update any existing data to map to new statuses if needed
-- (Assuming 'en_tratamiento' maps to 'rehabilitacion' or similar based on context, but let's keep it safe)
-- MIGRATION STRATEGY:
-- en_tratamiento -> rehabilitacion
UPDATE players SET status = 'rehabilitacion' WHERE status = 'en_tratamiento';
