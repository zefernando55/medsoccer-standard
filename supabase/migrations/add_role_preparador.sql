-- Migration to add 'preparador' role to profiles table
DO $$
BEGIN
    -- Update the check constraint on role column
    -- Since we can't easily modify a check constraint in-place in some PG versions, 
    -- we drop and recreate it.
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'fisio', 'jugador', 'preparador'));
END $$;
