# Merging the Journal into tonle-event

The Journal was built in `v1-t/tonle-journal` on the branch `experiment/journal-nextjs`,
on top of an exact copy of `tonle-event@c911054`. It adds files and never changes the
main site's own files, so merging is mostly copying.

Do it on a branch of tonle-event, against a **staging Supabase project first**.

## 1. Check that nothing shared has drifted

From this repository:

```
node scripts/check-upstream.mjs
```

It compares the 57 shared files with the hashes recorded from tonle-event. Then
compare tonle-event's current `main` with the recorded commit (`docs/journal/upstream.json`):
if tonle-event has moved on, run `git diff c911054 main --stat` there. Shared files
that changed upstream need a look before merging; the Journal imports from
`lib/supabase/server.ts`, `lib/telegram/initData.ts`, `lib/workspaces/session.ts`,
`lib/security/rateLimit.ts`, `lib/i18n/provider` and `components/Button.tsx`.

## 2. Copy the Journal's files

`docs/journal/journal-files.txt` lists every file to copy (179 files), with their paths
unchanged. All are new files; none of them replaces a tonle-event file:

- `app/journal/**`, `app/api/journal/**`, `components/journal/**`, `lib/journal/**`, and `lib/telegram/loginWidget.ts` (the Login Widget check, kept with the other Telegram code)
- `supabase/migrations/2026121*_journal_*.sql`, `supabase/tests/00{03..10}_journal_*.sql`
- `vitest.config.ts`, `vitest.setup.ts` (tests; tonle-event has no test runner yet)
- `scripts/journal-seed-dev.ts` (sample content for development databases only)
- `docs/journal/notes-for-main-site.md`, `env.md` and this guide

Regenerate the list at any time with `node scripts/list-journal-files.mjs`.

## 3. Merge by hand

**`package.json`**, add:

```
"dependencies": {
  "@editorjs/delimiter": "^1.4.2", "@editorjs/editorjs": "^2.31.7", "@editorjs/header": "^2.8.9",
  "@editorjs/list": "^2.0.9", "@editorjs/quote": "^2.7.6", "@editorjs/table": "^2.4.6",
  "sanitize-html": "^2.18.2", "sharp": "^0.35.6"
},
"devDependencies": { "@types/sanitize-html": "^2.16.2", "vitest": "^2.1.8" },
"scripts": { "test": "vitest run" }
```

Then run `npm install` (do not copy `package-lock.json`).

**`.env.example`**: add the variables marked new in `docs/journal/env.md`.

**`vercel.json`** (new in tonle-event), for scheduled newsletters:

```json
{ "crons": [{ "path": "/api/journal/cron/newsletter", "schedule": "*/15 * * * *" }] }
```

The Vercel Hobby plan runs cron jobs at most once a day; use `"0 1 * * *"` there,
or call the route from Supabase `pg_cron` + `pg_net` with the same
`Authorization: Bearer <CRON_SECRET>` header. "Send now" does not need cron.

## 4. Database (staging first, then production)

1. Apply the twelve Journal migrations in filename order (`supabase db push`, or the
   dashboard's SQL editor). They sort after every tonle-event migration, so the main
   site's tables already exist. They need the `pg_cron` and `pg_trgm` extensions
   (Database → Extensions).
2. **Expose the schema:** Project Settings → API → Exposed schemas: add `journal`.
   The migration sets this for self-hosted setups; hosted Supabase needs the setting.
3. Set up the publication for the TONLE workspace, with its first admin (an existing
   `public.users` id, for example the workspace owner):
   ```sql
   select journal.bootstrap_workspace('<TONLE workspace id>', '<admin user id>');
   ```
4. Run the pgTAP tests: `supabase test db` (tests 0003 to 0010 are the Journal's).
5. The migrations create two storage buckets: `journal-media` (public, cleaned images
   only) and `journal-staging` (private, raw uploads waiting for checks). Raw uploads
   that were never finalized are never served; clear old ones from `journal-staging`
   now and then in the Storage dashboard.

## 5. Settings and services

- Add the variables in `docs/journal/env.md` to Vercel.
- **Telegram:** BotFather → `/setdomain` → the site's domain, so the Login Widget works.
- **Brevo:** verify the sender domain (SPF and DKIM), then set `BREVO_API_KEY` and
  `JOURNAL_EMAIL_FROM`. Send a test from Dashboard → Newsletter before real sends.
- **Privacy page:** it starts as a draft for review. Before launch, edit it in
  Dashboard → Pages, and add that newsletter links are counted when clicked (there
  are no open pixels).

## 6. Check on the staging preview

- `/journal` loads in Khmer and English; `/journal/feed.xml` and `/journal/sitemap.xml` respond.
- Sign in at `/journal/login` with Telegram; someone not in the team is refused.
- Write an article with a cover image, publish it, see it on `/journal`, rename its
  address and confirm the old address redirects; move it to Trash and confirm it is gone.
- Subscribe, confirm from the email, send a newsletter test, unsubscribe from the email.
- Dashboard → Statistics shows the reads you made while signed out.

## 7. Things to fix in tonle-event itself

See `docs/journal/notes-for-main-site.md`: the hydration warning on every page, zoom
disabled site-wide, and the developer sign-in cookies, which are not signed. Do not
set `DEV_SECRET` on shared preview deployments until that is fixed. None of these
blocks the merge.

## Known limits

- Signing out removes the session cookie but does not revoke a copied token before
  it expires (8 hours). Removing someone from the team takes effect at once.

## What lives where

| Part | Location |
|---|---|
| Public pages | `app/journal/(site)/**` (`/journal`, `/journal/article/[slug]`, pillars, search, archive, About, Privacy, newsletter confirm and unsubscribe) |
| Dashboard | `app/journal/dashboard/**`, screens in `components/journal/dashboard/**` |
| Server routes | `app/api/journal/**`, all POST with a Zod body except the click redirect, feed, sitemap and cron |
| Business rules | PL/pgSQL in the `journal` schema: publishing transitions, saving, search, scheduled publishing, Trash purge, newsletter delivery claims, statistics |
| Security | Row rules on every table; anon reads only public articles; writes only through the server key after the role checks in `lib/journal/workflow.ts` |
