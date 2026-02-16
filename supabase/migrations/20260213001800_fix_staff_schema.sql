-- Migration to fix staff table schema and ensure consistency with the application's expectations.
-- Added on 2026-02-13

-- 1. Ensure staff table has all necessary columns
DO $$ 
BEGIN
    -- Add phone if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'phone') THEN
        ALTER TABLE public.staff ADD COLUMN phone TEXT;
    END IF;

    -- Add photo_url if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'photo_url') THEN
        ALTER TABLE public.staff ADD COLUMN photo_url TEXT;
    END IF;

    -- Add bio if missing (progressive enhancement)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'bio') THEN
        ALTER TABLE public.staff ADD COLUMN bio TEXT;
    END IF;
    
    -- Ensure role is not restricted if it needs to store full visual role
    -- (The frontend uses full visual roles like 'Fisioterapeuta')
    ALTER TABLE public.staff ALTER COLUMN role TYPE TEXT;

    -- Handle user_id / id confusion
    -- Make user_id nullable if it exists and is redundant
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'user_id') THEN
        ALTER TABLE public.staff ALTER COLUMN user_id DROP NOT NULL;
    END IF;
END $$;

-- 2. Consistency check for profiles
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'phone') THEN
        ALTER TABLE public.profiles ADD COLUMN phone TEXT;
    END IF;
END $$;

-- 3. Refresh schema cache
NOTIFY pgrst, 'reload schema';
