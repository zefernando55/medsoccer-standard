-- =====================================================
-- ADMIN USER MANAGEMENT RPCs
-- =====================================================
-- 1. Create User in Organization (Requires existing Auth User ID or handles invite logic via email)
-- For simplicity, we assume we are just adding an existing user or creating a profile placeholder.
-- Real invites require Supabase Admin API (service role) which we can't fully do in SQL easily without plpgsql-http or Edge Functions.
-- HOWEVER, we can insert into 'organization_members' if the user already exists.
-- =====================================================

-- Function to add a user to an organization by email (if they exist in profiles)
CREATE OR REPLACE FUNCTION public.admin_add_user_to_org(
    target_org_id UUID,
    user_email TEXT,
    user_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_result JSONB;
BEGIN
    -- Check permissions (caller must be admin)
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    -- Find user by email
    SELECT id INTO v_user_id FROM auth.users WHERE email = user_email;
    
    IF v_user_id IS NULL THEN
        -- In a real app, you'd trigger an invite email here.
        -- For now, we return specific error to frontend to handle "User not found"
        RETURN jsonb_build_object('success', false, 'message', 'User not found. User must register first.');
    END IF;

    -- Insert/Update membership
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (target_org_id, v_user_id, user_role::public.app_role) -- Cast to enum if needed, or text if you changed it
    ON CONFLICT (organization_id, user_id)
    DO UPDATE SET role = EXCLUDED.role;

    RETURN jsonb_build_object('success', true, 'user_id', v_user_id);
END;
$$;

-- Function to get members of a specific organization (Bypassing RLS)
CREATE OR REPLACE FUNCTION public.get_org_members_admin(target_org_id UUID)
RETURNS TABLE (
    user_id UUID,
    email TEXT,
    role TEXT,
    full_name TEXT,
    joined_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check permissions
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
        RAISE EXCEPTION 'Access Denied';
    END IF;

    RETURN QUERY
    SELECT 
        om.user_id,
        u.email::text,
        om.role::text,
        p.full_name,
        om.created_at
    FROM public.organization_members om
    JOIN auth.users u ON u.id = om.user_id
    LEFT JOIN public.profiles p ON p.id = om.user_id
    WHERE om.organization_id = target_org_id
    ORDER BY om.created_at DESC;
END;
$$;
