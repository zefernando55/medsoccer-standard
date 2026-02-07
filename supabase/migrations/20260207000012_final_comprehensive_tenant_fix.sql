-- This migration is skipped in favor of 20260207000013_fixed_cleanup_and_tenant.sql
-- which contains a more robust fix for the same issue.
DO $$ BEGIN RAISE NOTICE 'Skipping 20260207000012'; END $$;
