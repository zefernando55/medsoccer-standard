-- =====================================================
-- FIX FINAL TOTAL: RLS SIN RECURSIÓN (SOLUCIÓN DEFINITIVA)
-- =====================================================
-- Este script elimina de raíz cualquier posible recursión
-- utilizando funciones SECURITY DEFINER para verificar acceso.
-- =====================================================

DO $$ 
DECLARE
    v_table text;
    v_pol text;
BEGIN
    -- 1. Limpieza absoluta de políticas previas en tablas críticas
    FOR v_table IN SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('organizations', 'organization_members', 'profiles')
    LOOP
        FOR v_pol IN SELECT policyname FROM pg_policies WHERE tablename = v_table AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_pol, v_table);
        END LOOP;
    END LOOP;

    -- 2. Crear funciones de bypass (SECURITY DEFINER)
    -- Estas funciones NO activan RLS internamente, rompiendo el bucle.
    
    -- Función para verificar si el usuario pertenece a una organización
    CREATE OR REPLACE FUNCTION public.check_user_membership(p_org_id UUID)
    RETURNS BOOLEAN AS $f$
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM public.organization_members 
            WHERE organization_id = p_org_id 
            AND user_id = auth.uid()
        );
    END;
    $f$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

    -- Función para obtener las organizaciones del usuario (para el selector)
    -- Aunque las políticas ya lo permitirán, esto es para documentar la lógica.

    -- 3. POLÍTICAS DE PERFILES (profiles)
    -- El usuario siempre controla su propio perfil
    CREATE POLICY "profiles_owner_access" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());
    -- Permiso para ver otros perfiles si están en la misma organización (usando la función)
    CREATE POLICY "profiles_org_access" ON public.profiles FOR SELECT TO authenticated 
    USING (current_organization_id IS NOT NULL AND public.check_user_membership(current_organization_id));

    -- 4. POLÍTICAS DE MIEMBROS ADHESIÓN (organization_members)
    -- NOTA CRUCIAL: Esta tabla NO puede usar public.check_user_membership para su propio SELECT 
    -- o causaría recursión si la función consultara la tabla bajo RLS. 
    -- Como la función es SECURITY DEFINER, es segura.
    
    -- El usuario siempre puede ver sus propias membresías
    CREATE POLICY "members_self_read" ON public.organization_members FOR SELECT TO authenticated USING (user_id = auth.uid());
    
    -- El usuario puede ver a sus compañeros de organización
    CREATE POLICY "members_org_read" ON public.organization_members FOR SELECT TO authenticated USING (public.check_user_membership(organization_id));

    -- Permitir insertar tu propia membresía (necesario para crear orgs)
    CREATE POLICY "members_self_insert" ON public.organization_members FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

    -- 5. POLÍTICAS DE ORGANIZACIONES (organizations)
    -- Ver organizaciones a las que pertenezco
    CREATE POLICY "org_read_access" ON public.organizations FOR SELECT TO authenticated USING (public.check_user_membership(id));
    
    -- Actualizar organización (dueños y admins)
    CREATE POLICY "org_write_access" ON public.organizations FOR UPDATE TO authenticated 
    USING (
        EXISTS (
            SELECT 1 FROM public.organization_members 
            WHERE organization_id = public.organizations.id 
            AND user_id = auth.uid() 
            AND role IN ('owner', 'admin')
        )
    );

    -- 6. Garantizar columnas
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'organizations' AND column_name = 'primary_color') THEN
        ALTER TABLE public.organizations ADD COLUMN primary_color TEXT DEFAULT '#0055FF';
    END IF;

    RAISE NOTICE 'RLS reestablecido con funciones de bypass. Recursión eliminada.';
END $$;
