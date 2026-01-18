-- Add notification and profile settings to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS push_notifications_enabled BOOLEAN DEFAULT true;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notifications_start_time TIME DEFAULT '08:00';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notifications_end_time TIME DEFAULT '22:00';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'es';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS dark_mode BOOLEAN DEFAULT false;

-- Add club information table if it doesn't exist
CREATE TABLE IF NOT EXISTS club_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    logo_url TEXT,
    primary_color TEXT DEFAULT '#0033CC',
    secondary_color TEXT DEFAULT '#FFFFFF',
    address TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    help_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default club data if empty
INSERT INTO club_settings (name, address, contact_email, contact_phone)
SELECT 'Sport Science Club', 'Ciudad Deportiva, Calle Principal 1', 'fisioterapia@club.com', '+34 900 000 000'
WHERE NOT EXISTS (SELECT 1 FROM club_settings);

-- Enable RLS for club_settings
ALTER TABLE club_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view club settings" ON club_settings FOR SELECT USING (true);
