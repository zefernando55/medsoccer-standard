-- SCRIPT DE LIMPIEZA DE SESIONES DUPLICADAS EN external_load
-- Este script identifica y elimina sesiones que tienen el mismo jugador y día con distancias muy similares

WITH duplicates AS (
    SELECT 
        id,
        player_id,
        date,
        total_distance,
        created_at,
        ROW_NUMBER() OVER (
            PARTITION BY player_id, date 
            ORDER BY 
                (CASE WHEN accelerations > 0 THEN 0 ELSE 1 END), -- Priorizar las que tienen datos de aceleración
                total_distance DESC, -- Priorizar la que tenga más metros (suele ser la correcta si hubo un corte)
                created_at DESC -- Luego la más reciente
        ) as rn
    FROM public.external_load
    WHERE (
        SELECT COUNT(*) 
        FROM public.external_load e2 
        WHERE e2.player_id = public.external_load.player_id 
          AND e2.date = public.external_load.date
          AND ABS(e2.total_distance - public.external_load.total_distance) < 5 -- Umbral de duplicidad: 5 metros
    ) > 1
)
-- Eliminar duplicados detectados (todos menos el primero del ranking)
DELETE FROM public.external_load
WHERE id IN (
    SELECT id FROM duplicates WHERE rn > 1
);

-- NOTA: Si después de ejecutar esto sigues viendo valores altos, puede que las sesiones
-- no sean exactamente iguales en distancia. Puedes aumentar el umbral de 5 a algo mayor (ej. 100)
-- si sospechas que hay duplicados con mayor diferencia.
