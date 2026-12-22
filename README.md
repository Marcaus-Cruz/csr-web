# Chicky Sandie

Chicken sandwich reviews, rated crunch by crunch. Anyone can browse everyone's reviews; signing in with Google lets you post your own, keep a hitlist, and copy a ready-made caption for social posts.

## Stack

- [Astro](https://astro.build) (server-rendered, TypeScript, no UI framework). Interactive bits are small `<script>` blocks.
- [Supabase](https://supabase.com): Postgres, Google sign-in, and photo storage. Row-level security makes every table public to read and writable only by its owner.
- Deployed on Vercel with `@astrojs/vercel`.

## Pages

| Path | What it is |
| --- | --- |
| `/` | Public feed of everyone's reviews (top rated or newest, with search). Signed-in people get an Everyone / Mine switch. |
| `/me` | Your reviews, and sign out. |
| `/u/:id` | Someone's public page: their reviews and hitlist. |
| `/r/:slug` | A review, with score breakdown and "Copy caption". |
| `/new` | Four-step review form (works without JavaScript too). |
| `/hitlist` | Places you want to try; mark them hit, then review them. |

## Installing it as an app

`public/manifest.webmanifest` and the icons beside it make the site installable, and it opens full screen from its own icon. On iPhone: Safari, Share, **Add to Home Screen**. On Android: Chrome menu, **Install app** (or **Add to Home screen**). On a computer: the install icon in Chrome's or Edge's address bar. Nothing is stored offline, so the app always shows the latest deploy.

## Setup

1. Create a Supabase project. In **SQL Editor**, run `supabase/migrations/20261219000000_init.sql` (or `npx supabase db push` with the CLI).
2. In **Authentication > Sign In / Providers**, enable Google with a Google Cloud OAuth client. Add `https://<your-domain>/auth/callback` and `http://localhost:4321/auth/callback` to **Authentication > URL Configuration > Redirect URLs**.
3. Copy `.env.example` to `.env` and fill in the project URL and publishable key (**Project Settings > API Keys**). Add the same two variables in Vercel.
4. `npm install`, then `npm run dev`.

## Scripts

- `npm run dev`: local server on http://localhost:4321
- `npm run build`: type-check and build for Vercel
- `npm test`: unit tests for scoring, captions, form parsing and validation
- `npm run migrate:dynamo -- reviews.json users.json`: one-off import of the old DynamoDB data (instructions at the top of `scripts/migrate-dynamo.ts`)

## How scoring works

Each rating is 0 to 10 in half steps. A category's score is the average of its ratings. The **OG rating** averages the core categories (Chicken, Sauce, Bun); the **alt rating** averages every category, extras included. Scores are computed on the server in `src/lib/score.ts`; the browser never sends them.
