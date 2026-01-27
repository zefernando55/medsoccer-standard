-- Add notification and profile settings to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS push_notifications_enabled BOOLEAN DEFAULT true;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notifications_start_time TIME DEFAULT '08:00';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notifications_end_time TIME DEFAULT '22:00';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'es';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS dark_mode BOOLEAN DEFAULT false;

-- Add club information table if it doesn't exist
CREATE TABLE IF NOT EXISTS club_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_name TEXT NOT NULL,
    club_logo_url TEXT,
    primary_color TEXT DEFAULT '#0033CC',
    secondary_color TEXT DEFAULT '#FFFFFF',
    address TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    help_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add missing columns to existing club_settings table
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#0033CC';
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS secondary_color TEXT DEFAULT '#FFFFFF';
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS contact_email TEXT;
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS help_url TEXT;
ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Insert default club data if empty (using correct column names)
INSERT INTO club_settings (club_name, address, contact_email, contact_phone)
SELECT 'Sport Science Club', 'Ciudad Deportiva, Calle Principal 1', 'fisioterapia@club.com', '+34 900 000 000'
WHERE NOT EXISTS (SELECT 1 FROM club_settings);

-- Enable RLS for club_settings
ALTER TABLE club_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view club settings" ON club_settings;
CREATE POLICY "Anyone can view club settings" ON club_settings FOR SELECT USING (true);
