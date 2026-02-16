-- Find where the data actually is

-- 1. Check ALL supplements (any organization)
SELECT 
    id,
    organization_id,
    start_date,
    end_date,
    supplement_names,
    created_at
FROM public.nutrition_supplements
ORDER BY created_at DESC
LIMIT 10;

-- 2. Check ALL hydration logs (any organization)
SELECT 
    id,
    organization_id,
    date,
    player_id,
    created_at
FROM public.hydration_logs
ORDER BY created_at DESC
LIMIT 10;

-- 3. Check ALL menus (any organization)
SELECT 
    id,
    organization_id,
    week_start_date,
    status,
    created_at
FROM public.weekly_menus
ORDER BY created_at DESC
LIMIT 10;

-- 4. Check what organizations exist
SELECT 
    o.id,
    o.name,
    COUNT(DISTINCT om.user_id) as member_count
FROM public.organizations o
LEFT JOIN public.organization_members om ON om.organization_id = o.id
GROUP BY o.id, o.name
ORDER BY o.created_at DESC;

-- 5. Check if you're in the right organization
SELECT 
    om.organization_id,
    o.name as org_name,
    om.role,
    u.email
FROM public.organization_members om
JOIN public.organizations o ON o.id = om.organization_id
JOIN auth.users u ON u.id = om.user_id
ORDER BY om.created_at DESC
LIMIT 10;
