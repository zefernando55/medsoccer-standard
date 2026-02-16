-- Migration to fix treatments table relationships and ensure data consistency.
-- Added on 2026-02-14

-- 1. Ensure foreign keys for the treatments table are explicitly named and correct
-- This helps PostgREST identify the relationships for joined queries.

DO $$ 
BEGIN
    -- Fix Player Relationship
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'player_id') THEN
        ALTER TABLE public.treatments DROP CONSTRAINT IF EXISTS treatments_player_id_fkey;
        ALTER TABLE public.treatments ADD CONSTRAINT treatments_player_id_fkey 
            FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;
    END IF;

    -- Fix Staff Relationship
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'staff_id') THEN
        ALTER TABLE public.treatments DROP CONSTRAINT IF EXISTS treatments_staff_id_fkey;
        ALTER TABLE public.treatments ADD CONSTRAINT treatments_staff_id_fkey 
            FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE SET NULL;
    END IF;

    -- Fix Injury Relationship
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'injury_id') THEN
        ALTER TABLE public.treatments DROP CONSTRAINT IF EXISTS treatments_injury_id_fkey;
        ALTER TABLE public.treatments ADD CONSTRAINT treatments_injury_id_fkey 
            FOREIGN KEY (injury_id) REFERENCES public.injuries(id) ON DELETE SET NULL;
    END IF;

    -- Fix Fisio Relationship (to profiles)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'fisio_id') THEN
        ALTER TABLE public.treatments DROP CONSTRAINT IF EXISTS treatments_fisio_id_fkey;
        ALTER TABLE public.treatments ADD CONSTRAINT treatments_fisio_id_fkey 
            FOREIGN KEY (fisio_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
    END IF;

    -- Fix Organization Relationship
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'organization_id') THEN
        ALTER TABLE public.treatments DROP CONSTRAINT IF EXISTS treatments_organization_id_fkey;
        ALTER TABLE public.treatments ADD CONSTRAINT treatments_organization_id_fkey 
            FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 2. Consistency: Ensure all existing staff are active if they weren't already
UPDATE public.staff SET active = true WHERE active IS NULL;

-- 3. Refresh schema cache
NOTIFY pgrst, 'reload schema';
