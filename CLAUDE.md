# CLAUDE.md — Tonle Events

Rules every Claude Code session in this repo must follow.

## Product

- Mobile first, Khmer first.
- Test target: cheap Android phones over slow 4G.
- One task per screen. Big tap targets, at least 48 px.
- Never a blank state. Every empty screen says what to do next.
- Public pages carry the footer: Powered by Tonle Technologies.

## Copy style

- Plain language.
- No em dashes.
- No quotation marks for emphasis.
- No buzzwords, no marketing voice.
- Khmer first in user-facing strings, English second.

## Data and security

- Every table has `workspace_id` and Row Level Security.
- Every policy has a test under `supabase/tests/`.
- Database changes only through migration files in `supabase/migrations/`.
- Never trust user id or role from the client. Verify on the server.
- Writes from the phone use idempotency keys and the offline queue.
- No secrets in the repo. Use environment variables.
- Staging before production for every change.

## Code layout

- All Telegram specific code lives in `lib/telegram/` and `bot/`. Nowhere else imports the Telegram SDK directly.
- Supabase helpers live in `lib/supabase/`. Client code imports the browser helper; server code imports the service helper.
- Shared UI primitives (shell, cards, buttons, sync chip) live in `components/`.
- i18n strings live in `lib/i18n/km.json` and `lib/i18n/en.json`.
- Offline queue and sync live in `lib/offline/`.

## Workflow

- Small commits. One concern per commit.
- Branch naming: `feat/<area>`, `fix/<area>`, `chore/<area>`.
- Open a PR to `main` from every branch. CI must pass before merge.
- Migrations run on staging first, then production.

## Brand

- Palette: Ivory background, Obsidian text, British Green buttons, Deep Forest headers, Stone dividers, Muted Bronze accents.
- Fonts: Manrope for Latin, Siemreap for Khmer. Cormorant Garamond Italic only for rare accent words.
- Theme tokens live in `lib/theme/tokens.ts` (TBD, first session).
