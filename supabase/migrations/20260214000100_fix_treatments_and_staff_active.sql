-- Migration to fix staff and treatments table schema issues.
-- Added on 2026-02-14

-- 1. Fix staff table: Add 'active' column
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'active') THEN
        ALTER TABLE public.staff ADD COLUMN active BOOLEAN DEFAULT true;
    END IF;
END $$;

-- 2. Fix treatments table: Ensure necessary columns exist
DO $$ 
BEGIN
    -- Add injury_id if missing. It should link to injuries(id).
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'injury_id') THEN
        ALTER TABLE public.treatments ADD COLUMN injury_id UUID REFERENCES public.injuries(id);
    END IF;

    -- Add staff_id if missing (for linking to the staff table)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'staff_id') THEN
        ALTER TABLE public.treatments ADD COLUMN staff_id UUID REFERENCES public.staff(id);
    END IF;

    -- Add fisio_id if missing (legacy or alternative name used in some forms)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'fisio_id') THEN
        ALTER TABLE public.treatments ADD COLUMN fisio_id UUID;
    END IF;

    -- Add organization_id if missing for multi-tenancy
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'organization_id') THEN
        ALTER TABLE public.treatments ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
    END IF;

    -- Add body_zone if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'body_zone') THEN
        ALTER TABLE public.treatments ADD COLUMN body_zone TEXT;
    END IF;

    -- Add treatment_type if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'treatment_type') THEN
        ALTER TABLE public.treatments ADD COLUMN treatment_type TEXT DEFAULT 'preventivo';
    END IF;
END $$;

-- 3. Refresh schema cache
NOTIFY pgrst, 'reload schema';
