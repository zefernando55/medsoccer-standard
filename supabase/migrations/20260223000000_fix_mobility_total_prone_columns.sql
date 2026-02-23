-- Fix missing columns in mobility_assessments and ensure consistency
ALTER TABLE mobility_assessments
ADD COLUMN IF NOT EXISTS hip_total_prone_left NUMERIC,
ADD COLUMN IF NOT EXISTS hip_total_prone_right NUMERIC;

-- Ensure comment/documentation (optional but helpful)
COMMENT ON COLUMN mobility_assessments.hip_total_prone_left IS 'Total hip rotation in prone position (Left)';
COMMENT ON COLUMN mobility_assessments.hip_total_prone_right IS 'Total hip rotation in prone position (Right)';
