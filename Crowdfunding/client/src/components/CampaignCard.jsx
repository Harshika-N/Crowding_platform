import { Link } from 'react-router-dom';
import { Bookmark, CheckCircle2, Clock, Users } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

export default function CampaignCard({ campaign, onToggleSave }) {
  const progressWidth = Math.min(100, Math.max(2, campaign.percent_funded || 0));

  function handleSaveClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleSave) {
      onToggleSave(campaign.id);
    }
  }

  return (
    <Link to={`/campaigns/${campaign.slug || campaign.id}`} className="card campaign-card">
      <div className="campaign-thumb">
        <img src={campaign.image_url} alt={campaign.title} loading="lazy" />
        <button
          type="button"
          className={`save-fab ${campaign.is_saved ? 'saved' : ''}`}
          onClick={handleSaveClick}
          aria-label={campaign.is_saved ? 'Remove bookmark' : 'Save campaign'}
          title={campaign.is_saved ? 'Saved' : 'Save campaign'}
        >
          <Bookmark size={16} fill={campaign.is_saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="campaign-body">
        <div className="campaign-meta-row">
          <span className="badge badge-neutral">{campaign.category}</span>
          {campaign.is_funded ? (
            <span className="badge badge-green">
              <CheckCircle2 size={13} />
              {campaign.percent_funded}% funded
            </span>
          ) : (
            <span className="badge badge-amber">{campaign.percent_funded}% funded</span>
          )}
        </div>

        <h3 className="campaign-title">{campaign.title}</h3>
        <p className="campaign-tagline">{campaign.tagline}</p>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressWidth}%` }} />
        </div>

        <div className="funding-numbers">
          <span className="funding-raised">{formatCurrency(campaign.raised_amount)}</span>
          <span className="funding-goal">of {formatCurrency(campaign.goal_amount)}</span>
        </div>

        <div className="campaign-footer">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Users size={14} />
            {campaign.backers_count} backers
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Clock size={14} />
            {campaign.days_left}d left
          </span>
        </div>
      </div>
    </Link>
  );
}
