-- =====================================================
-- FIX: Comprehensive RLS for Sessions, RPE and Wellness
-- =====================================================

-- 1. SESSIONS: Allow all staff and the player themselves to update
DROP POLICY IF EXISTS "sessions_update_policy" ON sessions;
CREATE POLICY "sessions_update_policy" ON sessions
FOR UPDATE
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
)
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- 2. RPE_LOGS: Allow all staff to manage and players to manage their own
DROP POLICY IF EXISTS "rpe_logs_insert_policy" ON rpe_logs;
CREATE POLICY "rpe_logs_insert_policy" ON rpe_logs
FOR INSERT
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

DROP POLICY IF EXISTS "rpe_logs_update_policy" ON rpe_logs;
CREATE POLICY "rpe_logs_update_policy" ON rpe_logs
FOR UPDATE
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
)
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- 3. WELLNESS_LOGS: Allow all staff to manage and players to manage their own
DROP POLICY IF EXISTS "wellness_logs_insert_policy" ON wellness_logs;
CREATE POLICY "wellness_logs_insert_policy" ON wellness_logs
FOR INSERT
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

DROP POLICY IF EXISTS "wellness_logs_update_policy" ON wellness_logs;
CREATE POLICY "wellness_logs_update_policy" ON wellness_logs
FOR UPDATE
USING (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
)
WITH CHECK (
  is_staff() OR (is_jugador() AND player_id = get_current_player_id())
);

-- 4. Ensure Organization ID is always set for new RPE logs (Trigger for safety)
CREATE OR REPLACE FUNCTION public.fn_fill_rpe_log_org_id()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.organization_id IS NULL THEN
        SELECT organization_id INTO NEW.organization_id 
        FROM public.players WHERE id = NEW.player_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_fill_rpe_log_org_id ON rpe_logs;
CREATE TRIGGER tr_fill_rpe_log_org_id
BEFORE INSERT ON rpe_logs
FOR EACH ROW EXECUTE FUNCTION public.fn_fill_rpe_log_org_id();

-- 5. Ensure Organization ID is always set for new Wellness logs
DROP TRIGGER IF EXISTS tr_fill_wellness_log_org_id ON wellness_logs;
CREATE TRIGGER tr_fill_wellness_log_org_id
BEFORE INSERT ON wellness_logs
FOR EACH ROW EXECUTE FUNCTION public.fn_fill_rpe_log_org_id(); -- Reuse same function as it logic is same
