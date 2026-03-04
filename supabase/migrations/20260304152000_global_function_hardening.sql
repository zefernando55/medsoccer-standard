-- =====================================================
-- GLOBAL SECURITY HARDENING: SEARCH PATH FOR SECURITY DEFINER FUNCTIONS
-- =====================================================

-- This script identifies all SECURITY DEFINER functions in the 'public' schema
-- that don't have a search_path set and adds 'SET search_path = public'.
-- This prevents search path hijacking, a common security warning in Supabase.

DO $$
DECLARE
    func_record RECORD;
BEGIN
    FOR func_record IN 
        SELECT 
            n.nspname as schema_name,
            p.proname as function_name,
            pg_get_function_arguments(p.oid) as args
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE p.prosecdef = true -- SECURITY DEFINER
          AND n.nspname = 'public' -- Only in public schema
          AND NOT (p.proconfig @> ARRAY['search_path=public']) -- Doesn't have search_path=public
    LOOP
        BEGIN
            EXECUTE format('ALTER FUNCTION %I.%I(%s) SET search_path = public', 
                           func_record.schema_name, 
                           func_record.function_name, 
                           func_record.args);
            RAISE NOTICE 'Hardened function: %', func_record.function_name;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Could not harden function %: %', func_record.function_name, SQLERRM;
        END;
    END LOOP;
END $$;
