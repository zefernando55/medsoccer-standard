-- SOLUCIÓN: Vincular automáticamente TODOS los datos GPS con sus sesiones
-- Este script vincula los datos GPS que coincidan en jugador y fecha

-- PASO 1: Ver qué se va a vincular (SOLO LECTURA, no modifica nada)
SELECT 
    s.session_date::date as fecha,
    p.name as jugador,
    s.session_type as tipo_sesion,
    el.session_label as etiqueta_catapult,
    el.total_distance as distancia,
    'Se vinculará ✓' as accion
FROM sessions s
JOIN players p ON p.id = s.player_id
JOIN external_load el ON el.player_id = s.player_id 
    AND el.date = s.session_date::date
WHERE el.session_id IS NULL  -- Solo los que NO están vinculados
ORDER BY s.session_date DESC;

-- PASO 2: VINCULAR AUTOMÁTICAMENTE (ejecuta esto después de revisar el PASO 1)
UPDATE external_load el
SET 
    session_id = s.id,
    matched_automatically = TRUE,
    match_confidence = 95.0
FROM sessions s
WHERE el.session_id IS NULL  -- Solo vincular los que no están vinculados
  AND el.player_id = s.player_id
  AND el.date = s.session_date::date;

-- PASO 3: Verificar que se vincularon correctamente
SELECT 
    s.session_date::date as fecha,
    p.name as jugador,
    s.session_type as tipo_sesion,
    el.session_label as etiqueta_catapult,
    el.total_distance as distancia,
    el.matched_automatically as auto_vinculado,
    el.match_confidence as confianza,
    CASE 
        WHEN el.session_id IS NOT NULL THEN '✓ VINCULADO'
        ELSE '✗ NO VINCULADO'
    END as estado
FROM sessions s
JOIN players p ON p.id = s.player_id
LEFT JOIN external_load el ON el.session_id = s.id
WHERE s.session_date >= '2026-01-01'
  AND s.session_date < '2026-02-01'
ORDER BY s.session_date DESC;

-- RESULTADO ESPERADO:
-- Deberías ver "✓ VINCULADO" en todas las sesiones que tienen datos GPS
