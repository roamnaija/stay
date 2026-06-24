import React, { useState } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AuthModalProps {
  onClose: () => void;
  defaultMode?: 'signin' | 'signup';
  defaultRole?: 'guest' | 'host';
}

export default function AuthModal({ onClose, defaultMode = 'signin', defaultRole }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(defaultMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'guest' | 'host'>(defaultRole || 'guest');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const { signIn, signUp } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) { setError(error); setLoading(false); return; }
      onClose();
    } else {
      if (!fullName.trim()) { setError('Please enter your full name'); setLoading(false); return; }
      const { error } = await signUp(email, password, fullName, role);
      if (error) { setError(error); setLoading(false); return; }
      setSuccess('Account created! You can now sign in.');
      setTimeout(() => { setMode('signin'); setSuccess(''); setLoading(false); }, 2000);
      return;
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="auth-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}><X size={20} /></button>

        <div className="auth-logo">
          <div className="logo-icon-circle sm">N</div>
          <span>RoamNaija <span style={{ fontWeight: 400, opacity: .7 }}>Stays</span></span>
        </div>

        <h2>{mode === 'signin' ? 'Welcome Back!' : 'Create Account'}</h2>
        <p className="auth-sub">
          {mode === 'signin'
            ? 'Sign in to continue your journey'
            : role === 'host'
              ? 'Join as a host and start earning'
              : 'Join thousands of Nigerians booking stays'}
        </p>

        {success && <div className="alert-success">{success}</div>}
        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="Chukwuemeka Okafor"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input type="email" placeholder="you@example.com" value={email}
              onChange={e => setEmail(e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-with-icon">
              <input
                type={showPwd ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required minLength={6}
              />
              <button type="button" className="pwd-toggle" onClick={() => setShowPwd(!showPwd)}>
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <div className="form-group">
              <label>I want to</label>
              <div className="role-toggle">
                <button type="button" className={`role-btn ${role === 'guest' ? 'active' : ''}`}
                  onClick={() => setRole('guest')}>
                  Book Stays
                </button>
                <button type="button" className={`role-btn ${role === 'host' ? 'active' : ''}`}
                  onClick={() => setRole('host')}>
                  List Property
                </button>
              </div>
            </div>
          )}

          <button type="submit" className="btn-primary btn-full" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}
          {' '}
          <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); }}>
            {mode === 'signin' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
