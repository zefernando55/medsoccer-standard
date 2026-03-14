-- TEMPORARY: Disable RLS completely to test
-- This will help us confirm if RLS is the problem

ALTER TABLE public.nutrition_supplements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.hydration_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_menus DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_menu_options DISABLE ROW LEVEL SECURITY;

-- Check your user's role
SELECT 
    om.user_id,
    om.organization_id,
    om.role,
    u.email
FROM public.organization_members om
JOIN auth.users u ON u.id = om.user_id
WHERE om.organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018';

-- Check if there's data in the tables
SELECT COUNT(*) as supplement_count FROM public.nutrition_supplements WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018';
SELECT COUNT(*) as hydration_count FROM public.hydration_logs WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018';
SELECT COUNT(*) as menu_count FROM public.weekly_menus WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018';
