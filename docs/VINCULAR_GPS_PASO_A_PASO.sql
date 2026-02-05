-- PASO 1: Verificar que aplicaste la migración
-- Ejecuta esto primero para confirmar que las columnas existen
SELECT 
    COUNT(*) as tiene_session_id
FROM information_schema.columns 
WHERE table_name = 'external_load' 
  AND column_name = 'session_id';
-- Resultado esperado: 1 (si es 0, NO aplicaste la migración)

-- PASO 2: Ver sesiones de Sergio Escudero en enero
SELECT 
    id,
    session_date::date as fecha,
    session_time as hora,
    session_type as tipo,
    player_id
FROM sessions
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND session_date >= '2026-01-01'
  AND session_date < '2026-02-01'
ORDER BY session_date;
-- Copia los IDs de las sesiones del 23/01 y 28/01

-- PASO 3: Ver datos GPS de Sergio Escudero en enero
SELECT 
    id,
    date as fecha,
    start_time as hora,
    session_type as tipo_catapult,
    session_label,
    total_distance,
    session_id as vinculado_a,
    matched_automatically as auto_vinculado,
    player_id
FROM external_load
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND date >= '2026-01-01'
  AND date < '2026-02-01'
ORDER BY date;
-- Copia los IDs de los GPS del 23/01 y 28/01

-- PASO 4: Si ves que session_id es NULL, vincúlalos manualmente
-- Reemplaza 'SESSION_ID_23' con el ID real de la sesión del 23/01
-- Reemplaza 'GPS_ID_23' con el ID real del GPS del 23/01
/*
UPDATE external_load 
SET 
    session_id = 'SESSION_ID_23',
    matched_automatically = TRUE,
    match_confidence = 95.0
WHERE id = 'GPS_ID_23';

UPDATE external_load 
SET 
    session_id = 'SESSION_ID_28',
    matched_automatically = TRUE,
    match_confidence = 95.0
WHERE id = 'GPS_ID_28';
*/

-- PASO 5: Verificar que se vincularon
SELECT 
    s.session_date::date as fecha_sesion,
    s.session_type,
    el.date as fecha_gps,
    el.session_label,
    el.total_distance,
    el.matched_automatically,
    el.match_confidence
FROM sessions s
LEFT JOIN external_load el ON el.session_id = s.id
WHERE s.player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND s.session_date >= '2026-01-01'
  AND s.session_date < '2026-02-01'
ORDER BY s.session_date;
-- Deberías ver los datos GPS vinculados
