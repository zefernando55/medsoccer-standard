-- Add medical questionnaire field to players
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS medical_questionnaire_url TEXT;
