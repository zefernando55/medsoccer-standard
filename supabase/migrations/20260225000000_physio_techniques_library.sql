-- Migration to add new fields to treatments and create a library of physiotherapy techniques
-- Added on 2026-02-25

-- 1. Create physio_techniques table
CREATE TABLE IF NOT EXISTS public.physio_techniques (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    photo_url TEXT,
    material TEXT,
    description TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE -- For soft delete
);

-- 2. Add new fields to treatments table
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'momento') THEN
        ALTER TABLE public.treatments ADD COLUMN momento TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'lugar') THEN
        ALTER TABLE public.treatments ADD COLUMN lugar TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'treatments' AND column_name = 'laborable') THEN
        ALTER TABLE public.treatments ADD COLUMN laborable TEXT DEFAULT 'si';
    END IF;
END $$;

-- 3. Create treatment_techniques table for multiple techniques per treatment
CREATE TABLE IF NOT EXISTS public.treatment_techniques (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    treatment_id UUID NOT NULL REFERENCES public.treatments(id) ON DELETE CASCADE,
    technique_id UUID REFERENCES public.physio_techniques(id),
    body_zone TEXT,
    technique_name TEXT, -- Fallback if technique_id is null or if we want to store it explicitly
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Enable RLS
ALTER TABLE public.physio_techniques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treatment_techniques ENABLE ROW LEVEL SECURITY;

-- 5. Policies for physio_techniques
CREATE POLICY "Enable all access for organization members" ON public.physio_techniques
    FOR ALL
    TO authenticated
    USING (
        organization_id IN (
            SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
        )
    )
    WITH CHECK (
        organization_id IN (
            SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- 6. Policies for treatment_techniques
CREATE POLICY "Enable all access for organization members via treatment" ON public.treatment_techniques
    FOR ALL
    TO authenticated
    USING (
        treatment_id IN (
            SELECT id FROM public.treatments WHERE organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    )
    WITH CHECK (
        treatment_id IN (
            SELECT id FROM public.treatments WHERE organization_id IN (
                SELECT current_organization_id FROM public.profiles WHERE id = auth.uid()
            )
        )
    );

-- 7. Soft delete policy for physio_techniques
CREATE POLICY "Super Admins can see deleted techniques" ON public.physio_techniques
    FOR SELECT TO authenticated
    USING (true);

-- 8. Refresh schema cache
NOTIFY pgrst, 'reload schema';
