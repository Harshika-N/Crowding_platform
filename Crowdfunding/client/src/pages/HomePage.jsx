import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Sparkles, TrendingUp } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import CampaignCard from '../components/CampaignCard.jsx';
import { formatCurrency } from '../utils/format.js';

const CATEGORIES = [
  'All',
  'Technology',
  'Sustainability',
  'Design',
  'Community',
  'Games',
  'Arts & Film',
];

export default function HomePage({ showToast }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [campaigns, setCampaigns] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('trending');

  useEffect(() => {
    apiRequest('/campaigns/stats')
      .then((data) => setStats(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (search.trim()) params.set('q', search.trim());
    if (sort) params.set('sort', sort);

    apiRequest(`/campaigns?${params.toString()}`)
      .then((data) => {
        if (!cancelled) {
          setCampaigns(data.campaigns || []);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, search, sort]);

  async function handleToggleSave(campaignId) {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const data = await apiRequest(`/campaigns/${campaignId}/save`, { method: 'POST' });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, is_saved: data.saved } : c))
      );
      if (showToast) {
        showToast(data.saved ? 'Campaign saved to your bookmarks.' : 'Removed from saved campaigns.');
      }
    } catch (err) {
      if (showToast) showToast(err.message);
    }
  }

  const spotlight = campaigns.find((c) => c.featured) || campaigns[0];

  return (
    <div>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow">
              <Sparkles size={14} />
              Community-backed ideas, built in the open
            </div>
            <h1 className="hero-title">Fund creative breakthroughs from builders you believe in.</h1>
            <p className="hero-subtitle">
              CrowdConnect connects independent creators, sustainable innovators, and local organizers
              with backers ready to bring bold prototypes and community spaces to life.
            </p>
            <div className="hero-cta">
              <a href="#discover" className="btn btn-primary btn-lg">
                Explore Campaigns
                <ArrowRight size={17} />
              </a>
              <Link to="/create" className="btn btn-secondary btn-lg">
                Start a Campaign
              </Link>
            </div>

            <div className="hero-stats">
              <div>
                <div className="stat-value">{stats ? formatCurrency(stats.total_raised) : '—'}</div>
                <div className="stat-label">Pledged across projects</div>
              </div>
              <div>
                <div className="stat-value">{stats ? stats.total_backers.toLocaleString() : '—'}</div>
                <div className="stat-label">Total contributions</div>
              </div>
              <div>
                <div className="stat-value">{stats ? stats.funded_campaigns : '—'}</div>
                <div className="stat-label">Projects fully funded</div>
              </div>
            </div>
          </div>

          {spotlight && (
            <Link to={`/campaigns/${spotlight.slug || spotlight.id}`} className="card spotlight-card">
              <div className="campaign-thumb">
                <img src={spotlight.image_url} alt={spotlight.title} />
              </div>
              <div style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="badge badge-green">
                    <TrendingUp size={13} />
                    Featured Spotlight
                  </span>
                  <span className="badge badge-neutral">{spotlight.category}</span>
                </div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 8 }}>{spotlight.title}</h2>
                <p style={{ margin: '0 0 14px', fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                  {spotlight.tagline}
                </p>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(100, spotlight.percent_funded || 0)}%` }}
                  />
                </div>
                <div className="funding-numbers">
                  <span className="funding-raised">
                    {formatCurrency(spotlight.raised_amount)} ({spotlight.percent_funded}%)
                  </span>
                  <span className="funding-goal">{spotlight.days_left} days left</span>
                </div>
              </div>
            </Link>
          )}
        </div>
      </section>

      <section id="discover" className="container" style={{ paddingTop: 12, paddingBottom: 32 }}>
        <div className="filter-bar">
          <div className="category-pills" role="tablist" aria-label="Categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pill-btn ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="search-sort-group">
            <div className="input-wrap" style={{ minWidth: 230 }}>
              <Search size={16} className="input-icon" />
              <input
                type="search"
                className="input input-with-icon"
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search campaigns"
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 165 }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort campaigns"
            >
              <option value="trending">Trending</option>
              <option value="most_funded">Most Funded</option>
              <option value="ending_soon">Ending Soon</option>
              <option value="newest">Newest Launches</option>
            </select>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="campaign-grid">
            {[1, 2, 3].map((n) => (
              <div key={n} className="card" style={{ height: 360, opacity: 0.55 }} />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="card" style={{ padding: 48, textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: 8 }}>No campaigns match your filters</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
              Try clearing your search query or switching to another category.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="campaign-grid">
            {campaigns.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} onToggleSave={handleToggleSave} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
