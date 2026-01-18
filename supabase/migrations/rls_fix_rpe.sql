-- Allow players to update their own sessions (needed for RPE)
DROP POLICY IF EXISTS "sessions_update_policy" ON sessions;
CREATE POLICY "sessions_update_policy" ON sessions
FOR UPDATE
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
)
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- Also for external_load just in case
ALTER TABLE external_load ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "external_load_all_policy" ON external_load;
CREATE POLICY "external_load_all_policy" ON external_load
FOR ALL
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);
