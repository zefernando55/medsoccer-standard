-- Remove the CHECK constraint on exercises type to allow new hierarchy values
ALTER TABLE public.exercises DROP CONSTRAINT IF EXISTS exercises_type_check;

-- Optionally add a new check constraint if we wanted to be strict, but for flexibility we will leave it open or just rely on frontend validation.
-- For now, just dropping it is enough to unblock the user.
