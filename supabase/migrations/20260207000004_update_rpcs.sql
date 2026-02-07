-- =====================================================
-- MULTI-TENANT ARCHITECTURE: Update RPCs
-- =====================================================
-- This migration updates RPC functions to support
-- organization_id for multi-tenant data isolation
-- =====================================================

-- 1. Update create_team_training_event to include organization_id
CREATE OR REPLACE FUNCTION public.create_team_training_event(
    p_title TEXT,
    p_description TEXT,
    p_event_date DATE,
    p_event_time TIME,
    p_duration INTEGER,
    p_location TEXT,
    p_created_by UUID,
    p_organization_id UUID
) RETURNS UUID AS $$
DECLARE
    v_parent_event_id UUID;
    v_player RECORD;
BEGIN
    -- Create parent event
    INSERT INTO public.calendar_events (
        event_type,
        title,
        description,
        event_date,
        event_time,
        duration,
        location,
        is_team_event,
        created_by,
        organization_id
    ) VALUES (
        'team_training',
        p_title,
        p_description,
        p_event_date,
        p_event_time,
        p_duration,
        p_location,
        TRUE,
        p_created_by,
        p_organization_id
    ) RETURNING id INTO v_parent_event_id;

    -- Create child events for players IN THE SAME ORGANIZATION
    FOR v_player IN 
        SELECT p.id 
        FROM public.players p
        WHERE p.deleted_at IS NULL
        AND p.organization_id = p_organization_id
    LOOP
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
            created_by,
            organization_id
        ) VALUES (
            'team_training',
            p_title,
            p_description,
            p_event_date,
            p_event_time,
            p_duration,
            p_location,
            v_player.id,
            v_parent_event_id,
            FALSE,
            p_created_by,
            p_organization_id
        );
    END LOOP;

    RETURN v_parent_event_id;
END;
$$ LANGUAGE plpgsql;
