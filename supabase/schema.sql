-- ============================================================
-- Laali Cycle Tracker — Supabase SQL Schema (with Clerk Auth RLS)
-- Run this in your Supabase SQL Editor (https://app.supabase.com)
-- ============================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. User Profiles Table
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT UNIQUE NOT NULL, -- Clerk User ID (sub claim)
    name TEXT,
    mascot_name TEXT DEFAULT 'Laali',
    role TEXT DEFAULT 'primary', -- 'primary' or 'partner'
    period_length INT DEFAULT 5,
    cycle_length INT DEFAULT 28,
    temp_unit TEXT DEFAULT 'C',
    advanced_tracking BOOLEAN DEFAULT FALSE,
    reduce_motion BOOLEAN DEFAULT FALSE,
    onboarding_complete BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for User Profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own profile"
ON public.user_profiles
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 3. Cycle Logs Table
CREATE TABLE IF NOT EXISTS public.cycle_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL, -- Clerk User ID
    log_date DATE NOT NULL,
    flow TEXT, -- 'spotting', 'light', 'medium', 'heavy'
    symptoms TEXT[] DEFAULT '{}',
    moods TEXT[] DEFAULT '{}',
    notes TEXT,
    bbt NUMERIC(4,2),
    cervical_mucus TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_user_date UNIQUE (user_id, log_date)
);

-- Enable RLS for Cycle Logs
ALTER TABLE public.cycle_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own cycle logs"
ON public.cycle_logs
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 4. Imported Cycles History Table
CREATE TABLE IF NOT EXISTS public.imported_cycles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL,
    start_date DATE NOT NULL,
    period_length INT NOT NULL,
    cycle_length INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Imported Cycles
ALTER TABLE public.imported_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their imported cycles"
ON public.imported_cycles
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 5. Couple Pairings Table (For Partner Syncing)
CREATE TABLE IF NOT EXISTS public.couple_pairings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL,
    partner_id TEXT,
    pair_code TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'pending', -- 'pending' or 'paired'
    share_symptoms BOOLEAN DEFAULT TRUE,
    share_moods BOOLEAN DEFAULT TRUE,
    share_predictions BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Couple Pairings
ALTER TABLE public.couple_pairings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their couple pairings"
ON public.couple_pairings
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'));
