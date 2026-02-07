-- =====================================================
-- SCRIPT DE EMERGENCIA: Restauración Total de Acceso
-- =====================================================

DO $$ 
DECLARE
    v_table text;
    v_pol text;
BEGIN
    -- 1. Desactivar RLS temporalmente para limpiar
    ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organizations DISABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_members DISABLE ROW LEVEL SECURITY;

    -- 2. Limpiar TODAS las políticas actuales
    FOR v_table, v_pol IN 
        SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_pol, v_table);
    END LOOP;

    -- 3. Crear Función de Ayuda para evitar recursión
    -- Esta función obtiene la organización del usuario sin activar RLS
    CREATE OR REPLACE FUNCTION public.get_auth_org() 
    RETURNS uuid AS $f$
        SELECT current_organization_id FROM public.profiles WHERE id = auth.uid();
    $f$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

    -- 4. Reactivar RLS
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

    -- 5. POLÍTICAS DE PERFILES (profiles)
    -- Ver y editar el propio
    CREATE POLICY "profiles_self" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());
    -- Ver otros de la misma org (usando la función)
    CREATE POLICY "profiles_org" ON public.profiles FOR SELECT TO authenticated USING (current_organization_id = public.get_auth_org());

    -- 6. POLÍTICAS DE ORGANIZACIONES (organizations)
    CREATE POLICY "org_read" ON public.organizations FOR SELECT TO authenticated USING (id = public.get_auth_org());
    CREATE POLICY "org_manage" ON public.organizations FOR UPDATE TO authenticated USING (id = public.get_auth_org());

    -- 7. POLÍTICAS DE MIEMBROS (organization_members)
    CREATE POLICY "members_read" ON public.organization_members FOR SELECT TO authenticated USING (organization_id = public.get_auth_org());

    -- 8. POLÍTICAS DE DATOS (Jugadores, Lesiones, etc.)
    -- Aplicar a todas las tablas principales
    FOR v_table IN 
        SELECT table_name FROM information_schema.columns 
        WHERE table_schema = 'public' AND column_name = 'organization_id'
        AND table_name NOT IN ('organizations', 'organization_members')
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
        EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (organization_id = public.get_auth_org())', 'policy_' || v_table, v_table);
    END LOOP;

    -- 9. ASEGURAR QUE EL USUARIO ACTUAL TIENE ACCESO (Para ver el menú)
    -- Asignar organización por defecto si no tiene ninguna
    UPDATE public.profiles 
    SET current_organization_id = '00000000-0000-0000-0000-000000000001' 
    WHERE id = auth.uid() AND current_organization_id IS NULL;

    -- Poner al usuario administrador para recuperar el control de los menús
    UPDATE public.profiles 
    SET role = 'admin' 
    WHERE id = auth.uid();

    RAISE NOTICE 'Acceso restaurado con función no recursiva y asignación de admin.';
END $$;
