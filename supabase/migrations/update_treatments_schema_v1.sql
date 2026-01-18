-- Add new columns to treatments table
ALTER TABLE treatments ADD COLUMN IF NOT EXISTS treatment_type TEXT CHECK (treatment_type IN ('preventivo', 'lesion'));
ALTER TABLE treatments ADD COLUMN IF NOT EXISTS injury_id UUID REFERENCES injuries(id);
