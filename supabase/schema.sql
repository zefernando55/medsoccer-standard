-- Medical Soccer PWA - Database Schema
-- PostgreSQL Database for Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ========================================
-- TABLES
-- ========================================

-- Profiles (extends auth.users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'fisio', 'jugador')),
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Players
CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  number INTEGER,
  position TEXT CHECK (position IN ('Portero', 'Defensa', 'Centrocampista', 'Delantero')),
  photo_url TEXT,
  date_of_birth DATE,
  height INTEGER, -- cm
  weight DECIMAL(5,2), -- kg
  status TEXT DEFAULT 'disponible' CHECK (status IN ('disponible', 'en_tratamiento', 'lesionado')),
  medical_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Injuries
CREATE TABLE injuries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  injury_type TEXT NOT NULL, -- Muscular, Articular, Ósea, Ligamentosa
  body_zone TEXT NOT NULL, -- Cabeza, Hombro, Codo, Muñeca, Cadera, Rodilla, Tobillo, etc.
  severity TEXT CHECK (severity IN ('leve', 'moderada', 'grave')),
  diagnosis TEXT NOT NULL,
  injury_date DATE NOT NULL,
  expected_recovery_date DATE,
  actual_recovery_date DATE,
  mechanism TEXT, -- Cómo ocurrió
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Treatments (Fisioterapia)
CREATE TABLE treatments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  injury_id UUID REFERENCES injuries(id) ON DELETE SET NULL,
  fisio_id UUID REFERENCES profiles(id) NOT NULL,
  technique TEXT NOT NULL, -- Masaje, Electroterapia, Ultrasonido, Crioterapia, etc.
  body_zone TEXT NOT NULL,
  treatment_date DATE NOT NULL,
  treatment_time TIME NOT NULL,
  duration INTEGER, -- minutos
  intensity TEXT CHECK (intensity IN ('baja', 'media', 'alta')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Exercise Videos Library
CREATE TABLE exercise_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT, -- Movilidad, Fuerza, Cardio, Equilibrio, etc.
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Rehab Sessions (Readaptación)
CREATE TABLE rehab_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  injury_id UUID REFERENCES injuries(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES profiles(id) NOT NULL,
  session_date DATE NOT NULL,
  microcycle TEXT, -- Fase 1, Fase 2, Fase 3, etc.
  exercises JSONB NOT NULL, -- [{exercise_id, name, sets, reps, rest, video_url}]
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMP WITH TIME ZONE,
  player_feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Wellness Logs
CREATE TABLE wellness_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  player_id UUID REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  log_date DATE NOT NULL,
  sleep_quality INTEGER CHECK (sleep_quality BETWEEN 1 AND 5), -- 1=Muy mal, 5=Excelente
  stress_level INTEGER CHECK (stress_level BETWEEN 1 AND 5), -- 1=Muy bajo, 5=Muy alto
  fatigue_level INTEGER CHECK (fatigue_level BETWEEN 1 AND 5), -- 1=Muy baja, 5=Muy alta
  pain_level INTEGER CHECK (pain_level BETWEEN 1 AND 5), -- 1=Sin dolor, 5=Dolor intenso
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  UNIQUE(player_id, log_date)
);

-- ========================================
-- ROW LEVEL SECURITY (RLS)
-- ========================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE injuries ENABLE ROW LEVEL SECURITY;
ALTER TABLE treatments ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercise_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE rehab_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE wellness_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view all profiles" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Players Policies
CREATE POLICY "Admins and fisios can view all players" ON players FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

CREATE POLICY "Players can view their own profile" ON players FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admins and fisios can insert players" ON players FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

CREATE POLICY "Admins and fisios can update players" ON players FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

-- Injuries Policies
CREATE POLICY "All authenticated users can view injuries" ON injuries FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins and fisios can manage injuries" ON injuries FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

-- Treatments Policies
CREATE POLICY "All authenticated users can view treatments" ON treatments FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Fisios and admins can manage treatments" ON treatments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

-- Exercise Videos Policies
CREATE POLICY "All authenticated users can view videos" ON exercise_videos FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage videos" ON exercise_videos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role = 'admin'
    )
  );

-- Rehab Sessions Policies
CREATE POLICY "Players can view their sessions" ON rehab_sessions FOR SELECT
  USING (
    player_id IN (
      SELECT id FROM players WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Fisios and admins can view all sessions" ON rehab_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

CREATE POLICY "Fisios and admins can manage sessions" ON rehab_sessions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

CREATE POLICY "Players can update their completed sessions" ON rehab_sessions FOR UPDATE
  USING (
    player_id IN (
      SELECT id FROM players WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    player_id IN (
      SELECT id FROM players WHERE user_id = auth.uid()
    )
  );

-- Wellness Logs Policies
CREATE POLICY "Players can view their own wellness logs" ON wellness_logs FOR SELECT
  USING (
    player_id IN (
      SELECT id FROM players WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Fisios and admins can view all wellness logs" ON wellness_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'fisio')
    )
  );

CREATE POLICY "Players can insert their own wellness logs" ON wellness_logs FOR INSERT
  WITH CHECK (
    player_id IN (
      SELECT id FROM players WHERE user_id = auth.uid()
    )
  );

-- ========================================
-- FUNCTIONS & TRIGGERS
-- ========================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc', NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_players_updated_at BEFORE UPDATE ON players
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_injuries_updated_at BEFORE UPDATE ON injuries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_treatments_updated_at BEFORE UPDATE ON treatments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rehab_sessions_updated_at BEFORE UPDATE ON rehab_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'),
    COALESCE(NEW.raw_user_meta_data->>'role', 'jugador')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile automatically
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========================================
-- INDEXES for Performance
-- ========================================

CREATE INDEX idx_players_user_id ON players(user_id);
CREATE INDEX idx_players_status ON players(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_injuries_player_id ON injuries(player_id);
CREATE INDEX idx_injuries_date ON injuries(injury_date);
CREATE INDEX idx_treatments_player_id ON treatments(player_id);
CREATE INDEX idx_treatments_date ON treatments(treatment_date);
CREATE INDEX idx_rehab_sessions_player_id ON rehab_sessions(player_id);
CREATE INDEX idx_rehab_sessions_date ON rehab_sessions(session_date);
CREATE INDEX idx_wellness_logs_player_date ON wellness_logs(player_id, log_date);
