export type UserRole = 'guest' | 'host' | 'admin';
export type PropertyStatus = 'pending' | 'approved' | 'rejected';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';
export type PropertyType = 'apartment' | 'house' | 'villa' | 'hotel' | 'shortlet';
export type HostTier = 'standard' | 'premium' | 'elite' | 'elite_plus';
export type DocumentStatus = 'pending' | 'approved' | 'rejected';
export type DocType = 'national_id' | 'property_proof' | 'business_reg';
export type PaymentMethod = 'pay_at_property' | 'paystack';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  avatar_url?: string;
  host_tier: HostTier;
  total_guests_received: number;
  document_verification_status: 'unverified' | 'pending' | 'verified';
  roam_points: number;
  created_at: string;
}

export interface Property {
  id: string;
  host_id: string;
  title: string;
  description: string;
  city: string;
  address: string;
  price_per_night: number;
  image_url: string;
  amenities: string[];
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  property_type: PropertyType;
  status: PropertyStatus;
  commission_rate: number;
  avg_rating: number;
  review_count: number;
  is_paused: boolean;
  created_at: string;
  profiles?: Profile;
}

export interface Booking {
  id: string;
  property_id: string;
  guest_id?: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  total_price: number;
  status: BookingStatus;
  payment_method: PaymentMethod;
  payment_reference?: string;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  created_at: string;
  properties?: Property;
  profiles?: Profile;
}

export interface HostDocument {
  id: string;
  host_id: string;
  doc_type: DocType;
  doc_url: string;
  doc_name: string;
  status: DocumentStatus;
  admin_note?: string;
  created_at: string;
  profiles?: Profile;
}

export interface PropertyReview {
  id: string;
  property_id: string;
  booking_id?: string;
  guest_id: string;
  rating: number;
  cleanliness_rating?: number;
  location_rating?: number;
  value_rating?: number;
  comment?: string;
  created_at: string;
  profiles?: Profile;
}

export interface Wishlist {
  id: string;
  user_id: string;
  property_id: string;
  created_at: string;
  properties?: Property;
}

export const COMMISSION_TIERS = [
  { rate: 5,  tier: 'standard'  as HostTier, label: 'Standard',   color: 'gray',  desc: 'Normal listing placement' },
  { rate: 10, tier: 'premium'   as HostTier, label: 'Premium',    color: 'blue',  desc: 'Boosted visibility in search' },
  { rate: 15, tier: 'elite'     as HostTier, label: 'Elite',      color: 'gold',  desc: 'Featured badge + priority placement' },
  { rate: 20, tier: 'elite_plus'as HostTier, label: 'Sponsored',  color: 'green', desc: 'Top of all search results + homepage' },
] as const;

export function tierFromRate(rate: number): HostTier {
  if (rate >= 20) return 'elite_plus';
  if (rate >= 15) return 'elite';
  if (rate >= 10) return 'premium';
  return 'standard';
}
