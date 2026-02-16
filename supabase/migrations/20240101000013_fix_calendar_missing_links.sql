
-- Add missing columns to support calendar sync
-- Extracted from skipped migration files

-- 1. Calendar Events (Link back to original tables)
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE;
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS treatment_id UUID REFERENCES public.treatments(id) ON DELETE CASCADE;

-- 2. Sessions (Missing data for sync)
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.calendar_events(id) ON DELETE SET NULL;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS objective TEXT;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id);
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS session_time TIME DEFAULT '10:00:00'; -- Default to 10 AM if missing
-- Note: session_date is already TIMESTAMPTZ, so sync trigger casts it to DATE.

-- 3. Treatments (Missing link back)
-- event_id was added in create_treatments table, but just in case:
ALTER TABLE public.treatments ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.calendar_events(id) ON DELETE SET NULL;

-- 4. Ensure RLS on calendar events
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public calendar access" ON public.calendar_events FOR SELECT USING (true);
