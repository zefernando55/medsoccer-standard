-- =====================================================
-- FIX TEAMS TABLE AND RPCs
-- =====================================================
-- 1. Ensure teams table has all required columns
-- 2. Add deleted_at for soft delete support
-- 3. Update get_org_teams_admin to use soft delete
-- =====================================================

-- 1. Add deleted_at if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'teams' AND column_name = 'deleted_at') THEN
        ALTER TABLE public.teams ADD COLUMN deleted_at TIMESTAMPTZ;
    END IF;
END $$;

-- 2. Add color if it doesn't exist (safety check)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'teams' AND column_name = 'color') THEN
        ALTER TABLE public.teams ADD COLUMN color TEXT DEFAULT '#3B82F6';
    END IF;
END $$;

-- 3. Add is_default if it doesn't exist (safety check)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'teams' AND column_name = 'is_default') THEN
        ALTER TABLE public.teams ADD COLUMN is_default BOOLEAN DEFAULT false;
    END IF;
END $$;

-- 4. Update get_org_teams_admin to support soft delete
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
    -- Security Check: Allow Super Admins OR Organization admins
    -- (Wait, this is an ADMIN RPC, so let's keep it Super Admin for now, 
    -- but ensure it works for current context)
    IF NOT (
        public.am_i_superadmin() OR 
        EXISTS (
            SELECT 1 FROM public.organization_members 
            WHERE user_id = auth.uid() 
            AND organization_id = target_org_id 
            AND role IN ('owner', 'admin')
        )
    ) THEN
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
    AND (t.deleted_at IS NULL OR t.deleted_at > NOW())
    ORDER BY t.is_default DESC, t.name ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_teams_admin(UUID) TO authenticated;

-- Ensure there is at least one default team for all orgs if they have teams
UPDATE public.teams
SET is_default = true
WHERE id IN (
    SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER(PARTITION BY organization_id ORDER BY created_at ASC) as rn
        FROM public.teams
        WHERE is_default = false
        AND organization_id NOT IN (SELECT organization_id FROM public.teams WHERE is_default = true)
    ) t2
    WHERE rn = 1
);

NOTIFY pgrst, 'reload config';
