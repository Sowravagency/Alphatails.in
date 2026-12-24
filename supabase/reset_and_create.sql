-- ============================================================================
-- AlphaTails.in — Complete Fresh Reset & Create SQL for Supabase
-- ⚠️ WARNING: Running this drops and recreates all AlphaTails tables fresh.
-- Use this ONLY if you want a completely clean database setup.
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 0. DROP EXISTING TRIGGER & TABLES (child tables first)
DROP TRIGGER IF EXISTS trg_sync_category_view ON public.categories;
DROP FUNCTION IF EXISTS public.handle_category_view_sync();
DROP FUNCTION IF EXISTS public.safe_category_view_name(TEXT);

DROP TABLE IF EXISTS public.sessions    CASCADE;
DROP TABLE IF EXISTS public.services    CASCADE;
DROP TABLE IF EXISTS public.bookings    CASCADE;
DROP TABLE IF EXISTS public.orders      CASCADE;
DROP TABLE IF EXISTS public.messages    CASCADE;
DROP TABLE IF EXISTS public.offers      CASCADE;
DROP TABLE IF EXISTS public.coupons     CASCADE;
DROP TABLE IF EXISTS public.products    CASCADE;
DROP TABLE IF EXISTS public.categories  CASCADE;
DROP TABLE IF EXISTS public.users       CASCADE;
DROP TABLE IF EXISTS public.schedule    CASCADE;
DROP TABLE IF EXISTS public.settings    CASCADE;
DROP TABLE IF EXISTS public.rate_limits CASCADE;

-- ============================================================================
-- 1. SETTINGS (store details, Tirupati address, site images, promo banner)
-- ============================================================================
CREATE TABLE public.settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  store_name TEXT NOT NULL DEFAULT 'AlphaTails',
  tagline TEXT DEFAULT 'Pet Care, Grooming & Essentials',
  phone TEXT DEFAULT '+91 86392 15804',
  email TEXT DEFAULT 'alphatails.support@gmail.com',
  address TEXT DEFAULT '18-2-268/12, Abbanna Colony Rd, opp. sonovision, Korlagunta, Tirupati, Andhra Pradesh 517501',
  admin_email TEXT DEFAULT 'alphatails.support@gmail.com',
  admin_pin TEXT DEFAULT '1234',
  site_images JSONB NOT NULL DEFAULT '{}'::jsonb,
  promo_banner JSONB NOT NULL DEFAULT '{"enabled":false,"image":"","productId":""}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. USERS (customer accounts)
CREATE TABLE public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  consent_accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. SESSIONS (login tokens)
CREATE TABLE public.sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. CATEGORIES (with sub_categories JSONB array)
CREATE TABLE public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  image TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  sub_categories JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 5. SERVICES (linked to categories, cascades on category delete)
CREATE TABLE public.services (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  sub_category_id TEXT DEFAULT '',
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  pricing_type TEXT NOT NULL DEFAULT 'sized',
  prices JSONB NOT NULL DEFAULT '{}'::jsonb,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 6. SCHEDULE (time slots, blocked days & blocked slots)
CREATE TABLE public.schedule (
  id TEXT PRIMARY KEY DEFAULT 'default',
  time_slots JSONB NOT NULL DEFAULT '["09:30 AM","11:00 AM","12:30 PM","02:30 PM","04:00 PM","05:30 PM"]'::jsonb,
  blocked_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked_slots JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- 7. PRODUCTS (all 14 inventory fields + active flag)
CREATE TABLE public.products (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  pet_type TEXT DEFAULT '',
  weight TEXT DEFAULT '',
  mfd_date TEXT DEFAULT '',
  exp_date TEXT DEFAULT '',
  price NUMERIC NOT NULL DEFAULT 0,
  mrp NUMERIC NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  badge TEXT DEFAULT '',
  brand TEXT DEFAULT '',
  description TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  image TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. COUPONS (discount codes)
CREATE TABLE public.coupons (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL DEFAULT 'percent',
  discount_value NUMERIC NOT NULL DEFAULT 0,
  min_order_amount NUMERIC NOT NULL DEFAULT 0,
  max_discount NUMERIC NOT NULL DEFAULT 0,
  expiry_date TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. SPECIAL OFFERS (with attached product_ids & discounts)
CREATE TABLE public.offers (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  badge TEXT DEFAULT 'Special Offer',
  discount_text TEXT DEFAULT '',
  discount_type TEXT NOT NULL DEFAULT 'percent',
  discount_value NUMERIC NOT NULL DEFAULT 0,
  product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  coupon_code TEXT DEFAULT '',
  target_link TEXT DEFAULT '/shop',
  valid_until TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. ORDERS (online checkout + offline POS + delivery pricing)
CREATE TABLE public.orders (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'online',
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  delivery_coords JSONB,
  delivery_distance_km NUMERIC,
  delivery_fee NUMERIC NOT NULL DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  coupon_code TEXT DEFAULT '',
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. BOOKINGS (grooming appointments + doctor consultation)
CREATE TABLE public.bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  pet_name TEXT NOT NULL,
  pet_breed TEXT DEFAULT '',
  service_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  category_name TEXT DEFAULT '',
  size TEXT DEFAULT '',
  price NUMERIC NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. CONTACT MESSAGES
CREATE TABLE public.messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. RATE LIMITS (Admin PIN brute-force protection)
CREATE TABLE public.rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  first_at BIGINT NOT NULL
);

-- ============================================================================
-- INDEXES FOR FAST QUERIES
-- ============================================================================
CREATE INDEX idx_services_category_id ON public.services(category_id);
CREATE INDEX idx_products_sku         ON public.products(sku);
CREATE INDEX idx_products_category    ON public.products(category);
CREATE INDEX idx_orders_user_id       ON public.orders(user_id);
CREATE INDEX idx_orders_created_at    ON public.orders(created_at DESC);
CREATE INDEX idx_bookings_date_slot   ON public.bookings(date, time_slot);
CREATE INDEX idx_bookings_user_id     ON public.bookings(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — LOCK DOWN ALL TABLES
-- Server-side Cloudflare Worker uses secret SERVICE_ROLE key.
-- Public browser (anon key) gets ZERO direct access to customer/admin data!
-- ============================================================================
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

-- ============================================================================
-- AUTO-CREATE LIVE VIEW (category_<name>) FOR EVERY NEW CATEGORY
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

CREATE TRIGGER trg_sync_category_view
AFTER INSERT OR UPDATE OR DELETE ON public.categories
FOR EACH ROW
EXECUTE FUNCTION public.handle_category_view_sync();

-- ============================================================================
-- SEED DEFAULT ALPHATAILS DATA
-- (Trigger automatically creates category_bathing, category_nails_sanitary,
--  and category_grooming views when these categories are inserted!)
-- ============================================================================
INSERT INTO public.settings (id, site_images, promo_banner)
VALUES (
  'default',
  '{"studioRoom":"/images/studio-room.jpg","dogBath":"/images/dog-bath.jpg","vetPets":"/images/vet-pets.jpg","doctorPhoto":"/images/vet-pets.jpg","catBathing":"/images/dog-bath.jpg","catNailsSanitary":"/images/studio-room.jpg","catGrooming":"/images/vet-pets.jpg"}'::jsonb,
  '{"enabled":false,"image":"","productId":""}'::jsonb
);

INSERT INTO public.schedule (id) VALUES ('default');

INSERT INTO public.categories (id, name, description, sort_order, sub_categories) VALUES
  ('bathing', 'Bathing', 'Refreshing & medicated bath care for every coat', 1, '[]'::jsonb),
  ('nails-sanitary', 'Nails & Sanitary Cuts', 'Hygiene, paw care & quick trims', 2, '[]'::jsonb),
  ('grooming', 'Grooming', 'Full styling, breed cuts & anesthesia-assisted care', 3, '[]'::jsonb);

INSERT INTO public.services (id, category_id, name, description, pricing_type, prices, duration_minutes, active) VALUES
  ('bathing-drying', 'bathing', 'Bathing & Drying', 'Gentle cleansing bath, blow-dry, and coat brush-out.', 'sized', '{"Small (>10 kg)":499,"Medium (10-20 kg)":599,"Large (20-40 kg)":699,"Extra Large (>40 kg)":799}'::jsonb, 45, TRUE),
  ('premium-medicated-bathing', 'bathing', 'Premium / Medicated Bathing', 'Therapeutic tick/flea or sensitive-skin medicated bath with conditioning & drying.', 'sized', '{"Small (>10 kg)":699,"Medium (10-20 kg)":799,"Large (20-40 kg)":899,"Extra Large (>40 kg)":999}'::jsonb, 60, TRUE),
  ('nails-cutting-filing', 'nails-sanitary', 'Nails Cutting & Filing', 'Safe nail trim and smooth filing for comfortable paws.', 'flat', '{"Standard":300}'::jsonb, 20, TRUE),
  ('ear-cleaning', 'nails-sanitary', 'Ear Cleaning', 'Gentle ear canal wipe and hygiene check.', 'flat', '{"Standard":200}'::jsonb, 15, TRUE),
  ('sanitary-cut', 'nails-sanitary', 'Sanitary Cut', 'Clean hygienic trim around sensitive areas.', 'flat', '{"Standard":300}'::jsonb, 25, TRUE),
  ('sanitary-face-cut', 'nails-sanitary', 'Sanitary Cut + Face Cut', 'Hygienic sanitary trim paired with a neat facial & eye-corner tidy.', 'flat', '{"Standard":500}'::jsonb, 35, TRUE),
  ('zero-grooming-bathing', 'grooming', 'Zero Grooming + Bathing', 'Close full-body shave-down with soothing bath & blow-dry.', 'sized', '{"Small":2000,"Medium":2200,"Large":2300}'::jsonb, 90, TRUE),
  ('plain-grooming', 'grooming', 'Plain Grooming (Without Bath)', 'Full coat trim and styling without bathing.', 'sized', '{"Small":1500,"Medium":1700,"Large":1800}'::jsonb, 60, TRUE),
  ('premium-cut-bathing', 'grooming', 'Premium Cut + Bathing', 'Signature breed-standard styling with luxury bath, nails & ear care.', 'sized', '{"Small":2499,"Medium":2699,"Large":2799}'::jsonb, 120, TRUE),
  ('puppy-cut-bathing', 'grooming', 'Puppy Cut + Bathing (4mm)', 'Even 4mm plush trim all over with gentle bath & blow-dry.', 'sized', '{"Small":2199,"Medium":2399,"Large":2499}'::jsonb, 90, TRUE),
  ('summer-cut-bathing', 'grooming', 'Summer Cut + Bathing', 'Cool lightweight trim for warm weather with refreshing bath.', 'sized', '{"Small":1999,"Medium":2199,"Large":2299}'::jsonb, 90, TRUE),
  ('teddy-bear-cut-bathing', 'grooming', 'Teddy Bear Cut + Bathing', 'Rounded fluffy teddy-bear styling with full bath & conditioning.', 'sized', '{"Small":2500,"Medium":2700,"Large":2800}'::jsonb, 120, TRUE),
  ('anesthesia-grooming', 'grooming', 'Anesthesia + Grooming', 'Vet-supervised sedation grooming for anxious or heavily matted pets.', 'sized', '{"Small":2499,"Medium":2799,"Large":2999}'::jsonb, 150, TRUE);

INSERT INTO public.products (id, sku, name, category, pet_type, weight, price, mrp, stock, badge, brand, description, active) VALUES
  ('prod-1', 'AT-SHM-01', 'Oatmeal & Aloe Soothing Shampoo (500ml)', 'Bath & Care', 'Dog', '500ml', 499, 599, 24, 'Bestseller', 'AlphaTails', 'pH-balanced gentle formula for sensitive skin and shiny coats.', TRUE),
  ('prod-2', 'AT-FOD-02', 'AlphaTails Grain-Free Adult Dog Kibble (3kg)', 'Nutrition', 'Dog', '3kg', 1299, 1499, 18, 'Popular', 'AlphaTails', 'High-protein chicken & sweet potato recipe with omega fatty acids.', TRUE),
  ('prod-3', 'AT-GRM-03', 'Self-Cleaning Slicker Brush', 'Grooming Tools', 'All Pets', '250g', 399, 499, 30, '', 'AlphaTails', 'Removes loose undercoat and tangles without scratching skin.', TRUE),
  ('prod-4', 'AT-TOY-04', 'Natural Rubber Dental Chew Bone', 'Toys', 'Dog', '200g', 349, 399, 35, '', 'AlphaTails', 'Durable non-toxic chew toy that helps clean teeth and gums.', TRUE),
  ('prod-5', 'AT-ACC-05', 'Reflective Padded Dog Harness (Medium)', 'Accessories', 'Dog', '300g', 799, 999, 14, 'New', 'AlphaTails', 'Breathable mesh chest harness with night-reflective stitching.', TRUE),
  ('prod-6', 'AT-TRT-06', 'Freeze-Dried Salmon Training Treats (150g)', 'Treats', 'Dog', '150g', 449, 499, 28, '', 'AlphaTails', 'Single-ingredient high-reward bites for training & grooming.', TRUE);
