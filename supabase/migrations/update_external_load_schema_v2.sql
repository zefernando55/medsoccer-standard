-- Add new columns for extended GPS metrics
alter table public.external_load
    add column if not exists total_distance_min numeric,
    add column if not exists hsr_21_24 numeric,
    add column if not exists hsr_24_28 numeric,
    add column if not exists hsr_plus_28 numeric,
    add column if not exists hsr_total numeric, -- Sum of HSR (SAI)
    add column if not exists hsr_efforts integer,
    add column if not exists hmld numeric,
    add column if not exists explosive_efforts integer,
    add column if not exists hr_max integer,
    add column if not exists hr_max_percent numeric,
    add column if not exists red_zone numeric,
    add column if not exists running_imbalance numeric;
