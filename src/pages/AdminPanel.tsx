import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, CheckCircle, XCircle, Clock, BarChart3, MapPin, Loader, Users, TrendingUp, FileText, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Property, HostDocument, COMMISSION_TIERS, tierFromRate } from '../types';
import Footer from '../components/Footer';

const FALLBACK = 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=400';

interface HostStat {
  id: string;
  full_name: string;
  email: string;
  total_guests_received: number;
  document_verification_status: string;
  roam_points: number;
  property_count: number;
  total_earnings: number;
  top_commission: number;
}

type Tab = 'pending' | 'all' | 'hosts' | 'documents' | 'stats';

export default function AdminPanel() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('pending');
  const [pending, setPending] = useState<Property[]>([]);
  const [all, setAll] = useState<Property[]>([]);
  const [hosts, setHosts] = useState<HostStat[]>([]);
  const [allDocs, setAllDocs] = useState<(HostDocument & { profiles: any })[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [docNote, setDocNote] = useState<Record<string, string>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [pendRes, allRes, hostsRes, docsRes, bookingsRes] = await Promise.all([
      supabase.from('properties').select('*, profiles(full_name, email)').eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('properties').select('*, profiles(full_name, email)').order('created_at', { ascending: false }).limit(100),
      supabase.from('profiles').select('*').eq('role', 'host').order('total_guests_received', { ascending: false }),
      supabase.from('host_documents').select('*, profiles(full_name, email)').order('created_at', { ascending: false }),
      supabase.from('bookings').select('property_id, total_price, status, properties(host_id)').eq('status', 'confirmed'),
    ]);

    setPending(pendRes.data || []);
    setAll(allRes.data || []);
    setAllDocs((docsRes.data || []) as any);

    // Build per-host stats
    const bookingData: any[] = bookingsRes.data || [];
    const earningsByHost: Record<string, number> = {};
    bookingData.forEach(b => {
      const hostId = (b.properties as any)?.host_id;
      if (hostId) earningsByHost[hostId] = (earningsByHost[hostId] || 0) + b.total_price;
    });

    const propsByHost: Record<string, { count: number; topCommission: number }> = {};
    (allRes.data || []).forEach((p: any) => {
      if (!p.host_id) return;
      if (!propsByHost[p.host_id]) propsByHost[p.host_id] = { count: 0, topCommission: 0 };
      propsByHost[p.host_id].count++;
      propsByHost[p.host_id].topCommission = Math.max(propsByHost[p.host_id].topCommission, p.commission_rate || 5);
    });

    const hostStats: HostStat[] = (hostsRes.data || []).map((h: any) => ({
      id: h.id,
      full_name: h.full_name,
      email: h.email,
      total_guests_received: h.total_guests_received || 0,
      document_verification_status: h.document_verification_status || 'unverified',
      roam_points: h.roam_points || 0,
      property_count: propsByHost[h.id]?.count || 0,
      total_earnings: earningsByHost[h.id] || 0,
      top_commission: propsByHost[h.id]?.topCommission || 5,
    }));
    setHosts(hostStats);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!authLoading && (!user || profile?.role !== 'admin')) navigate('/');
    if (user && profile?.role === 'admin') fetchData();
  }, [user, profile, authLoading, navigate, fetchData]);

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const updatePropertyStatus = async (id: string, status: 'approved' | 'rejected') => {
    setActionLoading(id + status);
    const { error } = await supabase.from('properties').update({ status }).eq('id', id);
    if (error) showToast('Action failed: ' + error.message, 'error');
    else { showToast(`Property ${status}`, 'success'); fetchData(); }
    setActionLoading(null);
  };

  const updateDocStatus = async (docId: string, status: 'approved' | 'rejected') => {
    setActionLoading(docId + status);
    const note = docNote[docId] || '';
    const { error } = await supabase.from('host_documents').update({ status, admin_note: note }).eq('id', docId);
    if (error) showToast('Failed: ' + error.message, 'error');
    else { showToast(`Document ${status}`, 'success'); fetchData(); }
    setActionLoading(null);
  };

  if (authLoading || loading) return (
    <div className="dashboard-loading">
      <div className="loading-spinner" />
      <p>Loading admin panel...</p>
    </div>
  );

  const approved = all.filter(p => p.status === 'approved');
  const rejected = all.filter(p => p.status === 'rejected');
  const pendingDocs = allDocs.filter(d => d.status === 'pending');
  const totalEarnings = hosts.reduce((s, h) => s + h.total_earnings, 0);

  return (
    <div className="dashboard-page">
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <XCircle size={16} />}
          {toast.msg}
        </div>
      )}

      <div className="dashboard-header-band admin-band">
        <div className="container">
          <div className="dashboard-header-content">
            <div>
              <div className="admin-title-row">
                <ShieldCheck size={24} />
                <h1>Admin Panel</h1>
              </div>
              <p>Manage properties, hosts, and documents</p>
            </div>
          </div>

          <div className="dashboard-tabs">
            <button className={`dash-tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
              Pending Review
              {pending.length > 0 && <span className="tab-badge">{pending.length}</span>}
            </button>
            <button className={`dash-tab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>
              All Listings
            </button>
            <button className={`dash-tab ${tab === 'hosts' ? 'active' : ''}`} onClick={() => setTab('hosts')}>
              Hosts
            </button>
            <button className={`dash-tab ${tab === 'documents' ? 'active' : ''}`} onClick={() => setTab('documents')}>
              Documents
              {pendingDocs.length > 0 && <span className="tab-badge">{pendingDocs.length}</span>}
            </button>
            <button className={`dash-tab ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>
              Statistics
            </button>
          </div>
        </div>
      </div>

      <div className="container dashboard-body">

        {tab === 'stats' && (
          <div>
            <div className="stats-grid">
              <div className="stat-card primary">
                <div className="stat-icon"><BarChart3 size={24} /></div>
                <div><div className="stat-value">{all.length}</div><div className="stat-label">Total Properties</div></div>
              </div>
              <div className="stat-card success">
                <div className="stat-icon"><CheckCircle size={24} /></div>
                <div><div className="stat-value">{approved.length}</div><div className="stat-label">Approved</div></div>
              </div>
              <div className="stat-card warning">
                <div className="stat-icon"><Clock size={24} /></div>
                <div><div className="stat-value">{pending.length}</div><div className="stat-label">Pending</div></div>
              </div>
              <div className="stat-card danger">
                <div className="stat-icon"><XCircle size={24} /></div>
                <div><div className="stat-value">{rejected.length}</div><div className="stat-label">Rejected</div></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon"><Users size={24} /></div>
                <div><div className="stat-value">{hosts.length}</div><div className="stat-label">Total Hosts</div></div>
              </div>
              <div className="stat-card primary">
                <div className="stat-icon"><TrendingUp size={24} /></div>
                <div><div className="stat-value">₦{totalEarnings.toLocaleString()}</div><div className="stat-label">Platform Earnings</div></div>
              </div>
            </div>
          </div>
        )}

        {tab === 'pending' && (
          <div>
            <div className="admin-section-header">
              <h2>Properties Pending Verification</h2>
              <p>{pending.length} listing{pending.length !== 1 ? 's' : ''} awaiting review</p>
            </div>

            {pending.length === 0 ? (
              <div className="empty-dash">
                <CheckCircle size={40} />
                <h3>All caught up!</h3>
                <p>No properties are currently pending verification.</p>
              </div>
            ) : (
              <div className="admin-listings">
                {pending.map(p => (
                  <div key={p.id} className="admin-listing-card">
                    <div className="admin-listing-img-wrap">
                      <img src={p.image_url || FALLBACK} alt={p.title} className="admin-listing-img"
                        onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }} />
                      <span className="status-pill status-pending admin-status">Pending</span>
                    </div>
                    <div className="admin-listing-body">
                      <div className="admin-listing-top">
                        <div>
                          <h3>{p.title}</h3>
                          <div className="admin-listing-meta">
                            <MapPin size={13} /> {p.city} · {p.property_type} · ₦{p.price_per_night.toLocaleString()}/night
                          </div>
                          <p className="admin-host-info">
                            By: <strong>{(p.profiles as any)?.full_name || 'Unknown'}</strong>
                            {(p.profiles as any)?.email && ` — ${(p.profiles as any).email}`}
                          </p>
                        </div>
                      </div>
                      {p.description && (
                        <p className="admin-desc">{p.description.slice(0, 150)}{p.description.length > 150 ? '...' : ''}</p>
                      )}
                      <div className="admin-listing-details">
                        <span>{p.bedrooms} bed</span>
                        <span>{p.bathrooms} bath</span>
                        <span>Max {p.max_guests} guests</span>
                        <span className={`tier-badge-sm tier-${tierFromRate(p.commission_rate || 5)}`}>
                          {COMMISSION_TIERS.find(t => t.tier === tierFromRate(p.commission_rate || 5))?.label}
                        </span>
                      </div>
                      <div className="admin-actions">
                        <button className="approve-btn" onClick={() => updatePropertyStatus(p.id, 'approved')} disabled={!!actionLoading}>
                          {actionLoading === p.id + 'approved' ? <Loader size={15} className="spin" /> : <CheckCircle size={15} />}
                          Approve
                        </button>
                        <button className="reject-btn" onClick={() => updatePropertyStatus(p.id, 'rejected')} disabled={!!actionLoading}>
                          {actionLoading === p.id + 'rejected' ? <Loader size={15} className="spin" /> : <XCircle size={15} />}
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'all' && (
          <div>
            <div className="admin-section-header">
              <h2>All Listings</h2>
              <p>{all.length} total properties on the platform</p>
            </div>
            <div className="all-listings-table-wrap">
              <table className="bookings-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Host</th>
                    <th>City</th>
                    <th>Price/Night</th>
                    <th>Tier</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {all.map(p => (
                    <tr key={p.id}>
                      <td className="prop-title-cell">{p.title}</td>
                      <td>{(p.profiles as any)?.full_name || '—'}</td>
                      <td>{p.city}</td>
                      <td>₦{p.price_per_night.toLocaleString()}</td>
                      <td>
                        <span className={`tier-badge-sm tier-${tierFromRate(p.commission_rate || 5)}`}>
                          {COMMISSION_TIERS.find(t => t.tier === tierFromRate(p.commission_rate || 5))?.label}
                        </span>
                      </td>
                      <td><span className={`status-pill status-${p.status}`}>{p.status}</span></td>
                      <td>
                        <div className="table-actions">
                          {p.status !== 'approved' && (
                            <button className="table-approve-btn" onClick={() => updatePropertyStatus(p.id, 'approved')} disabled={!!actionLoading} title="Approve">
                              <CheckCircle size={14} />
                            </button>
                          )}
                          {p.status === 'approved' && (
                            <button className="table-reject-btn" onClick={() => updatePropertyStatus(p.id, 'rejected')} disabled={!!actionLoading} title="Suspend">
                              <XCircle size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'hosts' && (
          <div>
            <div className="admin-section-header">
              <h2>Host Overview</h2>
              <p>{hosts.length} registered hosts on the platform</p>
            </div>
            <div className="all-listings-table-wrap">
              <table className="bookings-table">
                <thead>
                  <tr>
                    <th>Host</th>
                    <th>Properties</th>
                    <th>Guests Received</th>
                    <th>Total Earnings</th>
                    <th>Top Tier</th>
                    <th>Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {hosts.map(h => (
                    <tr key={h.id}>
                      <td>
                        <div className="host-table-name">
                          <div className="host-avatar-sm">{h.full_name?.[0]?.toUpperCase()}</div>
                          <div>
                            <strong>{h.full_name}</strong>
                            <span className="host-email-small">{h.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>{h.property_count}</td>
                      <td>
                        <div className="guests-cell">
                          <Users size={13} />
                          <strong>{h.total_guests_received}</strong>
                        </div>
                      </td>
                      <td>₦{h.total_earnings.toLocaleString()}</td>
                      <td>
                        <span className={`tier-badge-sm tier-${tierFromRate(h.top_commission)}`}>
                          {COMMISSION_TIERS.find(t => t.tier === tierFromRate(h.top_commission))?.label}
                        </span>
                      </td>
                      <td>
                        <span className={`doc-status-badge doc-${h.document_verification_status}`}>
                          {h.document_verification_status === 'verified' ? <CheckCircle size={12} />
                            : h.document_verification_status === 'pending' ? <Clock size={12} />
                            : <AlertCircle size={12} />}
                          {h.document_verification_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'documents' && (
          <div>
            <div className="admin-section-header">
              <h2>Document Review Queue</h2>
              <p>{pendingDocs.length} document{pendingDocs.length !== 1 ? 's' : ''} pending review</p>
            </div>
            {allDocs.length === 0 ? (
              <div className="empty-dash">
                <FileText size={40} />
                <h3>No documents submitted yet</h3>
              </div>
            ) : (
              <div className="admin-docs-list">
                {allDocs.map(d => (
                  <div key={d.id} className="admin-doc-card">
                    <div className="admin-doc-left">
                      <FileText size={22} className="admin-doc-icon" />
                      <div>
                        <strong>{d.doc_name}</strong>
                        <p className="admin-doc-host">Host: {d.profiles?.full_name || '—'} ({d.profiles?.email || '—'})</p>
                        <a href={d.doc_url} target="_blank" rel="noopener noreferrer" className="doc-view-link">
                          View Document →
                        </a>
                      </div>
                    </div>
                    <div className="admin-doc-right">
                      <span className={`doc-status-badge doc-${d.status}`}>
                        {d.status === 'approved' ? <CheckCircle size={13} /> : d.status === 'pending' ? <Clock size={13} /> : <AlertCircle size={13} />}
                        {d.status}
                      </span>
                      {d.status === 'pending' && (
                        <div className="doc-review-actions">
                          <input
                            type="text"
                            placeholder="Admin note (optional)"
                            value={docNote[d.id] || ''}
                            onChange={e => setDocNote(n => ({ ...n, [d.id]: e.target.value }))}
                          />
                          <div className="doc-action-btns">
                            <button className="approve-btn sm" onClick={() => updateDocStatus(d.id, 'approved')} disabled={!!actionLoading}>
                              {actionLoading === d.id + 'approved' ? <Loader size={13} className="spin" /> : <CheckCircle size={13} />}
                              Approve
                            </button>
                            <button className="reject-btn sm" onClick={() => updateDocStatus(d.id, 'rejected')} disabled={!!actionLoading}>
                              {actionLoading === d.id + 'rejected' ? <Loader size={13} className="spin" /> : <XCircle size={13} />}
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
