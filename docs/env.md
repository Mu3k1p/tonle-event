# Environment variables

Two places hold these: `.env.local` on your laptop, and the Vercel project's Environment Variables.

## `.env.local` (local dev)

Copy `.env.example` to `.env.local` and fill in the values. Never commit it.

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Vercel (production and preview)

Add the same keys at <https://vercel.com/dashboard> → tonle-event → Settings → Environment Variables.

Set `NEXT_PUBLIC_APP_URL` to `https://tonle-event.vercel.app` there, not the local value.

After adding or changing env vars on Vercel, trigger a redeploy (Deployments → latest → Redeploy).

## Where each key comes from

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`:
  Supabase project → Project Settings → API. The anon key is safe in the browser. The service role key is a secret: server routes only, never ship it to the client.
- `TELEGRAM_BOT_TOKEN`: BotFather on Telegram, from `/newbot` or `/mybots → API Token`.
- `TELEGRAM_BOT_USERNAME`: the `@...` handle BotFather gave the bot.

## First-time setup checklist

1. BotFather:
   - `/newbot` → name "Tonle Events Dev" → username ending in `_bot` (e.g. `tonle_events_dev_bot`).
   - Save the token.
   - `/mybots → <bot> → Bot Settings → Menu Button → Edit menu button URL` → `https://tonle-event.vercel.app`.
   - `/setdomain` → paste `tonle-event.vercel.app` so the Mini App can post initData.
2. Supabase:
   - Create a new project called `tonle-events-staging`, Singapore region.
   - Wait for provisioning (~2 min).
   - Copy the three keys from Project Settings → API.
3. Fill `.env.local` locally.
4. Add all keys to Vercel (both Production and Preview scopes), then redeploy.
5. Open the bot in Telegram, tap the menu button, and check that the Home card shows your first name.
