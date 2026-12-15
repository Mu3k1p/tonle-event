# Journal settings (environment variables)

The Journal reads the main site's existing settings plus the ones marked **new**.
Set them in Vercel → Project → Settings → Environment Variables (Production and
Preview), and in `.env.local` for development. Never commit real values.

## Already in tonle-event

| Name | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key. Public Journal pages read with it on purpose, so the database's row rules decide what is visible. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server key for the dashboard, uploads, newsletter and statistics. Server only. |
| `TELEGRAM_BOT_TOKEN` | Checks Telegram sign-ins (Login Widget on the web, `initData` in the Mini App). |
| `NEXT_PUBLIC_APP_URL` | The site's public address, used in emails, feeds, sitemaps and share links. Must be the real domain in production. |
| `DEV_SECRET` | Developer sign-in, off production only. The Journal checks the secret itself on `/journal/login` (it does not trust the main site's unsigned dev cookies). Never set it in production, and avoid it on shared previews. |

## New for the Journal

| Name | Required | Used for |
|---|---|---|
| `JOURNAL_WORKSPACE_ID` | Yes | The TONLE workspace (`public.workspaces.id`) the Journal belongs to. |
| `JOURNAL_SESSION_SECRET` | Yes | Signs staff session cookies (bound to the environment, so a preview session never works in production) and newsletter click links, and salts the daily reader code. At least 32 random characters. Use a different value for Preview. Changing it signs everyone out and breaks links in emails already sent. Required: without it, click links are refused. |
| `TELEGRAM_BOT_USERNAME` | For web sign-in | The bot's username without `@`, for the Telegram Login Widget on `/journal/login`. In BotFather, run `/setdomain` with the site's domain. |
| `BREVO_API_KEY` | To send email | Brevo transactional API key. Without it, development prints emails to the server log, and production refuses to send. |
| `JOURNAL_EMAIL_FROM` | To send email | Sender address. Its domain must be verified in Brevo (SPF and DKIM records). |
| `JOURNAL_EMAIL_FROM_NAME` | No | Sender name. Default: `TONLE JOURNAL`. |
| `CRON_SECRET` | For scheduled newsletters | Protects `/api/journal/cron/newsletter`. Vercel Cron sends it automatically when the variable is set. |

Make a secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
