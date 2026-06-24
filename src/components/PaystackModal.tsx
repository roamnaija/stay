import { useState, useEffect } from 'react';
import { X, Lock, CheckCircle, AlertCircle } from 'lucide-react';

interface PaystackModalProps {
  amount: number;
  email: string;
  name: string;
  propertyTitle: string;
  onSuccess: (ref: string) => void;
  onClose: () => void;
}

export default function PaystackModal({ amount, email, name, propertyTitle, onSuccess, onClose }: PaystackModalProps) {
  const [step, setStep] = useState<'details' | 'processing' | 'success' | 'failed'>('details');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [error, setError] = useState('');

  const formatCard = (val: string) =>
    val.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();

  const formatExpiry = (val: string) =>
    val.replace(/\D/g, '').slice(0, 4).replace(/^(.{2})(.*)/, '$1/$2');

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const raw = cardNumber.replace(/\s/g, '');
    if (raw.length < 16) { setError('Enter a valid card number'); return; }
    if (expiry.length < 5) { setError('Enter a valid expiry date'); return; }
    if (cvv.length < 3) { setError('Enter a valid CVV'); return; }

    setStep('processing');
    setTimeout(() => {
      const ref = 'NST-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      setStep('success');
      setTimeout(() => onSuccess(ref), 2000);
    }, 2500);
  };

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="paystack-modal" onClick={e => e.stopPropagation()}>
        {/* Paystack Header */}
        <div className="paystack-header">
          <div className="paystack-brand">
            <div className="paystack-logo-ring">
              <div className="paystack-logo-inner" />
            </div>
            <span>Paystack</span>
          </div>
          {step === 'details' && (
            <button className="modal-close light" onClick={onClose}><X size={18} /></button>
          )}
        </div>

        {/* Amount display */}
        <div className="paystack-amount-bar">
          <div>
            <div className="paystack-payer">{email}</div>
            <div className="paystack-property">{propertyTitle}</div>
          </div>
          <div className="paystack-total">₦{amount.toLocaleString()}</div>
        </div>

        {step === 'details' && (
          <form onSubmit={handlePay} className="paystack-body">
            <div className="paystack-method-tabs">
              <button type="button" className="method-tab active">Card</button>
              <button type="button" className="method-tab">Bank Transfer</button>
              <button type="button" className="method-tab">USSD</button>
            </div>

            {error && (
              <div className="paystack-error">
                <AlertCircle size={14} /> {error}
              </div>
            )}

            <div className="form-group">
              <label>Card Number</label>
              <input
                type="text"
                placeholder="0000 0000 0000 0000"
                value={cardNumber}
                onChange={e => setCardNumber(formatCard(e.target.value))}
                maxLength={19}
                className="paystack-input"
                required
              />
            </div>

            <div className="form-group">
              <label>Name on Card</label>
              <input
                type="text"
                placeholder={name}
                value={cardName}
                onChange={e => setCardName(e.target.value)}
                className="paystack-input"
                required
              />
            </div>

            <div className="paystack-row">
              <div className="form-group">
                <label>Expiry</label>
                <input
                  type="text"
                  placeholder="MM/YY"
                  value={expiry}
                  onChange={e => setExpiry(formatExpiry(e.target.value))}
                  maxLength={5}
                  className="paystack-input"
                  required
                />
              </div>
              <div className="form-group">
                <label>CVV</label>
                <input
                  type="text"
                  placeholder="123"
                  value={cvv}
                  onChange={e => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  maxLength={4}
                  className="paystack-input"
                  required
                />
              </div>
            </div>

            <button type="submit" className="paystack-pay-btn">
              Pay ₦{amount.toLocaleString()}
            </button>

            <div className="paystack-secure">
              <Lock size={11} />
              <span>Secured by Paystack — PCI DSS Compliant</span>
            </div>
          </form>
        )}

        {step === 'processing' && (
          <div className="paystack-processing">
            <div className="paystack-spinner" />
            <p>Processing your payment...</p>
            <span>Please do not close this window</span>
          </div>
        )}

        {step === 'success' && (
          <div className="paystack-success-screen">
            <div className="success-circle">
              <CheckCircle size={48} />
            </div>
            <h3>Payment Successful!</h3>
            <p>Your booking has been confirmed</p>
          </div>
        )}
      </div>
    </div>
  );
}
