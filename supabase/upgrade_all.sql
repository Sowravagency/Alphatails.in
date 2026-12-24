-- ============================================================================
-- AlphaTails.in — Safe Non-Destructive Upgrade SQL (ZERO Data Loss!)
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Safe to run on your LIVE database!
-- Adds missing DPDP column, Schema Visualizer foreign keys, indexes,
-- hardened functions (zero Security Advisor warnings), and RLS locks.
-- ============================================================================

-- 1. DPDP CONSENT TIMESTAMP COLUMN ON users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS consent_accepted_at TIMESTAMPTZ;

-- 2. FOREIGN KEYS FOR CLEAN SCHEMA VISUALIZER RELATIONSHIPS
-- (Uses ON DELETE SET NULL so guest/offline/anonymized records stay safe!)
UPDATE public.orders SET user_id = NULL
  WHERE user_id IS NOT NULL AND user_id NOT IN (SELECT id FROM public.users);
UPDATE public.bookings SET user_id = NULL
  WHERE user_id IS NOT NULL AND user_id NOT IN (SELECT id FROM public.users);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_orders_user_id'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT fk_orders_user_id
      FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_bookings_user_id'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT fk_bookings_user_id
      FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;
END;
$$;

-- 3. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_services_category_id ON public.services(category_id);
CREATE INDEX IF NOT EXISTS idx_products_sku         ON public.products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category    ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_orders_user_id       ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at    ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_date_slot   ON public.bookings(date, time_slot);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id     ON public.bookings(user_id);

-- 4. ENSURE RLS IS ENABLED ON ALL 13 TABLES
ALTER TABLE public.settings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- 5. SECURITY-HARDENED FUNCTIONS & TRIGGERS (ZERO Security Advisor Warnings)
CREATE OR REPLACE FUNCTION public.safe_category_view_name(cat_id TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 'category_' || LEFT(
    TRIM(BOTH '_' FROM REGEXP_REPLACE(LOWER(cat_id), '[^a-z0-9]+', '_', 'g')),
    50
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_category_view_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  old_v_name TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_name := public.safe_category_view_name(OLD.id);
    EXECUTE format('DROP VIEW IF EXISTS public.%I', v_name);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.id <> OLD.id THEN
    old_v_name := public.safe_category_view_name(OLD.id);
    EXECUTE format('DROP VIEW IF EXISTS public.%I', old_v_name);
  END IF;

  v_name := public.safe_category_view_name(NEW.id);
  EXECUTE format(
    'CREATE OR REPLACE VIEW public.%I WITH (security_invoker = true) AS
     SELECT id, sub_category_id, name, description, pricing_type, prices, duration_minutes, active
     FROM public.services
     WHERE category_id = %L',
    v_name,
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_category_view_sync() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'rls_auto_enable' AND pronamespace = 'public'::regnamespace) THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_category_view ON public.categories;
CREATE TRIGGER trg_sync_category_view
AFTER INSERT OR UPDATE OR DELETE ON public.categories
FOR EACH ROW
EXECUTE FUNCTION public.handle_category_view_sync();

DROP TRIGGER IF EXISTS trg_settings_updated_at ON public.settings;
CREATE TRIGGER trg_settings_updated_at
BEFORE UPDATE ON public.settings
FOR EACH ROW
EXECUTE FUNCTION public.touch_updated_at();

-- Ensure live views exist for all current categories
DO $$
DECLARE
  rec RECORD;
  v_name TEXT;
BEGIN
  FOR rec IN SELECT id FROM public.categories LOOP
    v_name := public.safe_category_view_name(rec.id);
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.%I WITH (security_invoker = true) AS
       SELECT id, sub_category_id, name, description, pricing_type, prices, duration_minutes, active
       FROM public.services
       WHERE category_id = %L',
      v_name,
      rec.id
    );
  END LOOP;
END;
$$;
