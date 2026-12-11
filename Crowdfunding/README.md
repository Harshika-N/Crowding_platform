# CrowdConnect — Online Crowdfunding Platform

Full-stack crowdfunding platform built with **Node.js**, **Express**, **React (Vite)**, and **SQLite** (`node:sqlite`).

## Features

- **Discover & Filter Campaigns**: Search by keyword, filter by category (`Technology`, `Sustainability`, `Design`, `Community`, `Games`, `Arts & Film`), and sort by Trending, Most Funded, Ending Soon, or Newest.
- **Campaign Details & Backer Experience**: Rich project story, creator profile, reward tiers with claim caps, interactive pledge modal (with optional anonymous backing & backer messages), progress updates, community comments, and project bookmarking.
- **Launch Campaign**: Authenticated creators can publish campaigns with multiple reward tiers, funding goals, deadlines, and custom or curated artwork.
- **Creator & Backer Dashboard**: View backed pledges, created campaigns, total funds raised, and saved projects.
- **Relational Database**: SQLite schema with foreign keys (`users`, `campaigns`, `reward_tiers`, `pledges`, `campaign_updates`, `comments`, `saved_campaigns`) and transactional pledge processing.

## Quick Start

1. Install dependencies:
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```
2. Run API tests:
   ```bash
   npm test
   ```
3. Start backend & frontend in two terminals:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Or build the frontend and serve everything from Express:
   ```bash
   npm run build
   npm start
   ```
4. Open `http://localhost:5173` (dev) or `http://localhost:5000` (production build).

### Demo Accounts (Password: `Demo1234!`)
- **Creator**: `creator@crowdconnect.io`
- **Backer**: `backer@crowdconnect.io`
