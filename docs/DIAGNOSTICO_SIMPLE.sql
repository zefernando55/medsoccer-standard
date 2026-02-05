-- DIAGNÓSTICO RÁPIDO: ¿Existen los datos GPS?

-- 1. Ver TODAS las sesiones de Sergio en enero (sin JOIN)
SELECT 
    id as session_id,
    session_date::date as fecha,
    session_time,
    session_type
FROM sessions
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND session_date >= '2026-01-01'
  AND session_date < '2026-02-01'
ORDER BY session_date;

-- 2. Ver TODOS los datos GPS de Sergio en enero (sin JOIN)
SELECT 
    id as gps_id,
    date as fecha,
    start_time,
    session_type,
    session_label,
    total_distance,
    max_speed,
    session_id as vinculado_a
FROM external_load
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND date >= '2026-01-01'
  AND date < '2026-02-01'
ORDER BY date;

-- 3. Si la consulta 2 NO devuelve resultados, significa que NO HAY DATOS GPS
-- Si SÍ devuelve resultados, copia los IDs y ejecuta el UPDATE manual:

-- VINCULAR MANUALMENTE (reemplaza los IDs con los valores reales):
/*
-- Ejemplo para el 23/01:
UPDATE external_load 
SET 
    session_id = 'PEGA_AQUI_EL_SESSION_ID_DEL_23',
    matched_automatically = FALSE,
    match_confidence = 100.0
WHERE id = 'PEGA_AQUI_EL_GPS_ID_DEL_23';

-- Ejemplo para el 28/01:
UPDATE external_load 
SET 
    session_id = 'PEGA_AQUI_EL_SESSION_ID_DEL_28',
    matched_automatically = FALSE,
    match_confidence = 100.0
WHERE id = 'PEGA_AQUI_EL_GPS_ID_DEL_28';
*/

-- 4. Después de ejecutar los UPDATEs, verifica:
SELECT 
    s.session_date::date as fecha_sesion,
    s.session_type as tipo_sesion,
    el.date as fecha_gps,
    el.session_label,
    el.total_distance,
    el.session_id as vinculado
FROM sessions s
LEFT JOIN external_load el ON el.session_id = s.id
WHERE s.player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND s.session_date >= '2026-01-01'
  AND s.session_date < '2026-02-01'
ORDER BY s.session_date;
