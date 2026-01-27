-- Fix duplicate calendar events from treatments
-- Each treatment should only have ONE calendar event (physiotherapy)

-- Step 1: Delete duplicate events (keep only physiotherapy type)
DELETE FROM calendar_events
WHERE id IN (
    SELECT ce2.id
    FROM calendar_events ce1
    JOIN calendar_events ce2 ON ce1.treatment_id = ce2.treatment_id AND ce1.id < ce2.id
    WHERE ce1.treatment_id IS NOT NULL
    AND ce2.event_type = 'prevention'
);

-- Step 2: Ensure all remaining treatment events are physiotherapy
UPDATE calendar_events
SET event_type = 'physiotherapy'
WHERE treatment_id IS NOT NULL;

-- Step 3: Add unique constraint to prevent future duplicates
-- First, delete any remaining duplicates (shouldn't be any, but just in case)
DELETE FROM calendar_events
WHERE id IN (
    SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY treatment_id ORDER BY created_at DESC) as rn
        FROM calendar_events
        WHERE treatment_id IS NOT NULL
    ) t
    WHERE t.rn > 1
);

-- Now add the unique constraint
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'calendar_events_treatment_id_unique'
    ) THEN
        ALTER TABLE calendar_events 
        ADD CONSTRAINT calendar_events_treatment_id_unique 
        UNIQUE (treatment_id);
    END IF;
END $$;

-- Step 4: Do the same for sessions
DELETE FROM calendar_events
WHERE id IN (
    SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at DESC) as rn
        FROM calendar_events
        WHERE session_id IS NOT NULL
    ) t
    WHERE t.rn > 1
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'calendar_events_session_id_unique'
    ) THEN
        ALTER TABLE calendar_events 
        ADD CONSTRAINT calendar_events_session_id_unique 
        UNIQUE (session_id);
    END IF;
END $$;
