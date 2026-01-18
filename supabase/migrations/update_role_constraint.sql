
-- Update profiles role check constraint to include 'medico' and 'readaptador'
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE profiles
ADD CONSTRAINT profiles_role_check 
CHECK (role IN ('admin', 'medico', 'fisio', 'readaptador', 'jugador'));
