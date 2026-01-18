-- Add expo_push_token to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS expo_push_token TEXT;

-- Enable RLS for this column (update policy is needed for users to set their own token)
-- Assuming existing policy "Users can update own profile" covers all columns, but let's verify or add specific one if needed.
-- existing policy: create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
-- This permission should already allow updating the new column.
