-- ============================================================================
-- AlphaTails — Automatic Per-Category View Trigger for Supabase
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Whenever your client adds a NEW category in the Admin Panel, PostgreSQL
-- automatically creates a dedicated live view: public.category_<name>
-- (visible right inside Supabase Table Editor!) showing all services in
-- that category, with ZERO data duplication and ZERO breach risk.
-- When a category is deleted, its view is automatically removed.
-- ============================================================================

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

REVOKE EXECUTE ON FUNCTION public.handle_category_view_sync() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_category_view ON public.categories;
CREATE TRIGGER trg_sync_category_view
AFTER INSERT OR UPDATE OR DELETE ON public.categories
FOR EACH ROW
EXECUTE FUNCTION public.handle_category_view_sync();

-- Create views immediately for all existing categories right now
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
