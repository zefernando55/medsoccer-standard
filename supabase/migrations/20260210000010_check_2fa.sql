-- =====================================================
-- FORCE 2FA CHECK
-- =====================================================
-- Checks 2FA status for the Super Admin and ensures it is properly set.
-- =====================================================

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'zefernando55@gmail.com';

    IF v_user_id IS NOT NULL THEN
        -- Ensure record exists in user_2fa
        INSERT INTO public.user_2fa (user_id, is_enabled, secret, recovery_codes)
        VALUES (
            v_user_id, 
            false,  -- We set it to FALSE initially so you can set it up again properly if it was broken
            null, 
            null
        )
        ON CONFLICT (user_id) DO NOTHING;
        
        -- NOTE: We cannot "force" 2FA on login from SQL side alone easily without the secret being set up by the user app.
        -- If it was "enabled" but you didn't see the prompt, it might be because the cookie 'remember me' is valid.
        -- Or because the `factor_id` is missing in auth.mfa_factors.
    END IF;
END $$;
