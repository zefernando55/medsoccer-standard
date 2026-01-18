import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing environment variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function repair() {
    console.log('Starting database repair...');

    const sql = `
    -- 1. Redefine constraint to be more flexible
    ALTER TABLE calendar_events DROP CONSTRAINT IF EXISTS calendar_events_created_by_fkey;
    ALTER TABLE calendar_events ADD CONSTRAINT calendar_events_created_by_fkey 
    FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

    -- 2. Update session trigger with better error handling for created_by
    CREATE OR REPLACE FUNCTION sync_session_to_calendar()
    RETURNS TRIGGER AS $$
    DECLARE
        v_created_by UUID;
    BEGIN
        IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

        -- Safe check for auth.uid() existence in profiles
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();

        IF (TG_OP = 'INSERT') THEN
            INSERT INTO calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, session_id, staff_id, created_by
            ) VALUES (
                CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
                NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id, 
                v_created_by
            ) RETURNING id INTO NEW.event_id;
            
            UPDATE sessions SET event_id = NEW.event_id WHERE id = NEW.id;

        ELSIF (TG_OP = 'UPDATE') THEN
            UPDATE calendar_events SET
                event_type = CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                title = COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                description = NEW.observations, event_date = NEW.session_date::DATE,
                event_time = COALESCE(NEW.session_time::TIME, '10:00:00'),
                duration = NEW.duration_minutes, player_id = NEW.player_id, staff_id = NEW.staff_id
            WHERE session_id = NEW.id;
            
            IF NOT FOUND THEN
                 INSERT INTO calendar_events (
                    event_type, title, description, event_date, event_time, 
                    duration, player_id, session_id, staff_id, created_by
                ) VALUES (
                    CASE WHEN NEW.session_type = 'readaptation' THEN 'readaptation' ELSE 'prevention' END,
                    COALESCE(NEW.objective, 'Sesión de Entrenamiento'),
                    NEW.observations, NEW.session_date::DATE, COALESCE(NEW.session_time::TIME, '10:00:00'),
                    NEW.duration_minutes, NEW.player_id, NEW.id, NEW.staff_id,
                    v_created_by
                );
            END IF;
        ELSIF (TG_OP = 'DELETE') THEN
            DELETE FROM calendar_events WHERE session_id = OLD.id;
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    -- 3. Update treatment trigger with better error handling for created_by
    CREATE OR REPLACE FUNCTION sync_treatment_to_calendar()
    RETURNS TRIGGER AS $$
    DECLARE
        v_created_by UUID;
    BEGIN
        IF (pg_trigger_depth() > 1) THEN RETURN NEW; END IF;

        -- Safe check for auth.uid() existence in profiles
        SELECT id INTO v_created_by FROM profiles WHERE id = auth.uid();

        IF (TG_OP = 'INSERT') THEN
            INSERT INTO calendar_events (
                event_type, title, description, event_date, event_time, 
                duration, player_id, treatment_id, staff_id, created_by
            ) VALUES (
                'physiotherapy',
                NEW.technique || ' - ' || NEW.body_zone,
                NEW.notes, NEW.treatment_date, NEW.treatment_time,
                NEW.duration, NEW.player_id, NEW.id, NEW.fisio_id,
                v_created_by
            ) RETURNING id INTO NEW.event_id;
            
            UPDATE treatments SET event_id = NEW.event_id WHERE id = NEW.id;

        ELSIF (TG_OP = 'UPDATE') THEN
            UPDATE calendar_events SET
                event_type = 'physiotherapy',
                title = NEW.technique || ' - ' || NEW.body_zone,
                description = NEW.notes, event_date = NEW.treatment_date,
                event_time = NEW.treatment_time, duration = NEW.duration,
                player_id = NEW.player_id, staff_id = NEW.fisio_id
            WHERE treatment_id = NEW.id;
            
            IF NOT FOUND THEN
                 INSERT INTO calendar_events (
                    event_type, title, description, event_date, event_time, 
                    duration, player_id, treatment_id, staff_id, created_by
                ) VALUES (
                    'physiotherapy',
                    NEW.technique || ' - ' || NEW.body_zone,
                    NEW.notes, NEW.treatment_date, NEW.treatment_time,
                    NEW.duration, NEW.player_id, NEW.id, NEW.fisio_id,
                    v_created_by
                );
            END IF;
        ELSIF (TG_OP = 'DELETE') THEN
            DELETE FROM calendar_events WHERE treatment_id = OLD.id;
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `;

    // We can't use supabase-js to run raw SQL unless we have a specific function
    // But wait, Supabase doesn't expose a raw 'query' method via supabase-js for security.
    // I should use the REST API manually OR create a temporary Postgres connection if I could.
    // Actually, I can use the 'rpc' method if I create a wrapper function first.

    // Alternative: Use 'curl' with the service role key to hit the SQL API if available.
    // But wait, the SQL API is not a standard REST endpoint.

    // LET'S TRY TO USE THE Supabase CLI correctly.
    // I saw earlier that 'npx supabase db execute' didn't work. 
    // Maybe it's 'npx supabase db push' with a new migration file?

    console.log('Script currently relies on manual execution. I will provide the SQL to the agent to run via CLI if possible.');
}

repair();
