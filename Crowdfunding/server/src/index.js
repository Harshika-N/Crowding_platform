import { config } from './config.js';
import { initDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';

async function start() {
  initDb();
  const seedResult = await seedDatabase();
  if (seedResult.seeded) {
    console.log('CrowdConnect database seeded with initial sample campaigns.');
  }

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`CrowdConnect API server listening on http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start CrowdConnect server:', err);
  process.exit(1);
});
