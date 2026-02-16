-- ====================================================================
-- ROBUST MULTI-TENANCY & NOTIFICATIONS FIX (v3)
-- ====================================================================

-- Asegurar que la columna existe en notifications (pudo ser omitida en migraciones previas)
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- 1. Redefinir user_organization_id para que sea NUNCA NULL si el usuario tiene membresía
-- Prioriza current_organization_id, pero si es NULL, busca la primera organización del usuario.
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
DECLARE
    v_org_id UUID;
BEGIN
    -- Intentar obtener la organización actual del perfil
    SELECT current_organization_id INTO v_org_id 
    FROM public.profiles 
    WHERE id = auth.uid();
    
    -- Si es NULL, buscar la primera organización donde sea miembro
    IF v_org_id IS NULL THEN
        SELECT organization_id INTO v_org_id
        FROM public.organization_members
        WHERE profile_id = auth.uid()
        LIMIT 1;
    END IF;
    
    RETURN v_org_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Corregir RLS de Notifications para asegurar visibilidad en el móvil
-- Un jugador DEBE poder ver sus notificaciones independientemente de si la organización está bien seteada.
DROP POLICY IF EXISTS "Users can view their organization notifications" ON public.notifications;
DROP POLICY IF EXISTS "Org Access notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view notifications" ON public.notifications;
DROP POLICY IF EXISTS "notifications_select" ON public.notifications;

CREATE POLICY "Users can view notifications" ON public.notifications
FOR SELECT TO authenticated
USING (
    recipient_id = auth.uid() 
    OR 
    sender_id = auth.uid()
    OR 
    organization_id = public.user_organization_id()
);

-- Asegurar inserción para el staff y automatismos
DROP POLICY IF EXISTS "Users can insert their organization notifications" ON public.notifications;
CREATE POLICY "Users can insert notifications" ON public.notifications
FOR INSERT TO authenticated
WITH CHECK (true); -- Permitimos insertar, el receptor filtrará en la vista por recipient_id

-- 3. Corregir restricción UNIQUE en performance_test_types
-- Permitir que diferentes organizaciones tengan pruebas con el mismo nombre.
ALTER TABLE public.performance_test_types DROP CONSTRAINT IF EXISTS performance_test_types_name_key;
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_test_types_name_org_unique') THEN
        ALTER TABLE public.performance_test_types ADD CONSTRAINT performance_test_types_name_org_unique UNIQUE (name, organization_id);
    END IF;
END $$;

-- 4. Asegurar que todas las tablas de analíticas usen la función robusta
DO $$
DECLARE
    v_table text;
BEGIN
    FOR v_table IN SELECT unnest(ARRAY[
        'body_composition', 
        'performance_test_results', 
        'field_tests', 
        'jump_tests', 
        'mobility_assessments',
        'vald_tests',
        'strength_assessments',
        'sprint_kinematics'
    ]) LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
        EXECUTE format('DROP POLICY IF EXISTS "Org Access %s" ON public.%I', v_table, v_table);
        EXECUTE format('DROP POLICY IF EXISTS "Org Select %s" ON public.%I', v_table, v_table);
        -- Nueva política con WITH CHECK (true) para evitar errores de inserción si el hook de React aún no cargó el org_id
        EXECUTE format('CREATE POLICY "Org Access %1$s" ON public.%1$I FOR ALL TO authenticated USING (organization_id = public.user_organization_id()) WITH CHECK (true)', v_table);
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
