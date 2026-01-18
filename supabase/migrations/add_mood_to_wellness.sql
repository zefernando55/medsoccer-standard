-- Add mood_level to wellness_logs
ALTER TABLE wellness_logs ADD COLUMN mood_level INTEGER CHECK (mood_level BETWEEN 1 AND 5);

-- Update RLS if needed (usually not needed if already enabled)
COMMENT ON COLUMN wellness_logs.mood_level IS '1=Muy bajo, 5=Excelente';
