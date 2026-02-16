-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Update Profile Trigger
-- =====================================================
-- This migration updates the handle_new_user function
-- to automatically assign the default organization
-- =====================================================

-- =====================================================

-- Ensure column exists (self-healing)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS current_organization_id UUID REFERENCES public.organizations(id);
CREATE INDEX IF NOT EXISTS idx_profiles_current_org ON public.profiles(current_organization_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    default_org_id UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
    -- 1. Create the profile
    INSERT INTO public.profiles (id, email, full_name, role, current_organization_id)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'role', 'jugador'),
        default_org_id -- Assign to default organization by default
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
        current_organization_id = COALESCE(profiles.current_organization_id, default_org_id),
        updated_at = NOW();

    -- 2. Create organization membership for the default org
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (
        default_org_id,
        NEW.id,
        CASE 
            WHEN NEW.raw_user_meta_data->>'role' IN ('owner', 'admin', 'fisio', 'preparador', 'jugador') 
            THEN NEW.raw_user_meta_data->>'role'
            ELSE 'jugador'
        END
    )
    ON CONFLICT (organization_id, user_id) DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
