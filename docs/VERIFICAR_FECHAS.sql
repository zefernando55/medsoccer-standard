-- Verificar el formato exacto de las fechas en sessions y external_load

-- 1. Ver el formato de session_date en sessions
SELECT 
    id,
    session_date,
    session_date::date as solo_fecha,
    session_date::text as texto_completo,
    player_id
FROM sessions
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND session_date::date IN ('2026-01-23', '2026-01-28')
ORDER BY session_date;

-- 2. Ver el formato de date en external_load
SELECT 
    id,
    date,
    date::text as texto_fecha,
    session_id,
    player_id
FROM external_load
WHERE player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND date IN ('2026-01-23', '2026-01-28')
ORDER BY date;

-- 3. COPIA Y PÉGAME EL RESULTADO DE ESTA CONSULTA:
-- (necesito ver los IDs exactos para verificar)
SELECT 
    s.id as session_id,
    s.session_date::date as fecha_sesion,
    el.id as gps_id,
    el.date as fecha_gps,
    el.session_id as gps_vinculado_a
FROM sessions s
LEFT JOIN external_load el ON el.session_id = s.id
WHERE s.player_id IN (SELECT id FROM players WHERE name ILIKE '%sergio%escudero%')
  AND s.session_date::date IN ('2026-01-23', '2026-01-28')
ORDER BY s.session_date;
