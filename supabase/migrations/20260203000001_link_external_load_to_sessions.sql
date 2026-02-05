-- Link External Load to Sessions
-- This allows GPS/Catapult data to be associated with specific readaptation/prevention sessions

-- Add session_id foreign key to external_load
ALTER TABLE public.external_load 
ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.sessions(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_ext_load_session ON public.external_load(session_id);

-- Add helpful columns for matching
ALTER TABLE public.external_load 
ADD COLUMN IF NOT EXISTS matched_automatically BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS match_confidence NUMERIC; -- 0-100 score for auto-matching quality

-- Function to automatically match external load to sessions
-- Matches based on: player_id, date, and time proximity
CREATE OR REPLACE FUNCTION auto_match_external_load_to_session()
RETURNS TRIGGER AS $$
DECLARE
    v_session_id UUID;
    v_confidence NUMERIC;
BEGIN
    -- Only auto-match if session_id is not already set
    IF NEW.session_id IS NULL THEN
        -- Try to find a matching session on the same date for the same player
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
                   WHEN ABS(EXTRACT(EPOCH FROM (s.session_date::date - NEW.date::date))::integer / 86400) <= 1 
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
            -- Then by time proximity (if start_time is available)
            ABS(EXTRACT(EPOCH FROM (s.session_date - (NEW.date::date + COALESCE(NEW.start_time::time, '00:00:00'::time))::timestamp))::integer)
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

-- Create trigger for auto-matching
DROP TRIGGER IF EXISTS trigger_auto_match_external_load ON public.external_load;
CREATE TRIGGER trigger_auto_match_external_load
    BEFORE INSERT OR UPDATE ON public.external_load
    FOR EACH ROW
    EXECUTE FUNCTION auto_match_external_load_to_session();

-- Backfill existing records (try to match historical data)
UPDATE public.external_load el
SET session_id = s.id,
    matched_automatically = TRUE,
    match_confidence = 90.0
FROM public.sessions s
WHERE el.session_id IS NULL
  AND el.player_id = s.player_id
  AND el.date = s.session_date::date
  AND (
      (el.session_type = 'Rehab' AND s.session_type = 'readaptation') OR
      (el.session_type = 'Training' AND s.session_type = 'prevention') OR
      el.session_type IS NULL
  );

-- Add helpful comment
COMMENT ON COLUMN public.external_load.session_id IS 'Links GPS/wearable data to a specific readaptation or prevention session';
COMMENT ON COLUMN public.external_load.matched_automatically IS 'TRUE if the system auto-matched this load to a session';
COMMENT ON COLUMN public.external_load.match_confidence IS 'Confidence score (0-100) for automatic matching quality';
