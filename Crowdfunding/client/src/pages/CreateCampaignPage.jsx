import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Rocket, Trash2 } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORIES = [
  'Technology',
  'Sustainability',
  'Design',
  'Community',
  'Games',
  'Arts & Film',
];

const COVER_PRESETS = {
  Technology: '/covers/tech.svg',
  Sustainability: '/covers/eco.svg',
  Design: '/covers/design.svg',
  Community: '/covers/community.svg',
  Games: '/covers/games.svg',
  'Arts & Film': '/covers/arts.svg',
};

function defaultDeadline() {
  const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function CreateCampaignPage({ showToast }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [category, setCategory] = useState('Technology');
  const [location, setLocation] = useState('');
  const [goalAmount, setGoalAmount] = useState('10000');
  const [deadline, setDeadline] = useState(defaultDeadline());
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');

  const [tiers, setTiers] = useState([
    {
      title: 'Early Backer Supporter',
      min_amount: '25',
      description: 'Get behind-the-scenes updates and early-bird access at launch.',
      estimated_delivery: 'June 2027',
      max_claims: '',
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <div className="container" style={{ padding: '56px 20px', maxWidth: 620 }}>
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 10 }}>Sign in to launch a campaign</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: 22 }}>
            Create an account or use one of our demo accounts to publish your project and reward tiers.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <Link to="/login" className="btn btn-primary">
              Sign In
            </Link>
            <Link to="/register" className="btn btn-secondary">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function addTier() {
    setTiers((prev) => [
      ...prev,
      {
        title: '',
        min_amount: '75',
        description: '',
        estimated_delivery: 'August 2027',
        max_claims: '',
      },
    ]);
  }

  function removeTier(idx) {
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateTier(idx, field, value) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        title,
        tagline,
        category,
        location: location || 'Global',
        goal_amount: Number(goalAmount),
        deadline: new Date(`${deadline}T23:59:59Z`).toISOString(),
        image_url: imageUrl.trim() || COVER_PRESETS[category],
        description,
        reward_tiers: tiers
          .filter((t) => t.title.trim() || t.description.trim())
          .map((t) => ({
            title: t.title,
            description: t.description,
            min_amount: Number(t.min_amount),
            estimated_delivery: t.estimated_delivery || 'TBD',
            max_claims: t.max_claims ? Number(t.max_claims) : null,
          })),
      };

      const res = await apiRequest('/campaigns', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (showToast) showToast('Your campaign is live on CrowdConnect!');
      navigate(`/campaigns/${res.campaign.slug || res.campaign.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  const previewCover = imageUrl.trim() || COVER_PRESETS[category];

  return (
    <div className="container" style={{ padding: '32px 20px 64px', maxWidth: 920 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Launch a CrowdConnect Campaign</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
          Tell your story, set a transparent funding goal, and craft meaningful reward tiers for backers.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: 16 }}>1. Project Basics</h2>

          <div className="form-group">
            <label className="form-label" htmlFor="c-title">
              Project Title
            </label>
            <input
              id="c-title"
              type="text"
              className="input"
              placeholder="e.g., Horizon Modular Solar Backpack"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="c-tagline">
              Short Tagline
            </label>
            <input
              id="c-tagline"
              type="text"
              className="input"
              placeholder="One crisp sentence summarizing what you're building"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="c-category">
                Category
              </label>
              <select
                id="c-category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="c-location">
                Location
              </label>
              <input
                id="c-location"
                type="text"
                className="input"
                placeholder="City, Country"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="c-goal">
                Funding Goal (USD)
              </label>
              <input
                id="c-goal"
                type="number"
                min="100"
                step="1"
                className="input"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="c-deadline">
                Campaign Deadline
              </label>
              <input
                id="c-deadline"
                type="date"
                className="input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="c-image">
              Cover Image URL (optional — defaults to curated {category} artwork)
            </label>
            <input
              id="c-image"
              type="text"
              className="input"
              placeholder={COVER_PRESETS[category]}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            <div style={{ marginTop: 10, maxWidth: 280, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
              <img src={previewCover} alt="Cover preview" style={{ width: '100%', display: 'block', aspectRatio: '16/9', objectFit: 'cover' }} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: 16 }}>2. Project Story</h2>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="c-story">
              Explain your vision, milestones, and how funds will be used
            </label>
            <textarea
              id="c-story"
              rows={6}
              className="textarea"
              placeholder="Share what inspired this project, current prototype progress, and your manufacturing or delivery plan..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.2rem' }}>3. Reward Tiers</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addTier}>
              <Plus size={15} />
              Add Tier
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {tiers.map((tier, idx) => (
              <div key={idx} className="tier-card" style={{ background: 'var(--bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong>Reward Tier #{idx + 1}</strong>
                  {tiers.length > 1 && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeTier(idx)}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Reward Title</label>
                    <input
                      type="text"
                      className="input"
                      value={tier.title}
                      onChange={(e) => updateTier(idx, 'title', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Minimum Pledge ($)</label>
                    <input
                      type="number"
                      min="1"
                      className="input"
                      value={tier.min_amount}
                      onChange={(e) => updateTier(idx, 'min_amount', e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">What backers receive</label>
                  <textarea
                    rows={2}
                    className="textarea"
                    value={tier.description}
                    onChange={(e) => updateTier(idx, 'description', e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Estimated Delivery</label>
                    <input
                      type="text"
                      className="input"
                      value={tier.estimated_delivery}
                      onChange={(e) => updateTier(idx, 'estimated_delivery', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Max Claims (optional)</label>
                    <input
                      type="number"
                      min="1"
                      className="input"
                      placeholder="Unlimited"
                      value={tier.max_claims}
                      onChange={(e) => updateTier(idx, 'max_claims', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <Link to="/" className="btn btn-secondary btn-lg">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            <Rocket size={17} />
            {submitting ? 'Launching...' : 'Publish Campaign'}
          </button>
        </div>
      </form>
    </div>
  );
}
