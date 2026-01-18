-- Add body_zone_point to injuries table
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'body_zone_point') THEN
        ALTER TABLE public.injuries ADD COLUMN body_zone_point VARCHAR(50); -- format: "x,y" (percentages)
    END IF;
END $$;
