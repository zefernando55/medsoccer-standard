-- Fix RLS policies for user_2fa table to allow upsert correctly
-- We split the policies into explicit SELECT, INSERT, UPDATE, DELETE to avoid ambiguity with upsert operations

-- Drop existing generic policy
DROP POLICY IF EXISTS "Users manage own 2FA" ON public.user_2fa;

-- Drop ALL potential policies to be safe
DROP POLICY IF EXISTS "Users can view own 2FA" ON public.user_2fa;
DROP POLICY IF EXISTS "Users can insert own 2FA" ON public.user_2fa;
DROP POLICY IF EXISTS "Users can update own 2FA" ON public.user_2fa;
DROP POLICY IF EXISTS "Users can delete own 2FA" ON public.user_2fa;

-- 1. SELECT: Users can view their own 2FA settings
CREATE POLICY "Users can view own 2FA"
ON public.user_2fa FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- 2. INSERT: Users can insert their own 2FA settings
CREATE POLICY "Users can insert own 2FA"
ON public.user_2fa FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- 3. UPDATE: Users can update their own 2FA settings
CREATE POLICY "Users can update own 2FA"
ON public.user_2fa FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 4. DELETE: Users can delete their own 2FA settings
CREATE POLICY "Users can delete own 2FA"
ON public.user_2fa FOR DELETE
TO authenticated
USING (user_id = auth.uid());
