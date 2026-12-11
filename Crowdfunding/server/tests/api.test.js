import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { initDb, closeDb } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

test.before(async () => {
  initDb(':memory:');
  await seedDatabase({ forceReset: true });
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
});

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('GET /api/health returns ok', async () => {
  const { status, data } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
});

test('GET /api/campaigns returns seeded campaigns and filters by category', async () => {
  const all = await api('/api/campaigns');
  assert.equal(all.status, 200);
  assert.ok(all.data.campaigns.length >= 6);

  const tech = await api('/api/campaigns?category=Technology');
  assert.equal(tech.status, 200);
  assert.ok(tech.data.campaigns.length >= 1);
  assert.ok(tech.data.campaigns.every((c) => c.category === 'Technology'));
});

test('Auth registration, login, campaign creation, pledging, update, comment, and dashboard flow', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Jordan Test',
      email: 'jordan@example.com',
      password: 'Password123!',
      bio: 'Maker of cool things',
    }),
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.data.token);
  const creatorToken = reg.data.token;

  const futureDeadline = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
  const created = await api('/api/campaigns', {
    method: 'POST',
    headers: { Authorization: `Bearer ${creatorToken}` },
    body: JSON.stringify({
      title: 'Solar Synth Pocket Studio',
      tagline: 'Pocket-sized solar-charged modular synthesizer for field recording.',
      description:
        'A rugged portable synthesizer engineered for ambient musicians and field sound artists working outdoors.',
      category: 'Technology',
      goal_amount: 5000,
      deadline: futureDeadline,
      location: 'Denver, CO',
      reward_tiers: [
        {
          title: 'Early Bird Unit',
          description: 'One Solar Synth unit with patch cables.',
          min_amount: 120,
          estimated_delivery: 'June 2027',
          max_claims: 50,
        },
      ],
    }),
  });

  assert.equal(created.status, 201);
  const campaignId = created.data.campaign.id;

  const detail = await api(`/api/campaigns/${campaignId}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.campaign.reward_tiers.length, 1);
  const tierId = detail.data.campaign.reward_tiers[0].id;

  // Sign in as demo backer
  const backerLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'backer@crowdconnect.io',
      password: 'Demo1234!',
    }),
  });
  assert.equal(backerLogin.status, 200);
  const backerToken = backerLogin.data.token;

  // Reject pledge below tier minimum
  const badPledge = await api(`/api/campaigns/${campaignId}/pledge`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${backerToken}` },
    body: JSON.stringify({ amount: 50, reward_tier_id: tierId }),
  });
  assert.equal(badPledge.status, 400);

  // Valid pledge
  const goodPledge = await api(`/api/campaigns/${campaignId}/pledge`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${backerToken}` },
    body: JSON.stringify({
      amount: 150,
      reward_tier_id: tierId,
      message: 'Excited for the solar synth!',
      is_anonymous: false,
    }),
  });
  assert.equal(goodPledge.status, 201);
  assert.equal(goodPledge.data.campaign.raised_amount, 150);
  assert.equal(goodPledge.data.campaign.backers_count, 1);

  // Non-creator cannot post an update
  const forbiddenUpdate = await api(`/api/campaigns/${campaignId}/updates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${backerToken}` },
    body: JSON.stringify({ title: 'Hack update', content: 'Should fail with 403 error' }),
  });
  assert.equal(forbiddenUpdate.status, 403);

  // Creator posts update
  const creatorUpdate = await api(`/api/campaigns/${campaignId}/updates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${creatorToken}` },
    body: JSON.stringify({
      title: 'Prototype PCB Arrived',
      content: 'We tested the solar charging IC in low winter sunlight and it holds steady.',
    }),
  });
  assert.equal(creatorUpdate.status, 201);

  // Backer comments and saves
  const comment = await api(`/api/campaigns/${campaignId}/comments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${backerToken}` },
    body: JSON.stringify({ content: 'Does it support MIDI over TRS?' }),
  });
  assert.equal(comment.status, 201);

  const saveToggle = await api(`/api/campaigns/${campaignId}/save`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${backerToken}` },
  });
  assert.equal(saveToggle.status, 200);
  assert.equal(saveToggle.data.saved, true);

  // Dashboard check for backer
  const dashboard = await api('/api/dashboard/overview', {
    headers: { Authorization: `Bearer ${backerToken}` },
  });
  assert.equal(dashboard.status, 200);
  assert.ok(dashboard.data.backed_pledges.some((p) => p.campaign_id === campaignId));
  assert.ok(dashboard.data.saved_campaigns.some((c) => c.id === campaignId));
});
