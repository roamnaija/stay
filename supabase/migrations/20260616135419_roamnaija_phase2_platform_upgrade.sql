
/*
# RoamNaija Stays — Phase 2: Full Platform Upgrade

## Overview
Adds document verification, commission/visibility tiers, anonymous bookings,
guest reviews, wishlists, property availability calendars, and RoamPoints loyalty.

## New Tables
1. host_documents — Document verification uploads (ID, property proof, business cert)
2. property_reviews — Star ratings and written reviews from guests
3. wishlists — Saved/favourite properties per authenticated user
4. property_availability — Host-blocked dates per property calendar

## Modified Tables
5. bookings — Added payment_method, guest_name/email/phone, made guest_id nullable (anonymous bookings)
6. properties — Added commission_rate (visibility boost), avg_rating, review_count, is_paused
7. profiles — Added host_tier, total_guests_received, document_verification_status, roam_points

## Security
- Updated bookings INSERT policy to allow anonymous (anon role) bookings
- New RLS policies for all four new tables
- Trigger to auto-update property avg_rating + review_count on review changes
- Trigger to keep total_guests_received in sync on booking changes

## Important Notes
1. commission_rate drives search ranking — higher % = higher placement
2. Anonymous bookings have guest_id = NULL; guest contact stored in guest_name/email/phone
3. is_paused = true hides a property from all public queries
4. RoamPoints: 1 point per ₦1,000 spent, awarded on confirmed bookings
*/

-- ===== MODIFY EXISTING TABLES =====

-- bookings: support anonymous bookings + pay-at-property
ALTER TABLE bookings ALTER COLUMN guest_id DROP NOT NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'pay_at_property';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS guest_name text;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS guest_email text;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS guest_phone text;

-- Add check constraint if it doesn't exist
DO $$ BEGIN
  ALTER TABLE bookings ADD CONSTRAINT bookings_payment_method_check
    CHECK (payment_method IN ('pay_at_property', 'paystack'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- properties: commission tier, rating cache, pause toggle
ALTER TABLE properties ADD COLUMN IF NOT EXISTS commission_rate numeric NOT NULL DEFAULT 5;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS avg_rating numeric NOT NULL DEFAULT 0;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS review_count integer NOT NULL DEFAULT 0;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_paused boolean NOT NULL DEFAULT false;

-- profiles: host tier, guest count cache, doc status, loyalty points
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS host_tier text NOT NULL DEFAULT 'standard';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_guests_received integer NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS document_verification_status text NOT NULL DEFAULT 'unverified';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS roam_points integer NOT NULL DEFAULT 0;

-- ===== NEW TABLE: host_documents =====

CREATE TABLE IF NOT EXISTS host_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  doc_url text NOT NULL,
  doc_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  created_at timestamptz DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE host_documents ADD CONSTRAINT host_doc_type_check
    CHECK (doc_type IN ('national_id', 'property_proof', 'business_reg'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE host_documents ADD CONSTRAINT host_doc_status_check
    CHECK (status IN ('pending', 'approved', 'rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE host_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "host_docs_select_own" ON host_documents;
CREATE POLICY "host_docs_select_own" ON host_documents FOR SELECT
  TO authenticated USING (auth.uid() = host_id);

DROP POLICY IF EXISTS "host_docs_select_admin" ON host_documents;
CREATE POLICY "host_docs_select_admin" ON host_documents FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

DROP POLICY IF EXISTS "host_docs_insert_own" ON host_documents;
CREATE POLICY "host_docs_insert_own" ON host_documents FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "host_docs_update_admin" ON host_documents;
CREATE POLICY "host_docs_update_admin" ON host_documents FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "host_docs_delete_own" ON host_documents;
CREATE POLICY "host_docs_delete_own" ON host_documents FOR DELETE
  TO authenticated USING (auth.uid() = host_id AND status = 'pending');

-- ===== NEW TABLE: property_reviews =====

CREATE TABLE IF NOT EXISTS property_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  guest_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL,
  cleanliness_rating integer,
  location_rating integer,
  value_rating integer,
  comment text,
  created_at timestamptz DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE property_reviews ADD CONSTRAINT reviews_rating_check CHECK (rating >= 1 AND rating <= 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE property_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_select_all" ON property_reviews;
CREATE POLICY "reviews_select_all" ON property_reviews FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "reviews_insert_auth" ON property_reviews;
CREATE POLICY "reviews_insert_auth" ON property_reviews FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = guest_id);

DROP POLICY IF EXISTS "reviews_delete_admin" ON property_reviews;
CREATE POLICY "reviews_delete_admin" ON property_reviews FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- ===== NEW TABLE: wishlists =====

CREATE TABLE IF NOT EXISTS wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, property_id)
);

ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wishlists_select_own" ON wishlists;
CREATE POLICY "wishlists_select_own" ON wishlists FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_insert_own" ON wishlists;
CREATE POLICY "wishlists_insert_own" ON wishlists FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_delete_own" ON wishlists;
CREATE POLICY "wishlists_delete_own" ON wishlists FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- ===== NEW TABLE: property_availability =====

CREATE TABLE IF NOT EXISTS property_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  blocked_date date NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(property_id, blocked_date)
);

ALTER TABLE property_availability ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "availability_select_all" ON property_availability;
CREATE POLICY "availability_select_all" ON property_availability FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "availability_insert_host" ON property_availability;
CREATE POLICY "availability_insert_host" ON property_availability FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM properties WHERE properties.id = property_id AND properties.host_id = auth.uid())
  );

DROP POLICY IF EXISTS "availability_delete_host" ON property_availability;
CREATE POLICY "availability_delete_host" ON property_availability FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM properties p WHERE p.id = property_availability.property_id AND p.host_id = auth.uid())
  );

-- ===== UPDATE BOOKING INSERT POLICY (allow anonymous) =====

DROP POLICY IF EXISTS "bookings_insert_guest" ON bookings;
CREATE POLICY "bookings_insert_guest" ON bookings FOR INSERT
  TO anon, authenticated WITH CHECK (
    (auth.uid() IS NULL AND guest_id IS NULL) OR
    (auth.uid() IS NOT NULL AND (auth.uid() = guest_id OR guest_id IS NULL))
  );

-- ===== TRIGGER: auto-update property avg_rating + review_count =====

CREATE OR REPLACE FUNCTION sync_property_rating()
RETURNS trigger AS $$
DECLARE v_pid uuid;
BEGIN
  v_pid := COALESCE(NEW.property_id, OLD.property_id);
  UPDATE properties SET
    avg_rating   = COALESCE((SELECT AVG(rating)::numeric(10,2) FROM property_reviews WHERE property_id = v_pid), 0),
    review_count = (SELECT COUNT(*) FROM property_reviews WHERE property_id = v_pid)
  WHERE id = v_pid;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_property_rating ON property_reviews;
CREATE TRIGGER trg_sync_property_rating
  AFTER INSERT OR DELETE ON property_reviews
  FOR EACH ROW EXECUTE FUNCTION sync_property_rating();

-- ===== TRIGGER: keep total_guests_received in sync =====

CREATE OR REPLACE FUNCTION sync_host_guest_count()
RETURNS trigger AS $$
DECLARE v_host uuid;
BEGIN
  SELECT host_id INTO v_host FROM properties WHERE id = COALESCE(NEW.property_id, OLD.property_id);
  IF v_host IS NOT NULL THEN
    UPDATE profiles SET
      total_guests_received = COALESCE((
        SELECT SUM(b.guests_count)
        FROM bookings b JOIN properties p ON p.id = b.property_id
        WHERE p.host_id = v_host AND b.status = 'confirmed'
      ), 0)
    WHERE id = v_host;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_host_guests ON bookings;
CREATE TRIGGER trg_sync_host_guests
  AFTER INSERT OR UPDATE OF status, guests_count OR DELETE ON bookings
  FOR EACH ROW EXECUTE FUNCTION sync_host_guest_count();

-- ===== INDEXES =====

CREATE INDEX IF NOT EXISTS idx_properties_commission ON properties(commission_rate DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_properties_paused ON properties(is_paused) WHERE is_paused = false;
CREATE INDEX IF NOT EXISTS idx_host_docs_host ON host_documents(host_id);
CREATE INDEX IF NOT EXISTS idx_reviews_property ON property_reviews(property_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_availability_property_date ON property_availability(property_id, blocked_date);
