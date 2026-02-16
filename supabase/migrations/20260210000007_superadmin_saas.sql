-- =====================================================
-- SUPERADMIN & SAAS PLANS SUPPORT
-- =====================================================

-- 1. Add 'plan' column to organizations to handle feature gating
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS subscription_plan TEXT DEFAULT 'basic' CHECK (subscription_plan IN ('basic', 'advanced', 'professional', 'enterprise'));

ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS max_users INTEGER DEFAULT 10;

ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;


-- 2. Create a secure function to check if a user is a superadmin
-- (We will manually set your user ID as superadmin in the database or use a specific email check)
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
BEGIN
    -- Replace this with your specific logic. 
    -- For now, we'll check a predefined list of emails or a specific claim.
    -- Ideally, you should have a specific role in 'auth.users' or a separate 'superadmins' table.
    -- Currently checking against a specific email (REPLACE THIS WITH YOUR EMAIL)
    RETURN (SELECT email FROM auth.users WHERE id = auth.uid()) IN ('zefernando55@gmail.com');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 3. Policy overrides for Superadmin
-- Superadmins allow to bypass RLS for administrative tasks in specific dashboard queries

-- Create a view for Superadmin to see all organizations
CREATE OR REPLACE VIEW public.admin_organizations_view AS
SELECT 
    o.id,
    o.name,
    o.slug,
    o.subscription_plan,
    o.is_active,
    o.created_at,
    (SELECT COUNT(*) FROM public.organization_members om WHERE om.organization_id = o.id) as user_count,
    (SELECT u.email FROM public.organization_members om JOIN auth.users u ON u.id = om.user_id WHERE om.organization_id = o.id AND om.role = 'owner' LIMIT 1) as owner_email
FROM public.organizations o;

-- Only secure this view via application logic or specific RPC for now to avoid complexity in RLS
