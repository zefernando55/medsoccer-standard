-- =====================================================
-- FIX: Default org plan correction
-- The previous migration incorrectly set the default
-- organization to 'profesional'. Reset it to 'basico'.
-- Run this AFTER 20260301000001_subscription_plans.sql
-- =====================================================

-- Reset the default/test organization to 'basico' plan
-- so plan restrictions can be tested correctly.
-- Superadmin dev organizations should be set manually
-- in Supabase Studio to 'profesional' when needed.
UPDATE public.organizations
SET plan = 'basico',
    plan_max_players = 25,
    plan_max_staff = 2,
    plan_max_teams = 1
WHERE id = '00000000-0000-0000-0000-000000000001'
   OR slug = 'default';

-- If you want YOUR development org to be profesional, run this manually:
-- UPDATE public.organizations SET plan = 'profesional', plan_max_players = 25, plan_max_staff = 25, plan_max_teams = 6 WHERE slug = 'tu-slug-aqui';
