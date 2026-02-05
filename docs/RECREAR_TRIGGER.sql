-- PASO 1: Eliminar el trigger y función antiguos
DROP TRIGGER IF EXISTS trigger_auto_match_external_load ON public.external_load;
DROP FUNCTION IF EXISTS auto_match_external_load_to_session();

-- PASO 2: Crear la función corregida (SOLO para readaptación)
CREATE OR REPLACE FUNCTION auto_match_external_load_to_session()
RETURNS TRIGGER AS $$
DECLARE
    v_session_id UUID;
    v_confidence NUMERIC;
BEGIN
    -- Only auto-match if session_id is not already set
    IF NEW.session_id IS NULL THEN
        -- Try to find a matching READAPTATION session on the same date for the same player
        SELECT s.id, 
               CASE 
                   -- Perfect match: same date and session type matches provider context
                   WHEN s.session_date::date = NEW.date 
                        AND (NEW.session_type = 'Rehab' AND s.session_type = 'readaptation' 
                             OR NEW.session_type = 'Training' AND s.session_type = 'readaptation')
                   THEN 95.0
                   -- Good match: same date, readaptation session
                   WHEN s.session_date::date = NEW.date AND s.session_type = 'readaptation'
                   THEN 75.0
                   -- Weak match: within 1 day, readaptation session
                   WHEN s.session_date::date BETWEEN NEW.date - INTERVAL '1 day' AND NEW.date + INTERVAL '1 day'
                        AND s.session_type = 'readaptation'
                   THEN 50.0
                   ELSE 0.0
               END as confidence
        INTO v_session_id, v_confidence
        FROM public.sessions s
        WHERE s.player_id = NEW.player_id
          AND s.session_type = 'readaptation'  -- Only match to readaptation sessions
          AND s.session_date::date >= NEW.date - INTERVAL '1 day'
          AND s.session_date::date <= NEW.date + INTERVAL '1 day'
        ORDER BY 
            -- Prioritize exact date matches
            CASE WHEN s.session_date::date = NEW.date THEN 0 ELSE 1 END,
            -- Then by session_date proximity
            ABS(EXTRACT(EPOCH FROM s.session_date)::integer - EXTRACT(EPOCH FROM NEW.date::timestamp)::integer)
        LIMIT 1;
        
        -- Only auto-match if confidence is above threshold (75%)
        IF v_confidence >= 75.0 THEN
            NEW.session_id := v_session_id;
            NEW.matched_automatically := TRUE;
            NEW.match_confidence := v_confidence;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- PASO 3: Crear el trigger
CREATE TRIGGER trigger_auto_match_external_load
    BEFORE INSERT OR UPDATE ON public.external_load
    FOR EACH ROW
    EXECUTE FUNCTION auto_match_external_load_to_session();

-- PASO 4: Verificar que se creó correctamente
SELECT 
    trigger_name, 
    event_manipulation, 
    event_object_table
FROM information_schema.triggers
WHERE trigger_name = 'trigger_auto_match_external_load';
