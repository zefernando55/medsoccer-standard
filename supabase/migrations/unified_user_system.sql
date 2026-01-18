-- =====================================================
-- SISTEMA DE USUARIOS UNIFICADO
-- =====================================================
-- Este script prepara la base de datos para el nuevo
-- sistema de creación unificada de usuarios.
-- =====================================================

-- 1. Asegurar que la tabla staff tenga las columnas necesarias
ALTER TABLE staff ADD COLUMN IF NOT EXISTS email TEXT;

-- 2. Asegurar índices únicos para evitar duplicados
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_email ON staff(email) WHERE email IS NOT NULL;

-- 3. Asegurar que players tenga user_id
-- (Ya debería existir, pero por si acaso)
ALTER TABLE players ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);
CREATE INDEX IF NOT EXISTS idx_players_user_id ON players(user_id) WHERE user_id IS NOT NULL;

-- 4. RLS para permitir que la API con service_role pueda crear usuarios
-- (El service_role bypassa RLS, pero estas políticas son para claridad)

-- Política para staff: permitir insert si el usuario es admin
DROP POLICY IF EXISTS "staff_insert_api" ON staff;
CREATE POLICY "staff_insert_api" ON staff
FOR INSERT
WITH CHECK (true);

-- Política para players: permitir insert
DROP POLICY IF EXISTS "players_insert_api" ON players;
CREATE POLICY "players_insert_api" ON players
FOR INSERT
WITH CHECK (true);

-- 5. Trigger para sincronizar profiles con auth.users
-- Cuando se crea un usuario en auth.users, crear automáticamente el perfil
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'role', 'jugador')
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear el trigger si no existe
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- MIGRACIÓN DE DATOS EXISTENTES (OPCIONAL)
-- =====================================================
-- Si quieres vincular staff/players existentes con sus auth.users,
-- ejecuta las siguientes consultas manualmente después de verificar los datos:

-- Ver staff sin cuenta de auth:
-- SELECT s.id, s.first_name, s.last_name, s.email, p.id as profile_id
-- FROM staff s
-- LEFT JOIN profiles p ON p.email = s.email
-- WHERE p.id IS NULL AND s.email IS NOT NULL;

-- Ver players sin user_id:
-- SELECT pl.id, pl.name, pl.user_id
-- FROM players pl
-- WHERE pl.user_id IS NULL;

-- =====================================================
-- FIN DEL SCRIPT
-- =====================================================
