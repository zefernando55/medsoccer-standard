-- DIAGNÓSTICO: Verificar vinculación de datos GPS con sesiones
-- Ejecuta estas consultas en el SQL Editor de Supabase para diagnosticar el problema

-- 1. Verificar si la columna session_id existe en external_load
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'external_load' 
  AND column_name IN ('session_id', 'matched_automatically', 'match_confidence')
ORDER BY column_name;

-- 2. Buscar sesiones de Sergio Escudero en enero 2026
SELECT 
    s.id,
    s.session_date,
    s.session_time,
    s.session_type,
    p.name as jugador
FROM sessions s
JOIN players p ON p.id = s.player_id
WHERE p.name ILIKE '%sergio%escudero%'
  AND s.session_date >= '2026-01-01'
  AND s.session_date < '2026-02-01'
ORDER BY s.session_date;

-- 3. Buscar datos GPS de Sergio Escudero en enero 2026
SELECT 
    el.id,
    el.date,
    el.start_time,
    el.session_type,
    el.session_label,
    el.total_distance,
    el.max_speed,
    el.session_id,
    el.matched_automatically,
    el.match_confidence,
    p.name as jugador
FROM external_load el
JOIN players p ON p.id = el.player_id
WHERE p.name ILIKE '%sergio%escudero%'
  AND el.date >= '2026-01-01'
  AND el.date < '2026-02-01'
ORDER BY el.date;

-- 4. Verificar coincidencias de fecha entre sesiones y GPS (sin vincular)
SELECT 
    s.id as session_id,
    s.session_date,
    s.session_time,
    s.session_type as session_type_db,
    el.id as gps_id,
    el.date as gps_date,
    el.start_time as gps_start_time,
    el.session_type as gps_session_type,
    el.session_label,
    el.session_id as vinculado_a,
    p.name as jugador
FROM sessions s
JOIN players p ON p.id = s.player_id
LEFT JOIN external_load el ON el.player_id = s.player_id 
    AND el.date = s.session_date::date
WHERE p.name ILIKE '%sergio%escudero%'
  AND s.session_date >= '2026-01-01'
  AND s.session_date < '2026-02-01'
ORDER BY s.session_date;

-- 5. Intentar vincular manualmente (SOLO SI LAS CONSULTAS ANTERIORES MUESTRAN DATOS)
-- IMPORTANTE: Reemplaza los IDs con los valores reales de las consultas anteriores
/*
UPDATE external_load 
SET 
    session_id = 'ID_DE_LA_SESION_DEL_23',
    matched_automatically = TRUE,
    match_confidence = 95.0
WHERE id = 'ID_DEL_GPS_DEL_23';

UPDATE external_load 
SET 
    session_id = 'ID_DE_LA_SESION_DEL_28',
    matched_automatically = TRUE,
    match_confidence = 95.0
WHERE id = 'ID_DEL_GPS_DEL_28';
*/
