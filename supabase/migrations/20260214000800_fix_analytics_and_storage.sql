-- ====================================================================
-- FIX ANALYTICS UNIQUE CONSTRAINT & DOCUMENTS BUCKET
-- ====================================================================

-- 1. Corregir restricción de medical_analytic_records para permitir 
-- múltiples tipos de analítica (sangre y CPK) el mismo día.
ALTER TABLE public.medical_analytic_records 
DROP CONSTRAINT IF EXISTS medical_analytic_records_player_id_test_date_key;

-- Añadir la nueva restricción que incluye la categoría
-- Primero nos aseguramos de que no haya nulos en category para los registros existentes
UPDATE public.medical_analytic_records SET category = 'blood' WHERE category IS NULL;

-- Aplicar la nueva restricción única
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medical_analytic_records_player_date_category_key') THEN
        ALTER TABLE public.medical_analytic_records 
        ADD CONSTRAINT medical_analytic_records_player_date_category_key 
        UNIQUE (player_id, test_date, category);
    END IF;
END $$;

-- 2. Asegurar existencia del bucket 'documents' y sus políticas
-- Usamos un bloque anónimo para mayor seguridad
DO $$
BEGIN
    -- Insertar bucket si no existe, o forzar que sea público si ya existía
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('documents', 'documents', true)
    ON CONFLICT (id) DO UPDATE SET public = true;
END $$;

-- 3. Políticas de Storage para el bucket 'documents'
-- SELECT público
DROP POLICY IF EXISTS "Public Access Documents" ON storage.objects;
CREATE POLICY "Public Access Documents"
ON storage.objects FOR SELECT
USING ( bucket_id = 'documents' );

-- INSERT, UPDATE, DELETE para usuarios autenticados
DROP POLICY IF EXISTS "Authenticated users can manage documents" ON storage.objects;
CREATE POLICY "Authenticated users can manage documents"
ON storage.objects FOR ALL
TO authenticated
USING ( bucket_id = 'documents' )
WITH CHECK ( bucket_id = 'documents' );

NOTIFY pgrst, 'reload schema';
