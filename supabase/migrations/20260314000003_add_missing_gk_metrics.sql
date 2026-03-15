-- Add missing Goalkeeper metrics to external_load table
ALTER TABLE public.external_load
    ADD COLUMN IF NOT EXISTS dive_load_min NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS avg_time_to_feet NUMERIC DEFAULT 0;

COMMENT ON COLUMN public.external_load.dive_load_min IS 'Dive Load / min';
COMMENT ON COLUMN public.external_load.avg_time_to_feet IS 'Average Time To Feet';
