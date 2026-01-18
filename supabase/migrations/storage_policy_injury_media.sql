-- Create the storage bucket 'injury-media' if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('injury-media', 'injury-media', true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS (standard for Supabase Storage)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 1. Allow Public Read Access
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'injury-media' );

-- 2. Allow Authenticated Uploads
CREATE POLICY "Authenticated Uploads"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'injury-media' );

-- 3. Allow Authenticated Updates
CREATE POLICY "Authenticated Updates"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'injury-media' );

-- 4. Allow Authenticated Deletes
CREATE POLICY "Authenticated Deletes"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'injury-media' );
