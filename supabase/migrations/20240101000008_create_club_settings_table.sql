-- Create a table to store global club settings (branded name and logo)
CREATE TABLE IF NOT EXISTS public.club_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_name TEXT NOT NULL DEFAULT 'MedSoccer',
    club_logo_url TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.club_settings ENABLE ROW LEVEL SECURITY;

-- Create Policy: Everyone can read the settings (needed for Sidebar)
CREATE POLICY "Enable read access for all users" ON public.club_settings
    FOR SELECT USING (true);

-- Create Policy: Only authenticated users can update (or restrict to admins if needed later)
CREATE POLICY "Enable update for authenticated users" ON public.club_settings
    FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Create Policy: Enable insert for authenticated users (in case it's empty)
CREATE POLICY "Enable insert for authenticated users" ON public.club_settings
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Trigger for updating updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_club_settings_updated_at ON public.club_settings;
CREATE TRIGGER update_club_settings_updated_at
    BEFORE UPDATE ON public.club_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert default row if not exists
INSERT INTO public.club_settings (club_name)
SELECT 'MedSoccer'
WHERE NOT EXISTS (SELECT 1 FROM public.club_settings LIMIT 1);
