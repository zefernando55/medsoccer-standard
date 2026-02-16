-- Add category to medical parameters and records to support CPK and other markers
ALTER TABLE public.medical_parameters ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'blood';
ALTER TABLE public.medical_analytic_records ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'blood';

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_medical_parameters_category ON public.medical_parameters(category);
CREATE INDEX IF NOT EXISTS idx_medical_analytic_records_category ON public.medical_analytic_records(category);

-- Insert default CPK parameter for all organizations
-- This ensures they have a starting point
DO $$
DECLARE
    org_record RECORD;
BEGIN
    FOR org_record IN SELECT id FROM public.organizations LOOP
        INSERT INTO public.medical_parameters (
            organization_id, 
            name, 
            unit, 
            category, 
            min_green, 
            max_green, 
            min_yellow, 
            max_yellow,
            is_visible
        )
        VALUES (
            org_record.id, 
            'CPK', 
            'U/L', 
            'cpk', 
            200, 
            500, 
            500, 
            1000,
            true
        )
        ON CONFLICT (organization_id, name) DO NOTHING;
    END LOOP;
END $$;
