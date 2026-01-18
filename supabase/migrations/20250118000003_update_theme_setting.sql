-- Update theme setting to support light, dark, and automatic
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'automatic';
-- Remove dark_mode if it exists to avoid confusion (optional, but cleaner)
-- ALTER TABLE profiles DROP COLUMN IF EXISTS dark_mode;
