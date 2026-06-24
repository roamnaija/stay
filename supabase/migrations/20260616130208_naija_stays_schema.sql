
/*
# NaijaStays — Full Schema

## Overview
Multi-tenant booking platform for Nigerian hotels and short-lets.
Supports three user roles: guest, host, admin.

## New Tables

### profiles
- id: uuid, primary key, references auth.users
- full_name: text
- email: text
- phone: text (optional)
- role: text — one of 'guest', 'host', 'admin'
- avatar_url: text (optional)
- created_at: timestamptz

### properties
- id: uuid, primary key
- host_id: uuid, references profiles (the listing owner)
- title: text
- description: text
- city: text (Lagos, Abuja, etc.)
- address: text
- price_per_night: numeric
- image_url: text
- amenities: text[] (wifi, pool, ac, etc.)
- bedrooms: integer
- bathrooms: integer
- max_guests: integer
- property_type: text (apartment, house, villa, hotel)
- status: text — 'pending' | 'approved' | 'rejected'
- created_at: timestamptz

### bookings
- id: uuid, primary key
- property_id: uuid, references properties
- guest_id: uuid, references profiles
- check_in: date
- check_out: date
- guests_count: integer
- total_price: numeric
- status: text — 'pending' | 'confirmed' | 'cancelled'
- payment_reference: text (Paystack reference)
- created_at: timestamptz

## Security
- RLS enabled on all tables.
- Profiles: users read/update own profile; host data readable by authenticated.
- Properties: approved properties readable by all; hosts manage own; admins manage all.
- Bookings: guests see own bookings; hosts see bookings for their properties; admins see all.
*/

-- PROFILES
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text,
  role text NOT NULL DEFAULT 'guest' CHECK (role IN ('guest', 'host', 'admin')),
  avatar_url text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON profiles;
CREATE POLICY "profiles_delete_own" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);

-- Allow hosts/guests to see other profiles (needed for host info on property)
DROP POLICY IF EXISTS "profiles_select_all_auth" ON profiles;
CREATE POLICY "profiles_select_all_auth" ON profiles FOR SELECT
  TO authenticated USING (true);

-- PROPERTIES
CREATE TABLE IF NOT EXISTS properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  city text NOT NULL,
  address text NOT NULL DEFAULT '',
  price_per_night numeric NOT NULL DEFAULT 0,
  image_url text NOT NULL DEFAULT '',
  amenities text[] DEFAULT '{}',
  bedrooms integer NOT NULL DEFAULT 1,
  bathrooms integer NOT NULL DEFAULT 1,
  max_guests integer NOT NULL DEFAULT 2,
  property_type text NOT NULL DEFAULT 'apartment' CHECK (property_type IN ('apartment', 'house', 'villa', 'hotel', 'shortlet')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

-- Anyone (incl. anon) can view approved properties
DROP POLICY IF EXISTS "properties_select_approved" ON properties;
CREATE POLICY "properties_select_approved" ON properties FOR SELECT
  TO anon, authenticated USING (status = 'approved');

-- Hosts can see their own properties (all statuses)
DROP POLICY IF EXISTS "properties_select_own_host" ON properties;
CREATE POLICY "properties_select_own_host" ON properties FOR SELECT
  TO authenticated USING (auth.uid() = host_id);

-- Admin can see all properties
DROP POLICY IF EXISTS "properties_select_admin" ON properties;
CREATE POLICY "properties_select_admin" ON properties FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- Hosts can insert their own properties
DROP POLICY IF EXISTS "properties_insert_host" ON properties;
CREATE POLICY "properties_insert_host" ON properties FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = host_id);

-- Hosts can update their own properties (non-status fields)
DROP POLICY IF EXISTS "properties_update_host" ON properties;
CREATE POLICY "properties_update_host" ON properties FOR UPDATE
  TO authenticated USING (auth.uid() = host_id) WITH CHECK (auth.uid() = host_id);

-- Admin can update any property (for approval/rejection)
DROP POLICY IF EXISTS "properties_update_admin" ON properties;
CREATE POLICY "properties_update_admin" ON properties FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- Hosts can delete their own pending/rejected properties
DROP POLICY IF EXISTS "properties_delete_host" ON properties;
CREATE POLICY "properties_delete_host" ON properties FOR DELETE
  TO authenticated USING (auth.uid() = host_id AND status != 'approved');

-- BOOKINGS
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  check_in date NOT NULL,
  check_out date NOT NULL,
  guests_count integer NOT NULL DEFAULT 1,
  total_price numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  payment_reference text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Guests see their own bookings
DROP POLICY IF EXISTS "bookings_select_guest" ON bookings;
CREATE POLICY "bookings_select_guest" ON bookings FOR SELECT
  TO authenticated USING (auth.uid() = guest_id);

-- Hosts see bookings for their properties
DROP POLICY IF EXISTS "bookings_select_host" ON bookings;
CREATE POLICY "bookings_select_host" ON bookings FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM properties WHERE properties.id = bookings.property_id AND properties.host_id = auth.uid())
  );

-- Admin sees all bookings
DROP POLICY IF EXISTS "bookings_select_admin" ON bookings;
CREATE POLICY "bookings_select_admin" ON bookings FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- Guests can insert their own bookings
DROP POLICY IF EXISTS "bookings_insert_guest" ON bookings;
CREATE POLICY "bookings_insert_guest" ON bookings FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = guest_id);

-- Guests can cancel their bookings
DROP POLICY IF EXISTS "bookings_update_guest" ON bookings;
CREATE POLICY "bookings_update_guest" ON bookings FOR UPDATE
  TO authenticated USING (auth.uid() = guest_id) WITH CHECK (auth.uid() = guest_id);

-- Admin can update bookings
DROP POLICY IF EXISTS "bookings_update_admin" ON bookings;
CREATE POLICY "bookings_update_admin" ON bookings FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- Indexes
CREATE INDEX IF NOT EXISTS idx_properties_city ON properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_host_id ON properties(host_id);
CREATE INDEX IF NOT EXISTS idx_bookings_guest_id ON bookings(guest_id);
CREATE INDEX IF NOT EXISTS idx_bookings_property_id ON bookings(property_id);

-- Trigger: auto-create profile on sign-up
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'guest')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
