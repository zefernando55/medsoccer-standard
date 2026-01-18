create table if not exists public.staff (
    id uuid primary key default uuid_generate_v4(),
    first_name text not null,
    last_name text not null,
    role text, -- Fisioterapeuta, Readaptador, Entrenador, Médico, Nutricionista
    email text,
    phone text,
    photo_url text,
    active boolean default true,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

alter table public.staff enable row level security;

-- Policies for authenticated users
create policy "Enable read access for authenticated users" on public.staff 
    for select using (auth.role() = 'authenticated');

create policy "Enable insert access for authenticated users" on public.staff 
    for insert with check (auth.role() = 'authenticated');

create policy "Enable update access for authenticated users" on public.staff 
    for update using (auth.role() = 'authenticated');

create policy "Enable delete access for authenticated users" on public.staff 
    for delete using (auth.role() = 'authenticated');
