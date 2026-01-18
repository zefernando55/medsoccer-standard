-- Add media columns to injuries table
DO $$
BEGIN
    -- Video Analysis (Single URL)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'video_analysis_url') THEN
        ALTER TABLE public.injuries ADD COLUMN video_analysis_url TEXT;
    END IF;

    -- Diagnostic Files (Array of objects: { url, type: 'image'|'video', name, date })
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'injuries' AND column_name = 'diagnostic_files') THEN
        ALTER TABLE public.injuries ADD COLUMN diagnostic_files JSONB DEFAULT '[]'::jsonb;
    END IF;
END $$;
