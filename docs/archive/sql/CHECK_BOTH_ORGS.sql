-- Check data in BOTH organizations

-- DEPORTIVO (00000000-0000-0000-0000-000000000001)
SELECT 'DEPORTIVO - Supplements' as table_name, COUNT(*) as count FROM public.nutrition_supplements WHERE organization_id = '00000000-0000-0000-0000-000000000001'
UNION ALL
SELECT 'DEPORTIVO - Hydration', COUNT(*) FROM public.hydration_logs WHERE organization_id = '00000000-0000-0000-0000-000000000001'
UNION ALL
SELECT 'DEPORTIVO - Menus', COUNT(*) FROM public.weekly_menus WHERE organization_id = '00000000-0000-0000-0000-000000000001'
UNION ALL
-- ROSTOV (62ea2b16-0b47-4f93-95ce-2ac155b5f018)
SELECT 'ROSTOV - Supplements', COUNT(*) FROM public.nutrition_supplements WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018'
UNION ALL
SELECT 'ROSTOV - Hydration', COUNT(*) FROM public.hydration_logs WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018'
UNION ALL
SELECT 'ROSTOV - Menus', COUNT(*) FROM public.weekly_menus WHERE organization_id = '62ea2b16-0b47-4f93-95ce-2ac155b5f018';
