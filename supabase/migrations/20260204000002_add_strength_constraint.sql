
-- 1. Eliminar duplicados para evitar error al crear la restricción
DELETE FROM performance_test_results
WHERE id IN (
    SELECT id
    FROM (
        SELECT id,
               ROW_NUMBER() OVER (
                   PARTITION BY player_id, assessment_date, test_type_name 
                   ORDER BY created_at DESC
               ) as row_num
        FROM performance_test_results
    ) t
    WHERE t.row_num > 1
);

-- 2. Añadir restricción única para permitir upserts en el futuro
ALTER TABLE performance_test_results 
DROP CONSTRAINT IF EXISTS performance_test_results_player_date_type_key;

ALTER TABLE performance_test_results 
ADD CONSTRAINT performance_test_results_player_date_type_key 
UNIQUE (player_id, assessment_date, test_type_name);
