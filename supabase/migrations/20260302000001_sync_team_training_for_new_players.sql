
-- =====================================================
-- SYNC TEAM TRAINING TO NEW PLAYERS
-- =====================================================
-- This migration ensures that when a new player is created,
-- they automatically receive all scheduled team training
-- events since their creation date.
-- =====================================================

CREATE OR REPLACE FUNCTION public.sync_team_training_to_new_player()
RETURNS TRIGGER AS $$
BEGIN
    -- Only for new insertions
    -- Find all active team training events for the same organization
    -- that occur on or after the player creation date
    INSERT INTO public.calendar_events (
        event_type,
        title,
        description,
        event_date,
        event_time,
        duration,
        location,
        player_id,
        parent_event_id,
        is_team_event,
        organization_id,
        created_by
    )
    SELECT 
        ce.event_type,
        ce.title,
        ce.description,
        ce.event_date,
        ce.event_time,
        ce.duration,
        ce.location,
        NEW.id,
        ce.id,
        FALSE,
        ce.organization_id,
        ce.created_by
    FROM public.calendar_events ce
    WHERE ce.is_team_event = TRUE 
    AND ce.parent_event_id IS NULL
    AND ce.organization_id = NEW.organization_id
    AND ce.event_date >= NEW.created_at::DATE
    AND ce.deleted_at IS NULL
    -- Check if it doesn't already exist (just in case)
    AND NOT EXISTS (
        SELECT 1 FROM public.calendar_events child 
        WHERE child.parent_event_id = ce.id 
        AND child.player_id = NEW.id
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on players table
DROP TRIGGER IF EXISTS trigger_sync_team_training_on_player_create ON public.players;
CREATE TRIGGER trigger_sync_team_training_on_player_create
AFTER INSERT ON public.players
FOR EACH ROW
EXECUTE FUNCTION public.sync_team_training_to_new_player();

-- COMMENT: Backfill for already created players that might need today's sessions
-- You can run this once:
-- INSERT INTO calendar_events (event_type, title, description, event_date, event_time, duration, location, player_id, parent_event_id, is_team_event, organization_id, created_by)
-- SELECT ce.event_type, ce.title, ce.description, ce.event_date, ce.event_time, ce.duration, ce.location, p.id, ce.id, FALSE, ce.organization_id, ce.created_by
-- FROM calendar_events ce CROSS JOIN players p
-- WHERE ce.is_team_event = TRUE AND ce.parent_event_id IS NULL AND ce.organization_id = p.organization_id AND ce.event_date >= p.created_at::DATE AND ce.deleted_at IS NULL
-- AND NOT EXISTS (SELECT 1 FROM calendar_events child WHERE child.parent_event_id = ce.id AND child.player_id = p.id);
