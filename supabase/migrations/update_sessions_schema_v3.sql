-- Add facility and material columns
ALTER TABLE public.sessions 
ADD COLUMN IF NOT EXISTS facility TEXT, -- Instalación
ADD COLUMN IF NOT EXISTS material TEXT; -- Material
