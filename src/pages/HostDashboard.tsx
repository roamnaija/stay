import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, BarChart3, TrendingUp, Home, CheckCircle, Clock, Users, Upload, Loader, Star, Eye, EyeOff, Edit2, FileText, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Property, Booking, HostDocument, COMMISSION_TIERS, tierFromRate } from '../types';
import Footer from '../components/Footer';

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu', 'Abeokuta', 'Calabar', 'Warri', 'Benin City'];
const AMENITY_OPTIONS = ['WiFi', 'AC', 'Pool', 'Parking', 'TV', 'Generator', 'Security', 'Kitchen', 'Gym', 'Laundry'];
const PROPERTY_TYPES = ['apartment', 'house', 'villa', 'hotel', 'shortlet'];

const PROPERTY_IMAGES = [
  'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/2029722/pexels-photo-2029722.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/261169/pexels-photo-261169.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/2844474/pexels-photo-2844474.jpeg?auto=compress&cs=tinysrgb&w=800',
];

const DOC_TYPES = [
  { key: 'national_id',    label: 'National ID / International Passport',  icon: '🪪' },
  { key: 'property_proof', label: 'Proof of Property Ownership / Tenancy',  icon: '🏠' },
  { key: 'business_reg',   label: 'Business Registration (optional)',        icon: '📋' },
];

interface FormData {
  title: string; description: string; city: string; address: string;
  price_per_night: string; bedrooms: string; bathrooms: string; max_guests: string;
  property_type: string; amenities: string[]; image_url: string; commission_rate: number;
}

const INITIAL_FORM: FormData = {
  title: '', description: '', city: '', address: '',
  price_per_night: '', bedrooms: '1', bathrooms: '1', max_guests: '2',
  property_type: 'apartment', amenities: [], image_url: '', commission_rate: 5,
};

type Tab = 'overview' | 'listings' | 'add' | 'documents';

export default function HostDashboard() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('overview');
  const [properties, setProperties] = useState<Property[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [documents, setDocuments] = useState<HostDocument[]>([]);
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);
  const [selectedImg, setSelectedImg] = useState(0);
  const [dataLoading, setDataLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pauseLoading, setPauseLoading] = useState<string | null>(null);

  // Document upload state
  const [docUrl, setDocUrl] = useState('');
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('national_id');
  const [docLoading, setDocLoading] = useState(false);
  const [docSuccess, setDocSuccess] = useState('');
  const [docError, setDocError] = useState('');

  const fetchData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    const propIds = (await supabase.from('properties').select('id').eq('host_id', user.id)).data?.map(p => p.id) || [];
    const [propsRes, bookRes, docsRes] = await Promise.all([
      supabase.from('properties').select('*').eq('host_id', user.id).order('created_at', { ascending: false }),
      propIds.length > 0
        ? supabase.from('bookings')
            .select('*, properties(title, price_per_night)')
            .in('property_id', propIds)
            .order('created_at', { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [] }),
      supabase.from('host_documents').select('*').eq('host_id', user.id).order('created_at', { ascending: false }),
    ]);
    setProperties(propsRes.data || []);
    setBookings((bookRes as any).data || []);
    setDocuments(docsRes.data || []);
    setDataLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading && !user) { navigate('/'); return; }
    if (!authLoading && profile && profile.role !== 'host' && profile.role !== 'admin') { navigate('/'); return; }
    if (user) fetchData();
  }, [user, profile, authLoading, navigate, fetchData]);

  const totalEarnings = bookings
    .filter(b => b.status === 'confirmed')
    .reduce((sum, b) => sum + b.total_price, 0);

  const totalGuests = bookings.filter(b => b.status === 'confirmed').reduce((s, b) => s + b.guests_count, 0);

  const toggleAmenity = (a: string) => {
    setForm(f => ({
      ...f,
      amenities: f.amenities.includes(a) ? f.amenities.filter(x => x !== a) : [...f.amenities, a],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.city || !form.price_per_night) {
      setFormError('Please fill in all required fields');
      return;
    }
    const price = parseFloat(form.price_per_night);
    if (isNaN(price) || price <= 0) { setFormError('Enter a valid price per night'); return; }
    setFormLoading(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      city: form.city,
      address: form.address.trim(),
      price_per_night: price,
      bedrooms: parseInt(form.bedrooms),
      bathrooms: parseInt(form.bathrooms),
      max_guests: parseInt(form.max_guests),
      property_type: form.property_type,
      amenities: form.amenities,
      image_url: form.image_url || PROPERTY_IMAGES[selectedImg],
      commission_rate: form.commission_rate,
    };

    let error;
    if (editingId) {
      ({ error } = await supabase.from('properties').update(payload).eq('id', editingId).eq('host_id', user!.id));
    } else {
      ({ error } = await supabase.from('properties').insert({ ...payload, status: 'pending' }));
    }

    setFormLoading(false);
    if (error) { setFormError(error.message); return; }
    setFormSuccess(true);
    setForm(INITIAL_FORM);
    setSelectedImg(0);
    setEditingId(null);
    fetchData();
    setTimeout(() => { setFormSuccess(false); setTab('listings'); }, 2500);
  };

  const startEdit = (p: Property) => {
    setForm({
      title: p.title, description: p.description || '', city: p.city, address: p.address || '',
      price_per_night: String(p.price_per_night), bedrooms: String(p.bedrooms),
      bathrooms: String(p.bathrooms), max_guests: String(p.max_guests),
      property_type: p.property_type, amenities: p.amenities || [],
      image_url: p.image_url || '', commission_rate: p.commission_rate || 5,
    });
    setEditingId(p.id);
    setTab('add');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const togglePause = async (p: Property) => {
    setPauseLoading(p.id);
    await supabase.from('properties').update({ is_paused: !p.is_paused }).eq('id', p.id).eq('host_id', user!.id);
    setPauseLoading(null);
    fetchData();
  };

  const handleDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocError('');
    if (!docUrl.trim()) { setDocError('Please enter a document URL'); return; }
    setDocLoading(true);
    const { error } = await supabase.from('host_documents').insert({
      host_id: user!.id,
      doc_type: docType,
      doc_url: docUrl.trim(),
      doc_name: docName.trim() || DOC_TYPES.find(d => d.key === docType)?.label || docType,
      status: 'pending',
    });
    setDocLoading(false);
    if (error) { setDocError(error.message); return; }
    setDocSuccess('Document submitted for review!');
    setDocUrl('');
    setDocName('');
    fetchData();
    setTimeout(() => setDocSuccess(''), 3000);
  };

  if (authLoading || dataLoading) return (
    <div className="dashboard-loading">
      <div className="loading-spinner" />
      <p>Loading your dashboard...</p>
    </div>
  );

  const approved = properties.filter(p => p.status === 'approved');
  const pending = properties.filter(p => p.status === 'pending');

  return (
    <div className="dashboard-page">
      <div className="dashboard-header-band">
        <div className="container">
          <div className="dashboard-header-content">
            <div>
              <h1>Host Dashboard</h1>
              <p>Welcome back, {profile?.full_name?.split(' ')[0] || 'Host'}</p>
            </div>
            <div className="header-right-actions">
              {(profile?.roam_points ?? 0) > 0 && (
                <div className="host-points-badge">🏆 {profile!.roam_points} RoamPoints</div>
              )}
              <button className="btn-primary" onClick={() => { setEditingId(null); setForm(INITIAL_FORM); setTab('add'); }}>
                <PlusCircle size={16} /> List New Property
              </button>
            </div>
          </div>

          <div className="dashboard-tabs">
            {(['overview', 'listings', 'add', 'documents'] as Tab[]).map(t => (
              <button key={t} className={`dash-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                {t === 'overview' ? 'Overview'
                  : t === 'listings' ? 'My Listings'
                  : t === 'add' ? (editingId ? 'Edit Property' : 'Add Property')
                  : 'Documents'}
                {t === 'documents' && documents.filter(d => d.status === 'pending').length > 0 && (
                  <span className="tab-badge">{documents.filter(d => d.status === 'pending').length}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="container dashboard-body">
        {tab === 'overview' && (
          <div className="overview-content">
            <div className="stats-grid">
              <div className="stat-card primary">
                <div className="stat-icon"><TrendingUp size={24} /></div>
                <div>
                  <div className="stat-value">₦{totalEarnings.toLocaleString()}</div>
                  <div className="stat-label">Total Earnings</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon"><BarChart3 size={24} /></div>
                <div>
                  <div className="stat-value">{bookings.filter(b => b.status === 'confirmed').length}</div>
                  <div className="stat-label">Total Bookings</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon"><Users size={24} /></div>
                <div>
                  <div className="stat-value">{totalGuests}</div>
                  <div className="stat-label">Guests Received</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon"><CheckCircle size={24} /></div>
                <div>
                  <div className="stat-value">{approved.length}</div>
                  <div className="stat-label">Live Listings</div>
                </div>
              </div>
            </div>

            {/* Host tier info */}
            {profile && (
              <div className="host-tier-banner">
                <div className="htb-left">
                  <span className={`tier-badge-lg tier-${tierFromRate(
                    properties.length > 0 ? Math.max(...properties.map(p => p.commission_rate || 5)) : 5
                  )}`}>
                    {properties.length > 0
                      ? COMMISSION_TIERS.find(t => t.rate === Math.max(...properties.map(p => p.commission_rate || 5)))?.label || 'Standard'
                      : 'Standard'} Host
                  </span>
                  <div>
                    <p>Commission tier determines your search visibility. Higher tiers = more bookings.</p>
                    <button className="inline-link" onClick={() => { setEditingId(null); setForm(INITIAL_FORM); setTab('add'); }}>
                      Upgrade a listing's tier →
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="dashboard-section">
              <h2>Recent Bookings</h2>
              {bookings.length === 0 ? (
                <div className="empty-dash">
                  <Home size={32} />
                  <p>No bookings yet. Once guests book your properties, they'll appear here.</p>
                </div>
              ) : (
                <div className="bookings-table-wrap">
                  <table className="bookings-table">
                    <thead>
                      <tr>
                        <th>Guest</th>
                        <th>Property</th>
                        <th>Check-in</th>
                        <th>Check-out</th>
                        <th>Amount</th>
                        <th>Payment</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map(b => (
                        <tr key={b.id}>
                          <td>{b.guest_name || (b.profiles as any)?.full_name || 'Guest'}</td>
                          <td>{(b.properties as any)?.title || '—'}</td>
                          <td>{b.check_in}</td>
                          <td>{b.check_out}</td>
                          <td>₦{b.total_price.toLocaleString()}</td>
                          <td>
                            <span className={`payment-pill ${b.payment_method === 'pay_at_property' ? 'pay-property' : 'pay-online'}`}>
                              {b.payment_method === 'pay_at_property' ? 'On Arrival' : 'Online'}
                            </span>
                          </td>
                          <td><span className={`status-pill status-${b.status}`}>{b.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'listings' && (
          <div>
            <div className="listings-header">
              <h2>My Properties</h2>
              <button className="btn-primary btn-sm" onClick={() => { setEditingId(null); setForm(INITIAL_FORM); setTab('add'); }}>
                <PlusCircle size={14} /> Add New
              </button>
            </div>

            {properties.length === 0 ? (
              <div className="empty-dash">
                <Home size={32} />
                <p>You haven't listed any properties yet.</p>
                <button className="btn-primary" onClick={() => setTab('add')}>List your first property</button>
              </div>
            ) : (
              <div className="listings-grid">
                {properties.map(p => {
                  const tier = tierFromRate(p.commission_rate || 5);
                  const tierInfo = COMMISSION_TIERS.find(t => t.tier === tier);
                  return (
                    <div key={p.id} className={`listing-item ${p.is_paused ? 'paused' : ''}`}>
                      <div className="listing-img-wrap">
                        <img
                          src={p.image_url || PROPERTY_IMAGES[0]}
                          alt={p.title}
                          className="listing-img"
                          onError={e => { (e.target as HTMLImageElement).src = PROPERTY_IMAGES[0]; }}
                        />
                        {p.is_paused && <div className="paused-overlay">Paused</div>}
                        <span className={`listing-tier-badge tier-${tier}`}>{tierInfo?.label}</span>
                      </div>
                      <div className="listing-item-body">
                        <div className="listing-item-top">
                          <h3>{p.title}</h3>
                          <span className={`status-pill status-${p.status}`}>{p.status}</span>
                        </div>
                        <p className="listing-city">{p.city} · {p.property_type}</p>
                        <p className="listing-price">₦{p.price_per_night.toLocaleString()}/night</p>
                        {p.avg_rating > 0 && (
                          <div className="listing-rating">
                            <Star size={13} fill="#F5A623" stroke="#F5A623" />
                            <span>{p.avg_rating.toFixed(1)} ({p.review_count} reviews)</span>
                          </div>
                        )}
                        {p.status === 'pending' && (
                          <div className="pending-banner">
                            <Clock size={14} />
                            Pending Admin Verification — reviewing within 24h
                          </div>
                        )}
                        <div className="listing-actions">
                          <button className="listing-action-btn edit" onClick={() => startEdit(p)}>
                            <Edit2 size={13} /> Edit
                          </button>
                          <button
                            className={`listing-action-btn ${p.is_paused ? 'resume' : 'pause'}`}
                            onClick={() => togglePause(p)}
                            disabled={pauseLoading === p.id}
                          >
                            {pauseLoading === p.id ? <Loader size={13} className="spin" /> : p.is_paused ? <Eye size={13} /> : <EyeOff size={13} />}
                            {p.is_paused ? 'Resume' : 'Pause'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'add' && (
          <div className="add-property-wrap">
            <div className="add-property-card">
              <h2>{editingId ? 'Edit Property' : 'List a New Property'}</h2>
              <p className="add-sub">
                {editingId
                  ? 'Update your property details below.'
                  : 'Fill in the details below. Your listing will be reviewed within 24 hours.'}
              </p>

              {formSuccess && (
                <div className="alert-success large">
                  <CheckCircle size={20} />
                  <div>
                    <strong>{editingId ? 'Property updated!' : 'Property submitted!'}</strong>
                    <p>{editingId ? 'Changes saved.' : 'Pending Admin Verification. We\'ll review within 24 hours.'}</p>
                  </div>
                </div>
              )}
              {formError && <div className="alert-error">{formError}</div>}

              <form onSubmit={handleSubmit} className="add-property-form">
                <div className="form-group">
                  <label>Property Title *</label>
                  <input type="text" placeholder="e.g. Luxury 3-Bedroom Apartment in Lekki"
                    value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
                </div>

                <div className="form-group">
                  <label>Description *</label>
                  <textarea rows={4} placeholder="Describe what makes your property special..."
                    value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} required />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>City *</label>
                    <select value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} required>
                      <option value="">Select city</option>
                      {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Property Type</label>
                    <select value={form.property_type} onChange={e => setForm(f => ({ ...f, property_type: e.target.value }))}>
                      {PROPERTY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Address</label>
                  <input type="text" placeholder="e.g. 14 Admiralty Way, Lekki Phase 1"
                    value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
                </div>

                <div className="form-row three-col">
                  <div className="form-group">
                    <label>Bedrooms</label>
                    <input type="number" min="1" max="20" value={form.bedrooms}
                      onChange={e => setForm(f => ({ ...f, bedrooms: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label>Bathrooms</label>
                    <input type="number" min="1" max="20" value={form.bathrooms}
                      onChange={e => setForm(f => ({ ...f, bathrooms: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label>Max Guests</label>
                    <input type="number" min="1" max="50" value={form.max_guests}
                      onChange={e => setForm(f => ({ ...f, max_guests: e.target.value }))} />
                  </div>
                </div>

                <div className="form-group">
                  <label>Price per Night (₦) *</label>
                  <div className="price-input-wrap">
                    <span className="price-prefix">₦</span>
                    <input type="number" min="1000" placeholder="e.g. 45000"
                      value={form.price_per_night} onChange={e => setForm(f => ({ ...f, price_per_night: e.target.value }))} required />
                  </div>
                </div>

                {/* Commission tier selector */}
                <div className="form-group">
                  <label>Visibility Tier (Commission Rate)</label>
                  <p className="form-hint">Higher commission = better placement in search results and homepage.</p>
                  <div className="commission-tier-selector">
                    {COMMISSION_TIERS.map(t => (
                      <button
                        key={t.rate}
                        type="button"
                        className={`tier-option tier-opt-${t.color} ${form.commission_rate === t.rate ? 'selected' : ''}`}
                        onClick={() => setForm(f => ({ ...f, commission_rate: t.rate }))}
                      >
                        <div className="tier-opt-top">
                          <span className="tier-opt-label">{t.label}</span>
                          <span className="tier-opt-rate">{t.rate}%</span>
                        </div>
                        <p className="tier-opt-desc">{t.desc}</p>
                        {form.commission_rate === t.rate && <CheckCircle size={16} className="tier-opt-check" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Amenities</label>
                  <div className="amenities-selector">
                    {AMENITY_OPTIONS.map(a => (
                      <button key={a} type="button"
                        className={`amenity-toggle ${form.amenities.includes(a) ? 'selected' : ''}`}
                        onClick={() => toggleAmenity(a)}>
                        {form.amenities.includes(a) && <CheckCircle size={12} />} {a}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Property Image</label>
                  <div className="image-gallery-picker">
                    {PROPERTY_IMAGES.map((img, i) => (
                      <button key={i} type="button"
                        className={`img-thumb ${selectedImg === i && !form.image_url ? 'selected' : ''}`}
                        onClick={() => { setSelectedImg(i); setForm(f => ({ ...f, image_url: '' })); }}>
                        <img src={img} alt={`Option ${i + 1}`} />
                        {selectedImg === i && !form.image_url && (
                          <div className="img-selected-overlay"><CheckCircle size={18} /></div>
                        )}
                      </button>
                    ))}
                  </div>
                  <input type="url" placeholder="Or paste your own image URL"
                    value={form.image_url} onChange={e => setForm(f => ({ ...f, image_url: e.target.value }))} className="mt-2" />
                </div>

                {!editingId && (
                  <div className="pending-info-box">
                    <Clock size={16} />
                    <div>
                      <strong>Pending Admin Verification</strong>
                      <p>Your listing will show "Pending" until our team approves it. Usually under 24 hours.</p>
                    </div>
                  </div>
                )}

                <div className="form-submit-row">
                  <button type="submit" className="btn-primary btn-full btn-lg" disabled={formLoading}>
                    {formLoading ? <><Loader size={16} className="spin" /> Saving...</> : editingId ? 'Save Changes' : 'Submit Listing for Review'}
                  </button>
                  {editingId && (
                    <button type="button" className="btn-outline btn-full" onClick={() => { setEditingId(null); setForm(INITIAL_FORM); setTab('listings'); }}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {tab === 'documents' && (
          <div className="documents-section">
            <div className="docs-header">
              <h2>Verification Documents</h2>
              <p>Submit your documents for account verification. Verified hosts gain more trust from guests.</p>
            </div>

            {profile?.document_verification_status && (
              <div className={`doc-verification-status status-box-${profile.document_verification_status}`}>
                {profile.document_verification_status === 'verified' ? (
                  <><CheckCircle size={18} /> Your account is fully verified</>
                ) : profile.document_verification_status === 'pending' ? (
                  <><Clock size={18} /> Verification in progress — our team is reviewing your documents</>
                ) : (
                  <><AlertCircle size={18} /> Account unverified — submit documents to get verified</>
                )}
              </div>
            )}

            <div className="doc-submit-card">
              <h3>Submit a Document</h3>
              {docSuccess && <div className="alert-success">{docSuccess}</div>}
              {docError && <div className="alert-error">{docError}</div>}
              <form onSubmit={handleDocSubmit}>
                <div className="form-group">
                  <label>Document Type</label>
                  <select value={docType} onChange={e => setDocType(e.target.value)}>
                    {DOC_TYPES.map(d => <option key={d.key} value={d.key}>{d.icon} {d.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Document Name (optional)</label>
                  <input type="text" placeholder="e.g. Chukwuemeka National ID"
                    value={docName} onChange={e => setDocName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Document URL *</label>
                  <input type="url" placeholder="https://drive.google.com/..."
                    value={docUrl} onChange={e => setDocUrl(e.target.value)} required />
                  <p className="form-hint">Upload to Google Drive / Dropbox and paste the shareable link here.</p>
                </div>
                <button type="submit" className="btn-primary" disabled={docLoading}>
                  {docLoading ? <><Loader size={14} className="spin" /> Submitting...</> : <><Upload size={14} /> Submit Document</>}
                </button>
              </form>
            </div>

            {documents.length > 0 && (
              <div className="submitted-docs">
                <h3>Submitted Documents</h3>
                <div className="doc-list">
                  {documents.map(d => (
                    <div key={d.id} className="doc-item">
                      <FileText size={20} className="doc-item-icon" />
                      <div className="doc-item-body">
                        <strong>{d.doc_name}</strong>
                        <span className="doc-type-label">{DOC_TYPES.find(t => t.key === d.doc_type)?.label || d.doc_type}</span>
                        {d.admin_note && <p className="doc-admin-note">{d.admin_note}</p>}
                      </div>
                      <span className={`doc-status-badge doc-${d.status}`}>
                        {d.status === 'approved' ? <CheckCircle size={13} /> : d.status === 'pending' ? <Clock size={13} /> : <AlertCircle size={13} />}
                        {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
