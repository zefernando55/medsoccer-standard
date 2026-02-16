-- Create medical history tables for persistent player records

-- ============================================
-- PLAYER ALLERGIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_allergies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    allergen TEXT NOT NULL,
    severity TEXT CHECK (severity IN ('leve', 'moderada', 'grave')),
    reaction TEXT,
    diagnosed_date DATE,
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PLAYER MEDICATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_medications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    medication_name TEXT NOT NULL,
    dosage TEXT,
    frequency TEXT,
    reason TEXT,
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PLAYER SURGERIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_surgeries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    surgery_type TEXT NOT NULL,
    body_part TEXT,
    surgery_date DATE,
    hospital TEXT,
    surgeon TEXT,
    complications TEXT,
    recovery_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PLAYER CHRONIC CONDITIONS
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_chronic_conditions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    condition_name TEXT NOT NULL,
    diagnosed_date DATE,
    severity TEXT CHECK (severity IN ('leve', 'moderada', 'grave')),
    treatment TEXT,
    is_controlled BOOLEAN DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PLAYER FAMILY HISTORY
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_family_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    relationship TEXT NOT NULL, -- padre, madre, hermano, abuelo, etc.
    condition TEXT NOT NULL,
    age_of_onset INTEGER,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PLAYER HABITS
-- ============================================
CREATE TABLE IF NOT EXISTS public.player_habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consultation_id UUID REFERENCES public.medical_consultations(id) ON DELETE SET NULL,
    habit_type TEXT NOT NULL CHECK (habit_type IN ('tabaco', 'alcohol', 'drogas', 'cafe', 'ejercicio', 'sueno', 'dieta', 'otro')),
    frequency TEXT, -- diario, semanal, ocasional, nunca
    quantity TEXT,
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_player_allergies_player ON public.player_allergies(player_id);
CREATE INDEX IF NOT EXISTS idx_player_allergies_org ON public.player_allergies(organization_id);
CREATE INDEX IF NOT EXISTS idx_player_allergies_active ON public.player_allergies(player_id, is_active);

CREATE INDEX IF NOT EXISTS idx_player_medications_player ON public.player_medications(player_id);
CREATE INDEX IF NOT EXISTS idx_player_medications_org ON public.player_medications(organization_id);
CREATE INDEX IF NOT EXISTS idx_player_medications_active ON public.player_medications(player_id, is_active);

CREATE INDEX IF NOT EXISTS idx_player_surgeries_player ON public.player_surgeries(player_id);
CREATE INDEX IF NOT EXISTS idx_player_surgeries_org ON public.player_surgeries(organization_id);

CREATE INDEX IF NOT EXISTS idx_player_chronic_conditions_player ON public.player_chronic_conditions(player_id);
CREATE INDEX IF NOT EXISTS idx_player_chronic_conditions_org ON public.player_chronic_conditions(organization_id);

CREATE INDEX IF NOT EXISTS idx_player_family_history_player ON public.player_family_history(player_id);
CREATE INDEX IF NOT EXISTS idx_player_family_history_org ON public.player_family_history(organization_id);

CREATE INDEX IF NOT EXISTS idx_player_habits_player ON public.player_habits(player_id);
CREATE INDEX IF NOT EXISTS idx_player_habits_org ON public.player_habits(organization_id);
CREATE INDEX IF NOT EXISTS idx_player_habits_current ON public.player_habits(player_id, is_current);

-- ============================================
-- RLS POLICIES
-- ============================================
ALTER TABLE public.player_allergies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_surgeries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_chronic_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_family_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_habits ENABLE ROW LEVEL SECURITY;

-- Allergies Policies
CREATE POLICY "Org members can view allergies"
ON public.player_allergies FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage allergies"
ON public.player_allergies FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- Medications Policies
CREATE POLICY "Org members can view medications"
ON public.player_medications FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage medications"
ON public.player_medications FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- Surgeries Policies
CREATE POLICY "Org members can view surgeries"
ON public.player_surgeries FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage surgeries"
ON public.player_surgeries FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- Chronic Conditions Policies
CREATE POLICY "Org members can view chronic conditions"
ON public.player_chronic_conditions FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage chronic conditions"
ON public.player_chronic_conditions FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- Family History Policies
CREATE POLICY "Org members can view family history"
ON public.player_family_history FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage family history"
ON public.player_family_history FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- Habits Policies
CREATE POLICY "Org members can view habits"
ON public.player_habits FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Medical staff can manage habits"
ON public.player_habits FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'medico', 'superadmin')
    )
);

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_player_allergies_updated_at 
BEFORE UPDATE ON public.player_allergies 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_medications_updated_at 
BEFORE UPDATE ON public.player_medications 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_surgeries_updated_at 
BEFORE UPDATE ON public.player_surgeries 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_chronic_conditions_updated_at 
BEFORE UPDATE ON public.player_chronic_conditions 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_family_history_updated_at 
BEFORE UPDATE ON public.player_family_history 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_player_habits_updated_at 
BEFORE UPDATE ON public.player_habits 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
