-- Add deleted_at to profiles for account deletion compliance
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Update RLS policies to ignore deleted profiles
DROP POLICY IF EXISTS "Public profiles access" ON public.profiles;
CREATE POLICY "Public profiles access" ON public.profiles 
    FOR SELECT 
    USING (deleted_at IS NULL);

-- Add policy for users to "delete" (mark as deleted) their own profile
CREATE POLICY "Users can mark their own profile as deleted" ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);
