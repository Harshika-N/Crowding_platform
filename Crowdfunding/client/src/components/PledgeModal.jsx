import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

export default function PledgeModal({ campaign, selectedTier, onClose, onConfirm }) {
  const minAmount = selectedTier ? selectedTier.min_amount : 10;
  const [amount, setAmount] = useState(String(minAmount));
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!Number.isInteger(numAmount) || numAmount < minAmount) {
      setError(`Please enter a whole dollar amount of at least ${formatCurrency(minAmount)}.`);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onConfirm({
        amount: numAmount,
        reward_tier_id: selectedTier ? selectedTier.id : null,
        message,
        is_anonymous: isAnonymous,
      });
    } catch (err) {
      setError(err.message || 'Could not complete pledge.');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Back this project">
      <div className="modal-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Back this project</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {campaign.title}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {selectedTier ? (
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--primary-soft)',
              border: '1px solid #a7f3d0',
              marginBottom: 18,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary-hover)' }}>
              Selected Reward: {selectedTier.title} ({formatCurrency(selectedTier.min_amount)}+)
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {selectedTier.description}
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--surface-muted)',
              marginBottom: 18,
              fontSize: '0.88rem',
              color: 'var(--text-muted)',
            }}
          >
            Supporting without a reward tier. Every contribution helps bring this project closer to launch.
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="pledge-amount">
              Pledge amount (USD)
            </label>
            <input
              id="pledge-amount"
              type="number"
              min={minAmount}
              step="1"
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pledge-message">
              Note to the creator (optional)
            </label>
            <textarea
              id="pledge-message"
              rows={3}
              className="textarea"
              placeholder="Share why you're backing this project..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.88rem',
              color: 'var(--text-muted)',
              marginBottom: 20,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
            />
            Hide my name from the public backers list
          </label>

          <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={submitting}>
            {submitting ? 'Processing pledge...' : `Confirm ${formatCurrency(Number(amount) || 0)} Pledge`}
          </button>

          <p
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              margin: '12px 0 0',
              fontSize: '0.78rem',
              color: 'var(--text-subtle)',
            }}
          >
            <ShieldCheck size={14} />
            Simulated checkout for CrowdConnect demo — no real card is charged.
          </p>
        </form>
      </div>
    </div>
  );
}
