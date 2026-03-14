-- =====================================================================
-- 🛡️ MIGRACIÓN DE ENDURECIMIENTO DE SEGURIDAD (POST-AUDITORÍA)
-- Fecha: 2026-03-13
-- Objetivo: Corregir políticas RLS detectadas como inseguras (USING true)
-- =====================================================================

DROP POLICY IF EXISTS "physio_techniques_standard_access" ON public.physio_techniques;
DROP POLICY IF EXISTS "physio_techniques_superadmin_full" ON public.physio_techniques;

CREATE POLICY "physio_techniques_standard_access" ON public.physio_techniques
    FOR ALL TO authenticated
    USING (organization_id = get_my_org_id())
    WITH CHECK (organization_id = get_my_org_id());

CREATE POLICY "physio_techniques_superadmin_full" ON public.physio_techniques
    FOR ALL TO authenticated
    USING (am_i_superadmin());


-- 2. CORRECCIÓN: mobility_test_types
-- Problema: Tenía USING(true) permitiendo edición global.

DROP POLICY IF EXISTS "mobility_test_types_read" ON mobility_test_types;
DROP POLICY IF EXISTS "mobility_test_types_write" ON mobility_test_types;
DROP POLICY IF EXISTS "mobility_test_types_select" ON mobility_test_types;
DROP POLICY IF EXISTS "mobility_test_types_insert" ON mobility_test_types;
DROP POLICY IF EXISTS "mobility_test_types_update" ON mobility_test_types;

CREATE POLICY "mobility_test_types_read" ON mobility_test_types
    FOR SELECT TO authenticated
    USING (organization_id = get_my_org_id() OR organization_id IS NULL OR am_i_superadmin());

CREATE POLICY "mobility_test_types_write" ON mobility_test_types
    FOR ALL TO authenticated
    USING (organization_id = get_my_org_id() OR am_i_superadmin())
    WITH CHECK (organization_id = get_my_org_id() OR am_i_superadmin());


-- 3. CORRECCIÓN: mobility_partial_results
-- Problema: Tenía USING(true) en SELECT, UPDATE, DELETE e INSERT.

DROP POLICY IF EXISTS "mobility_results_isolation" ON mobility_partial_results;
DROP POLICY IF EXISTS "mobility_partial_results_select" ON mobility_partial_results;
DROP POLICY IF EXISTS "mobility_partial_results_insert" ON mobility_partial_results;
DROP POLICY IF EXISTS "mobility_partial_results_update" ON mobility_partial_results;
DROP POLICY IF EXISTS "mobility_partial_results_delete" ON mobility_partial_results;

CREATE POLICY "mobility_results_isolation" ON mobility_partial_results
    FOR ALL TO authenticated
    USING (organization_id = get_my_org_id() OR am_i_superadmin())
    WITH CHECK (organization_id = get_my_org_id() OR am_i_superadmin());


-- 4. CORRECCIÓN: wellness_logs (Refuerzo de INSERT)
-- Muchos INSERT aparecían con qual=null porque no tenían WITH CHECK explícito.

DROP POLICY IF EXISTS "wellness_insert_own_only" ON wellness_logs;
DROP POLICY IF EXISTS "wellness_insert_player" ON wellness_logs;
CREATE POLICY "wellness_insert_own_only" ON wellness_logs
    FOR INSERT TO authenticated
    WITH CHECK (
        (player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid()))
        AND 
        (organization_id = get_my_org_id())
    );

-- 5. CORRECCIÓN: notifications
DROP POLICY IF EXISTS "notifications_insert_secure" ON notifications;
DROP POLICY IF EXISTS "notifications_insert" ON notifications;
CREATE POLICY "notifications_insert_secure" ON notifications
    FOR INSERT TO authenticated
    WITH CHECK (organization_id = get_my_org_id() OR am_i_superadmin());


-- 6. CORRECCIÓN: Tablas de Assessments (Escritura abierta detectada)
-- Problema: Tenían WITH CHECK true, permitiendo inyectar datos en otros clubes.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['field_tests', 'strength_assessments', 'mobility_assessments', 'sprint_kinematics', 'jump_tests'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Org Access %s" ON public.%I', t, t);
        EXECUTE format($sql$
            CREATE POLICY "Org Access %s" ON public.%I
            FOR ALL TO authenticated
            USING (organization_id = get_my_org_id() OR am_i_superadmin())
            WITH CHECK (organization_id = get_my_org_id() OR am_i_superadmin());
        $sql$, t, t);
    END LOOP;
END $$;


-- 7. Recarga de esquema
NOTIFY pgrst, 'reload schema';
