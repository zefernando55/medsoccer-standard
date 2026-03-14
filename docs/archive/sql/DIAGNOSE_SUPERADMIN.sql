-- Diagnóstico de cuenta superadmin

-- 1. Verificar si el usuario existe en auth.users
SELECT 
    id,
    email,
    email_confirmed_at,
    created_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data
FROM auth.users
WHERE email = 'zefernando55@icloud.com';

-- 2. Verificar perfil en profiles
SELECT 
    id,
    email,
    role,
    current_organization_id,
    created_at
FROM public.profiles
WHERE email = 'zefernando55@icloud.com';

-- 3. Verificar membresías en organizaciones
SELECT 
    om.organization_id,
    o.name as organization_name,
    om.role,
    om.created_at
FROM public.organization_members om
JOIN public.organizations o ON o.id = om.organization_id
WHERE om.user_id IN (
    SELECT id FROM auth.users WHERE email = 'zefernando55@icloud.com'
);

-- 4. Si el usuario NO existe, créalo (ejecutar solo si la consulta 1 devuelve vacío)
-- NOTA: Esto solo crea el perfil, la cuenta de auth debe crearse desde Supabase Dashboard

-- Si existe pero no tiene perfil, crear perfil:
-- INSERT INTO public.profiles (id, email, role, current_organization_id)
-- SELECT 
--     id, 
--     email, 
--     'superadmin',
--     '00000000-0000-0000-0000-000000000001' -- ID del Deportivo
-- FROM auth.users 
-- WHERE email = 'zefernando55@icloud.com'
-- ON CONFLICT (id) DO UPDATE SET role = 'superadmin';

-- Si existe pero no tiene membresía en el Deportivo, añadirla:
-- INSERT INTO public.organization_members (user_id, organization_id, role)
-- SELECT 
--     id,
--     '00000000-0000-0000-0000-000000000001',
--     'owner'
-- FROM auth.users 
-- WHERE email = 'zefernando55@icloud.com'
-- ON CONFLICT (user_id, organization_id) DO UPDATE SET role = 'owner';
