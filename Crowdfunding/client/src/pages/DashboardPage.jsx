import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, HeartHandshake, PlusCircle, Rocket } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import CampaignCard from '../components/CampaignCard.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function DashboardPage({ showToast }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('backed');

  async function loadOverview() {
    try {
      const res = await apiRequest('/dashboard/overview');
      setData(res);
    } catch (err) {
      if (showToast) showToast(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function handleToggleSave(campaignId) {
    try {
      await apiRequest(`/campaigns/${campaignId}/save`, { method: 'POST' });
      await loadOverview();
      if (showToast) showToast('Updated saved projects.');
    } catch (err) {
      if (showToast) showToast(err.message);
    }
  }

  if (!user) {
    return (
      <div className="container" style={{ padding: '56px 20px', maxWidth: 560 }}>
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h2>Sign in to view your dashboard</h2>
          <Link to="/login" className="btn btn-primary" style={{ marginTop: 16 }}>
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="container" style={{ padding: '40px 20px' }}>
        <div className="card" style={{ height: 240, opacity: 0.5 }} />
      </div>
    );
  }

  const { summary, my_campaigns, backed_pledges, saved_campaigns } = data;

  return (
    <div className="container" style={{ padding: '32px 20px 64px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.9rem', fontWeight: 800 }}>Welcome back, {user.name}</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>
            Track your launched campaigns, backed pledges, and bookmarked projects.
          </p>
        </div>
        <Link to="/create" className="btn btn-primary">
          <PlusCircle size={16} />
          Launch New Project
        </Link>
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="stat-label">Total Backed</div>
          <div className="stat-value">{formatCurrency(summary.total_backed_amount)}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Across {summary.backed_projects_count} projects
          </div>
        </div>
        <div className="card kpi-card">
          <div className="stat-label">My Campaigns</div>
          <div className="stat-value">{summary.created_campaigns_count}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Launched by you
          </div>
        </div>
        <div className="card kpi-card">
          <div className="stat-label">Funds Raised (Creator)</div>
          <div className="stat-value" style={{ color: 'var(--primary)' }}>
            {formatCurrency(summary.total_created_raised)}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            From {summary.total_created_backers} backers
          </div>
        </div>
        <div className="card kpi-card">
          <div className="stat-label">Saved Projects</div>
          <div className="stat-value">{summary.saved_count}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Bookmarked for later
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'backed' ? 'active' : ''}`}
          onClick={() => setTab('backed')}
        >
          <HeartHandshake size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Backed Pledges ({backed_pledges.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'created' ? 'active' : ''}`}
          onClick={() => setTab('created')}
        >
          <Rocket size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          My Campaigns ({my_campaigns.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'saved' ? 'active' : ''}`}
          onClick={() => setTab('saved')}
        >
          <Bookmark size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Saved ({saved_campaigns.length})
        </button>
      </div>

      {tab === 'backed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {backed_pledges.length === 0 ? (
            <div className="card" style={{ padding: 36, textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)', marginBottom: 14 }}>
                You haven&apos;t backed any projects yet.
              </p>
              <Link to="/" className="btn btn-primary">
                Explore Campaigns
              </Link>
            </div>
          ) : (
            backed_pledges.map((pledge) => (
              <Link
                key={pledge.id}
                to={`/campaigns/${pledge.campaign_slug || pledge.campaign_id}`}
                className="card"
                style={{
                  padding: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src={pledge.campaign_image}
                    alt={pledge.campaign_title}
                    style={{ width: 88, height: 54, objectFit: 'cover', borderRadius: 8 }}
                  />
                  <div>
                    <div style={{ fontWeight: 700 }}>{pledge.campaign_title}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      Reward: {pledge.reward_title || 'General Support'}
                      {pledge.estimated_delivery ? ` · Est. ${pledge.estimated_delivery}` : ''}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                      Backed on {formatDate(pledge.created_at)}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>
                    {formatCurrency(pledge.amount)}
                  </div>
                  <span className="badge badge-green">Confirmed</span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === 'created' && (
        <div>
          {my_campaigns.length === 0 ? (
            <div className="card" style={{ padding: 36, textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)', marginBottom: 14 }}>
                Ready to bring your idea to the community?
              </p>
              <Link to="/create" className="btn btn-primary">
                Launch Your First Campaign
              </Link>
            </div>
          ) : (
            <div className="campaign-grid">
              {my_campaigns.map((c) => (
                <CampaignCard key={c.id} campaign={c} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'saved' && (
        <div>
          {saved_campaigns.length === 0 ? (
            <div className="card" style={{ padding: 36, textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)' }}>
                Click the bookmark icon on any campaign to save it here.
              </p>
            </div>
          ) : (
            <div className="campaign-grid">
              {saved_campaigns.map((c) => (
                <CampaignCard
                  key={c.id}
                  campaign={{ ...c, is_saved: true }}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
