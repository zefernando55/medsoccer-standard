-- EJECUTA ESTO EN SUPABASE SQL EDITOR (todo de una vez):

UPDATE external_load el
SET 
    session_id = s.id,
    matched_automatically = TRUE,
    match_confidence = 95.0
FROM sessions s
WHERE el.session_id IS NULL
  AND el.player_id = s.player_id
  AND el.date = s.session_date::date;

-- Después ejecuta esto para verificar cuántas filas se actualizaron:
SELECT COUNT(*) as filas_vinculadas
FROM external_load
WHERE session_id IS NOT NULL;
