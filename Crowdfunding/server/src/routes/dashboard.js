import express from 'express';
import { getDb } from '../db/database.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/overview', authenticate, (req, res) => {
  try {
    const db = getDb();
    const userId = req.user.id;

    const myCampaigns = db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(*) FROM campaign_updates cu WHERE cu.campaign_id = c.id) AS updates_count
         FROM campaigns c
         WHERE c.creator_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(userId)
      .map((c) => {
        const diffDays = Math.ceil((new Date(c.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return {
          ...c,
          days_left: Math.max(0, diffDays),
          percent_funded: c.goal_amount > 0 ? Math.round((c.raised_amount / c.goal_amount) * 100) : 0,
        };
      });

    const backedPledges = db
      .prepare(
        `SELECT p.*, c.title AS campaign_title, c.slug AS campaign_slug, c.image_url AS campaign_image,
                c.category AS campaign_category, c.goal_amount, c.raised_amount, c.deadline,
                rt.title AS reward_title, rt.estimated_delivery
         FROM pledges p
         JOIN campaigns c ON c.id = p.campaign_id
         LEFT JOIN reward_tiers rt ON rt.id = p.reward_tier_id
         WHERE p.user_id = ?
         ORDER BY p.created_at DESC, p.id DESC`
      )
      .all(userId);

    const savedCampaigns = db
      .prepare(
        `SELECT c.*, u.name AS creator_name
         FROM saved_campaigns sc
         JOIN campaigns c ON c.id = sc.campaign_id
         JOIN users u ON u.id = c.creator_id
         WHERE sc.user_id = ?
         ORDER BY sc.created_at DESC`
      )
      .all(userId)
      .map((c) => {
        const diffDays = Math.ceil((new Date(c.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return {
          ...c,
          days_left: Math.max(0, diffDays),
          percent_funded: c.goal_amount > 0 ? Math.round((c.raised_amount / c.goal_amount) * 100) : 0,
        };
      });

    const totalBackedAmount = backedPledges.reduce((acc, p) => acc + p.amount, 0);
    const totalCreatedRaised = myCampaigns.reduce((acc, c) => acc + c.raised_amount, 0);
    const totalCreatedBackers = myCampaigns.reduce((acc, c) => acc + c.backers_count, 0);

    res.json({
      summary: {
        total_backed_amount: totalBackedAmount,
        backed_projects_count: new Set(backedPledges.map((p) => p.campaign_id)).size,
        created_campaigns_count: myCampaigns.length,
        total_created_raised: totalCreatedRaised,
        total_created_backers: totalCreatedBackers,
        saved_count: savedCampaigns.length,
      },
      my_campaigns: myCampaigns,
      backed_pledges: backedPledges,
      saved_campaigns: savedCampaigns,
    });
  } catch (err) {
    console.error('Dashboard overview error:', err);
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

export default router;
