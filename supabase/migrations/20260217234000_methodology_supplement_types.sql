-- Create methodology_supplement_types table
CREATE TABLE IF NOT EXISTS public.methodology_supplement_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.methodology_supplement_types(id) ON DELETE CASCADE,
    name_es TEXT NOT NULL,
    name_en TEXT,
    name_fr TEXT,
    name_ru TEXT,
    level INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE public.methodology_supplement_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view supplement types of their organization" ON public.methodology_supplement_types;
CREATE POLICY "Users can view supplement types of their organization"
ON public.methodology_supplement_types FOR SELECT
USING (
    organization_id IS NULL OR 
    organization_id IN (
        SELECT organization_id FROM public.profiles WHERE id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Admins can manage supplement types" ON public.methodology_supplement_types;
CREATE POLICY "Admins can manage supplement types"
ON public.methodology_supplement_types FOR ALL
USING (
    organization_id IN (
        SELECT organization_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
);

-- Seed initial data from the image
-- LEVEL 1: Suplementos energéticos
INSERT INTO public.methodology_supplement_types (name_es, level, sort_order) 
VALUES ('Suplementos energéticos', 1, 1);

-- LEVEL 2 & 3 for 'Suplementos energéticos'
DO $$
DECLARE
    v_energy_id UUID;
    v_immediate_id UUID;
    v_glycogen_id UUID;
BEGIN
    SELECT id INTO v_energy_id FROM public.methodology_supplement_types WHERE name_es = 'Suplementos energéticos' AND level = 1;
    
    -- 1.1 Aporte inmediato de energía
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Aporte inmediato de energía', 2, 1, v_energy_id) RETURNING id INTO v_immediate_id;
    
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Bebidas isotónicas', 3, 1, v_immediate_id),
    ('Geles de carbohidratos con cafeína', 3, 2, v_immediate_id),
    ('Geles de carbohidratos sin cafeína', 3, 3, v_immediate_id),
    ('Barritas energéticas', 3, 4, v_immediate_id);

    -- 1.2 Carga y reposición de glucógeno
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Carga y reposición de glucógeno', 2, 2, v_energy_id) RETURNING id INTO v_glycogen_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Carbohidratos en polvo (glucosa, fructosa, sacarosa)', 3, 1, v_glycogen_id),
    ('Mezclas de carbohidratos múltiples (glucosa + fructosa)', 3, 2, v_glycogen_id);
END $$;

-- LEVEL 1: Suplementos para mejora del rendimiento (ergogénicos)
INSERT INTO public.methodology_supplement_types (name_es, level, sort_order) 
VALUES ('Suplementos para mejora del rendimiento (ergogénicos)', 1, 2);

-- LEVEL 2 & 3 for Ergogenics
DO $$
DECLARE
    v_performance_id UUID;
    v_power_id UUID;
    v_stimulants_id UUID;
    v_blood_id UUID;
BEGIN
    SELECT id INTO v_performance_id FROM public.methodology_supplement_types WHERE name_es = 'Suplementos para mejora del rendimiento (ergogénicos)' AND level = 1;

    -- 2.1 Potencia y fuerza
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Potencia y fuerza', 2, 1, v_performance_id) RETURNING id INTO v_power_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Creatina monohidrato', 3, 1, v_power_id),
    ('Beta-alanina', 3, 2, v_power_id),
    ('HMB', 3, 3, v_power_id);

    -- 2.2 Estimulantes
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Estimulantes', 2, 2, v_performance_id) RETURNING id INTO v_stimulants_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Cafeína', 3, 1, v_stimulants_id),
    ('Guaraná', 3, 2, v_stimulants_id),
    ('Té verde (extracto)', 3, 3, v_stimulants_id),
    ('Taurina', 3, 4, v_stimulants_id);

    -- 2.3 Mejora del flujo sanguíneo
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Mejora del flujo sanguíneo', 2, 3, v_performance_id) RETURNING id INTO v_blood_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Nitratos (zumo de remolacha)', 3, 1, v_blood_id),
    ('Citrulina malato', 3, 2, v_blood_id),
    ('Arginina', 3, 3, v_blood_id);
END $$;

-- LEVEL 1: 3. Suplementos para recuperación
INSERT INTO public.methodology_supplement_types (name_es, level, sort_order) 
VALUES ('Suplementos para recuperación', 1, 3);

DO $$
DECLARE
    v_recovery_id UUID;
    v_muscle_id UUID;
    v_anti_id UUID;
    v_electro_id UUID;
BEGIN
    SELECT id INTO v_recovery_id FROM public.methodology_supplement_types WHERE name_es = 'Suplementos para recuperación' AND level = 1;

    -- 3.1 Recuperación muscular
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Recuperación muscular', 2, 1, v_recovery_id) RETURNING id INTO v_muscle_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Proteína whey', 3, 1, v_muscle_id),
    ('Caseína', 3, 2, v_muscle_id),
    ('Aminoácidos esenciales (EAA)', 3, 3, v_muscle_id),
    ('BCAA', 3, 4, v_muscle_id),
    ('Glicina', 3, 5, v_muscle_id),
    ('Glutamina', 3, 6, v_muscle_id),
    ('Recovery', 3, 7, v_muscle_id);

    -- 3.2 Antiinflamatorios naturales
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Antiinflamatorios naturales', 2, 2, v_recovery_id) RETURNING id INTO v_anti_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Omega-3', 3, 1, v_anti_id),
    ('Cúrcuma (turmeric)', 3, 2, v_anti_id),
    ('Jengibre', 3, 3, v_anti_id),
    ('Joint', 3, 4, v_anti_id),
    ('Tart cherry (cereza ácida)', 3, 5, v_anti_id);

    -- 3.3 Reposición electrolítica
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Reposición electrolítica', 2, 3, v_recovery_id) RETURNING id INTO v_electro_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Sales minerales (sodio, potasio, magnesio)', 3, 1, v_electro_id),
    ('Magnesio', 3, 2, v_electro_id);
END $$;

-- LEVEL 1: 4. Suplementos para salud y prevención de lesiones
INSERT INTO public.methodology_supplement_types (name_es, level, sort_order) 
VALUES ('Suplementos para salud y prevención de lesiones', 1, 4);

DO $$
DECLARE
    v_health_id UUID;
    v_bone_id UUID;
    v_joint_id UUID;
    v_immune_id UUID;
BEGIN
    SELECT id INTO v_health_id FROM public.methodology_supplement_types WHERE name_es = 'Suplementos para salud y prevención de lesiones' AND level = 1;

    -- 4.1 Salud ósea
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Salud ósea', 2, 1, v_health_id) RETURNING id INTO v_bone_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Vitamina D', 3, 1, v_bone_id),
    ('Calcio', 3, 2, v_bone_id);

    -- 4.2 Salud articular
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Salud articular', 2, 2, v_health_id) RETURNING id INTO v_joint_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Colágeno', 3, 1, v_joint_id),
    ('Glucosamina', 3, 2, v_joint_id),
    ('Condroitina', 3, 3, v_joint_id);

    -- 4.3 Sistema inmune
    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) 
    VALUES ('Sistema inmune', 2, 3, v_health_id) RETURNING id INTO v_immune_id;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Vitamina C', 3, 1, v_immune_id),
    ('Zinc', 3, 2, v_immune_id),
    ('Probióticos', 3, 3, v_immune_id);
END $$;

-- LEVEL 1: 5. Otros
INSERT INTO public.methodology_supplement_types (name_es, level, sort_order) 
VALUES ('Otros', 1, 5);

DO $$
DECLARE
    v_others_id UUID;
BEGIN
    SELECT id INTO v_others_id FROM public.methodology_supplement_types WHERE name_es = 'Otros' AND level = 1;

    INSERT INTO public.methodology_supplement_types (name_es, level, sort_order, parent_id) VALUES 
    ('Multivitamínico', 3, 1, v_others_id),
    ('Hierro', 3, 2, v_others_id);
END $$;
