# Tonle Events: App Layout and First Build Session

Drafted 2026-12-02. For the first build night on the bigger laptop. Covers Phases 0 to 2 of `tonle-events-build-flow.md` and the Demo 1 target.

Note: Amra Mini was not found in saved memory or project docs. The layout below follows the Tonle brand and the screen flows. The first Claude Code step is to read the Amra Mini folder and carry over its layout concepts.

## Look and feel

- Palette: Ivory background, Obsidian text, British Green for main buttons, Deep Forest for headers, Stone for dividers, Muted Bronze for small accents.
- Fonts: Manrope for text, Siemreap for Khmer. Cormorant Garamond Italic only for rare accent words.
- Big tap targets (at least 48 px), one task per screen, rounded cards, lots of space.
- Khmer first, language switch always in the top bar.
- Footer line on public pages: Powered by Tonle Technologies.

## App shell (every screen)

- Top bar: group or stop name on the left, language toggle and sync status chip on the right.
- Sync chip states: saved on phone, uploading, all synced.
- Bottom tab bar, 4 or 5 tabs, depends on role.
- Floating action button on screens where one action matters most (Check in, Scan).
- Pull down to refresh, never a blank state: every empty screen says what to do next.

## Entry screens (everyone)

1. Language.
2. Consent.
3. Welcome: Join a group, Create a group.
4. Join: code field, scan QR, paste link.
5. Confirm group: name, who made it, role you will get.
6. Profile: prefilled from Telegram, editable, role specific fields.
7. Allow messages from the bot.
8. Waiting for approval, or straight to Home.

## Tab layout by role

### Attendee (light, no account feel)
- Home: check in card, today at this stop.
- Schedule: timeline and map pin.
- Feedback: 3 tap survey, then raffle entry.
- Booths: partner offers.

### Crew
- Today: my shift card, check in and out, sync status.
- Scan: attendee QR scan, manual phone lookup, assisted check in.
- Tasks: run sheet checklist and incident report.
- Requests: new request, my requests and status.
- More: profile, language, help, leave group.

### Stop lead
- Live: check ins vs capacity, crew on site, open incidents.
- Approvals: requests waiting for me.
- Crew: who is here, who is late.
- Broadcast: message the stop crew.
- More.

### Organizer or tour owner (best on laptop, works on phone)
- Tour: all stops and status.
- Live: totals across the tour.
- Approvals and budget.
- Members and codes.
- Sponsors and reports.

### Sponsor
- One read only page: turnout, feedback, photos, in kind value.

## Repo layout

```
tonle-events/
  CLAUDE.md                 rules for every Claude Code session
  README.md
  app/                      Next.js app (Mini App and web)
    (public)/               forms and sponsor pages
    (app)/                  signed in screens
    api/                    server routes
  components/               shared UI (shell, cards, buttons, sync chip)
  lib/
    telegram/               the only place with Telegram specific code
    supabase/               client, server helpers
    i18n/                   km.json, en.json
    offline/                local queue and sync
  bot/                      Telegram bot handlers
  supabase/
    migrations/             all database changes live here
    tests/                  Row Level Security tests
  docs/                     plan, flows, build flow copies
```

## First session plan (tonight)

1. Install and sign in: Git, Node LTS, VS Code, Claude Code, Supabase CLI, Vercel CLI.
2. Create the private GitHub repo and open it in Claude Code.
3. Have Claude Code read the Amra Mini folder and summarise the layout concepts to reuse.
4. Create the dev bot in BotFather and the staging Supabase project (keys go in a local env file only).
5. Scaffold the Next.js app with the shell, the tab bar, the Tonle theme and Khmer and English files.
6. Deploy to Vercel and open it as a Mini App from the dev bot.
7. Show the verified Telegram name on the Home screen.

Done tonight when: the dev bot opens the Mini App on your phone and shows your verified name in the Tonle look.

## Next after tonight

- Phase 1: groups, roles, join codes, Row Level Security tests.
- Phase 2: join and create flow.
- Demo 1: members joined and a live count.
