-- Desvincular datos GPS de sesiones de PREVENCIÓN
-- Solo deben estar vinculados a sesiones de READAPTACIÓN

UPDATE external_load el
SET 
    session_id = NULL,
    matched_automatically = FALSE,
    match_confidence = NULL
FROM sessions s
WHERE el.session_id = s.id
  AND s.session_type = 'prevention';

-- Verificar que se desvincularon correctamente
SELECT 
    COUNT(*) as gps_vinculados_a_prevencion
FROM external_load el
JOIN sessions s ON s.id = el.session_id
WHERE s.session_type = 'prevention';
-- Debería devolver 0

-- Ver solo los GPS vinculados a readaptación
SELECT 
    p.name as jugador,
    s.session_date::date as fecha,
    s.session_type,
    el.total_distance,
    el.session_label
FROM external_load el
JOIN sessions s ON s.id = el.session_id
JOIN players p ON p.id = s.player_id
WHERE s.session_type = 'readaptation'
ORDER BY s.session_date DESC;
