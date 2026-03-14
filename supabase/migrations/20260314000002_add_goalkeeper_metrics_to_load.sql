-- Add Goalkeeper specific metrics to external_load table
ALTER TABLE public.external_load
    ADD COLUMN IF NOT EXISTS dive_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_left_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_right_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_center_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_load_left NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_load_right NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS dive_load_center NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS impact_dive_load_left_high NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS impact_dive_load_right_high NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_jumps INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ima_jump_count_high INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS accel_b1_avg_efforts NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS decel_b1_avg_efforts NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS accel_decel_efforts INTEGER DEFAULT 0;

COMMENT ON COLUMN public.external_load.dive_count IS 'Total Dive Count';
COMMENT ON COLUMN public.external_load.dive_left_count IS 'Dive Left Count';
COMMENT ON COLUMN public.external_load.dive_right_count IS 'Dive Right Count';
COMMENT ON COLUMN public.external_load.dive_center_count IS 'Dive Centre Count';
COMMENT ON COLUMN public.external_load.dive_load_left IS 'Total Dive Load Left';
COMMENT ON COLUMN public.external_load.dive_load_right IS 'Total Dive Load Right';
COMMENT ON COLUMN public.external_load.dive_load_center IS 'Total Dive Load Centre';
COMMENT ON COLUMN public.external_load.impact_dive_load_left_high IS 'Total Impact Dive Load Left High Intensity';
COMMENT ON COLUMN public.external_load.impact_dive_load_right_high IS 'Total Impact Dive Load Right High Intensity';
COMMENT ON COLUMN public.external_load.total_jumps IS 'Total Jumps';
COMMENT ON COLUMN public.external_load.ima_jump_count_high IS 'IMA Jump Count High Band';
COMMENT ON COLUMN public.external_load.accel_b1_avg_efforts IS 'Acceleration B1 Average Efforts (Session) (Gen 2)';
COMMENT ON COLUMN public.external_load.decel_b1_avg_efforts IS 'Deceleration B1 Average Efforts (Session) (Gen 2)';
COMMENT ON COLUMN public.external_load.accel_decel_efforts IS 'Accel + Decel Efforts';
