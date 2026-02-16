-- =====================================================
-- 🚑 EMERGENCY ACCESS RESTORE FOR ICLOUD USER
-- =====================================================

-- 1. Update the Access Check Function to include your iCloud email
CREATE OR REPLACE FUNCTION public.am_i_superadmin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_email text;
    v_role text;
BEGIN
    -- Get Email directly from auth
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
    
    -- ALLOW YOUR ICLOUD EMAIL SPECIFICALLY
    IF v_email = 'zefernando55@icloud.com' OR v_email = 'zefernando55@gmail.com' THEN
        RETURN TRUE;
    END IF;

    -- Check Role from Profiles
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    IF v_role IN ('superadmin', 'admin') THEN 
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$;

-- 2. HEAL THE ICLOUD USER (Ensure Profile & Org Access)
DO $$
DECLARE
    v_email TEXT := 'zefernando55@icloud.com';
    v_user_id UUID;
    v_org_id UUID;
    v_default_org UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
    -- Find User ID (if exists in auth system)
    SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = LOWER(v_email);

    IF v_user_id IS NOT NULL THEN
        -- A. Ensure Profile Exists & is Superadmin
        INSERT INTO public.profiles (id, email, full_name, role)
        VALUES (v_user_id, v_email, 'Fernando (Superadmin)', 'superadmin')
        ON CONFLICT (id) DO UPDATE 
        SET role = 'superadmin', email = v_email;

        -- B. Update Auth Metadata
        UPDATE auth.users
        SET raw_user_meta_data = 
            COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            '{"role": "superadmin"}'::jsonb
        WHERE id = v_user_id;

        -- C. Ensure Organization Membership
        -- First, look for any active org
        SELECT id INTO v_org_id FROM public.organizations WHERE is_active = true LIMIT 1;
        
        -- If no org found, use/create default
        IF v_org_id IS NULL THEN
            v_org_id := v_default_org;
            INSERT INTO public.organizations (id, name, slug, subscription_plan)
            VALUES (v_default_org, 'Medsoccer Pro', 'medsoccer-pro', 'enterprise')
            ON CONFLICT DO NOTHING;
        END IF;

        -- Link user to org as owner
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (v_org_id, v_user_id, 'owner')
        ON CONFLICT (organization_id, user_id) 
        DO UPDATE SET role = 'owner';

        -- D. Fix Profile Current Org Pointer
        UPDATE public.profiles 
        SET current_organization_id = v_org_id 
        WHERE id = v_user_id AND current_organization_id IS NULL;
        
    END IF;
END $$;
