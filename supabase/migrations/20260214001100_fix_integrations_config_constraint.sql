-- Fix unique constraint for integrations_config to support multi-tenancy
-- The previous constraint was only on 'platform', which prevented multiple organizations from having the same integration.

DO $$
BEGIN
    -- 1. Remove the old unique constraint if it exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'integrations_config_platform_key' 
        AND table_name = 'integrations_config'
    ) THEN
        ALTER TABLE public.integrations_config DROP CONSTRAINT integrations_config_platform_key;
    END IF;

    -- 2. Add the new composite unique constraint (platform + organization_id)
    -- This allows each organization to have its own configuration for each platform
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'integrations_config_platform_org_unique' 
        AND table_name = 'integrations_config'
    ) THEN
        ALTER TABLE public.integrations_config 
        ADD CONSTRAINT integrations_config_platform_org_unique UNIQUE (platform, organization_id);
    END IF;
END $$;
