-- =====================================================
-- ⚡ PERFORMANCE OPTIMIZATION: COMPOUND INDEXES
-- =====================================================
-- These indexes drastically speed up queries that combine 
-- organization filtering with sorting (common in sessions page).
-- Without these, PostgreSQL performs full table scans and sorts in memory.

-- 1. Optimized sorting for sessions (Date + Time)
CREATE INDEX IF NOT EXISTS idx_sessions_org_date_time 
ON public.sessions (organization_id, session_date DESC, session_time DESC) 
WHERE deleted_at IS NULL;

-- 2. Optimized access to GPS metrics by date
CREATE INDEX IF NOT EXISTS idx_external_load_org_date 
ON public.external_load (organization_id, date DESC);

-- 3. Optimized access to match benchmarks (session_type + date)
CREATE INDEX IF NOT EXISTS idx_external_load_org_type_date 
ON public.external_load (organization_id, session_type, date DESC);

-- 4. Optimized wellness logs for "Today" fetch
CREATE INDEX IF NOT EXISTS idx_wellness_logs_org_date 
ON public.wellness_logs (organization_id, log_date DESC);

-- 5. Optimized player mapping search
CREATE INDEX IF NOT EXISTS idx_player_external_mapping_org 
ON public.player_external_mapping (organization_id, player_id);

-- REFRESH SCHEMA
NOTIFY pgrst, 'reload schema';

-- 6. Optimize the organization ID helper for RLS performance
-- Adding STABLE allows the query planner to cache the result per-query
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT current_organization_id FROM public.profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;
