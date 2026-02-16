-- Enable moddatetime extension
create extension if not exists moddatetime schema extensions;

-- Create external_load table for GPS metrics
create table if not exists public.external_load (
    id uuid primary key default gen_random_uuid(),
    player_id uuid references public.players(id) on delete cascade not null,
    date date not null,
    session_type text check (session_type in ('match', 'training', 'readaptation')) default 'training',
    
    -- Core Metrics based on Consensus
    total_distance numeric,      -- Meters
    hsr_distance numeric,        -- Meters > 19.8 km/h
    sprint_distance numeric,     -- Meters > 25.2 km/h
    accelerations integer,       -- Count > 3 m/s2
    decelerations integer,       -- Count < -3 m/s2
    max_speed numeric,           -- km/h
    player_load numeric,         -- arbitrary units
    
    -- Optional linking
    session_id uuid references public.sessions(id) on delete set null,
    
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now(),

    -- Constraints to prevent duplicates for same player/day/type
    unique(player_id, date, session_type)
);

-- Enable RLS
alter table public.external_load enable row level security;

-- Policies
create policy "Enable read access for authenticated users" on public.external_load
    for select using (auth.role() = 'authenticated');

create policy "Enable insert access for authenticated users" on public.external_load
    for insert with check (auth.role() = 'authenticated');

create policy "Enable update access for authenticated users" on public.external_load
    for update using (auth.role() = 'authenticated');

create policy "Enable delete access for authenticated users" on public.external_load
    for delete using (auth.role() = 'authenticated');

-- Trigger to update updated_at
drop trigger if exists handle_updated_at on public.external_load;
create trigger handle_updated_at before update on public.external_load
    for each row execute procedure extensions.moddatetime (updated_at);
