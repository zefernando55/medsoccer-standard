-- =====================================================
-- FIX: Organization Update Policy
-- =====================================================
-- This migration adds the missing UPDATE and management
-- policies for organizations and their members.
-- =====================================================

DO $$ 
BEGIN
    -- 1. Organizations Update Policy
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'organizations' 
        AND policyname = 'Org update'
    ) THEN
        CREATE POLICY "Org update" ON public.organizations 
        FOR UPDATE TO authenticated 
        USING (
            id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
            )
        );
    END IF;

    -- 2. Organization Members Management Policies
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'organization_members' 
        AND policyname = 'Org members management'
    ) THEN
        CREATE POLICY "Org members management" ON public.organization_members 
        FOR ALL TO authenticated 
        USING (
            organization_id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
            )
        );
    END IF;

    -- 3. Ensure Organization Select is robust (redundant but safe)
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'organizations' 
        AND policyname = 'Org select'
    ) THEN
        CREATE POLICY "Org select" ON public.organizations 
        FOR SELECT TO authenticated 
        USING (
            id IN (
                SELECT organization_id 
                FROM public.organization_members 
                WHERE user_id = auth.uid()
            )
        );
    END IF;

END $$;
