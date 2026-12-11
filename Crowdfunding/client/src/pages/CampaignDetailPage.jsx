import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Send,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PledgeModal from '../components/PledgeModal.jsx';
import { formatCurrency, formatDate, getInitials } from '../utils/format.js';

export default function CampaignDetailPage({ showToast }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('story');

  const [pledgeTargetTier, setPledgeTargetTier] = useState(undefined);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [updateTitle, setUpdateTitle] = useState('');
  const [updateContent, setUpdateContent] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);

  async function loadCampaign() {
    try {
      const data = await apiRequest(`/campaigns/${id}`);
      setCampaign(data.campaign);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    loadCampaign();
  }, [id]);

  function openPledgeModal(tier = null) {
    if (!user) {
      navigate('/login');
      return;
    }
    setPledgeTargetTier(tier);
  }

  async function handleConfirmPledge(payload) {
    const res = await apiRequest(`/campaigns/${campaign.id}/pledge`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setPledgeTargetTier(undefined);
    await loadCampaign();
    if (showToast) {
      showToast(`Thank you! Your ${formatCurrency(res.pledge.amount)} pledge is confirmed.`);
    }
  }

  async function handleToggleSave() {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await apiRequest(`/campaigns/${campaign.id}/save`, { method: 'POST' });
      setCampaign((prev) => ({ ...prev, is_saved: res.saved }));
      if (showToast) showToast(res.saved ? 'Saved to bookmarks.' : 'Removed from bookmarks.');
    } catch (err) {
      if (showToast) showToast(err.message);
    }
  }

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      if (showToast) showToast('Campaign link copied to clipboard.');
    } catch {
      if (showToast) showToast('Copy URL from your browser address bar.');
    }
  }

  async function handlePostComment(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await apiRequest(`/campaigns/${campaign.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText }),
      });
      setCampaign((prev) => ({
        ...prev,
        comments: [res.comment, ...(prev.comments || [])],
      }));
      setCommentText('');
      if (showToast) showToast('Comment posted.');
    } catch (err) {
      if (showToast) showToast(err.message);
    } finally {
      setPostingComment(false);
    }
  }

  async function handlePostUpdate(e) {
    e.preventDefault();
    setPostingUpdate(true);
    try {
      const res = await apiRequest(`/campaigns/${campaign.id}/updates`, {
        method: 'POST',
        body: JSON.stringify({ title: updateTitle, content: updateContent }),
      });
      setCampaign((prev) => ({
        ...prev,
        updates: [res.update, ...(prev.updates || [])],
      }));
      setUpdateTitle('');
      setUpdateContent('');
      if (showToast) showToast('Creator update published!');
    } catch (err) {
      if (showToast) showToast(err.message);
    } finally {
      setPostingUpdate(false);
    }
  }

  if (loading) {
    return (
      <div className="container" style={{ padding: '48px 20px' }}>
        <div className="card" style={{ height: 340, opacity: 0.5 }} />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="container" style={{ padding: '48px 20px' }}>
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h2>{error || 'Campaign not found'}</h2>
          <Link to="/" className="btn btn-secondary" style={{ marginTop: 16 }}>
            Back to Discover
          </Link>
        </div>
      </div>
    );
  }

  const isCreator = user && user.id === campaign.creator_id;
  const progressWidth = Math.min(100, Math.max(2, campaign.percent_funded || 0));

  return (
    <div className="container">
      <div style={{ paddingTop: 22 }}>
        <Link to="/" className="btn btn-ghost btn-sm" style={{ paddingLeft: 6 }}>
          <ArrowLeft size={16} />
          All Campaigns
        </Link>
      </div>

      <div className="detail-layout">
        {/* Left Main Content */}
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <span className="badge badge-neutral">{campaign.category}</span>
            <span className="badge badge-neutral">
              <MapPin size={12} />
              {campaign.location}
            </span>
            {campaign.is_funded && (
              <span className="badge badge-green">
                <CheckCircle2 size={13} />
                Funded
              </span>
            )}
          </div>

          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', fontWeight: 800, lineHeight: 1.15 }}>
            {campaign.title}
          </h1>
          <p style={{ fontSize: '1.08rem', color: 'var(--text-muted)', margin: '10px 0 20px' }}>
            {campaign.tagline}
          </p>

          <div
            className="card"
            style={{ overflow: 'hidden', marginBottom: 20, aspectRatio: '16 / 9', background: '#18181b' }}
          >
            <img
              src={campaign.image_url}
              alt={campaign.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>

          {/* Creator Summary Card */}
          <div
            className="card"
            style={{
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  background: 'var(--primary-soft)',
                  color: 'var(--primary-hover)',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                }}
              >
                {getInitials(campaign.creator_name)}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                  Created by {campaign.creator_name}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {campaign.creator_bio || 'Independent creator on CrowdConnect'}
                </div>
              </div>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
              Launched {formatDate(campaign.created_at)}
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs" role="tablist">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'story' ? 'active' : ''}`}
              onClick={() => setActiveTab('story')}
            >
              Story
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'updates' ? 'active' : ''}`}
              onClick={() => setActiveTab('updates')}
            >
              Updates ({campaign.updates?.length || 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'comments' ? 'active' : ''}`}
              onClick={() => setActiveTab('comments')}
            >
              Comments ({campaign.comments?.length || 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'backers' ? 'active' : ''}`}
              onClick={() => setActiveTab('backers')}
            >
              Recent Backers ({campaign.recent_pledges?.length || 0})
            </button>
          </div>

          {activeTab === 'story' && (
            <div className="card" style={{ padding: 24 }}>
              <h2 style={{ fontSize: '1.25rem', marginBottom: 14 }}>About this project</h2>
              <div style={{ whiteSpace: 'pre-line', color: '#27272a', lineHeight: 1.75 }}>
                {campaign.description}
              </div>
            </div>
          )}

          {activeTab === 'updates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {isCreator && (
                <form className="card" style={{ padding: 20 }} onSubmit={handlePostUpdate}>
                  <h3 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Post a Creator Update</h3>
                  <div className="form-group">
                    <input
                      type="text"
                      className="input"
                      placeholder="Update headline (e.g., Prototype testing complete)"
                      value={updateTitle}
                      onChange={(e) => setUpdateTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <textarea
                      rows={3}
                      className="textarea"
                      placeholder="Share milestones, shipping timelines, or behind-the-scenes progress..."
                      value={updateContent}
                      onChange={(e) => setUpdateContent(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={postingUpdate}>
                    {postingUpdate ? 'Publishing...' : 'Publish Update'}
                  </button>
                </form>
              )}

              {campaign.updates?.length === 0 ? (
                <div className="card" style={{ padding: 28, color: 'var(--text-muted)' }}>
                  No updates posted yet. Check back soon for creator milestones.
                </div>
              ) : (
                campaign.updates.map((upd) => (
                  <div key={upd.id} className="card" style={{ padding: 22 }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle)', marginBottom: 6 }}>
                      {formatDate(upd.created_at)} · by {upd.author_name}
                    </div>
                    <h3 style={{ fontSize: '1.12rem', marginBottom: 10 }}>{upd.title}</h3>
                    <p style={{ margin: 0, whiteSpace: 'pre-line', color: 'var(--text-muted)' }}>
                      {upd.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'comments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <form className="card" style={{ padding: 18 }} onSubmit={handlePostComment}>
                <label className="form-label" htmlFor="comment-box" style={{ display: 'block', marginBottom: 8 }}>
                  Ask a question or leave encouragement
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    id="comment-box"
                    type="text"
                    className="input"
                    placeholder={user ? 'Write a comment...' : 'Sign in to join the conversation'}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={postingComment}>
                    <Send size={15} />
                    Post
                  </button>
                </div>
              </form>

              {campaign.comments?.length === 0 ? (
                <div className="card" style={{ padding: 28, color: 'var(--text-muted)' }}>
                  <MessageSquare size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                  Be the first to start a discussion on this campaign.
                </div>
              ) : (
                campaign.comments.map((cm) => (
                  <div key={cm.id} className="card" style={{ padding: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <strong style={{ fontSize: '0.92rem' }}>{cm.author_name}</strong>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                        {formatDate(cm.created_at)}
                      </span>
                    </div>
                    <p style={{ margin: 0, color: 'var(--text-muted)' }}>{cm.content}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'backers' && (
            <div className="card" style={{ padding: 18 }}>
              {campaign.recent_pledges?.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>No pledges yet. Be the first backer!</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {campaign.recent_pledges.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--border)',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{p.backer_name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                          {p.reward_title} · {formatDate(p.created_at)}
                        </div>
                        {p.message && (
                          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: 4 }}>
                            “{p.message}”
                          </div>
                        )}
                      </div>
                      <span className="badge badge-green">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sticky Funding & Rewards Panel */}
        <aside className="sticky-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card" style={{ padding: 24 }}>
            <div className="progress-track" style={{ height: 10, marginBottom: 16 }}>
              <div className="progress-fill" style={{ width: `${progressWidth}%` }} />
            </div>

            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', lineHeight: 1.1 }}>
              {formatCurrency(campaign.raised_amount)}
            </div>
            <div style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginBottom: 18 }}>
              pledged of {formatCurrency(campaign.goal_amount)} goal ({campaign.percent_funded}%)
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 10 }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{campaign.backers_count}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>backers</div>
              </div>
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 10 }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{campaign.days_left}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>days to go</div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg btn-full"
              disabled={campaign.status !== 'active' || campaign.is_expired}
              onClick={() => openPledgeModal(null)}
            >
              <Sparkles size={17} />
              Back this project
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleToggleSave}>
                <Bookmark size={15} fill={campaign.is_saved ? 'currentColor' : 'none'} />
                {campaign.is_saved ? 'Saved' : 'Save'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleShare}>
                <Share2 size={15} />
                Share
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Reward Tiers</h3>
            {campaign.reward_tiers?.length === 0 ? (
              <div className="tier-card" style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                This project uses open support pledges without fixed reward tiers.
              </div>
            ) : (
              campaign.reward_tiers.map((tier) => {
                const soldOut = tier.max_claims !== null && tier.claimed_count >= tier.max_claims;
                const remaining =
                  tier.max_claims !== null ? Math.max(0, tier.max_claims - tier.claimed_count) : null;

                return (
                  <div key={tier.id} className="tier-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>
                        Pledge {formatCurrency(tier.min_amount)}+
                      </span>
                      {remaining !== null && (
                        <span className={`badge ${soldOut ? 'badge-neutral' : 'badge-amber'}`}>
                          {soldOut ? 'Sold out' : `${remaining} left`}
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>{tier.title}</div>
                    <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      {tier.description}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.8rem',
                        color: 'var(--text-subtle)',
                        marginBottom: 12,
                      }}
                    >
                      <span>Est. delivery: {tier.estimated_delivery}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Users size={13} />
                        {tier.claimed_count} claimed
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm btn-full"
                      disabled={soldOut || campaign.status !== 'active' || campaign.is_expired}
                      onClick={() => openPledgeModal(tier)}
                    >
                      {soldOut ? 'Reward Unavailable' : `Select ${formatCurrency(tier.min_amount)} Reward`}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {pledgeTargetTier !== undefined && (
        <PledgeModal
          campaign={campaign}
          selectedTier={pledgeTargetTier}
          onClose={() => setPledgeTargetTier(undefined)}
          onConfirm={handleConfirmPledge}
        />
      )}
    </div>
  );
}
