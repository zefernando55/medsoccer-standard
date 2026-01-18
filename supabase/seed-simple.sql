-- Seed Data SIMPLIFICADO - Medical Soccer PWA
-- Esta versión NO requiere usuarios previos y es más fácil de ejecutar
-- Solo incluye: Jugadores, Lesiones y Wellness Logs
-- Los tratamientos y sesiones los crearás manualmente desde la app

-- ========================================
-- PLAYERS
-- ========================================
INSERT INTO players (id, name, number, position, status, date_of_birth, height, weight, medical_notes) VALUES
('a1111111-1111-1111-1111-111111111111', 'Carlos Rodríguez', 10, 'Centrocampista', 'disponible', '1995-03-15', 178, 72.5, 'Sin antecedentes relevantes'),
('a2222222-2222-2222-2222-222222222222', 'Miguel Ángel Torres', 7, 'Delantero', 'en_tratamiento', '1998-07-22', 182, 78.0, 'Lesión muscular isquiotibiales 2023'),
('a3333333-3333-3333-3333-333333333333', 'David López', 4, 'Defensa', 'disponible', '1996-11-08', 185, 80.5, 'Sin antecedentes'),
('a4444444-4444-4444-4444-444444444444', 'Javier Martín', 1, 'Portero', 'disponible', '1994-01-30', 190, 85.0, 'Operación hombro 2022'),
('a5555555-5555-5555-5555-555555555555', 'Pablo García', 11, 'Delantero', 'lesionado', '1999-05-12', 175, 70.0, 'Tendencia a lesiones de tobillo');

-- ========================================
-- INJURIES
-- ========================================
INSERT INTO injuries (id, player_id, injury_type, body_zone, severity, diagnosis, injury_date, expected_recovery_date, mechanism) VALUES
('b1111111-1111-1111-1111-111111111111', 'a2222222-2222-2222-2222-222222222222', 'Muscular', 'Isquiotibiales', 'moderada', 'Rotura fibrilar grado II en bíceps femoral', '2025-12-20', '2026-01-20', 'Aceleración brusca durante carrera'),
('b2222222-2222-2222-2222-222222222222', 'a5555555-5555-5555-5555-555555555555', 'Ligamentosa', 'Tobillo', 'grave', 'Esguince grado III ligamento lateral externo', '2025-12-15', '2026-02-15', 'Pisada en mala posición tras salto'),
('b3333333-3333-3333-3333-333333333333', 'a2222222-2222-2222-2222-222222222222', 'Muscular', 'Gemelo', 'leve', 'Sobrecarga muscular en gastrocnemio', '2025-11-10', '2025-11-25', 'Fatiga acumulada'),
('b4444444-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'Articular', 'Rodilla', 'leve', 'Condromalacia rotuliana leve', '2025-10-05', '2025-10-25', 'Sobrecarga en saltos repetitivos');


-- ========================================
-- WELLNESS LOGS
-- ========================================
INSERT INTO wellness_logs (player_id, log_date, sleep_quality, stress_level, fatigue_level, pain_level) VALUES
-- Miguel Ángel (en tratamiento - con dolor)
('a2222222-2222-2222-2222-222222222222', '2025-12-28', 3, 3, 4, 3),
('a2222222-2222-2222-2222-222222222222', '2025-12-29', 4, 2, 3, 2),
('a2222222-2222-2222-2222-222222222222', '2025-12-30', 4, 2, 2, 1),

-- Pablo (lesionado - dolor moderado)
('a5555555-5555-5555-5555-555555555555', '2025-12-27', 2, 4, 5, 4),
('a5555555-5555-5555-5555-555555555555', '2025-12-28', 3, 3, 4, 3),
('a5555555-5555-5555-5555-555555555555', '2025-12-29', 3, 3, 4, 3),

-- Carlos (disponible - óptimo)
('a1111111-1111-1111-1111-111111111111', '2025-12-28', 5, 1, 1, 1),
('a1111111-1111-1111-1111-111111111111', '2025-12-29', 4, 2, 2, 1),
('a1111111-1111-1111-1111-111111111111', '2025-12-30', 5, 1, 1, 1),

-- David (disponible)
('a3333333-3333-3333-3333-333333333333', '2025-12-28', 4, 2, 2, 1),
('a3333333-3333-3333-3333-333333333333', '2025-12-29', 4, 2, 3, 1),
('a3333333-3333-3333-3333-333333333333', '2025-12-30', 3, 3, 3, 2),

-- Javier (disponible)
('a4444444-4444-4444-4444-444444444444', '2025-12-28', 4, 2, 2, 1),
('a4444444-4444-4444-4444-444444444444', '2025-12-29', 5, 1, 2, 1),
('a4444444-4444-4444-4444-444444444444', '2025-12-30', 4, 2, 2, 1);

-- ========================================
-- ¡LISTO!
-- ========================================
-- Ahora tienes:
-- ✅ 5 jugadores (con diferentes estados)
-- ✅ 4 lesiones históricas
-- ✅ 15 registros de wellness

-- Los tratamientos, sesiones y videos de ejercicios
-- los crearás desde la aplicación una vez que hagas login

