-- Security Enhancement: Audit Logs and 2FA
-- This migration adds comprehensive security features for enterprise clients

-- ============================================
-- 1. AUDIT LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL, -- 'create', 'read', 'update', 'delete', 'login', 'logout', 'export'
    resource_type TEXT NOT NULL, -- 'player', 'injury', 'session', 'assessment', etc.
    resource_id UUID,
    details JSONB, -- Additional context (what changed, IP address, user agent, etc.)
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_profile ON public.audit_logs(profile_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON public.audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- RLS Policies
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can read audit logs
DROP POLICY IF EXISTS "Admins can read audit logs" ON public.audit_logs;
CREATE POLICY "Admins can read audit logs" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'director_medico')
        )
    );

-- System can insert audit logs
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
CREATE POLICY "System can insert audit logs" ON public.audit_logs
    FOR INSERT TO authenticated
    WITH CHECK (true);

-- ============================================
-- 2. TWO-FACTOR AUTHENTICATION (2FA)
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_2fa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    enabled BOOLEAN DEFAULT false,
    secret TEXT, -- TOTP secret (encrypted)
    backup_codes TEXT[], -- Encrypted backup codes
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies
ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;

-- Users can only manage their own 2FA
DROP POLICY IF EXISTS "Users manage own 2FA" ON public.user_2fa;
CREATE POLICY "Users manage own 2FA" ON public.user_2fa
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ============================================
-- 3. SESSION MANAGEMENT
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    token_hash TEXT NOT NULL, -- Hashed session token
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    last_activity TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked BOOLEAN DEFAULT false,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON public.user_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON public.user_sessions(expires_at);

-- RLS Policies
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Users can view their own sessions
DROP POLICY IF EXISTS "Users view own sessions" ON public.user_sessions;
CREATE POLICY "Users view own sessions" ON public.user_sessions
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Users can revoke their own sessions
DROP POLICY IF EXISTS "Users revoke own sessions" ON public.user_sessions;
CREATE POLICY "Users revoke own sessions" ON public.user_sessions
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ============================================
-- 4. DATA ACCESS PERMISSIONS (Granular)
-- ============================================
CREATE TABLE IF NOT EXISTS public.data_access_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    resource_type TEXT NOT NULL, -- 'player', 'injury', 'medical_data', 'gps_data', etc.
    resource_id UUID, -- NULL means all resources of this type
    permission_level TEXT NOT NULL, -- 'read', 'write', 'delete', 'export'
    granted_by UUID REFERENCES public.profiles(id),
    granted_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    notes TEXT,
    UNIQUE(profile_id, resource_type, resource_id, permission_level)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_data_access_profile ON public.data_access_permissions(profile_id);
CREATE INDEX IF NOT EXISTS idx_data_access_resource ON public.data_access_permissions(resource_type, resource_id);

-- RLS Policies
ALTER TABLE public.data_access_permissions ENABLE ROW LEVEL SECURITY;

-- Admins can manage all permissions
DROP POLICY IF EXISTS "Admins manage permissions" ON public.data_access_permissions;
CREATE POLICY "Admins manage permissions" ON public.data_access_permissions
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'director_medico')
        )
    );

-- Users can view their own permissions
DROP POLICY IF EXISTS "Users view own permissions" ON public.data_access_permissions;
CREATE POLICY "Users view own permissions" ON public.data_access_permissions
    FOR SELECT TO authenticated
    USING (profile_id = auth.uid());

-- ============================================
-- 5. GDPR COMPLIANCE - DATA EXPORT REQUESTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.data_export_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL, -- 'export', 'delete', 'anonymize'
    status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
    requested_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    export_url TEXT, -- Temporary signed URL for download
    expires_at TIMESTAMPTZ,
    notes TEXT
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_data_export_user ON public.data_export_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_data_export_status ON public.data_export_requests(status);

-- RLS Policies
ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;

-- Users can manage their own export requests
DROP POLICY IF EXISTS "Users manage own exports" ON public.data_export_requests;
CREATE POLICY "Users manage own exports" ON public.data_export_requests
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Admins can view all requests
DROP POLICY IF EXISTS "Admins view all exports" ON public.data_export_requests;
CREATE POLICY "Admins view all exports" ON public.data_export_requests
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'director_medico')
        )
    );

-- ============================================
-- 6. PASSWORD POLICY ENFORCEMENT
-- ============================================
CREATE TABLE IF NOT EXISTS public.password_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_password_history_user ON public.password_history(user_id);

-- RLS Policies
ALTER TABLE public.password_history ENABLE ROW LEVEL SECURITY;

-- Only system can manage password history
DROP POLICY IF EXISTS "System manages password history" ON public.password_history;
CREATE POLICY "System manages password history" ON public.password_history
    FOR ALL TO authenticated
    USING (false)
    WITH CHECK (false);

-- ============================================
-- 7. SECURITY SETTINGS PER ORGANIZATION
-- ============================================
CREATE TABLE IF NOT EXISTS public.security_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID, -- For multi-tenant future
    require_2fa BOOLEAN DEFAULT false,
    password_min_length INTEGER DEFAULT 12,
    password_require_uppercase BOOLEAN DEFAULT true,
    password_require_lowercase BOOLEAN DEFAULT true,
    password_require_numbers BOOLEAN DEFAULT true,
    password_require_special BOOLEAN DEFAULT true,
    password_expiry_days INTEGER DEFAULT 90,
    session_timeout_minutes INTEGER DEFAULT 480, -- 8 hours
    max_failed_login_attempts INTEGER DEFAULT 5,
    lockout_duration_minutes INTEGER DEFAULT 30,
    ip_whitelist TEXT[],
    allowed_email_domains TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default settings
INSERT INTO public.security_settings (organization_id) 
VALUES (NULL)
ON CONFLICT DO NOTHING;

-- RLS Policies
ALTER TABLE public.security_settings ENABLE ROW LEVEL SECURITY;

-- Admins can manage security settings
DROP POLICY IF EXISTS "Admins manage security settings" ON public.security_settings;
CREATE POLICY "Admins manage security settings" ON public.security_settings
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

-- Everyone can read security settings
DROP POLICY IF EXISTS "Everyone reads security settings" ON public.security_settings;
CREATE POLICY "Everyone reads security settings" ON public.security_settings
    FOR SELECT TO authenticated
    USING (true);

-- ============================================
-- 8. TRIGGERS FOR AUTOMATIC AUDIT LOGGING
-- ============================================

-- Function to log data changes
CREATE OR REPLACE FUNCTION log_data_change()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.audit_logs (
        user_id,
        profile_id,
        action,
        resource_type,
        resource_id,
        details
    ) VALUES (
        auth.uid(),
        auth.uid(),
        TG_OP,
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        jsonb_build_object(
            'old', to_jsonb(OLD),
            'new', to_jsonb(NEW)
        )
    );
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply audit triggers to sensitive tables
CREATE TRIGGER audit_players_changes
    AFTER INSERT OR UPDATE OR DELETE ON public.players
    FOR EACH ROW EXECUTE FUNCTION log_data_change();

CREATE TRIGGER audit_injuries_changes
    AFTER INSERT OR UPDATE OR DELETE ON public.injuries
    FOR EACH ROW EXECUTE FUNCTION log_data_change();

CREATE TRIGGER audit_medical_consultations_changes
    AFTER INSERT OR UPDATE OR DELETE ON public.medical_consultations
    FOR EACH ROW EXECUTE FUNCTION log_data_change();

-- ============================================
-- 9. FUNCTION TO CHECK 2FA STATUS
-- ============================================
CREATE OR REPLACE FUNCTION check_2fa_required()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (
        SELECT require_2fa 
        FROM public.security_settings 
        WHERE organization_id IS NULL 
        LIMIT 1
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 10. FUNCTION TO VALIDATE PASSWORD STRENGTH
-- ============================================
CREATE OR REPLACE FUNCTION validate_password_strength(password TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    settings RECORD;
BEGIN
    SELECT * INTO settings FROM public.security_settings WHERE organization_id IS NULL LIMIT 1;
    
    -- Check minimum length
    IF LENGTH(password) < settings.password_min_length THEN
        RETURN false;
    END IF;
    
    -- Check uppercase
    IF settings.password_require_uppercase AND password !~ '[A-Z]' THEN
        RETURN false;
    END IF;
    
    -- Check lowercase
    IF settings.password_require_lowercase AND password !~ '[a-z]' THEN
        RETURN false;
    END IF;
    
    -- Check numbers
    IF settings.password_require_numbers AND password !~ '[0-9]' THEN
        RETURN false;
    END IF;
    
    -- Check special characters
    IF settings.password_require_special AND password !~ '[^a-zA-Z0-9]' THEN
        RETURN false;
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================
COMMENT ON TABLE public.audit_logs IS 'Comprehensive audit trail for all system actions';
COMMENT ON TABLE public.user_2fa IS 'Two-factor authentication settings per user';
COMMENT ON TABLE public.user_sessions IS 'Active user sessions for security monitoring';
COMMENT ON TABLE public.data_access_permissions IS 'Granular permissions for data access control';
COMMENT ON TABLE public.data_export_requests IS 'GDPR compliance - user data export/delete requests';
COMMENT ON TABLE public.security_settings IS 'Organization-wide security policies';
