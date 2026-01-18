-- Create medical_consultations table
CREATE TABLE IF NOT EXISTS public.medical_consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    consultation_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    reason TEXT NOT NULL,
    medical_history JSONB DEFAULT '{}'::jsonb,
    evaluation JSONB DEFAULT '{}'::jsonb,
    tests_results JSONB DEFAULT '[]'::jsonb,
    insurance_info TEXT,
    consent BOOLEAN DEFAULT FALSE,
    attachments TEXT[] DEFAULT '{}',
    vitals JSONB DEFAULT '{}'::jsonb,
    urgency TEXT DEFAULT 'baja',
    status TEXT DEFAULT 'pendiente',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.medical_consultations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to allow re-running the script
DROP POLICY IF EXISTS "Doctors can see all medical consultations" ON public.medical_consultations;
DROP POLICY IF EXISTS "Players can see their own consultations" ON public.medical_consultations;
DROP POLICY IF EXISTS "Doctors can insert medical consultations" ON public.medical_consultations;
DROP POLICY IF EXISTS "Doctors can update medical consultations" ON public.medical_consultations;
DROP POLICY IF EXISTS "Doctors can delete medical consultations" ON public.medical_consultations;

-- 1. Doctors can see everything
CREATE POLICY "Doctors can see all medical consultations"
ON public.medical_consultations FOR SELECT
TO authenticated
USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('medico', 'admin')
);

-- 2. Players can see their own medical consultations
CREATE POLICY "Players can see their own consultations"
ON public.medical_consultations FOR SELECT
TO authenticated
USING (
    player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())
);

-- 3. Doctors can insert medical consultations
CREATE POLICY "Doctors can insert medical consultations"
ON public.medical_consultations FOR INSERT
TO authenticated
WITH CHECK (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('medico', 'admin')
);

-- 4. Doctors can update medical consultations
CREATE POLICY "Doctors can update medical consultations"
ON public.medical_consultations FOR UPDATE
TO authenticated
USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('medico', 'admin')
);

-- 5. Doctors can delete medical consultations
CREATE POLICY "Doctors can delete medical consultations"
ON public.medical_consultations FOR DELETE
TO authenticated
USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('medico', 'admin')
);

-- Note: Admins, Physios, and Readaptadores have NO access by default because no policy exists for them.
