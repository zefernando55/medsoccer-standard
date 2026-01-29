
-- 1. Eliminar la restricción antigua que está causando el error
ALTER TABLE public.external_load DROP CONSTRAINT IF EXISTS external_load_player_id_date_session_type_key;
ALTER TABLE public.external_load DROP CONSTRAINT IF EXISTS external_load_player_date_type_key;

-- 2. Asegurarse de que la columna start_time existe
ALTER TABLE public.external_load ADD COLUMN IF NOT EXISTS start_time TIME;

-- 3. Crear la nueva restricción correcta si no existe
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'external_load_player_date_time_key') THEN
        ALTER TABLE public.external_load ADD CONSTRAINT external_load_player_date_time_key UNIQUE (player_id, date, start_time);
    END IF;
END $$;
