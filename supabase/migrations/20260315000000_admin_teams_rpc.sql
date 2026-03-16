-- =====================================================
-- ADMIN TEAMS RPC
-- =====================================================
-- Allows admins to fetch teams of ANY organization by ID
-- Bypasses standard RLS.
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_org_teams_admin(target_org_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    color TEXT,
    is_default BOOLEAN,
    created_at TIMESTAMPTZ,
    player_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check permissions
    IF NOT public.am_i_superadmin() THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        t.id,
        t.name,
        t.color,
        t.is_default,
        t.created_at,
        (SELECT COUNT(*) FROM public.players p WHERE p.team_id = t.id AND (p.deleted_at IS NULL OR p.deleted_at > NOW())) as player_count
    FROM public.teams t
    WHERE t.organization_id = target_org_id
    ORDER BY t.is_default DESC, t.name ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_teams_admin(UUID) TO authenticated;
