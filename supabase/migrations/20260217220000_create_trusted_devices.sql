-- Trusted Devices Table
-- Stores devices that have been verified with 2FA and can skip it for a period

CREATE TABLE IF NOT EXISTS public.trusted_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_fingerprint TEXT NOT NULL,
    device_name TEXT,
    user_agent TEXT,
    ip_address TEXT,
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, device_fingerprint)
);

-- Enable RLS
ALTER TABLE public.trusted_devices ENABLE ROW LEVEL SECURITY;

-- Users can only see and manage their own devices
DROP POLICY IF EXISTS "Users can view own devices" ON public.trusted_devices;
CREATE POLICY "Users can view own devices" ON public.trusted_devices
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own devices" ON public.trusted_devices;
CREATE POLICY "Users can insert own devices" ON public.trusted_devices
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own devices" ON public.trusted_devices;
CREATE POLICY "Users can update own devices" ON public.trusted_devices
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own devices" ON public.trusted_devices;
CREATE POLICY "Users can delete own devices" ON public.trusted_devices
    FOR DELETE TO authenticated
    USING (auth.uid() = user_id);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_trusted_devices_user_id ON public.trusted_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_trusted_devices_fingerprint ON public.trusted_devices(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_trusted_devices_expires_at ON public.trusted_devices(expires_at);

-- Function to clean up expired devices
CREATE OR REPLACE FUNCTION cleanup_expired_devices()
RETURNS void AS $$
BEGIN
    DELETE FROM public.trusted_devices
    WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create a scheduled job to run cleanup daily (requires pg_cron extension)
-- This is optional and can be run manually or via a cron job
COMMENT ON FUNCTION cleanup_expired_devices() IS 'Removes expired trusted devices. Run daily via cron or manually.';
