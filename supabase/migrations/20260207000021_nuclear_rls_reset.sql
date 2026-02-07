-- =====================================================
-- RESET TOTAL RLS: SOLUCIÓN SIN RECURSIÓN (V4)
-- =====================================================
-- Este script borra TODAS las políticas previas y establece
-- una arquitectura plana que NO puede causar recursión.
-- =====================================================

DO $$ 
DECLARE
    v_table text;
    v_pol text;
BEGIN
    -- 1. DESACTIVAR RLS TEMPORALMENTE (Limpieza total)
    ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organizations DISABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_members DISABLE ROW LEVEL SECURITY;

    -- 2. BORRAR ABSOLUTAMENTE TODAS LAS POLÍTICAS ACTUALES
    FOR v_table, v_pol IN 
        SELECT tablename, policyname 
        FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename IN ('profiles', 'organizations', 'organization_members')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_pol, v_table);
    END LOOP;

    -- 3. POLÍTICA DE PERFILES (profiles)
    -- Muy simple: El dueño puede hacer todo. Punto.
    CREATE POLICY "profiles_owner" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());

    -- 4. POLÍTICA DE MIEMBROS (organization_members)
    -- El usuario puede ver SOLAMENTE sus propias membresías.
    -- ESTO ES LA CLAVE: No usa ninguna función ni subconsulta recursiva.
    CREATE POLICY "members_read_own" ON public.organization_members FOR SELECT TO authenticated USING (user_id = auth.uid());
    
    -- Permitir inserción para el flujo de creación (RPC)
    CREATE POLICY "members_insert_own" ON public.organization_members FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

    -- 5. POLÍTICA DE ORGANIZACIONES (organizations)
    -- Política plana: Puedo ver organizaciones que estén listadas en MIS membresías.
    -- Como "members_read_own" es plana, esto NO es recursivo.
    CREATE POLICY "org_read_access" ON public.organizations FOR SELECT TO authenticated 
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid()
        )
    );

    -- Dueños/Admins pueden editar SU propia org
    CREATE POLICY "org_update_access" ON public.organizations FOR UPDATE TO authenticated 
    USING (
        id IN (
            SELECT organization_id 
            FROM public.organization_members 
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
    );

    -- 6. REACTIVAR RLS
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

    RAISE NOTICE 'RLS reseteado a políticas planas. Recursión erradicada.';
END $$;
