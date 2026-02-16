-- =====================================================
-- ADD EXPO PUSH TOKEN TO PROFILES
-- =====================================================
-- This migration adds the expo_push_token column to
-- the profiles table to enable mobile notifications
-- =====================================================

-- 1. Add column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'expo_push_token') THEN
        ALTER TABLE public.profiles ADD COLUMN expo_push_token TEXT;
    END IF;
END $$;

-- 2. Add index for faster lookup if needed (usually token is used for filtering in cloud functions)
CREATE INDEX IF NOT EXISTS idx_profiles_push_token ON public.profiles(expo_push_token) WHERE expo_push_token IS NOT NULL;

-- 3. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
