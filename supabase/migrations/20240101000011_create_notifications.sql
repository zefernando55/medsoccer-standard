-- =====================================================
-- SISTEMA DE NOTIFICACIONES / AVISOS
-- =====================================================

-- 1. Tabla de notificaciones/avisos
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Remitente (staff) y destinatario (jugador o staff)
    sender_id UUID REFERENCES profiles(id),
    recipient_id UUID NOT NULL REFERENCES profiles(id),
    
    -- Tipo de notificación
    type TEXT NOT NULL DEFAULT 'message',
    -- Tipos: rpe_reminder, wellness_reminder, message, session_update, treatment_scheduled, alert
    
    -- Contenido
    title TEXT NOT NULL,
    message TEXT,
    
    -- Acción asociada (deep link en la app)
    action_type TEXT, -- 'rpe', 'wellness', 'calendar', 'event', etc.
    action_id TEXT,   -- ID del recurso si aplica
    
    -- Estado
    read_at TIMESTAMP WITH TIME ZONE,
    responded_at TIMESTAMP WITH TIME ZONE,
    response TEXT,
    
    -- Metadatos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_sender ON notifications(sender_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(recipient_id) WHERE read_at IS NULL AND deleted_at IS NULL;

-- 2. Tabla de tokens push (para Expo Push Notifications)
CREATE TABLE IF NOT EXISTS push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    device_type TEXT DEFAULT 'unknown', -- 'ios', 'android', 'unknown'
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, token)
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id) WHERE active = true;

-- 3. RLS Policies
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

-- Política: usuarios pueden ver sus notificaciones (como remitente o destinatario)
DROP POLICY IF EXISTS "notifications_select" ON notifications;
CREATE POLICY "notifications_select" ON notifications
FOR SELECT USING (
    auth.uid() = recipient_id OR 
    auth.uid() = sender_id
);

-- Política: staff puede crear notificaciones
DROP POLICY IF EXISTS "notifications_insert" ON notifications;
CREATE POLICY "notifications_insert" ON notifications
FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND role IN ('admin', 'fisio', 'medico', 'readaptador')
    )
    OR auth.uid() = sender_id
);

-- Política: usuarios pueden actualizar sus notificaciones (marcar como leído, responder)
DROP POLICY IF EXISTS "notifications_update" ON notifications;
CREATE POLICY "notifications_update" ON notifications
FOR UPDATE USING (
    auth.uid() = recipient_id
);

-- Políticas para push_tokens
DROP POLICY IF EXISTS "push_tokens_select" ON push_tokens;
CREATE POLICY "push_tokens_select" ON push_tokens
FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_tokens_insert" ON push_tokens;
CREATE POLICY "push_tokens_insert" ON push_tokens
FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_tokens_update" ON push_tokens;
CREATE POLICY "push_tokens_update" ON push_tokens
FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "push_tokens_delete" ON push_tokens;
CREATE POLICY "push_tokens_delete" ON push_tokens
FOR DELETE USING (auth.uid() = user_id);

-- 4. Función para contar notificaciones no leídas
CREATE OR REPLACE FUNCTION get_unread_notifications_count(p_user_id UUID)
RETURNS INTEGER AS $$
BEGIN
    RETURN (
        SELECT COUNT(*)::INTEGER 
        FROM notifications 
        WHERE recipient_id = p_user_id 
        AND read_at IS NULL 
        AND deleted_at IS NULL
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Trigger para actualizar updated_at en push_tokens
CREATE OR REPLACE FUNCTION update_push_token_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_push_tokens_updated ON push_tokens;
CREATE TRIGGER tr_push_tokens_updated
    BEFORE UPDATE ON push_tokens
    FOR EACH ROW EXECUTE FUNCTION update_push_token_timestamp();
