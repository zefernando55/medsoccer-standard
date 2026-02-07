-- =====================================================
-- MULTI-TENANT: Add Custom Branding (Color)
-- =====================================================
-- This migration adds the primary_color column to the
-- organizations table for custom branding.
-- =====================================================

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'organizations' 
        AND column_name = 'primary_color'
    ) THEN
        ALTER TABLE public.organizations ADD COLUMN primary_color TEXT DEFAULT '#0055FF';
    END IF;
END $$;
