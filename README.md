# Prisoner's Dilemma Online

Real-time multiplayer **Iterated Prisoner's Dilemma** web game and **20-bot Strategy Lab** with honest provenance, Bayesian-smoothed ranking, 8 languages, and privacy-by-design architecture.

**Live:** https://prisonersdilemma.cloud.run

## Features

- **1v1 Simultaneous Matches (Unknown Ending):** Cooperate or Betray every round (`+3/+3`, `+5/0`, `+1/+1`). Match length is never revealed in advance to eliminate backward-induction bias.
- **No Login Required to Play:** Jump straight in as a guest, try the unranked Strategy Lab, and share vertical `1080×1920` Stories result cards. Sign in with Google only if you want to claim a unique `@handle` on the global leaderboard.
- **Honest Opponent Provenance:** After each ranked match, the Turing reveal reports honest provenance — live external connections return `verifiable: false` instead of claiming certainty about whether the client was human or automated.
- **20-Bot Strategy Lab (Unranked):** Play 4, 6, or 10 randomized rounds against a 20-strategy game-theory library (`shared/dilema-strategies.js`). At the end, Classifier V2 evaluates only manual server-verified decisions and can abstain (`insufficient`, `ambiguous`, `unmatched`, or `supported`).
- **Fair Ranking:** Leaderboard orders players by Bayesian-smoothed coins per round (`(coins + 2.0 * 20) / (rounds + 20)`) alongside exact career average (`coins / rounds`).
- **8 Languages:** Português, English, Español, Français, Deutsch, 日本語, 한국어, 中文.
- **Responsive Mobile-First UI:** Custom illustrated mascots, accessible contrast, keyboard/reduced-motion support, and thumb-friendly controls on mobile.
- **Admin SQL Workbench (Private):** Optional owner-only analytics dashboard backed by a read-only in-memory SQLite (`node:sqlite`, `PRAGMA query_only = ON`) engine with dynamic SVG charts, CSV/JSON export, and strict server-side authorization.

## Security & Privacy Architecture

- **100% Server-Authoritative:** `firestore.rules` denies all direct client reads/writes. All database operations run on `server.js` via Firebase Admin SDK.
- **Zero Hardcoded Admin Secrets:** Admin UIDs/emails, private analytics route, Firestore database ID, and optional QA token are configured strictly through environment variables (`ADMIN_UIDS`, `ADMIN_EMAILS`, `ADMIN_ANALYTICS_PATH`, `FIRESTORE_DATABASE_ID`, `QA_SHARED_SECRET`).
- **Anti-Spoofing Leaderboard:** New handles always start at zeroed stats — client-supplied guest scores are never accepted on signup. Public leaderboard responses expose only `{ handle, avg, rankScore, matches }` (no raw user IDs).
- **WebSocket & HTTP Protection:** Strict Origin allowlist, Zod payload validation, per-socket and per-route in-memory rate limiters, constant-time secret comparison, HSTS/CSP-aligned headers, and CSV formula-injection escaping.
- **Privacy by Design:** Optional behavioral analytics are **OFF by default** (explicit opt-in required). No IPs, raw User-Agents, GPS coordinates, or device fingerprints are stored in the application database. Authenticated players can erase their profile, handle, and pattern record via `DELETE /api/profile`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS 4, Lucide Icons
- **Backend:** Node.js 22, Express 5, `ws`, Zod, Firebase Admin SDK, built-in `node:sqlite` (read-only analytics engine)
- **Auth & Data:** Firebase Auth (Google Sign-In, optional) + Cloud Firestore

## Local Development

### Prerequisites
- Node.js 22+
- npm (or pnpm/bun)

### Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/Pherlsz/prisoners-dilemma-online.git
   cd prisoners-dilemma-online
   npm install
   ```

2. Copy environment templates and fill in your own Firebase / GCP values:
   ```bash
   cp .env.example .env
   ```
   *(The frontend builds cleanly even without Firebase configured; Google Sign-In is simply disabled until `VITE_FIREBASE_*` variables or a local `firebase-applet-config.json` are provided.)*

3. Run the type check, build, and server:
   ```bash
   npx tsc --noEmit
   npm run build
   node server.js
   ```
   Or run the Vite dev server with hot reload (proxies `/api` and `/ws` to port `8080`):
   ```bash
   npm run dev
   ```

## Deploying to Cloud Run

1. Build the frontend:
   ```bash
   npm run build
   ```
2. Prune devDependencies before uploading (if deploying from source without a Dockerfile):
   ```bash
   npm prune --omit=dev
   ```
3. Deploy with your environment variables configured directly on Cloud Run:
   ```bash
   gcloud run deploy prisonersdilemma \
     --source . \
     --region us-east1 \
     --allow-unauthenticated \
     --base-image=nodejs22 \
     --set-env-vars="FIRESTORE_DATABASE_ID=(default),ADMIN_UIDS=your_uid,ADMIN_ANALYTICS_PATH=/your-private-path"
   ```

## Repository Layout

- `server.js` — Express HTTP API, authoritative WebSocket game server, matchmaking, and read-only SQLite analytics engine.
- `shared/` — Shared game engine, payoff/Bayesian scoring rules, 20-strategy library, and timezone helpers.
- `src/` — React frontend (lobby, match arena, result card generator, Strategy Lab summary, i18n, and admin SQL workbench).
- `public/` — Static mascot assets, icons, OpenGraph image, `robots.txt`, `sitemap.xml`, and `llms.txt`.
- `firestore.rules` — Deny-all client Firestore security rules.

## License

All rights reserved unless a separate license file is added.
