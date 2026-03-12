-- =====================================================================
-- MEDSOCCER PRO - AUDITORÍA DE RLS (Row Level Security)
-- =====================================================================
-- Propósito: Verificar que ningún usuario puede acceder a datos de salud
-- de otra organización. Ejecutar manualmente en Supabase SQL Editor
-- con un rol de servicio (service_role) para ver todos los datos.
--
-- ⚠️  EJECUTAR SOLO EN ENTORNO DE STAGING/PRUEBAS - NUNCA EN PRODUCCIÓN
--     con cuentas de usuario reales.
--
-- Cómo usar:
-- 1. Ejecutar las consultas "SETUP" para crear usuarios de prueba
-- 2. Ejecutar los checks como cada usuario simulado
-- 3. Verificar que los resultados son 0 filas (aislamiento correcto)
-- 4. Ejecutar "LIMPIEZA" al final
-- =====================================================================

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 1: DIAGNÓSTICO GENERAL - Estado de RLS en todas las tablas
-- ═══════════════════════════════════════════════════════════════════

-- 1.1 Tablas con RLS DESHABILITADO (riesgo crítico)
SELECT
    schemaname,
    tablename,
    rowsecurity,
    CASE
        WHEN rowsecurity = false THEN '🚨 RLS DESHABILITADO - RIESGO CRÍTICO'
        ELSE '✅ RLS Habilitado'
    END AS status
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY rowsecurity ASC, tablename;

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 2: INVENTARIO DE POLÍTICAS RLS
-- ═══════════════════════════════════════════════════════════════════

-- 2.1 Todas las políticas RLS activas
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual AS using_expression,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 2.2 Tablas con datos críticos SIN политики RLS configuradas
SELECT
    t.tablename,
    COUNT(p.policyname) AS policy_count,
    t.rowsecurity,
    CASE
        WHEN t.rowsecurity = false THEN '🚨 SIN RLS'
        WHEN COUNT(p.policyname) = 0 THEN '⚠️  RLS ON pero sin políticas (bloquea TODO)'
        ELSE '✅ OK (' || COUNT(p.policyname) || ' políticas)'
    END AS estado
FROM pg_tables t
LEFT JOIN pg_policies p ON t.tablename = p.tablename AND t.schemaname = p.schemaname
WHERE t.schemaname = 'public'
  AND t.tablename IN (
    'players', 'injuries', 'treatments', 'sessions', 'wellness_logs',
    'rpe_logs', 'medical_assessments', 'nutrition_plans', 'supplements',
    'medical_consultations', 'performance_results', 'body_composition',
    'incidents', 'calendar_events', 'organization_members'
  )
GROUP BY t.tablename, t.rowsecurity
ORDER BY policy_count ASC;

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 3: TESTS DE AISLAMIENTO MULTI-TENANT
-- Verificar que las políticas usan organization_id correctamente
-- ═══════════════════════════════════════════════════════════════════

-- 3.1 Detectar políticas que NO filtran por organization_id
-- (posible fuga cross-tenant)
SELECT
    tablename,
    policyname,
    qual AS using_expression,
    CASE
        WHEN qual NOT LIKE '%organization_id%'
         AND qual NOT LIKE '%org_id%'
         AND qual NOT LIKE '%auth.uid()%'
         THEN '⚠️  No filtra por org ni user_id'
        WHEN qual LIKE '%organization_id%' THEN '✅ Filtra por org'
        WHEN qual LIKE '%auth.uid()%' THEN '✅ Filtra por user'
        ELSE '🔍 Revisar manualmente'
    END AS isolation_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'players', 'injuries', 'treatments', 'sessions',
    'wellness_logs', 'rpe_logs', 'medical_assessments'
  )
ORDER BY tablename, policyname;

-- 3.2 Detectar políticas con SECURITY DEFINER mal configurado
-- (funciones que pueden bypassar RLS)
SELECT
    routine_name,
    routine_type,
    security_type,
    CASE
        WHEN security_type = 'DEFINER' THEN '⚠️  SECURITY DEFINER - Revisar permisos'
        ELSE '✅ SECURITY INVOKER'
    END AS risk_level
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
  AND security_type = 'DEFINER'
ORDER BY routine_name;

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 4: HARDCODED EMAILS EN POLÍTICAS (RIESGO DE SEGURIDAD)
-- ═══════════════════════════════════════════════════════════════════

-- CRÍTICO: Buscar políticas con emails hardcodeados como bypass de seguridad
SELECT
    tablename,
    policyname,
    qual,
    '🚨 EMAIL HARDCODEADO EN POLÍTICA - Vulnerabilidad crítica' AS alerta
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    qual LIKE '%@%' OR
    with_check LIKE '%@%'
  );

-- También buscar en funciones
SELECT
    routine_name,
    '🚨 EMAIL HARDCODEADO EN FUNCIÓN' AS alerta
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_definition LIKE '%@gmail.com%';

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 5: VERIFICACIÓN DE STORAGE RLS (Imágenes de lesiones)
-- ═══════════════════════════════════════════════════════════════════

-- 5.1 Políticas de storage (archivos subidos)
SELECT
    bucket_id,
    name AS policy_name,
    definition,
    operation
FROM storage.policies
ORDER BY bucket_id, operation;

-- 5.2 Buckets de storage con su configuración
SELECT
    id,
    name,
    public,
    CASE
        WHEN public = true THEN '⚠️  BUCKET PÚBLICO - Cualquiera puede leer'
        ELSE '✅ Bucket privado'
    END AS visibility
FROM storage.buckets
ORDER BY name;

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 6: TEST DE PENETRACIÓN CONCEPTUAL
-- (Ejecutar como usuario con JWT de Org A intentando ver datos de Org B)
-- ═══════════════════════════════════════════════════════════════════

-- 6.1 Contar jugadores visibles para el usuario actual
-- (con JWT real - ejecutar como usuario de prueba de Org A)
-- Resultado esperado: SOLO jugadores de la propia organización
SELECT
    COUNT(*) AS jugadores_visibles,
    COUNT(DISTINCT organization_id) AS organizaciones_distintas,
    CASE
        WHEN COUNT(DISTINCT organization_id) > 1
        THEN '🚨 FUGA! Usuario ve datos de múltiples organizaciones'
        ELSE '✅ Aislamiento correcto (1 organización)'
    END AS resultado
FROM public.players;

-- 6.2 Test equivalente para lesiones
SELECT
    COUNT(*) AS lesiones_visibles,
    COUNT(DISTINCT organization_id) AS organizaciones_distintas,
    CASE
        WHEN COUNT(DISTINCT organization_id) > 1
        THEN '🚨 FUGA! Usuario ve lesiones de múltiples organizaciones'
        ELSE '✅ Aislamiento correcto'
    END AS resultado
FROM public.injuries;

-- 6.3 Test para datos de bienestar (especialmente sensibles)
SELECT
    COUNT(*) AS registros_wellness,
    COUNT(DISTINCT organization_id) AS organizaciones_distintas,
    CASE
        WHEN COUNT(DISTINCT organization_id) > 1
        THEN '🚨 FUGA CRÍTICA! Datos de salud de múltiples orgs'
        ELSE '✅ Aislamiento correcto'
    END AS resultado
FROM public.wellness_logs;

-- ═══════════════════════════════════════════════════════════════════
-- PARTE 7: VERIFICAR JWT Y SESIONES
-- ═══════════════════════════════════════════════════════════════════

-- 7.1 Sesiones activas (últimas 24h)
SELECT
    au.email,
    au.last_sign_in_at,
    au.created_at,
    CASE
        WHEN au.last_sign_in_at > NOW() - INTERVAL '24 hours'
        THEN 'Activo'
        ELSE 'Inactivo'
    END AS estado
FROM auth.users au
WHERE au.last_sign_in_at > NOW() - INTERVAL '7 days'
ORDER BY au.last_sign_in_at DESC
LIMIT 20;

-- 7.2 Verificar que TODOS los usuarios tienen organización asignada
-- (usuario sin org = potencial bypass de RLS)
SELECT
    au.email,
    au.id,
    COUNT(om.organization_id) AS orgs_asignadas,
    CASE
        WHEN COUNT(om.organization_id) = 0
        THEN '⚠️  Usuario sin organización - revisar RLS'
        ELSE '✅ OK'
    END AS estado
FROM auth.users au
LEFT JOIN public.organization_members om ON au.id = om.user_id
GROUP BY au.email, au.id
HAVING COUNT(om.organization_id) = 0
LIMIT 20;

-- ═══════════════════════════════════════════════════════════════════
-- RESULTADO ESPERADO:
-- Parte 1: Todas las tablas críticas = rowsecurity = true
-- Parte 2: Cada tabla médica tiene al menos 1 política SELECT
-- Parte 3: Todas las políticas filtran por organization_id o auth.uid()
-- Parte 4: 0 filas (sin emails hardcodeados)
-- Parte 5: Todos los buckets con imágenes médicas = privados
-- Parte 6: organizaciones_distintas = 1 en todos los tests
-- Parte 7: 0 usuarios sin organización asignada
-- ═══════════════════════════════════════════════════════════════════
