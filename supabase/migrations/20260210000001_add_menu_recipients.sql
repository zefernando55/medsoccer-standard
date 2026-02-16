ALTER TABLE public.weekly_menus ADD COLUMN IF NOT EXISTS recipients JSONB;

-- Comment on column
COMMENT ON COLUMN public.weekly_menus.recipients IS 'List of player user_ids or null for all';
