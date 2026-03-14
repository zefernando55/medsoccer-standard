-- =====================================================================
-- 🛡️ AUDITORÍA DE SEGURIDAD RLS v2: VERIFICACIÓN PROFUNDA
-- =====================================================================
-- Este script verifica políticas "agujero" tanto en lectura como escritura.
-- =====================================================================

-- 1. Buscar tablas sin RLS habilitado (CRÍTICO)
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = false
AND tablename NOT IN ('schema_migrations', 'organizations');

-- 2. Buscar políticas sospechosas (Lectura o Escritura abierta)
SELECT policyname, tablename, cmd, qual as using_clause, with_check
FROM pg_policies 
WHERE schemaname = 'public'
AND (
    qual = 'true' 
    OR with_check = 'true'
    OR (cmd = 'INSERT' AND with_check IS NULL)
)
AND policyname NOT ILIKE '%superadmin_full%' -- Filtramos las de superadmin legítimas que creamos hoy
AND tablename NOT IN ('organizations');

-- 3. Resumen de salud
DO $$
BEGIN
   RAISE NOTICE 'Si ves resultados arriba, esas políticas permiten acceso global (true) y deben ser revisadas.';
END $$;
