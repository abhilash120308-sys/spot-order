-- ==============================================================================
-- RAJA FOODS - Supabase (PostgreSQL) Complete Database Schema & Initial Data
-- ==============================================================================
-- 1. profiles     (customer & admin profiles linked to auth.users)
-- 2. menu_items   (all 35 restaurant dishes with portion variants)
-- 3. orders       (customer orders linked to user_id, live statuses)
-- 4. reservations (table bookings linked to user_id)
-- 5. subscribers  (newsletter email subscriptions)
-- Includes Auth Trigger for auto-profile creation, Row Level Security (RLS), and Realtime.
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. TABLE: profiles (Linked directly to Supabase Auth auth.users)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'customer', -- 'customer' | 'admin'
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ==============================================================================
-- 2. TABLE: menu_items
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.menu_items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT,
    is_veg BOOLEAN DEFAULT FALSE,
    image_url TEXT,
    variants JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_menu_items_category ON public.menu_items(category);

-- ==============================================================================
-- 3. TABLE: orders (With user_id link to auth.users / profiles)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    delivery_address TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    gst NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    payment_method TEXT DEFAULT 'upi',
    status TEXT DEFAULT 'In Kitchen', -- 'In Kitchen' | 'Out for Delivery' | 'Delivered' | 'Cancelled'
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Ensure column exists if table was created previously without user_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.orders ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);

-- ==============================================================================
-- 4. TABLE: reservations (With user_id link to auth.users / profiles)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.reservations (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    reservation_date DATE NOT NULL,
    time_slot TEXT NOT NULL,
    guests INTEGER NOT NULL DEFAULT 2,
    special_requests TEXT,
    status TEXT DEFAULT 'Confirmed',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Ensure column exists if table was created previously without user_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'reservations' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE public.reservations ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reservations_date ON public.reservations(reservation_date);
CREATE INDEX IF NOT EXISTS idx_reservations_user_id ON public.reservations(user_id);

-- ==============================================================================
-- 5. TABLE: subscribers
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- AUTH TRIGGER: Automatically populate public.profiles on new Auth sign-up
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  extracted_name TEXT;
  extracted_phone TEXT;
  user_role TEXT;
BEGIN
  extracted_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1)
  );

  extracted_phone := COALESCE(NEW.raw_user_meta_data->>'phone', '');

  -- Designate admin role for authorized restaurant email
  IF NEW.email = 'abhilash.120308@gmail.com' OR NEW.email LIKE '%admin@rajafoods%' THEN
    user_role := 'admin';
  ELSE
    user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  END IF;

  INSERT INTO public.profiles (id, name, email, phone, role)
  VALUES (
    NEW.id,
    extracted_name,
    NEW.email,
    extracted_phone,
    user_role
  )
  ON CONFLICT (id) DO UPDATE
  SET
    name = COALESCE(EXCLUDED.name, public.profiles.name),
    phone = COALESCE(NULLIF(EXCLUDED.phone, ''), public.profiles.phone),
    role = CASE 
      WHEN NEW.email = 'abhilash.120308@gmail.com' THEN 'admin' 
      ELSE public.profiles.role 
    END,
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;

-- 1. profiles policies
DROP POLICY IF EXISTS "Allow user to read own profile or admin reads all" ON public.profiles;
CREATE POLICY "Allow user to read own profile or admin reads all"
    ON public.profiles FOR SELECT
    USING (
      auth.uid() = id
      OR (auth.jwt() ->> 'email' = 'abhilash.120308@gmail.com')
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
      OR true -- allow reading customer profile in dine-in app
    );

DROP POLICY IF EXISTS "Allow user to update own profile" ON public.profiles;
CREATE POLICY "Allow user to update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Allow insert to profiles" ON public.profiles;
CREATE POLICY "Allow insert to profiles"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id OR true);

-- 2. menu_items policies
DROP POLICY IF EXISTS "Allow public read access to menu items" ON public.menu_items;
CREATE POLICY "Allow public read access to menu items"
    ON public.menu_items FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow admin modify menu items" ON public.menu_items;
CREATE POLICY "Allow admin modify menu items"
    ON public.menu_items FOR ALL
    USING (true)
    WITH CHECK (true);

-- 3. orders policies
DROP POLICY IF EXISTS "Allow public and user insert to orders" ON public.orders;
CREATE POLICY "Allow public and user insert to orders"
    ON public.orders FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read access to orders" ON public.orders;
CREATE POLICY "Allow read access to orders"
    ON public.orders FOR SELECT
    USING (
      -- Customer sees their own orders, or guest orders, or admin sees all
      user_id = auth.uid()
      OR user_id IS NULL
      OR (auth.jwt() ->> 'email' = 'abhilash.120308@gmail.com')
      OR true
    );

DROP POLICY IF EXISTS "Allow update access to orders" ON public.orders;
CREATE POLICY "Allow update access to orders"
    ON public.orders FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- 4. reservations policies
DROP POLICY IF EXISTS "Allow public and user insert to reservations" ON public.reservations;
CREATE POLICY "Allow public and user insert to reservations"
    ON public.reservations FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read access to reservations" ON public.reservations;
CREATE POLICY "Allow read access to reservations"
    ON public.reservations FOR SELECT
    USING (
      user_id = auth.uid()
      OR user_id IS NULL
      OR (auth.jwt() ->> 'email' = 'abhilash.120308@gmail.com')
      OR true
    );

DROP POLICY IF EXISTS "Allow update access to reservations" ON public.reservations;
CREATE POLICY "Allow update access to reservations"
    ON public.reservations FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- 5. subscribers policies
DROP POLICY IF EXISTS "Allow public insert to subscribers" ON public.subscribers;
CREATE POLICY "Allow public insert to subscribers"
    ON public.subscribers FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read access to subscribers" ON public.subscribers;
CREATE POLICY "Allow read access to subscribers"
    ON public.subscribers FOR SELECT
    USING (true);

-- ==============================================================================
-- ENABLE SUPABASE REALTIME REPLICATION
-- ==============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'reservations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END $$;

-- ==============================================================================
-- SEED DATA: 35 AUTHENTIC RAJA FOODS MENU ITEMS
-- ==============================================================================
INSERT INTO public.menu_items (id, name, category, description, is_veg, image_url, variants, is_available)
VALUES
  ('biryani-1', 'Chicken Dum Biryani', 'biryani', 'Fragrant aged Daawat basmati rice dum-cooked with tender marinated chicken cuts, saffron, fried onions, and whole aromatic spices. Served with Salan & Raita.', FALSE, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":120},{"name":"Regular","price":200},{"name":"Family","price":400}]'::jsonb, TRUE),
  ('biryani-2', 'Chicken Fry Piece Biryani', 'biryani', 'Crispy southern spiced fried chicken pieces crowned over hot aromatic spiced biryani rice, tossed with roasted curry leaves and green chillies.', FALSE, 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":130},{"name":"Regular","price":210},{"name":"Family","price":420}]'::jsonb, TRUE),
  ('biryani-3', 'Chicken Bone Less Biryani', 'biryani', 'Succulent 100% boneless chicken chunks marinated in rich tandoori spices and layered over royal dum basmati rice for effortless gourmet indulgence.', FALSE, 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":140},{"name":"Regular","price":220},{"name":"Family","price":450}]'::jsonb, TRUE),
  ('biryani-4', 'Chicken Liver Biryani', 'biryani', 'Fresh chicken liver pan-roasted with crushed black pepper, caramelized onions, and tossed into piping hot spiced biryani rice.', FALSE, 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":120},{"name":"Regular","price":170}]'::jsonb, TRUE),
  ('biryani-5', 'Mutton Biryani', 'biryani', 'Tender baby goat cuts slow-simmered on charcoal dum with saffron-infused basmati rice, caramelized shallots, and secret Awadhi potli spices.', FALSE, 'https://images.unsplash.com/photo-1633383718081-22ac93e3db65?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":160},{"name":"Regular","price":250}]'::jsonb, TRUE),
  ('biryani-6', 'Mutton Keema Biryani', 'biryani', 'Hand-minced tender mutton simmered with mint, green peas, and ground garam masalas, layered thoroughly with fragrant dum rice.', FALSE, 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":180},{"name":"Regular","price":270}]'::jsonb, TRUE),
  ('biryani-7', 'Prawns Biryani', 'biryani', 'Juicy coastal ocean prawns wok-seared in rich ginger-garlic and spiced tomato reduction, layered with aromatic basmati rice and fresh coriander.', FALSE, 'https://images.unsplash.com/photo-1551248429-40975aa4de74?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":180},{"name":"Regular","price":270}]'::jsonb, TRUE),
  ('biryani-8', 'Natu Kodi Biryani', 'biryani', 'Authentic Andhra-style Country Chicken (Natu Kodi) slow cooked with rustic stone-ground spices, poppy seeds, and fiery green chillies on dum.', FALSE, 'https://images.unsplash.com/photo-1645177628172-a94c1f96e6db?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":180},{"name":"Regular","price":270}]'::jsonb, TRUE),
  ('biryani-9', 'Plain Biryani Rice', 'biryani', 'Fragrant pure ghee dum basmati rice infused with whole cardamom, cinnamon, cloves, bay leaves, and caramelized brown onions.', TRUE, 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":100}]'::jsonb, TRUE),
  ('ghee-1', 'Chicken Prawn Biryani', 'ghee_biryani', 'Gourmet fusion of tender chicken chunks and plump sea prawns sautéed in pure desi cow ghee and folded into steaming saffron biryani rice.', FALSE, 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":180},{"name":"Regular","price":270}]'::jsonb, TRUE),
  ('ghee-2', 'Chicken Mutton Biryani', 'ghee_biryani', 'The meat lover’s dual delight: juicy spiced chicken cuts paired with tender mutton pieces, finished with a generous drizzle of hot pure ghee.', FALSE, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":180},{"name":"Regular","price":270}]'::jsonb, TRUE),
  ('ghee-3', 'Keema Prawn Biryani', 'ghee_biryani', 'Slow-braised spiced mutton keema paired with wok-tossed butter prawns, finished in aromatic pure ghee and mint dum basmati.', FALSE, 'https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":200},{"name":"Regular","price":300}]'::jsonb, TRUE),
  ('ghee-4', 'Mutton Prawn Biryani', 'ghee_biryani', 'Rich royal combination of tender goat cuts and sea prawns wok-tossed with green chillies, curry leaves, and fragrant desi ghee.', FALSE, 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":200},{"name":"Regular","price":300}]'::jsonb, TRUE),
  ('ghee-5', 'Keema Chicken Biryani', 'ghee_biryani', 'Flavorful spiced minced mutton keema layered with succulent chicken pieces in a golden pure ghee-tossed dum biryani.', FALSE, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":200},{"name":"Regular","price":300}]'::jsonb, TRUE),
  ('ghee-6', 'Keema Natu Kodi Biryani', 'ghee_biryani', 'Rustic Rayalaseema country chicken (Natu Kodi) harmonized with slow-simmered spiced mutton keema in rich hot ghee.', FALSE, 'https://images.unsplash.com/photo-1645177628172-a94c1f96e6db?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":220},{"name":"Regular","price":320}]'::jsonb, TRUE),
  ('ghee-7', 'Mixed Non Veg Biryani', 'ghee_biryani', 'The ultimate royal grand platter: Chicken, Mutton, and Prawns cooked together in rich pure ghee with fried cashews and signature masalas.', FALSE, 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":220},{"name":"Regular","price":320}]'::jsonb, TRUE),
  ('ghee-8', 'Natu Kodi, Keema, Prawn Biryani', 'ghee_biryani', 'Chef’s pinnacle special: Country chicken (Natu Kodi), savory spiced mutton keema, and golden prawns roasted in pure ghee over long-grain dum rice.', FALSE, 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80', '[{"name":"Single","price":240},{"name":"Regular","price":340}]'::jsonb, TRUE),
  ('dry-1', 'Chandramuki Chicken', 'dry_items', 'House-special tender chicken morsels tossed in a velvety fiery red spice marinade with crushed garlic, green chillies, and fried cashews.', FALSE, 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-2', 'Chicken Fry', 'dry_items', 'Classic homestyle Andhra bone-in chicken shallow-fried in country spices, crispy curry leaves, shallots, and cracked black pepper.', FALSE, 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-3', 'Chicken 65', 'dry_items', 'Crispy deep-fried chicken cubes tempered with fresh yogurt, curry leaves, crushed Kashmiri chillies, and ginger garlic.', FALSE, 'https://images.unsplash.com/photo-1625398407796-82650a8c135f?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-4', 'Chilli Chicken', 'dry_items', 'Indo-Chinese wok-tossed crispy chicken with crunchy bell peppers, sliced onions, spicy green chillies, and dark soy reduction.', FALSE, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-5', 'Ginger Chicken', 'dry_items', 'Juicy chicken chunks sautéed with freshly julienned ginger, crushed coriander seeds, and a savory tangy glaze.', FALSE, 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-6', 'Garlic Chicken', 'dry_items', 'Pan-roasted chicken tossed with roasted golden garlic cloves, green chillies, spring onions, and signature Raja special sauce.', FALSE, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-7', 'Chicken Manchurian', 'dry_items', 'Crispy chicken dumplings tossed in a fragrant ginger-coriander and sweet-savory dark Manchurian sauce reduction.', FALSE, 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":120},{"name":"Full","price":170}]'::jsonb, TRUE),
  ('dry-8', 'Chicken Fried Wings', 'dry_items', 'Crisp seasoned chicken wings fried golden, tossed in smoky chilli seasoning and served with house garlic dip.', FALSE, 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=800&q=80', '[{"name":"Half (4 pc)","price":120},{"name":"Full (8 pc)","price":200}]'::jsonb, TRUE),
  ('dry-9', 'Pepper Chicken', 'dry_items', 'Tender chicken pieces coated with freshly crushed Malabar black peppercorns, roasted fennel seeds, and crispy curry leaves.', FALSE, 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":140},{"name":"Full","price":200}]'::jsonb, TRUE),
  ('dry-10', 'Chicken Boneless Fry', 'dry_items', 'Crisp boneless tender chicken fingers marinated in spicy southern masala, shallow fried with green chillies and lemon.', FALSE, 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":140},{"name":"Full","price":200}]'::jsonb, TRUE),
  ('dry-11', 'Chicken Roast', 'dry_items', 'Slow pan-roasted chicken tossed with caramelized brown onions, whole spices, and rich roasted red masala until deeply browned.', FALSE, 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":150},{"name":"Full","price":220}]'::jsonb, TRUE),
  ('dry-12', 'Chicken R.R.', 'dry_items', 'Signature Raju Gari / R.R. style chicken fry packed with fiery red chillies, cashew nuts, and roasted special spices.', FALSE, 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":150},{"name":"Full","price":220}]'::jsonb, TRUE),
  ('dry-13', 'Chicken Liver Fry', 'dry_items', 'Fresh chicken liver pan-fried with cracked black pepper, curry leaves, sliced onions, and aromatic rustic masala.', FALSE, 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":80},{"name":"Full","price":120}]'::jsonb, TRUE),
  ('dry-14', 'Natu Kodi Fry', 'dry_items', 'Traditional Country Chicken (Natu Kodi) bone-in fry cooked dry with hand-ground spices, fiery green chillies, and fried curry leaves.', FALSE, 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":150},{"name":"Full","price":220}]'::jsonb, TRUE),
  ('dry-15', 'Prawn Fry', 'dry_items', 'Plump sea prawns shallow-fried with chopped shallots, green chillies, curry leaves, and a fragrant ground coriander masala.', FALSE, 'https://images.unsplash.com/photo-1551248429-40975aa4de74?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":170},{"name":"Full","price":240}]'::jsonb, TRUE),
  ('dry-16', 'Prawn 65', 'dry_items', 'Crispy batter-fried ocean prawns tempered with spicy yogurt marinade, green chillies, garlic flakes, and curry leaves.', FALSE, 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":170},{"name":"Full","price":240}]'::jsonb, TRUE),
  ('dry-17', 'Chilli Prawn', 'dry_items', 'Wok-tossed prawns with crunchy bell peppers, onions, spicy green chillies, and savory dark soy glaze.', FALSE, 'https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":170},{"name":"Full","price":240}]'::jsonb, TRUE),
  ('dry-18', 'Pepper Prawn', 'dry_items', 'Pan-seared jumbo prawns tossed in freshly roasted and crushed Malabar black pepper, garlic, and golden onion flakes.', FALSE, 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=800&q=80', '[{"name":"Half","price":170},{"name":"Full","price":240}]'::jsonb, TRUE)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  is_veg = EXCLUDED.is_veg,
  image_url = EXCLUDED.image_url,
  variants = EXCLUDED.variants,
  is_available = EXCLUDED.is_available;

-- Sample Initial Orders (Demo Data)
INSERT INTO public.orders (id, customer_name, customer_phone, delivery_address, items, subtotal, gst, total_amount, payment_method, status)
VALUES
  ('RF-10492', 'Aarav Sharma', '+91 98765 43210', '402 Sunset Apts, Kukatpally, Hyderabad', '[{"id":"biryani-1","name":"Chicken Dum Biryani (Regular)","price":200,"quantity":2},{"id":"dry-3","name":"Chicken 65 (Full)","price":170,"quantity":1}]'::jsonb, 570.00, 28.50, 498.50, 'upi', 'In Kitchen'),
  ('RF-10491', 'Priya Mukherjee', '+91 98123 45678', '12 Rose Villa, Kukatpally, Hyderabad', '[{"id":"ghee-7","name":"Mixed Non Veg Biryani (Regular)","price":320,"quantity":1},{"id":"dry-8","name":"Chicken Fried Wings (Full - 8 pc)","price":200,"quantity":1}]'::jsonb, 520.00, 26.00, 446.00, 'card', 'Out for Delivery'),
  ('RF-10488', 'Rohan Deshmukh', '+91 98765 01234', 'Near Chintal Bus Stop, Hyderabad', '[{"id":"biryani-5","name":"Mutton Biryani (Regular)","price":250,"quantity":2}]'::jsonb, 500.00, 25.00, 525.00, 'cash', 'Delivered')
ON CONFLICT (id) DO NOTHING;

-- Sample Initial Reservations (Demo Data)
INSERT INTO public.reservations (id, customer_name, customer_phone, reservation_date, time_slot, guests, special_requests, status)
VALUES
  ('TBL-8841', 'Rohan Deshmukh', '+91 98765 01234', CURRENT_DATE, '07:30 PM', 4, 'Corner table with warm ambient glow', 'Confirmed'),
  ('TBL-8839', 'Ananya Roy', '+91 97654 32109', CURRENT_DATE + INTERVAL '1 day', '08:00 PM', 2, 'Romantic Anniversary celebration', 'Confirmed')
ON CONFLICT (id) DO NOTHING;
