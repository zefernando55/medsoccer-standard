-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Update RLS Policies
-- =====================================================
-- This migration updates all RLS policies to filter
-- by organization_id for multi-tenant data isolation
-- =====================================================

-- 1. Create helper function to get user's current organization
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
  SELECT current_organization_id 
  FROM public.profiles 
  WHERE id = auth.uid()
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- 1.5 Ensure organization_id exists on tables created late (e.g. wellness_logs)
ALTER TABLE public.wellness_logs ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);
CREATE INDEX IF NOT EXISTS idx_wellness_logs_org_id ON public.wellness_logs(organization_id);

-- 2. PLAYERS TABLE
-- Drop old policies
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.players;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.players;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.players;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.players;
DROP POLICY IF EXISTS "players_insert_api" ON public.players;

-- Create new organization-scoped policies
DROP POLICY IF EXISTS "Users can view their organization players" ON public.players;
CREATE POLICY "Users can view their organization players" ON public.players
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization players" ON public.players;
CREATE POLICY "Users can insert their organization players" ON public.players
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization players" ON public.players;
CREATE POLICY "Users can update their organization players" ON public.players
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization players" ON public.players;
CREATE POLICY "Users can delete their organization players" ON public.players
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 3. STAFF TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.staff;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.staff;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.staff;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.staff;
DROP POLICY IF EXISTS "staff_insert_api" ON public.staff;

DROP POLICY IF EXISTS "Users can view their organization staff" ON public.staff;
CREATE POLICY "Users can view their organization staff" ON public.staff
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization staff" ON public.staff;
CREATE POLICY "Users can insert their organization staff" ON public.staff
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization staff" ON public.staff;
CREATE POLICY "Users can update their organization staff" ON public.staff
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization staff" ON public.staff;
CREATE POLICY "Users can delete their organization staff" ON public.staff
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 4. INJURIES TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.injuries;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.injuries;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.injuries;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.injuries;

DROP POLICY IF EXISTS "Users can view their organization injuries" ON public.injuries;
CREATE POLICY "Users can view their organization injuries" ON public.injuries
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization injuries" ON public.injuries;
CREATE POLICY "Users can insert their organization injuries" ON public.injuries
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization injuries" ON public.injuries;
CREATE POLICY "Users can update their organization injuries" ON public.injuries
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization injuries" ON public.injuries;
CREATE POLICY "Users can delete their organization injuries" ON public.injuries
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 5. TREATMENTS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.treatments;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.treatments;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.treatments;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.treatments;

DROP POLICY IF EXISTS "Users can view their organization treatments" ON public.treatments;
CREATE POLICY "Users can view their organization treatments" ON public.treatments
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization treatments" ON public.treatments;
CREATE POLICY "Users can insert their organization treatments" ON public.treatments
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization treatments" ON public.treatments;
CREATE POLICY "Users can update their organization treatments" ON public.treatments
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization treatments" ON public.treatments;
CREATE POLICY "Users can delete their organization treatments" ON public.treatments
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 6. SESSIONS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.sessions;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.sessions;

DROP POLICY IF EXISTS "Users can view their organization sessions" ON public.sessions;
CREATE POLICY "Users can view their organization sessions" ON public.sessions
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization sessions" ON public.sessions;
CREATE POLICY "Users can insert their organization sessions" ON public.sessions
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization sessions" ON public.sessions;
CREATE POLICY "Users can update their organization sessions" ON public.sessions
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization sessions" ON public.sessions;
CREATE POLICY "Users can delete their organization sessions" ON public.sessions
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 7. WELLNESS_LOGS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.wellness_logs;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.wellness_logs;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.wellness_logs;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.wellness_logs;
DROP POLICY IF EXISTS "Players can view own wellness logs" ON public.wellness_logs;
DROP POLICY IF EXISTS "Players can insert own wellness logs" ON public.wellness_logs;

DROP POLICY IF EXISTS "Users can view their organization wellness logs" ON public.wellness_logs;
CREATE POLICY "Users can view their organization wellness logs" ON public.wellness_logs
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization wellness logs" ON public.wellness_logs;
CREATE POLICY "Users can insert their organization wellness logs" ON public.wellness_logs
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization wellness logs" ON public.wellness_logs;
CREATE POLICY "Users can update their organization wellness logs" ON public.wellness_logs
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization wellness logs" ON public.wellness_logs;
CREATE POLICY "Users can delete their organization wellness logs" ON public.wellness_logs
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 8. RPE_LOGS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.rpe_logs;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.rpe_logs;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.rpe_logs;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.rpe_logs;

DROP POLICY IF EXISTS "Users can view their organization rpe logs" ON public.rpe_logs;
CREATE POLICY "Users can view their organization rpe logs" ON public.rpe_logs
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization rpe logs" ON public.rpe_logs;
CREATE POLICY "Users can insert their organization rpe logs" ON public.rpe_logs
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization rpe logs" ON public.rpe_logs;
CREATE POLICY "Users can update their organization rpe logs" ON public.rpe_logs
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization rpe logs" ON public.rpe_logs;
CREATE POLICY "Users can delete their organization rpe logs" ON public.rpe_logs
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 9. EXTERNAL_LOAD TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.external_load;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.external_load;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.external_load;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.external_load;

DROP POLICY IF EXISTS "Users can view their organization external load" ON public.external_load;
CREATE POLICY "Users can view their organization external load" ON public.external_load
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization external load" ON public.external_load;
CREATE POLICY "Users can insert their organization external load" ON public.external_load
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization external load" ON public.external_load;
CREATE POLICY "Users can update their organization external load" ON public.external_load
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization external load" ON public.external_load;
CREATE POLICY "Users can delete their organization external load" ON public.external_load
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());


-- 11. EXERCISES TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.exercises;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.exercises;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.exercises;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.exercises;

DROP POLICY IF EXISTS "Users can view their organization exercises" ON public.exercises;
CREATE POLICY "Users can view their organization exercises" ON public.exercises
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization exercises" ON public.exercises;
CREATE POLICY "Users can insert their organization exercises" ON public.exercises
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization exercises" ON public.exercises;
CREATE POLICY "Users can update their organization exercises" ON public.exercises
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization exercises" ON public.exercises;
CREATE POLICY "Users can delete their organization exercises" ON public.exercises
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 12. CALENDAR_EVENTS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.calendar_events;

DROP POLICY IF EXISTS "Users can view their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can view their organization calendar events" ON public.calendar_events
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can insert their organization calendar events" ON public.calendar_events
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can update their organization calendar events" ON public.calendar_events
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization calendar events" ON public.calendar_events;
CREATE POLICY "Users can delete their organization calendar events" ON public.calendar_events
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 13. INCIDENTS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.incidents;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.incidents;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.incidents;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.incidents;

DROP POLICY IF EXISTS "Users can view their organization incidents" ON public.incidents;
CREATE POLICY "Users can view their organization incidents" ON public.incidents
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization incidents" ON public.incidents;
CREATE POLICY "Users can insert their organization incidents" ON public.incidents
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization incidents" ON public.incidents;
CREATE POLICY "Users can update their organization incidents" ON public.incidents
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization incidents" ON public.incidents;
CREATE POLICY "Users can delete their organization incidents" ON public.incidents
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());

-- 14. NOTIFICATIONS TABLE
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON public.notifications;
DROP POLICY IF EXISTS "Enable insert access for all authenticated users" ON public.notifications;
DROP POLICY IF EXISTS "Enable update access for all authenticated users" ON public.notifications;
DROP POLICY IF EXISTS "Enable delete access for all authenticated users" ON public.notifications;

DROP POLICY IF EXISTS "Users can view their organization notifications" ON public.notifications;
CREATE POLICY "Users can view their organization notifications" ON public.notifications
FOR SELECT TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can insert their organization notifications" ON public.notifications;
CREATE POLICY "Users can insert their organization notifications" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can update their organization notifications" ON public.notifications;
CREATE POLICY "Users can update their organization notifications" ON public.notifications
FOR UPDATE TO authenticated
USING (organization_id = public.user_organization_id());

DROP POLICY IF EXISTS "Users can delete their organization notifications" ON public.notifications;
CREATE POLICY "Users can delete their organization notifications" ON public.notifications
FOR DELETE TO authenticated
USING (organization_id = public.user_organization_id());
