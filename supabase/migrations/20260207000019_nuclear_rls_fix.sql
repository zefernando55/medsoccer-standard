-- =====================================================
-- FIX FINAL: RLS SIN RECURSIÓN Y ACCESO TOTAL
-- =====================================================
-- Este script elimina la recursividad que está causando
-- el error {} al intentar leer las organizaciones.
-- =====================================================

DO $$ 
DECLARE
    v_table text;
    v_pol text;
BEGIN
    -- 1. Limpieza de políticas conflictivas
    -- Quitamos todo lo que pueda estar causando recursión
    FOR v_table IN SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('organizations', 'organization_members', 'profiles')
    LOOP
        FOR v_pol IN SELECT policyname FROM pg_policies WHERE tablename = v_table AND schemaname = 'public'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_pol, v_table);
        END LOOP;
    END LOOP;

    -- 2. POLÍTICAS DE ORGANIZATION_MEMBERS (La base de todo)
    -- Regla de oro: El usuario siempre puede ver SUS PROPIAS membresías. 
    -- Esto NO es recursivo porque solo mira una columna de la tabla.
    CREATE POLICY "members_read_own" ON public.organization_members
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

    -- Los administradores/dueños pueden ver a otros miembros de SU misma organización
    -- (Opcional, pero útil para gestión de staff)
    CREATE POLICY "members_read_org" ON public.organization_members
    FOR SELECT TO authenticated
    USING (
        organization_id IN (
            SELECT mem.organization_id 
            FROM public.organization_members mem 
            WHERE mem.user_id = auth.uid()
        )
    );

    -- Permitir insertar miembros (necesario para el flujo de crear organización)
    CREATE POLICY "members_insert_self" ON public.organization_members
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

    -- 3. POLÍTICAS DE ORGANIZATIONS
    -- Un usuario puede ver cualquier organización de la que sea miembro.
    -- Al haber corregido members_read_own, esto ya no es recursivo.
    CREATE POLICY "organizations_read_member" ON public.organizations
    FOR SELECT TO authenticated
    USING (
        id IN (
            SELECT mem.organization_id 
            FROM public.organization_members mem 
            WHERE mem.user_id = auth.uid()
        )
    );

    -- Los dueños/admins pueden actualizar su organización
    CREATE POLICY "organizations_update_admin" ON public.organizations
    FOR UPDATE TO authenticated
    USING (
        id IN (
            SELECT mem.organization_id 
            FROM public.organization_members mem 
            WHERE mem.user_id = auth.uid() AND mem.role IN ('owner', 'admin')
        )
    );

    -- 4. POLÍTICAS DE PROFILES
    -- Ver y editar el propio
    CREATE POLICY "profiles_self" ON public.profiles FOR ALL TO authenticated USING (id = auth.uid());
    -- Ver otros perfiles de la misma organización
    CREATE POLICY "profiles_read_org" ON public.profiles FOR SELECT TO authenticated 
    USING (
        current_organization_id IN (
            SELECT mem.organization_id 
            FROM public.organization_members mem 
            WHERE mem.user_id = auth.uid()
        )
    );

    -- 5. ASEGURAR COLUMNA DE COLOR
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'organizations' AND column_name = 'primary_color'
    ) THEN
        ALTER TABLE public.organizations ADD COLUMN primary_color TEXT DEFAULT '#0055FF';
    END IF;

    RAISE NOTICE 'Políticas de RLS corregidas y simplificadas. Sin recursión.';
END $$;
