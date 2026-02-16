-- Migration to support dynamic medical parameters and values
-- This allows users to define their own parameters for blood analytics and other tests.

-- 1. Parameters Definition Table
CREATE TABLE IF NOT EXISTS public.medical_parameters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    unit TEXT,
    description TEXT,
    
    -- Normative ranges (Baremos)
    -- Logic: 
    -- value < min_green or value > max_green -> Warning/Alert
    -- We can make it more complex later if needed (Yellow/Red)
    min_green DECIMAL(10,3),
    max_green DECIMAL(10,3),
    min_yellow DECIMAL(10,3),
    max_yellow DECIMAL(10,3),
    
    is_visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(organization_id, name)
);

-- 2. Records (Sessions) Table
-- This گروps values for a specific player on a specific date
CREATE TABLE IF NOT EXISTS public.medical_analytic_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    test_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(player_id, test_date)
);

-- 3. Dynamic Values Table
CREATE TABLE IF NOT EXISTS public.medical_parameter_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id UUID NOT NULL REFERENCES public.medical_analytic_records(id) ON DELETE CASCADE,
    parameter_id UUID NOT NULL REFERENCES public.medical_parameters(id) ON DELETE CASCADE,
    value DECIMAL(10,3),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(record_id, parameter_id)
);

-- Enable RLS
ALTER TABLE public.medical_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_analytic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_parameter_values ENABLE ROW LEVEL SECURITY;

-- Policies for medical_parameters
CREATE POLICY "Users can view parameters of their org"
ON public.medical_parameters FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medicos can manage parameters"
ON public.medical_parameters FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
    )
);

-- Policies for medical_analytic_records
CREATE POLICY "Users can view records of their org"
ON public.medical_analytic_records FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medicos can manage records"
ON public.medical_analytic_records FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
    )
);

-- Policies for medical_parameter_values
CREATE POLICY "Users can view values of their org"
ON public.medical_parameter_values FOR SELECT TO authenticated
USING (
    record_id IN (
        SELECT id FROM public.medical_analytic_records 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
        )
    )
);

CREATE POLICY "Medicos can manage values"
ON public.medical_parameter_values FOR ALL TO authenticated
USING (
    record_id IN (
        SELECT id FROM public.medical_analytic_records 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
        )
    )
)
WITH CHECK (
    record_id IN (
        SELECT id FROM public.medical_analytic_records 
        WHERE organization_id IN (
            SELECT organization_id FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'medico')
        )
    )
);

-- Triggers for updated_at
CREATE TRIGGER update_medical_parameters_updated_at BEFORE UPDATE ON public.medical_parameters FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_medical_analytic_records_updated_at BEFORE UPDATE ON public.medical_analytic_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_medical_parameter_values_updated_at BEFORE UPDATE ON public.medical_parameter_values FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
