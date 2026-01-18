-- FIXED MIGRATION SCRIPT
-- Order of operations corrected to prevent check constraint violations

-- 1. Drop existing check constraint first
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_status_check;

-- 2. Update existing data to match new allowed values
-- Map 'en_tratamiento' to 'rehabilitacion' (or 'on_field_recovery' / 'return_to_training' if you prefer, but safely 'rehabilitacion' for now)
UPDATE players SET status = 'rehabilitacion' WHERE status = 'en_tratamiento';

-- Also ensure no other invalid values exist from previous typos. 
-- Valid values will be: 'disponible', 'return_to_play', 'return_to_performance', 'alta_competitiva', 'on_field_recovery', 'return_to_training', 'rehabilitacion', 'lesionado'
-- Let's catch any outliers and default them to 'lesionado' just in case, to ensure constraint adding succeeds.
UPDATE players 
SET status = 'lesionado' 
WHERE status NOT IN (
    'disponible', 
    'return_to_play', 
    'return_to_performance', 
    'alta_competitiva',
    'on_field_recovery', 
    'return_to_training', 
    'rehabilitacion',
    'lesionado'
);

-- 3. Now safe to add the new check constraint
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
