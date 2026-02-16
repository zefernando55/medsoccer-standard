-- =====================================================
-- STORAGE SECURITY REPAIR: UNBLOCK PHOTO UPLOADS
-- =====================================================

-- 1. Ensure all buckets exist
INSERT INTO storage.buckets (id, name, public)
VALUES 
    ('images', 'images', true),
    ('injury-media', 'injury-media', true),
    ('documents', 'documents', false),
    ('exercise-videos', 'exercise-videos', true)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- 3. DROP ALL EXISTING POLICIES to avoid conflicts and start clean
-- We do this for objects
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN (SELECT policyname FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
    END LOOP;
END $$;

-- 4. CREATE UNIVERSAL STORAGE POLICIES

-- SELECT: Everyone can view public buckets, authenticated can see everything
CREATE POLICY "Public Read Access"
ON storage.objects FOR SELECT
TO public
USING ( bucket_id IN ('images', 'injury-media', 'exercise-videos') );

CREATE POLICY "Authenticated Read All"
ON storage.objects FOR SELECT
TO authenticated
USING ( true );

-- INSERT: Authenticated users can upload to basic buckets
CREATE POLICY "Authenticated Insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id IN ('images', 'injury-media', 'exercise-videos', 'documents') );

-- UPDATE/DELETE: Users can manage their own or be superadmin
CREATE POLICY "Authorized Manage"
ON storage.objects FOR ALL
TO authenticated
USING (
    auth.uid() = owner
    OR (SELECT public.am_i_superadmin())
)
WITH CHECK (
    auth.uid() = owner
    OR (SELECT public.am_i_superadmin())
);

-- 5. SPECIAL BYPASS for the iCloud User email (Backup)
CREATE POLICY "Email Global Storage Bypass"
ON storage.objects FOR ALL
TO authenticated
USING (
    auth.jwt() ->> 'email' IN ('zefernando55@icloud.com', 'zefernando55@gmail.com')
)
WITH CHECK (
    auth.jwt() ->> 'email' IN ('zefernando55@icloud.com', 'zefernando55@gmail.com')
);
