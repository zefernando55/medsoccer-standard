-- Create medical analytics and CPK tables

-- ============================================
-- BLOOD ANALYTICS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.blood_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    test_date DATE NOT NULL,
    
    -- Hematology
    hemoglobin DECIMAL(5,2), -- g/dL
    hematocrit DECIMAL(5,2), -- %
    red_blood_cells DECIMAL(5,2), -- millions/μL
    white_blood_cells DECIMAL(5,2), -- thousands/μL
    platelets DECIMAL(6,2), -- thousands/μL
    
    -- Biochemistry
    glucose DECIMAL(6,2), -- mg/dL
    creatinine DECIMAL(5,2), -- mg/dL
    urea DECIMAL(6,2), -- mg/dL
    uric_acid DECIMAL(5,2), -- mg/dL
    total_cholesterol DECIMAL(6,2), -- mg/dL
    hdl_cholesterol DECIMAL(6,2), -- mg/dL
    ldl_cholesterol DECIMAL(6,2), -- mg/dL
    triglycerides DECIMAL(6,2), -- mg/dL
    
    -- Liver function
    ast DECIMAL(6,2), -- U/L (AST/GOT)
    alt DECIMAL(6,2), -- U/L (ALT/GPT)
    ggt DECIMAL(6,2), -- U/L
    
    -- Electrolytes
    sodium DECIMAL(5,2), -- mEq/L
    potassium DECIMAL(5,2), -- mEq/L
    calcium DECIMAL(5,2), -- mg/dL
    magnesium DECIMAL(5,2), -- mg/dL
    
    -- Vitamins & Minerals
    vitamin_d DECIMAL(6,2), -- ng/mL
    vitamin_b12 DECIMAL(6,2), -- pg/mL
    ferritin DECIMAL(6,2), -- ng/mL
    iron DECIMAL(6,2), -- μg/dL
    
    -- Hormones
    testosterone DECIMAL(6,2), -- ng/dL
    cortisol DECIMAL(6,2), -- μg/dL
    
    -- Other
    cpk DECIMAL(8,2), -- U/L (can also be tracked separately)
    lactate DECIMAL(5,2), -- mmol/L
    
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CPK CONTROLS TABLE (for quick CPK tracking)
-- ============================================
CREATE TABLE IF NOT EXISTS public.cpk_controls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    test_date DATE NOT NULL,
    cpk_value DECIMAL(8,2) NOT NULL, -- U/L
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_blood_analytics_player ON public.blood_analytics(player_id);
CREATE INDEX IF NOT EXISTS idx_blood_analytics_org ON public.blood_analytics(organization_id);
CREATE INDEX IF NOT EXISTS idx_blood_analytics_date ON public.blood_analytics(test_date);

CREATE INDEX IF NOT EXISTS idx_cpk_controls_player ON public.cpk_controls(player_id);
CREATE INDEX IF NOT EXISTS idx_cpk_controls_org ON public.cpk_controls(organization_id);
CREATE INDEX IF NOT EXISTS idx_cpk_controls_date ON public.cpk_controls(test_date);

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE public.blood_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cpk_controls ENABLE ROW LEVEL SECURITY;

-- Blood Analytics Policies
CREATE POLICY "Org members can view blood analytics"
ON public.blood_analytics FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Doctors and owners can manage blood analytics"
ON public.blood_analytics FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico')
    )
);

-- CPK Controls Policies
CREATE POLICY "Org members can view cpk controls"
ON public.cpk_controls FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Doctors and owners can manage cpk controls"
ON public.cpk_controls FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico')
    )
);

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_blood_analytics_updated_at 
BEFORE UPDATE ON public.blood_analytics 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cpk_controls_updated_at 
BEFORE UPDATE ON public.cpk_controls 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
