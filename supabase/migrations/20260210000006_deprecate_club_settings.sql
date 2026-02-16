-- =====================================================
-- DEPRECATE CLUB SETTINGS (SINGLE TENANT)
-- =====================================================
-- The club_settings table was designed for a single tenant 
-- and had a security flaw (writable by any user).
-- We now use the 'organizations' table for name and logo.
-- =====================================================

-- Drop the table to prevent accidental usage or security leaks
DROP TABLE IF EXISTS public.club_settings;
