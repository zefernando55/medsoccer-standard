-- Fix nutrition_supplements table by making deprecated name_old nullable
-- This resolves the "null value in column 'name_old' violates not-null constraint" error

DO $$ 
BEGIN
    ALTER TABLE public.nutrition_supplements ALTER COLUMN name_old DROP NOT NULL;
EXCEPTION
    WHEN undefined_column THEN
        -- If name_old doesn't exist, try'name' just in case rename didn't happen as expected
        ALTER TABLE public.nutrition_supplements ALTER COLUMN name DROP NOT NULL;
END $$;
