-- =====================================================
-- 🛡️ DETAILED RBAC OPTIMIZATION: GRANULAR PERMISSIONS
-- =====================================================

-- 1. Helper function to check specific roles
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
BEGIN
    RETURN (SELECT role FROM public.profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 2. Update is_technical_staff to only include current active roles
CREATE OR REPLACE FUNCTION public.is_technical_staff()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN public.get_user_role() IN ('admin', 'owner', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 3. Update organization_members role check constraint
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organization_members_role_check') THEN
        ALTER TABLE public.organization_members DROP CONSTRAINT organization_members_role_check;
    END IF;
END $$;

ALTER TABLE public.organization_members ADD CONSTRAINT organization_members_role_check CHECK (role IN ('owner', 'admin', 'medico', 'fisio', 'readaptador', 'preparador', 'nutricionista', 'podologo', 'jugador'));

-- 4. Helper for specialized access
CREATE OR REPLACE FUNCTION public.has_medical_access(p_player_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_role TEXT;
BEGIN
    v_role := public.get_user_role();
    RETURN (
        public.is_superadmin()
        OR (
            public.user_organization_id() IS NOT NULL
            AND (
                v_role IN ('admin', 'owner', 'medico')
                OR p_player_id = public.get_my_player_id()
            )
        )
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.has_nutrition_access()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (
        public.is_superadmin()
        OR public.get_user_role() IN ('admin', 'owner', 'medico', 'nutricionista')
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 5. APPLY GRANULAR POLICIES

-- TABLE: medical_consultations, medical_analytics, medical_history
-- Only Doctor, Admin, Superadmin, or the Player
DO $$
DECLARE
    v_table TEXT;
BEGIN
    FOR v_table IN SELECT unnest(ARRAY['medical_consultations', 'medical_analytics', 'medical_history']) LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = v_table) THEN
            EXECUTE format('DROP POLICY IF EXISTS "Hardened Access %1$s" ON public.%1$I', v_table);
            EXECUTE format('DROP POLICY IF EXISTS "Granular Medical Access %1$s" ON public.%1$I', v_table);
            EXECUTE format('
                CREATE POLICY "Granular Medical Access %1$s" ON public.%1$I 
                FOR ALL TO authenticated 
                USING (public.has_medical_access(player_id))
                WITH CHECK (public.has_medical_access(player_id))
            ', v_table);
        END IF;
    END LOOP;
END $$;

-- TABLE: nutrition related (hydration_logs, nutrition_supplements, player_menu_selections, body_composition)
-- Only Nutricionista, Doctor, Admin, Superadmin. (Players can view their own too)
DO $$
DECLARE
    v_table TEXT;
BEGIN
    FOR v_table IN SELECT unnest(ARRAY['hydration_logs', 'nutrition_supplements', 'player_menu_selections', 'body_composition', 'weekly_menus', 'daily_menu_options']) LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = v_table) THEN
            EXECUTE format('DROP POLICY IF EXISTS "Hardened Access %1$s" ON public.%1$I', v_table);
            EXECUTE format('DROP POLICY IF EXISTS "Master Access %1$s" ON public.%1$I', v_table);
            EXECUTE format('DROP POLICY IF EXISTS "Granular Nutrition Access %1$s" ON public.%1$I', v_table);
            
            -- If the table has player_id, allow player to see their own
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = v_table AND column_name = 'player_id') THEN
                EXECUTE format('
                    CREATE POLICY "Granular Nutrition Access %1$s" ON public.%1$I 
                    FOR ALL TO authenticated 
                    USING (public.has_nutrition_access() OR player_id = public.get_my_player_id())
                    WITH CHECK (public.has_nutrition_access())
                ', v_table);
            ELSE
                -- For global nutrition tables (weekly_menus, etc.)
                EXECUTE format('
                    CREATE POLICY "Granular Nutrition Access %1$s" ON public.%1$I 
                    FOR ALL TO authenticated 
                    USING (public.has_nutrition_access() OR public.is_technical_staff() OR public.get_user_role() = ''jugador'')
                    WITH CHECK (public.has_nutrition_access())
                ', v_table);
            END IF;
        END IF;
    END LOOP;
END $$;

-- TABLE: sessions (Fisio only readaptacion, Others both)
DROP POLICY IF EXISTS "Hardened Access sessions" ON public.sessions;
DROP POLICY IF EXISTS "Granular Session Access" ON public.sessions;
CREATE POLICY "Granular Session Access" ON public.sessions
FOR ALL TO authenticated
USING (
    public.is_superadmin()
    OR (
        organization_id = public.user_organization_id()
        AND (
            public.is_technical_staff()
            OR player_id = public.get_my_player_id()
        )
    )
)
WITH CHECK (
    public.is_superadmin()
    OR (
        organization_id = public.user_organization_id()
        AND (
            (public.get_user_role() IN ('admin', 'owner', 'medico', 'readaptador', 'preparador'))
            OR (public.get_user_role() IN ('fisio', 'podologo') AND session_type = 'readaptation')
        )
    )
);

-- REFRESH SCHEMA
NOTIFY pgrst, 'reload schema';
