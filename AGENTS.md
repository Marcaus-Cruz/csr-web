# Notes for coding agents

- Astro server output on Vercel; Supabase for data, auth and storage. No React.
- Database changes go in a new file under `supabase/migrations/`; keep `src/lib/database.types.ts` in step.
- Every table relies on row-level security. Never use the Supabase secret key in app code; it is only for `scripts/`.
- Scores are computed in `src/lib/score.ts` and must stay server-side. The `/new` page mirrors the math for its live preview only.
- Run `npm test` and `npm run check` before committing.
