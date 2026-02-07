-- Add missing columns if they don't exist
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);
CREATE INDEX IF NOT EXISTS idx_staff_user_id ON public.staff(user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_org_id UUID;
    v_role TEXT;
BEGIN
    -- 1. Try to find organization from metadata (if created via API)
    IF NEW.raw_user_meta_data->>'organization_id' IS NOT NULL THEN
        v_org_id := (NEW.raw_user_meta_data->>'organization_id')::UUID;
    END IF;

    -- 2. Try to find from linked staff by email (if not found yet)
    IF v_org_id IS NULL THEN
        SELECT organization_id INTO v_org_id FROM public.staff WHERE email = NEW.email LIMIT 1;
    END IF;

    -- 3. Try to find from existing memberships
    IF v_org_id IS NULL THEN
        SELECT organization_id INTO v_org_id FROM public.organization_members WHERE user_id = NEW.id LIMIT 1;
    END IF;

    -- Fallback to the first available organization if none found (avoid lockouts)
    IF v_org_id IS NULL THEN
        SELECT id INTO v_org_id FROM public.organizations LIMIT 1;
    END IF;

    -- Determine role
    v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'jugador');

    -- 4. Create or Update the profile
    INSERT INTO public.profiles (id, email, full_name, role, current_organization_id)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        v_role,
        v_org_id
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
        current_organization_id = COALESCE(profiles.current_organization_id, v_org_id),
        updated_at = NOW();

    -- 5. Create organization membership if org was found
    IF v_org_id IS NOT NULL THEN
        INSERT INTO public.organization_members (organization_id, user_id, role)
        VALUES (v_org_id, NEW.id, v_role)
        ON CONFLICT (organization_id, user_id) DO NOTHING;
    END IF;

    -- 6. Sync player/staff record user_id if they exist
    UPDATE public.staff SET user_id = NEW.id WHERE email = NEW.email AND user_id IS NULL;
    -- Note: Players are linked via API metadata usually, but we check just in case logic changes
    -- UPDATE public.players SET user_id = NEW.id WHERE email = NEW.email AND user_id IS NULL; -- Email doesn't exist on players

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE INDEX IF NOT EXISTS idx_staff_email ON public.staff(email);

-- 5. RUN MASSIVE SYNC for existing users
DO $$
DECLARE
    r RECORD;
    v_org_id UUID;
BEGIN
    FOR r IN SELECT id, email FROM public.profiles LOOP
        v_org_id := NULL;

        -- 1. Try to find from player by User ID (if already linked)
        SELECT organization_id INTO v_org_id FROM public.players WHERE user_id = r.id LIMIT 1;
        
        -- 2. Try to find from staff if not found
        IF v_org_id IS NULL THEN
            SELECT organization_id INTO v_org_id FROM public.staff WHERE user_id = r.id OR email = r.email LIMIT 1;
        END IF;

        -- 3. Try to find from existing memberships if not found
        IF v_org_id IS NULL THEN
            SELECT organization_id INTO v_org_id FROM public.organization_members WHERE user_id = r.id LIMIT 1;
        END IF;

        -- Update if we found something
        IF v_org_id IS NOT NULL THEN
            UPDATE public.profiles SET current_organization_id = v_org_id 
            WHERE id = r.id AND (current_organization_id IS NULL OR current_organization_id = '00000000-0000-0000-0000-000000000001');
        END IF;
    END LOOP;
END $$;
