-- Methodology Configuration Tables
-- This enables users to define their own phases, exercise types, and treatment techniques.

-- 1. Phases
CREATE TABLE IF NOT EXISTS public.methodology_phases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name_es TEXT NOT NULL,
    name_en TEXT,
    name_fr TEXT,
    name_ru TEXT,
    color TEXT DEFAULT '#3B82F6', -- Default blue-500
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Exercise Types (Type & Subtype)
CREATE TABLE IF NOT EXISTS public.methodology_exercise_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type_es TEXT NOT NULL,
    type_en TEXT,
    type_fr TEXT,
    type_ru TEXT,
    subtype_es TEXT,
    subtype_en TEXT,
    subtype_fr TEXT,
    subtype_ru TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Treatment Techniques
CREATE TABLE IF NOT EXISTS public.methodology_treatment_techniques (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name_es TEXT NOT NULL,
    name_en TEXT,
    name_fr TEXT,
    name_ru TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.methodology_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_exercise_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_treatment_techniques ENABLE ROW LEVEL SECURITY;

-- Policies (drop first if they exist)
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.methodology_phases;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.methodology_exercise_types;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.methodology_treatment_techniques;

CREATE POLICY "Enable all for authenticated users" ON public.methodology_phases FOR ALL TO authenticated USING (true);
CREATE POLICY "Enable all for authenticated users" ON public.methodology_exercise_types FOR ALL TO authenticated USING (true);
CREATE POLICY "Enable all for authenticated users" ON public.methodology_treatment_techniques FOR ALL TO authenticated USING (true);

-- Insert Initial Default Data (Phases)
INSERT INTO public.methodology_phases (name_es, name_en, name_fr, name_ru, color, sort_order) VALUES
('Rehabilitación (Fase 1)', 'Rehabilitation (Phase 1)', 'Rééducation (Phase 1)', 'Реабилитация (Фаза 1)', '#EF4444', 1),
('Readaptación en Campo (Fase 2)', 'On-field Rehab (Phase 2)', 'Réathlétisation sur le terrain (Phase 2)', 'Реадаптация на поле (Фаза 2)', '#F59E0B', 2),
('Vuelta al Entrenamiento (Fase 3)', 'Return to Training (Phase 3)', 'Retour à l''entraînement (Phase 3)', 'Возвращение к тренировкам (Фаза 3)', '#3B82F6', 3),
('Vuelta a la Competición (Fase 4)', 'Return to Competition (Phase 4)', 'Retour à la compétition (Phase 4)', 'Возвращение к соревнованиям (Фаза 4)', '#10B981', 4);

-- Insert Initial Default Data (Exercise Types)
INSERT INTO public.methodology_exercise_types (type_es, type_en, type_fr, type_ru) VALUES
('Fuerza', 'Strength', 'Force', 'Сила'),
('Cardio', 'Cardio', 'Cardio', 'Кардио'),
('Movilidad', 'Mobility', 'Mobilité', 'Подвижность'),
('Propiocepción', 'Proprioception', 'Proprioception', 'Проприоцепция'),
('Técnica', 'Technical', 'Technique', 'Техника');

-- Insert Initial Default Data (Treatment Techniques)
INSERT INTO public.methodology_treatment_techniques (name_es, name_en, name_fr, name_ru) VALUES
('Masoterapia', 'Massage Therapy', 'Massothérapie', 'Массажная терапия'),
('Punción Seca', 'Dry Needling', 'Puncture sèche', 'Сухая игла'),
('TECARterapia', 'TECAR Therapy', 'TÉCARthérapie', 'Тэкар-терапия'),
('Vendaje Funcional', 'Functional Taping', 'Contention souple', 'Функциональное тейпирование'),
('Electrolisis', 'Electrolysis', 'Électrolyse', 'Электролиз');
