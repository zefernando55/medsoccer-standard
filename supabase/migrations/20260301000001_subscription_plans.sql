-- =====================================================
-- SUBSCRIPTION PLANS SYSTEM
-- =====================================================
-- Adds plan-based limits to organizations,
-- creates teams table, and links players to teams.
-- =====================================================

-- 1. Add plan columns to organizations
ALTER TABLE public.organizations
    ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'basico'
        CHECK (plan IN ('basico', 'avanzado', 'profesional')),
    ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS plan_max_players INT NOT NULL DEFAULT 25,
    ADD COLUMN IF NOT EXISTS plan_max_staff INT NOT NULL DEFAULT 2,
    ADD COLUMN IF NOT EXISTS plan_max_teams INT NOT NULL DEFAULT 1;

-- 2. Set development org to profesional (no restrictions during development)
-- The superadmin org gets profesional by default
UPDATE public.organizations
SET plan = 'profesional',
    plan_max_players = 25,
    plan_max_staff = 25,
    plan_max_teams = 6
WHERE slug = 'default' OR slug = 'prueba' OR id = '00000000-0000-0000-0000-000000000001';

-- 3. Create teams table
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#3B82F6',
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_teams_org_id ON public.teams(organization_id);

-- 4. Enable RLS on teams
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teams: members can view" ON public.teams;
CREATE POLICY "Teams: members can view" ON public.teams
FOR SELECT TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members WHERE user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Teams: admins can manage" ON public.teams;
CREATE POLICY "Teams: admins can manage" ON public.teams
FOR ALL TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members
        WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
)
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM public.organization_members
        WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
);

-- 5. Create default teams for all existing organizations
-- Each org gets a "Principal" team and all existing players are assigned to it
INSERT INTO public.teams (organization_id, name, is_default)
SELECT id, 'Equipo Principal', true
FROM public.organizations
ON CONFLICT DO NOTHING;

-- 6. Add team_id to players (nullable — backfilled below)
ALTER TABLE public.players
    ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_players_team_id ON public.players(team_id);

-- 7. Assign existing players to their organization's default team
UPDATE public.players p
SET team_id = t.id
FROM public.teams t
WHERE t.organization_id = p.organization_id
    AND t.is_default = true
    AND p.team_id IS NULL;

-- 8. RPC: get_org_usage — returns player and staff counts for an org
CREATE OR REPLACE FUNCTION public.get_org_usage(p_org_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_player_count INT;
    v_staff_count INT;
BEGIN
    SELECT COUNT(*) INTO v_player_count
    FROM public.players
    WHERE organization_id = p_org_id
        AND (deleted_at IS NULL OR deleted_at > NOW());

    SELECT COUNT(*) INTO v_staff_count
    FROM public.profiles
    WHERE current_organization_id = p_org_id
        AND role NOT IN ('superadmin', 'admin', 'owner', 'jugador')
        AND (deleted_at IS NULL OR deleted_at > NOW());

    RETURN json_build_object(
        'players', v_player_count,
        'staff', v_staff_count
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_usage(UUID) TO authenticated;

-- 9. Update trigger for teams
DROP TRIGGER IF EXISTS update_teams_updated_at ON public.teams;
CREATE TRIGGER update_teams_updated_at
    BEFORE UPDATE ON public.teams
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
