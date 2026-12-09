
-- =============================================
-- BN - NAIL & BEAUTY
-- DATABASE INITIAL SCHEMA
-- Version: 001
-- =============================================


-- =============================================
-- 1. CENTRI
-- Ogni centro rappresenta un'attività cliente
-- che utilizza il nostro gestionale.
-- =============================================

CREATE TABLE public.centers (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name TEXT NOT NULL,

    email TEXT,

    phone TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);


-- =============================================
-- 2. PROFILI UTENTE
-- Collegamento con gli utenti autenticati
-- tramite Supabase Auth.
-- =============================================

CREATE TABLE public.profiles (

    id UUID PRIMARY KEY REFERENCES auth.users(id)
        ON DELETE CASCADE,

    first_name TEXT,

    last_name TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);


-- =============================================
-- 3. MEMBRI DEL CENTRO
-- Identifica proprietari e collaboratori.
-- Un utente può appartenere a più centri.
-- =============================================

CREATE TABLE public.center_members (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    center_id UUID NOT NULL REFERENCES public.centers(id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    role TEXT NOT NULL CHECK (
        role IN ('owner', 'employee')
    ),

    active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (center_id, user_id)

);


-- =============================================
-- 4. CLIENTI
-- I clienti possono registrarsi nell'app
-- oppure essere inseriti manualmente dal centro.
-- =============================================

CREATE TABLE public.customers (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    center_id UUID NOT NULL REFERENCES public.centers(id)
        ON DELETE CASCADE,

    auth_user_id UUID REFERENCES auth.users(id)
        ON DELETE SET NULL,

    first_name TEXT NOT NULL,

    last_name TEXT NOT NULL,

    email TEXT,

    phone TEXT,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);


-- =============================================
-- 5. SERVIZI
-- Elenco dei trattamenti offerti dal centro.
-- =============================================

CREATE TABLE public.services (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    center_id UUID NOT NULL REFERENCES public.centers(id)
        ON DELETE CASCADE,

    name TEXT NOT NULL,

    description TEXT,

    duration_minutes INTEGER NOT NULL
        CHECK (duration_minutes > 0),

    price NUMERIC(10,2) NOT NULL DEFAULT 0
        CHECK (price >= 0),

    active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);
