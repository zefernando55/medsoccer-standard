-- Remove duplicate hydration logs
-- Keep only the most recent entry per player per date

-- First, identify duplicates
WITH duplicates AS (
    SELECT 
        id,
        player_id,
        date,
        created_at,
        ROW_NUMBER() OVER (
            PARTITION BY player_id, date 
            ORDER BY 
                CASE WHEN sosm IS NOT NULL THEN 0 ELSE 1 END, -- Prefer entries with sosm
                created_at DESC -- Then most recent
        ) as rn
    FROM public.hydration_logs
)
-- Delete all but the first (best) entry for each player+date
DELETE FROM public.hydration_logs
WHERE id IN (
    SELECT id FROM duplicates WHERE rn > 1
);

-- Verify: Show count of remaining logs per player per date
SELECT 
    player_id,
    date,
    COUNT(*) as count,
    STRING_AGG(id::text, ', ') as log_ids
FROM public.hydration_logs
GROUP BY player_id, date
HAVING COUNT(*) > 1
ORDER BY date DESC;

-- If the above returns rows, there are still duplicates
-- If it returns empty, all duplicates have been removed
