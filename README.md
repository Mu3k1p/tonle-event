# Tonle Events

Telegram Mini App and bot for tour-style events. Attendees, crew, stop leads, organizers, and sponsors in one place.

Stack: Next.js (App Router), Supabase (Postgres + RLS), Telegram Bot API, Vercel.

See `docs/plan.md` for the full build plan and `CLAUDE.md` for the rules every session follows.

## First-time setup

1. Install Git, Node LTS, VS Code, Supabase CLI, Vercel CLI.
2. Clone this repo.
3. Copy `.env.example` to `.env.local` and fill in dev values.
4. `npm install`
5. `npm run dev`

(Steps 3 and 4 will exist once the Next.js app is scaffolded in session 1.)

## Phases

- Phase 0: repo, tooling, CI, Tonle look.
- Phase 1: workspaces, roles, join codes, RLS tests.
- Phase 2: join and create flow.
- Demo 1 target: members joined and a live count.
