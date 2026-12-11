import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { getDb, initDb, runTransaction } from './database.js';

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function seedDatabase({ forceReset = false } = {}) {
  const db = getDb();
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;

  if (userCount > 0 && !forceReset) {
    return { seeded: false, reason: 'Database already populated' };
  }

  const demoPasswordHash = await bcrypt.hash('Demo1234!', 10);

  runTransaction((tx) => {
    if (forceReset) {
      tx.exec(`
        DELETE FROM saved_campaigns;
        DELETE FROM comments;
        DELETE FROM campaign_updates;
        DELETE FROM pledges;
        DELETE FROM reward_tiers;
        DELETE FROM campaigns;
        DELETE FROM users;
      `);
    }

    const insertUser = tx.prepare(
      'INSERT INTO users (name, email, password_hash, role, bio) VALUES (?, ?, ?, ?, ?)'
    );

    const mayaId = Number(
      insertUser.run(
        'Maya Lin',
        'creator@crowdconnect.io',
        demoPasswordHash,
        'user',
        'Industrial designer and clean-tech builder crafting repairable everyday hardware.'
      ).lastInsertRowid
    );

    const alexId = Number(
      insertUser.run(
        'Alex Rivera',
        'backer@crowdconnect.io',
        demoPasswordHash,
        'user',
        'Early adopter, open-hardware enthusiast, and community garden volunteer.'
      ).lastInsertRowid
    );

    const priyaId = Number(
      insertUser.run(
        'Priya Nair',
        'priya@crowdconnect.io',
        demoPasswordHash,
        'user',
        'Indie game director & environmental storyteller based in Bengaluru and Seattle.'
      ).lastInsertRowid
    );

    const insertCampaign = tx.prepare(
      `INSERT INTO campaigns (
        creator_id, title, slug, tagline, description, category,
        goal_amount, raised_amount, backers_count, deadline, image_url, location, status, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, 'active', ?)`
    );

    const insertTier = tx.prepare(
      `INSERT INTO reward_tiers (campaign_id, title, description, min_amount, estimated_delivery, max_claims, claimed_count)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    );

    const insertUpdate = tx.prepare(
      'INSERT INTO campaign_updates (campaign_id, author_id, title, content) VALUES (?, ?, ?, ?)'
    );

    const insertComment = tx.prepare(
      'INSERT INTO comments (campaign_id, user_id, content) VALUES (?, ?, ?)'
    );

    const campaignsData = [
      {
        creatorId: mayaId,
        title: 'LumenDesk: Modular E-Ink Focus Monitor',
        slug: 'lumendesk-modular-e-ink-focus-monitor',
        tagline: 'Zero-glare, paper-like secondary display with tactile brass dials for deep work.',
        description:
          'Modern screens overwhelm our eyes with blue light and constant notification clutter. LumenDesk is a 10.3-inch front-lit E-Ink companion monitor built inside a CNC-milled recycled aluminum frame.\n\nDesigned to sit neatly beneath your primary display or travel in a backpack, LumenDesk connects over a single USB-C cable and pairs with open-source widgets for sprint timers, reading docs, terminal logs, and calendar timelines.\n\nEvery component—from the battery pack to the programmable rotary encoders—can be replaced with a standard hex key in under five minutes.',
        category: 'Technology',
        goalAmount: 45000,
        deadline: daysFromNow(22),
        imageUrl: '/covers/tech.svg',
        location: 'Portland, OR',
        featured: 1,
        tiers: [
          {
            title: 'Digital Maker Pack',
            description: 'Open-source widget SDK access, CAD enclosure files, and your name in the firmware credits.',
            minAmount: 25,
            delivery: 'March 2027',
            maxClaims: null,
          },
          {
            title: 'Early Bird LumenDesk',
            description: 'One complete LumenDesk unit in Matte Slate with USB-C braided cable and magnetic stand.',
            minAmount: 249,
            delivery: 'June 2027',
            maxClaims: 150,
          },
          {
            title: 'Studio Dual-Dial Edition',
            description: 'LumenDesk unit plus machined brass rotary control bar and leather travel sleeve.',
            minAmount: 329,
            delivery: 'July 2027',
            maxClaims: 80,
          },
        ],
        updates: [
          {
            authorId: mayaId,
            title: 'DVT Prototypes Passed 72-Hour Thermal & Refresh Testing',
            content:
              'Our third engineering validation batch arrived this week! Partial refresh latency is down to 95ms in text mode, and the anodized slate finish looks crisp under studio lighting.',
          },
        ],
        comments: [
          {
            userId: alexId,
            content: 'Love that the rotary dials are modular and documented. Will Linux Wayland work out of the box?',
          },
        ],
        pledges: [
          { userId: alexId, tierIdx: 1, amount: 249, message: 'Cannot wait to read long RFCs without eye strain!', anon: 0 },
          { userId: priyaId, tierIdx: 2, amount: 340, message: 'The brass dial module sold me immediately.', anon: 0 },
          { userId: alexId, tierIdx: 1, amount: 18400, message: 'Team studio order for 60 devs!', anon: 1 },
          { userId: priyaId, tierIdx: 2, amount: 19650, message: 'Supporting repairable hardware!', anon: 0 },
        ],
      },
      {
        creatorId: priyaId,
        title: 'Canopy Keepers: Co-op Reforestation Strategy Game',
        slug: 'canopy-keepers-coop-reforestation-game',
        tagline: 'Hand-painted ecological strategy board and digital game where players restore living biomes.',
        description:
          'In Canopy Keepers, 1 to 4 players collaborate as forest stewards rebuilding resilient watersheds after decades of monoculture.\n\nInstead of conquering territory, you balance soil mycology, migratory bird corridors, seasonal monsoons, and community timber guilds. Both the tabletop edition (printed on 100% FSC recycled board with soy inks) and the cross-platform indie release ship with a real-world tree-planting partnership.',
        category: 'Games',
        goalAmount: 28000,
        deadline: daysFromNow(16),
        imageUrl: '/covers/games.svg',
        location: 'Seattle, WA',
        featured: 1,
        tiers: [
          {
            title: 'Digital Edition Key',
            description: 'DRM-free + Steam key for Canopy Keepers digital edition plus digital artbook.',
            minAmount: 24,
            delivery: 'April 2027',
            maxClaims: null,
          },
          {
            title: 'Tabletop Deluxe Box',
            description: 'Full FSC-certified board game with wooden biome tokens and solo campaign book.',
            minAmount: 65,
            delivery: 'August 2027',
            maxClaims: 300,
          },
          {
            title: 'Patron Biome Bundle',
            description: 'Tabletop Deluxe + 2 Digital Keys + your custom botanical illustration in the field guide.',
            minAmount: 140,
            delivery: 'August 2027',
            maxClaims: 40,
          },
        ],
        updates: [
          {
            authorId: priyaId,
            title: 'Solo Mode Playtest Feedback & Monsoon Deck Tweaks',
            content:
              'Over 400 playtesters tried the Tabletopia build this month. We refined the watershed cards so late-game turns stay snappy under 45 minutes.',
          },
        ],
        comments: [
          {
            userId: mayaId,
            content: 'The watercolor biome tiles are breathtaking. Backed for the Deluxe tabletop box!',
          },
        ],
        pledges: [
          { userId: mayaId, tierIdx: 1, amount: 65, message: 'Excited for game night!', anon: 0 },
          { userId: alexId, tierIdx: 2, amount: 140, message: 'Love the co-op ecological mechanics.', anon: 0 },
          { userId: mayaId, tierIdx: 1, amount: 16200, message: 'Board game cafe bulk pledge!', anon: 0 },
          { userId: alexId, tierIdx: 2, amount: 14500, message: 'Pushing past the funding goal!', anon: 0 },
        ],
      },
      {
        creatorId: mayaId,
        title: 'Solis Rain: Solar Micro-Irrigation Kits for Urban Farms',
        slug: 'solis-rain-solar-micro-irrigation',
        tagline: 'Off-grid moisture sensors and drip valves that cut urban garden water use by 60%.',
        description:
          'Community gardens lose thousands of gallons every summer to midday evaporation and manual watering schedules. Solis Rain is a weather-aware solar drip controller paired with ceramic soil sensors.\n\nEach kit installs on an existing rain barrel or garden spigot in ten minutes—no Wi-Fi or trenching required. Neighborhood plots can share moisture readings over low-power LoRa mesh radio.',
        category: 'Sustainability',
        goalAmount: 35000,
        deadline: daysFromNow(9),
        imageUrl: '/covers/eco.svg',
        location: 'Austin, TX',
        featured: 0,
        tiers: [
          {
            title: 'Sponsor a School Plot',
            description: 'Fund one ceramic soil sensor for a local public school garden.',
            minAmount: 35,
            delivery: 'March 2027',
            maxClaims: null,
          },
          {
            title: 'Balcony & Patio Kit',
            description: 'Solar drip controller, 1 moisture sensor, and 30ft precision drip tubing.',
            minAmount: 119,
            delivery: 'May 2027',
            maxClaims: 200,
          },
          {
            title: 'Community Garden 4-Zone Pack',
            description: 'Four interconnected LoRa controllers covering up to 1,200 sq ft of raised beds.',
            minAmount: 380,
            delivery: 'May 2027',
            maxClaims: 50,
          },
        ],
        updates: [],
        comments: [
          {
            userId: alexId,
            content: 'Does the gravity-fed valve work cleanly from a 55-gallon rain barrel without a pump?',
          },
        ],
        pledges: [
          { userId: alexId, tierIdx: 1, amount: 119, message: 'For our neighborhood raised beds!', anon: 0 },
          { userId: priyaId, tierIdx: 2, amount: 12500, message: 'Municipal sustainability grant match.', anon: 0 },
          { userId: alexId, tierIdx: 1, amount: 9800, message: 'Garden co-op group buy.', anon: 0 },
        ],
      },
      {
        creatorId: alexId,
        title: 'Kinship Tool Library & Neighborhood Repair Hub',
        slug: 'kinship-tool-library-repair-hub',
        tagline: 'A member-owned workshop lending sewing machines, wood tools, and bike stands free to locals.',
        description:
          'Why should every household buy a miter saw or carpet cleaner used twice a year? Kinship Tool Library is transforming a vacant corner storefront into a welcoming lending library and weekend repair cafe.\n\nFunds go directly to industrial shelving, safety training stations, a custom barcode checkout kiosk, and 150+ durable tools maintained by neighborhood volunteers.',
        category: 'Community',
        goalAmount: 18000,
        deadline: daysFromNow(27),
        imageUrl: '/covers/community.svg',
        location: 'Minneapolis, MN',
        featured: 0,
        tiers: [
          {
            title: 'Founding Neighbor',
            description: 'Lifetime borrowing pass + invitation to our opening weekend repair social.',
            minAmount: 30,
            delivery: 'February 2027',
            maxClaims: null,
          },
          {
            title: 'Adopt a Workbench',
            description: 'Engraved brass plaque on one workshop station + 2 repair workshop vouchers.',
            minAmount: 150,
            delivery: 'March 2027',
            maxClaims: 20,
          },
        ],
        updates: [
          {
            authorId: alexId,
            title: 'Lease Signed on Cedar Ave Storefront!',
            content:
              'Great news—the building owner matched our deposit and donated three heavy-duty oak workbenches to get us started.',
          },
        ],
        comments: [],
        pledges: [
          { userId: mayaId, tierIdx: 1, amount: 150, message: 'Every city needs a repair hub like this.', anon: 0 },
          { userId: priyaId, tierIdx: 0, amount: 8900, message: 'Neighborhood civic micro-fund.', anon: 0 },
          { userId: mayaId, tierIdx: 0, amount: 5200, message: 'Tool drive match!', anon: 1 },
        ],
      },
      {
        creatorId: mayaId,
        title: 'Arco Ceramic Pour-Over Carafe & Travel Brewer',
        slug: 'arco-ceramic-pour-over-carafe',
        tagline: 'Double-walled stoneware brewer engineered for thermal stability without plastic drippers.',
        description:
          'Most travel coffee brewers rely on thin plastic cones that lose heat mid-bloom. Arco pairs slip-cast stoneware with a removable silicone collar and nested stainless filter.\n\nCrafted in small batches with a family-run kiln cooperative, every carafe keeps brew temperature within 1.5°C across a three-minute pour.',
        category: 'Design',
        goalAmount: 22000,
        deadline: daysFromNow(14),
        imageUrl: '/covers/design.svg',
        location: 'Kyoto & San Francisco',
        featured: 0,
        tiers: [
          {
            title: 'Arco Carafe (Sandstone)',
            description: 'Hand-glazed 500ml stoneware carafe + dripper cone + 100 unbleached paper filters.',
            minAmount: 68,
            delivery: 'May 2027',
            maxClaims: 250,
          },
          {
            title: 'Barista Pair Set',
            description: 'Carafe + two matching double-walled tasting tumblers.',
            minAmount: 112,
            delivery: 'May 2027',
            maxClaims: 120,
          },
        ],
        updates: [],
        comments: [],
        pledges: [
          { userId: priyaId, tierIdx: 0, amount: 68, message: 'Finally zero plastic touching hot coffee.', anon: 0 },
          { userId: alexId, tierIdx: 1, amount: 11200, message: 'Specialty cafe pre-order.', anon: 0 },
        ],
      },
      {
        creatorId: priyaId,
        title: 'Echoes of the Tide: Feature Documentary & Vinyl Score',
        slug: 'echoes-of-the-tide-documentary',
        tagline: 'An intimate portrait of coastal acoustic ecologists recording vanishing ocean soundscapes.',
        description:
          'Filmed over two winters along rugged Pacific fjords, Echoes of the Tide follows marine bioacousticians using hydrophones to map how quiet shipping corridors let whale songs rebound.\n\nYour backing funds final color grading, spatial Dolby Atmos sound mixing, and a limited pressing of the original ambient cello and hydrophone soundtrack on bio-vinyl.',
        category: 'Arts & Film',
        goalAmount: 30000,
        deadline: daysFromNow(32),
        imageUrl: '/covers/arts.svg',
        location: 'Vancouver, BC',
        featured: 0,
        tiers: [
          {
            title: 'Digital Screening & Soundtrack',
            description: '4K streaming premiere pass + lossless FLAC/WAV download of the film score.',
            minAmount: 22,
            delivery: 'April 2027',
            maxClaims: null,
          },
          {
            title: 'Collector Bio-Vinyl LP',
            description: 'Gatefold 180g bio-vinyl soundtrack + screening pass + filmmaker Q&A.',
            minAmount: 58,
            delivery: 'July 2027',
            maxClaims: 180,
          },
        ],
        updates: [],
        comments: [],
        pledges: [
          { userId: alexId, tierIdx: 1, amount: 58, message: 'Listening to hydrophone recordings on vinyl will be surreal.', anon: 0 },
          { userId: mayaId, tierIdx: 1, amount: 12400, message: 'Film arts foundation grant.', anon: 0 },
        ],
      },
    ];

    const insertPledge = tx.prepare(
      `INSERT INTO pledges (campaign_id, user_id, reward_tier_id, amount, message, is_anonymous, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, 'completed')`
    );

    const updateCampaignTotals = tx.prepare(
      'UPDATE campaigns SET raised_amount = raised_amount + ?, backers_count = backers_count + 1 WHERE id = ?'
    );

    const incrementTierClaim = tx.prepare(
      'UPDATE reward_tiers SET claimed_count = claimed_count + 1 WHERE id = ?'
    );

    let firstCampaignId = null;

    for (const c of campaignsData) {
      const campaignId = Number(
        insertCampaign.run(
          c.creatorId,
          c.title,
          c.slug,
          c.tagline,
          c.description,
          c.category,
          c.goalAmount,
          c.deadline,
          c.imageUrl,
          c.location,
          c.featured
        ).lastInsertRowid
      );

      if (!firstCampaignId) firstCampaignId = campaignId;

      const tierIds = c.tiers.map((t) =>
        Number(
          insertTier.run(
            campaignId,
            t.title,
            t.description,
            t.minAmount,
            t.delivery,
            t.maxClaims
          ).lastInsertRowid
        )
      );

      for (const u of c.updates) {
        insertUpdate.run(campaignId, u.authorId, u.title, u.content);
      }

      for (const cm of c.comments) {
        insertComment.run(campaignId, cm.userId, cm.content);
      }

      for (const p of c.pledges) {
        const tierId = p.tierIdx !== null ? tierIds[p.tierIdx] : null;
        insertPledge.run(campaignId, p.userId, tierId, p.amount, p.message, p.anon);
        updateCampaignTotals.run(p.amount, campaignId);
        if (tierId) {
          incrementTierClaim.run(tierId);
        }
      }
    }

    if (firstCampaignId) {
      tx.prepare('INSERT OR IGNORE INTO saved_campaigns (user_id, campaign_id) VALUES (?, ?)').run(
        alexId,
        firstCampaignId
      );
    }
  });

  return { seeded: true };
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  initDb();
  const forceReset = process.argv.includes('--reset');
  seedDatabase({ forceReset })
    .then((res) => {
      console.log('Seed result:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
