-- Create table for WebAuthn challenges to support serverless environments
CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
    id TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- Optional, used for registration
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for cleanup
CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_created_at ON public.webauthn_challenges(created_at);

-- Enable RLS
ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

-- Service role only (since we'll use createAdminClient for this)
-- Or we can allow authenticated users to delete their own if we use user_id
CREATE POLICY "Admin full access to webauthn_challenges" ON public.webauthn_challenges
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- Functions to clean up old challenges
CREATE OR REPLACE FUNCTION public.cleanup_expired_webauthn_challenges()
RETURNS void AS $$
BEGIN
    DELETE FROM public.webauthn_challenges
    WHERE created_at < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
