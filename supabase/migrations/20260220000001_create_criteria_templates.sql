-- Migration: Create criteria_templates table
-- Date: 2026-02-20

CREATE TABLE IF NOT EXISTS criteria_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('medical', 'sport', 'competitive')),
    criteria JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE criteria_templates ENABLE ROW LEVEL SECURITY;

-- Policies
-- SELECT: Authenticated can see templates
CREATE POLICY "criteria_templates_select_policy" ON criteria_templates
FOR SELECT
USING (auth.role() = 'authenticated');

-- INSERT: Authenticated can create templates
CREATE POLICY "criteria_templates_insert_policy" ON criteria_templates
FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- UPDATE: Authenticated can update templates
CREATE POLICY "criteria_templates_update_policy" ON criteria_templates
FOR UPDATE
USING (auth.role() = 'authenticated');

-- DELETE: Authenticated can delete templates
CREATE POLICY "criteria_templates_delete_policy" ON criteria_templates
FOR DELETE
USING (auth.role() = 'authenticated');
