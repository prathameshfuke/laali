-- =============================================
-- Laali Supabase Database Schema & RLS Policies
-- Compatible with Clerk Third-Party Authentication
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USER PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.user_profiles (
    user_id TEXT PRIMARY KEY, -- Clerk user id from JWT 'sub' claim
    email TEXT,
    name TEXT,
    mascot_name TEXT DEFAULT 'Laali',
    period_length INTEGER DEFAULT 5,
    cycle_length INTEGER DEFAULT 28,
    temp_unit TEXT DEFAULT 'C',
    advanced_tracking BOOLEAN DEFAULT FALSE,
    reduce_motion BOOLEAN DEFAULT FALSE,
    onboarding_complete BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on user_profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- User Profiles RLS Policies
CREATE POLICY "Users can view own or partner profile"
    ON public.user_profiles FOR SELECT
    USING (
        user_id = (auth.jwt() ->> 'sub')
        OR EXISTS (
            SELECT 1 FROM public.couple_pairings 
            WHERE (
                (user_id = user_profiles.user_id AND partner_id = (auth.jwt() ->> 'sub'))
                OR (partner_id = user_profiles.user_id AND user_id = (auth.jwt() ->> 'sub'))
            )
            AND status = 'paired'
        )
    );

CREATE POLICY "Users can insert own profile"
    ON public.user_profiles FOR INSERT
    WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can update own profile"
    ON public.user_profiles FOR UPDATE
    USING (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can delete own profile"
    ON public.user_profiles FOR DELETE
    USING (user_id = (auth.jwt() ->> 'sub'));


-- 2. DAILY CYCLE ENTRIES TABLE
CREATE TABLE IF NOT EXISTS public.cycle_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
    date DATE NOT NULL,
    flow TEXT CHECK (flow IN ('spotting', 'light', 'medium', 'heavy')),
    symptoms TEXT[] DEFAULT '{}',
    moods TEXT[] DEFAULT '{}',
    notes TEXT,
    bbt NUMERIC(4, 2),
    cervical_mucus TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, date)
);

-- Enable RLS on cycle_entries
ALTER TABLE public.cycle_entries ENABLE ROW LEVEL SECURITY;

-- Cycle Entries RLS Policies (Allows reading partner data IF paired and sharing is enabled)
CREATE POLICY "Users can view own or partner cycle entries"
    ON public.cycle_entries FOR SELECT
    USING (
        user_id = (auth.jwt() ->> 'sub') 
        OR EXISTS (
            SELECT 1 FROM public.couple_pairings 
            WHERE (
                (user_id = cycle_entries.user_id AND partner_id = (auth.jwt() ->> 'sub'))
                OR (partner_id = cycle_entries.user_id AND user_id = (auth.jwt() ->> 'sub'))
            )
            AND status = 'paired'
            AND (share_symptoms = TRUE OR share_moods = TRUE)
        )
    );

CREATE POLICY "Users can insert own cycle entries"
    ON public.cycle_entries FOR INSERT
    WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can update own cycle entries"
    ON public.cycle_entries FOR UPDATE
    USING (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can delete own cycle entries"
    ON public.cycle_entries FOR DELETE
    USING (user_id = (auth.jwt() ->> 'sub'));


-- 3. CYCLE PERIODS TABLE
CREATE TABLE IF NOT EXISTS public.cycle_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    period_length INTEGER NOT NULL,
    cycle_length INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on cycle_periods
ALTER TABLE public.cycle_periods ENABLE ROW LEVEL SECURITY;

-- Cycle Periods RLS Policies
CREATE POLICY "Users can view own or partner cycle periods"
    ON public.cycle_periods FOR SELECT
    USING (
        user_id = (auth.jwt() ->> 'sub') 
        OR EXISTS (
            SELECT 1 FROM public.couple_pairings 
            WHERE (
                (user_id = cycle_periods.user_id AND partner_id = (auth.jwt() ->> 'sub'))
                OR (partner_id = cycle_periods.user_id AND user_id = (auth.jwt() ->> 'sub'))
            )
            AND status = 'paired'
            AND share_predictions = TRUE
        )
    );

CREATE POLICY "Users can insert own cycle periods"
    ON public.cycle_periods FOR INSERT
    WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can update own cycle periods"
    ON public.cycle_periods FOR UPDATE
    USING (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can delete own cycle periods"
    ON public.cycle_periods FOR DELETE
    USING (user_id = (auth.jwt() ->> 'sub'));


-- 4. COUPLE PAIRINGS TABLE
CREATE TABLE IF NOT EXISTS public.couple_pairings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
    partner_id TEXT REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
    pair_code TEXT UNIQUE NOT NULL,
    status TEXT CHECK (status IN ('pending', 'paired')) DEFAULT 'pending',
    share_symptoms BOOLEAN DEFAULT TRUE,
    share_moods BOOLEAN DEFAULT TRUE,
    share_predictions BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on couple_pairings
ALTER TABLE public.couple_pairings ENABLE ROW LEVEL SECURITY;

-- Couple Pairings RLS Policies
CREATE POLICY "Users can view own or partner pairings"
    ON public.couple_pairings FOR SELECT
    USING (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can insert own pairing"
    ON public.couple_pairings FOR INSERT
    WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can update own or partner pairings"
    ON public.couple_pairings FOR UPDATE
    USING (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "Users can delete own pairing"
    ON public.couple_pairings FOR DELETE
    USING (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'));

-- Indexing for performance
CREATE INDEX IF NOT EXISTS idx_cycle_entries_user_date ON public.cycle_entries(user_id, date);
CREATE INDEX IF NOT EXISTS idx_cycle_periods_user_start ON public.cycle_periods(user_id, start_date);
CREATE INDEX IF NOT EXISTS idx_couple_pairings_user ON public.couple_pairings(user_id);
CREATE INDEX IF NOT EXISTS idx_couple_pairings_code ON public.couple_pairings(pair_code);
