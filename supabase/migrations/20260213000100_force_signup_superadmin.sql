-- =====================================================
-- FORCE SUPERADMIN ON SIGNUP (Emergency Fix)
-- =====================================================
-- This migration updates the user creation trigger to
-- GUARANTEE that zefernando55@icloud.com becomes a Superadmin
-- immediately upon signing up.
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
    is_super_email BOOLEAN;
BEGIN
    -- Check if this is the super user
    is_super_email := (NEW.email = 'zefernando55@icloud.com' OR NEW.email = 'zefernando55@gmail.com');

    -- 1. Create the profile
    INSERT INTO public.profiles (id, email, full_name, role, current_organization_id)
    VALUES (
        NEW.id,
        NEW.email,
        CASE WHEN is_super_email THEN 'Super Admin' ELSE COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email) END,
        CASE WHEN is_super_email THEN 'superadmin' ELSE COALESCE(NEW.raw_user_meta_data->>'role', 'jugador') END,
        default_org_id
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        role = CASE WHEN is_super_email THEN 'superadmin' ELSE EXCLUDED.role END,
        current_organization_id = COALESCE(profiles.current_organization_id, default_org_id),
        updated_at = NOW();

    -- 2. Create organization membership
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (
        default_org_id,
        NEW.id,
        CASE WHEN is_super_email THEN 'owner' ELSE 'jugador' END
    )
    ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = CASE WHEN is_super_email THEN 'owner' ELSE organization_members.role END;

    -- 3. Ensure Org Exists (Self-healing)
    INSERT INTO public.organizations (id, name, slug, subscription_plan)
    VALUES (default_org_id, 'Medsoccer Pro', 'medsoccer-pro', 'enterprise')
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
