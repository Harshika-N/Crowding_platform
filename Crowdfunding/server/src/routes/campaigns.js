import express from 'express';
import { getDb, runTransaction } from '../db/database.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import {
  ALLOWED_CATEGORIES,
  parsePositiveInt,
  sanitizeString,
  slugify,
} from '../utils/validation.js';

const router = express.Router();

const CATEGORY_COVER_DEFAULTS = {
  Technology: '/covers/tech.svg',
  Sustainability: '/covers/eco.svg',
  Design: '/covers/design.svg',
  Community: '/covers/community.svg',
  Games: '/covers/games.svg',
  'Arts & Film': '/covers/arts.svg',
};

function enrichCampaign(row) {
  const now = Date.now();
  const deadlineMs = new Date(row.deadline).getTime();
  const diffDays = Math.ceil((deadlineMs - now) / (1000 * 60 * 60 * 24));
  const daysLeft = Number.isFinite(diffDays) ? Math.max(0, diffDays) : 0;
  const percentFunded = row.goal_amount > 0 ? Math.round((row.raised_amount / row.goal_amount) * 100) : 0;

  return {
    ...row,
    featured: Boolean(row.featured),
    days_left: daysLeft,
    percent_funded: percentFunded,
    is_funded: row.raised_amount >= row.goal_amount,
    is_expired: Number.isFinite(deadlineMs) ? deadlineMs < now : false,
  };
}

function findCampaignByIdOrSlug(db, identifier) {
  const numericId = Number(identifier);
  const query = `
    SELECT c.*, u.name AS creator_name, u.bio AS creator_bio, u.avatar_url AS creator_avatar
    FROM campaigns c
    JOIN users u ON u.id = c.creator_id
    WHERE ${Number.isInteger(numericId) && numericId > 0 ? 'c.id = ?' : 'c.slug = ?'}
  `;
  return db.prepare(query).get(Number.isInteger(numericId) && numericId > 0 ? numericId : identifier);
}

router.get('/stats', (_req, res) => {
  try {
    const db = getDb();
    const stats = db
      .prepare(
        `SELECT
          COALESCE(SUM(raised_amount), 0) AS total_raised,
          COALESCE(SUM(backers_count), 0) AS total_backers,
          COUNT(*) AS total_campaigns,
          SUM(CASE WHEN raised_amount >= goal_amount THEN 1 ELSE 0 END) AS funded_campaigns
         FROM campaigns
         WHERE status != 'draft'`
      )
      .get();

    res.json({
      total_raised: Number(stats.total_raised || 0),
      total_backers: Number(stats.total_backers || 0),
      total_campaigns: Number(stats.total_campaigns || 0),
      funded_campaigns: Number(stats.funded_campaigns || 0),
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load platform stats.' });
  }
});

router.get('/', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    const q = sanitizeString(req.query.q || '', 120).toLowerCase();
    const category = sanitizeString(req.query.category || '', 60);
    const status = sanitizeString(req.query.status || 'all', 30);
    const sort = sanitizeString(req.query.sort || 'trending', 30);
    const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const conditions = ["c.status != 'draft'"];
    const params = [];

    if (q) {
      conditions.push('(LOWER(c.title) LIKE ? OR LOWER(c.tagline) LIKE ? OR LOWER(c.category) LIKE ?)');
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern);
    }

    if (category && category !== 'All') {
      conditions.push('c.category = ?');
      params.push(category);
    }

    if (status === 'active') {
      conditions.push("c.status = 'active'");
    } else if (status === 'funded') {
      conditions.push('c.raised_amount >= c.goal_amount');
    } else if (status === 'ending_soon') {
      conditions.push("c.status = 'active' AND datetime(c.deadline) > datetime('now')");
    }

    let orderBy = 'c.featured DESC, (CAST(c.raised_amount AS REAL) / c.goal_amount) DESC, c.backers_count DESC';
    if (sort === 'newest') {
      orderBy = 'c.created_at DESC, c.id DESC';
    } else if (sort === 'most_funded') {
      orderBy = 'c.raised_amount DESC, c.backers_count DESC';
    } else if (sort === 'ending_soon') {
      orderBy = 'c.deadline ASC';
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db
      .prepare(
        `SELECT c.*, u.name AS creator_name, u.avatar_url AS creator_avatar
         FROM campaigns c
         JOIN users u ON u.id = c.creator_id
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    const countRow = db
      .prepare(`SELECT COUNT(*) AS total FROM campaigns c ${whereClause}`)
      .get(...params);

    let savedSet = new Set();
    if (req.user) {
      const savedRows = db
        .prepare('SELECT campaign_id FROM saved_campaigns WHERE user_id = ?')
        .all(req.user.id);
      savedSet = new Set(savedRows.map((r) => r.campaign_id));
    }

    const campaigns = rows.map((row) => ({
      ...enrichCampaign(row),
      is_saved: savedSet.has(row.id),
    }));

    res.json({
      campaigns,
      total: Number(countRow.total || 0),
      categories: ALLOWED_CATEGORIES,
    });
  } catch (err) {
    console.error('List campaigns error:', err);
    res.status(500).json({ error: 'Failed to load campaigns.' });
  }
});

router.get('/:id', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const rewardTiers = db
      .prepare('SELECT * FROM reward_tiers WHERE campaign_id = ? ORDER BY min_amount ASC')
      .all(campaign.id);

    const updates = db
      .prepare(
        `SELECT cu.*, u.name AS author_name
         FROM campaign_updates cu
         JOIN users u ON u.id = cu.author_id
         WHERE cu.campaign_id = ?
         ORDER BY cu.created_at DESC, cu.id DESC`
      )
      .all(campaign.id);

    const comments = db
      .prepare(
        `SELECT cm.*, u.name AS author_name, u.avatar_url AS author_avatar
         FROM comments cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.campaign_id = ?
         ORDER BY cm.created_at DESC, cm.id DESC`
      )
      .all(campaign.id);

    const recentPledgesRaw = db
      .prepare(
        `SELECT p.id, p.amount, p.message, p.is_anonymous, p.created_at,
                u.name AS backer_name, rt.title AS reward_title
         FROM pledges p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN reward_tiers rt ON rt.id = p.reward_tier_id
         WHERE p.campaign_id = ?
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT 25`
      )
      .all(campaign.id);

    const recentPledges = recentPledgesRaw.map((p) => ({
      id: p.id,
      amount: p.amount,
      message: p.message,
      is_anonymous: Boolean(p.is_anonymous),
      backer_name: p.is_anonymous ? 'Anonymous Backer' : p.backer_name,
      reward_title: p.reward_title || 'General Support',
      created_at: p.created_at,
    }));

    let isSaved = false;
    if (req.user) {
      const saved = db
        .prepare('SELECT 1 FROM saved_campaigns WHERE user_id = ? AND campaign_id = ?')
        .get(req.user.id, campaign.id);
      isSaved = Boolean(saved);
    }

    res.json({
      campaign: {
        ...enrichCampaign(campaign),
        is_saved: isSaved,
        reward_tiers: rewardTiers,
        updates,
        comments,
        recent_pledges: recentPledges,
      },
    });
  } catch (err) {
    console.error('Get campaign error:', err);
    res.status(500).json({ error: 'Failed to load campaign details.' });
  }
});

router.post('/', authenticate, (req, res) => {
  try {
    const title = sanitizeString(req.body?.title, 120);
    const tagline = sanitizeString(req.body?.tagline, 200);
    const description = sanitizeString(req.body?.description, 15000);
    const category = sanitizeString(req.body?.category, 60);
    const location = sanitizeString(req.body?.location, 80) || 'Global';
    const goalAmount = parsePositiveInt(req.body?.goal_amount);
    const deadlineRaw = sanitizeString(req.body?.deadline, 40);
    const rawTiers = Array.isArray(req.body?.reward_tiers) ? req.body.reward_tiers : [];

    if (title.length < 4) {
      return res.status(400).json({ error: 'Campaign title must be at least 4 characters.' });
    }
    if (tagline.length < 8) {
      return res.status(400).json({ error: 'Tagline must be at least 8 characters.' });
    }
    if (description.length < 20) {
      return res.status(400).json({ error: 'Campaign story must be at least 20 characters.' });
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}` });
    }
    if (!goalAmount || goalAmount < 100) {
      return res.status(400).json({ error: 'Funding goal must be a whole number of at least $100.' });
    }

    const deadlineDate = new Date(deadlineRaw);
    if (Number.isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
      return res.status(400).json({ error: 'Deadline must be a valid future date.' });
    }

    const imageUrl =
      sanitizeString(req.body?.image_url, 500) ||
      CATEGORY_COVER_DEFAULTS[category] ||
      '/covers/tech.svg';

    const validatedTiers = [];
    for (const tier of rawTiers.slice(0, 8)) {
      const tierTitle = sanitizeString(tier?.title, 100);
      const tierDesc = sanitizeString(tier?.description, 600);
      const minAmount = parsePositiveInt(tier?.min_amount);
      const delivery = sanitizeString(tier?.estimated_delivery, 60) || 'Estimated 2027';
      const maxClaims =
        tier?.max_claims !== undefined && tier?.max_claims !== null && tier?.max_claims !== ''
          ? parsePositiveInt(tier.max_claims)
          : null;

      if (!tierTitle || !tierDesc || !minAmount) {
        return res.status(400).json({
          error: 'Each reward tier must include a title, description, and positive pledge amount.',
        });
      }
      validatedTiers.push({
        title: tierTitle,
        description: tierDesc,
        min_amount: minAmount,
        estimated_delivery: delivery,
        max_claims: maxClaims,
      });
    }

    const createdCampaign = runTransaction((db) => {
      const baseSlug = slugify(title);
      let slug = baseSlug;
      let suffix = 1;
      while (db.prepare('SELECT id FROM campaigns WHERE slug = ?').get(slug)) {
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }

      const result = db
        .prepare(
          `INSERT INTO campaigns (
            creator_id, title, slug, tagline, description, category,
            goal_amount, deadline, image_url, location, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
        )
        .run(
          req.user.id,
          title,
          slug,
          tagline,
          description,
          category,
          goalAmount,
          deadlineDate.toISOString(),
          imageUrl,
          location
        );

      const campaignId = Number(result.lastInsertRowid);

      const insertTier = db.prepare(
        `INSERT INTO reward_tiers (campaign_id, title, description, min_amount, estimated_delivery, max_claims)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const tier of validatedTiers) {
        insertTier.run(
          campaignId,
          tier.title,
          tier.description,
          tier.min_amount,
          tier.estimated_delivery,
          tier.max_claims
        );
      }

      return findCampaignByIdOrSlug(db, campaignId);
    });

    res.status(201).json({ campaign: enrichCampaign(createdCampaign) });
  } catch (err) {
    console.error('Create campaign error:', err);
    res.status(500).json({ error: 'Failed to create campaign.' });
  }
});

router.patch('/:id', authenticate, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }
    if (campaign.creator_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the campaign creator can edit this project.' });
    }

    const title = req.body?.title !== undefined ? sanitizeString(req.body.title, 120) : campaign.title;
    const tagline = req.body?.tagline !== undefined ? sanitizeString(req.body.tagline, 200) : campaign.tagline;
    const description =
      req.body?.description !== undefined ? sanitizeString(req.body.description, 15000) : campaign.description;
    const location =
      req.body?.location !== undefined ? sanitizeString(req.body.location, 80) : campaign.location;
    const imageUrl =
      req.body?.image_url !== undefined ? sanitizeString(req.body.image_url, 500) : campaign.image_url;
    const status =
      req.body?.status && ['active', 'ended'].includes(req.body.status) ? req.body.status : campaign.status;

    if (title.length < 4 || tagline.length < 8 || description.length < 20) {
      return res.status(400).json({ error: 'Title, tagline, or description is too short.' });
    }

    db.prepare(
      `UPDATE campaigns
       SET title = ?, tagline = ?, description = ?, location = ?, image_url = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(title, tagline, description, location, imageUrl, status, campaign.id);

    const updated = findCampaignByIdOrSlug(db, campaign.id);
    res.json({ campaign: enrichCampaign(updated) });
  } catch (err) {
    console.error('Update campaign error:', err);
    res.status(500).json({ error: 'Failed to update campaign.' });
  }
});

router.delete('/:id', authenticate, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }
    if (campaign.creator_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the campaign creator can delete this project.' });
    }
    if (campaign.backers_count > 0) {
      return res.status(400).json({
        error: 'Campaigns with existing backers cannot be deleted. You may mark the campaign as ended instead.',
      });
    }

    db.prepare('DELETE FROM campaigns WHERE id = ?').run(campaign.id);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete campaign error:', err);
    res.status(500).json({ error: 'Failed to delete campaign.' });
  }
});

router.post('/:id/pledge', authenticate, (req, res) => {
  try {
    const amount = parsePositiveInt(req.body?.amount);
    const rewardTierId =
      req.body?.reward_tier_id !== undefined && req.body?.reward_tier_id !== null && req.body?.reward_tier_id !== ''
        ? parsePositiveInt(req.body.reward_tier_id)
        : null;
    const message = sanitizeString(req.body?.message, 400);
    const isAnonymous = Boolean(req.body?.is_anonymous);

    if (!amount) {
      return res.status(400).json({ error: 'Pledge amount must be a positive whole dollar amount.' });
    }

    const result = runTransaction((db) => {
      const campaign = findCampaignByIdOrSlug(db, req.params.id);
      if (!campaign) {
        return { errorStatus: 404, error: 'Campaign not found.' };
      }
      if (campaign.status !== 'active') {
        return { errorStatus: 400, error: 'This campaign is no longer accepting pledges.' };
      }
      if (new Date(campaign.deadline).getTime() < Date.now()) {
        return { errorStatus: 400, error: 'This campaign has reached its deadline.' };
      }

      if (rewardTierId !== null) {
        const tier = db
          .prepare('SELECT * FROM reward_tiers WHERE id = ? AND campaign_id = ?')
          .get(rewardTierId, campaign.id);
        if (!tier) {
          return { errorStatus: 400, error: 'Selected reward tier was not found for this campaign.' };
        }
        if (amount < tier.min_amount) {
          return {
            errorStatus: 400,
            error: `This reward tier requires a minimum pledge of $${tier.min_amount}.`,
          };
        }
        if (tier.max_claims !== null && tier.claimed_count >= tier.max_claims) {
          return { errorStatus: 400, error: 'This reward tier has reached its backer limit.' };
        }

        db.prepare('UPDATE reward_tiers SET claimed_count = claimed_count + 1 WHERE id = ?').run(tier.id);
      }

      const pledgeRes = db
        .prepare(
          `INSERT INTO pledges (campaign_id, user_id, reward_tier_id, amount, message, is_anonymous, payment_status)
           VALUES (?, ?, ?, ?, ?, ?, 'completed')`
        )
        .run(campaign.id, req.user.id, rewardTierId, amount, message, isAnonymous ? 1 : 0);

      db.prepare(
        `UPDATE campaigns
         SET raised_amount = raised_amount + ?, backers_count = backers_count + 1, updated_at = datetime('now')
         WHERE id = ?`
      ).run(amount, campaign.id);

      const updatedCampaign = findCampaignByIdOrSlug(db, campaign.id);
      const pledge = db.prepare('SELECT * FROM pledges WHERE id = ?').get(Number(pledgeRes.lastInsertRowid));

      return { pledge, campaign: enrichCampaign(updatedCampaign) };
    });

    if (result.error) {
      return res.status(result.errorStatus).json({ error: result.error });
    }

    return res.status(201).json(result);
  } catch (err) {
    console.error('Pledge error:', err);
    return res.status(500).json({ error: 'Failed to process pledge.' });
  }
});

router.post('/:id/updates', authenticate, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }
    if (campaign.creator_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the campaign creator can post updates.' });
    }

    const title = sanitizeString(req.body?.title, 120);
    const content = sanitizeString(req.body?.content, 5000);
    if (title.length < 3 || content.length < 10) {
      return res.status(400).json({ error: 'Update title and content are required.' });
    }

    const result = db
      .prepare('INSERT INTO campaign_updates (campaign_id, author_id, title, content) VALUES (?, ?, ?, ?)')
      .run(campaign.id, req.user.id, title, content);

    const update = db
      .prepare(
        `SELECT cu.*, u.name AS author_name
         FROM campaign_updates cu
         JOIN users u ON u.id = cu.author_id
         WHERE cu.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ update });
  } catch (err) {
    console.error('Post update error:', err);
    res.status(500).json({ error: 'Failed to post update.' });
  }
});

router.post('/:id/comments', authenticate, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const content = sanitizeString(req.body?.content, 1500);
    if (content.length < 2) {
      return res.status(400).json({ error: 'Comment cannot be empty.' });
    }

    const result = db
      .prepare('INSERT INTO comments (campaign_id, user_id, content) VALUES (?, ?, ?)')
      .run(campaign.id, req.user.id, content);

    const comment = db
      .prepare(
        `SELECT cm.*, u.name AS author_name, u.avatar_url AS author_avatar
         FROM comments cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ comment });
  } catch (err) {
    console.error('Post comment error:', err);
    res.status(500).json({ error: 'Failed to post comment.' });
  }
});

router.post('/:id/save', authenticate, (req, res) => {
  try {
    const db = getDb();
    const campaign = findCampaignByIdOrSlug(db, req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const existing = db
      .prepare('SELECT 1 FROM saved_campaigns WHERE user_id = ? AND campaign_id = ?')
      .get(req.user.id, campaign.id);

    if (existing) {
      db.prepare('DELETE FROM saved_campaigns WHERE user_id = ? AND campaign_id = ?').run(
        req.user.id,
        campaign.id
      );
      return res.json({ saved: false });
    }

    db.prepare('INSERT INTO saved_campaigns (user_id, campaign_id) VALUES (?, ?)').run(
      req.user.id,
      campaign.id
    );
    return res.json({ saved: true });
  } catch (err) {
    console.error('Save toggle error:', err);
    return res.status(500).json({ error: 'Failed to toggle saved campaign.' });
  }
});

export default router;
