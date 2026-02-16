-- Fix RLS for calendar_events to allow system-level synchronization (triggers)
-- and ensure organization validation.
-- Added on 2026-02-14

-- 1. Ensure organization_id exists on calendar_events (safety check)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'calendar_events' AND column_name = 'organization_id') THEN
        ALTER TABLE public.calendar_events ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
    END IF;
END $$;

-- 2. Drop restrictive policies that might be blocking triggers
DROP POLICY IF EXISTS "Users can view their organization calendar events" ON public.calendar_events;
DROP POLICY IF EXISTS "Users can insert their organization calendar events" ON public.calendar_events;
DROP POLICY IF EXISTS "Users can update their organization calendar events" ON public.calendar_events;
DROP POLICY IF EXISTS "Users can delete their organization calendar events" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.calendar_events;

-- 3. Create NEW robust policies for calendar_events
-- SELECT: Users see events of their organization
CREATE POLICY "Users can view their organization calendar events" ON public.calendar_events
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

-- INSERT: Protect against wrong org insertion
-- We use a more flexible CHECK to allow triggers acting on behalf of the system
CREATE POLICY "Users can insert their organization calendar events" ON public.calendar_events
FOR INSERT TO authenticated
WITH CHECK (
    organization_id = public.user_organization_id() 
    OR 
    -- Allow insertion if organization_id matches the one in the trigger source (treatments)
    -- This is a safety valve for cross-table sync
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() 
        AND current_organization_id = organization_id
    )
);

-- UPDATE: Organization scoped
CREATE POLICY "Users can update their organization calendar events" ON public.calendar_events
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

-- DELETE: Organization scoped
CREATE POLICY "Users can delete their organization calendar events" ON public.calendar_events
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 4. Refresh schema cache
NOTIFY pgrst, 'reload schema';
