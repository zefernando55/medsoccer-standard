-- Add dive_load_total to external_load table
ALTER TABLE public.external_load
ADD COLUMN IF NOT EXISTS dive_load_total NUMERIC DEFAULT 0;

COMMENT ON COLUMN public.external_load.dive_load_total IS 'Total Dive Load (Sum of left, right, center)';
