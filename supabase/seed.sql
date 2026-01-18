-- Seed Data for Medical Soccer PWA
-- IMPORTANTE: Ejecuta este script DESPUÉS de crear los usuarios en Authentication

-- ========================================
-- INSTRUCCIONES IMPORTANTES
-- ========================================
-- 1. Primero ejecuta schema.sql
-- 2. Luego crea los usuarios en Authentication Dashboard
-- 3. Finalmente ejecuta este script seed.sql
--
-- ANTES DE EJECUTAR ESTE SCRIPT:
-- En Supabase Dashboard → Authentication → Users
-- Copia el UUID del usuario fisio@club.com que creaste
-- Y reemplaza 'TU-FISIO-ID-AQUI' en líneas 53, 54, 55, 56, 57, 60, 61, 62, 63, 64, 80, 88, 96
-- con el ID real (ejemplo: abc12345-6789-0123-4567-89abcdef0123)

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
-- TREATMENTS (Fisioterapia)
-- ========================================
INSERT INTO treatments (player_id, injury_id, fisio_id, technique, body_zone, treatment_date, treatment_time, duration, intensity, notes) VALUES
-- Miguel Ángel (isquiotibiales)
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Masaje deportivo', 'Isquiotibiales', '2025-12-22', '10:00', 30, 'media', 'Reducción de tensión muscular'),
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Electroterapia TENS', 'Isquiotibiales', '2025-12-24', '11:00', 25, 'baja', 'Control del dolor'),
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Ultrasonido terapéutico', 'Isquiotibiales', '2025-12-26', '10:30', 20, 'media', 'Cicatrización fibras musculares'),
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Masaje transverso profundo', 'Isquiotibiales', '2025-12-28', '10:00', 30, 'alta', 'Reorientación fibras'),
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Estiramientos asistidos', 'Isquiotibiales', '2025-12-30', '11:00', 25, 'baja', 'Recuperación elasticidad'),

-- Pablo (tobillo)
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Crioterapia', 'Tobillo', '2025-12-16', '09:00', 20, 'media', 'Reducción inflamación aguda'),
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Drenaje linfático manual', 'Tobillo', '2025-12-18', '10:00', 30, 'baja', 'Eliminación edema'),
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Movilizaciones pasivas', 'Tobillo', '2025-12-20', '11:00', 25, 'baja', 'Mantener rango articular'),
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Electroterapia EMS', 'Tobillo', '2025-12-23', '09:30', 30, 'media', 'Estimulación muscular peroneos'),
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Vendaje funcional', 'Tobillo', '2025-12-27', '10:00', 15, 'baja', 'Estabilización articular');

-- ========================================
-- EXERCISE VIDEOS
-- ========================================
INSERT INTO exercise_videos (id, name, description, category) VALUES
('v1111111-1111-1111-1111-111111111111', 'Movilidad de tobillo', 'Círculos y flexo-extensión de tobillo', 'Movilidad'),
('v2222222-2222-2222-2222-222222222222', 'Sentadilla unipodal', 'Fortalecimiento excéntrico de cuádriceps', 'Fuerza'),
('v3333333-3333-3333-3333-333333333333', 'Nordic curl', 'Excéntrico de isquiotibiales', 'Fuerza'),
('v4444444-4444-4444-4444-444444444444', 'Propiocepción en bosu', 'Equilibrio y estabilización de tobillo', 'Equilibrio'),
('v5555555-5555-5555-5555-555555555555', 'Carrera progresiva', 'Trote suave 60-70% FCMax', 'Cardio');

-- ========================================
-- REHAB SESSIONS (Readaptación)
-- ========================================
INSERT INTO rehab_sessions (player_id, injury_id, assigned_by, session_date, microcycle, exercises, completed) VALUES
-- Miguel Ángel - Fase 2 (vuelta a la carrera)
('a2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', '2025-12-29', 'Fase 2: Fortalecimiento', 
'[
  {"name": "Nordic curl", "sets": 3, "reps": 8, "rest": "90s", "video_id": "v3333333-3333-3333-3333-333333333333"},
  {"name": "Puente de glúteos unipodal", "sets": 3, "reps": 12, "rest": "60s"},
  {"name": "Carrera progresiva en cinta", "sets": 1, "reps": "15min", "rest": "0"}
]', true),

-- Pablo - Fase 1 (movilidad inicial)
('a5555555-5555-5555-5555-555555555555', 'b2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', '2025-12-28', 'Fase 1: Movilidad', 
'[
  {"name": "Movilidad de tobillo", "sets": 3, "reps": 15, "rest": "30s", "video_id": "v1111111-1111-1111-1111-111111111111"},
  {"name": "Escritura con el pie", "sets": 2, "reps": "2min", "rest": "60s"},
  {"name": "Propiocepción en bosu", "sets": 3, "reps": "60s", "rest": "60s", "video_id": "v4444444-4444-4444-4444-444444444444"}
]', false),

-- Carlos - Prevención rodilla
('a1111111-1111-1111-1111-111111111111', 'b4444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000001', '2025-12-30', 'Mantenimiento', 
'[
  {"name": "Sentadilla unipodal", "sets": 3, "reps": 10, "rest": "90s", "video_id": "v2222222-2222-2222-2222-222222222222"},
  {"name": "Step down excéntrico", "sets": 3, "reps": 12, "rest": "60s"},
  {"name": "Plancha frontal", "sets": 3, "reps": "45s", "rest": "60s"}
]', true);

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
