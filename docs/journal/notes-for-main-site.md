# Notes for the main site (tonle-event)

Things noticed while building the Journal against tonle-event. None of them are changed here, because those files are shared and must stay identical.

1. **Hydration warning on every page.** `app/layout.tsx` loads Telegram's `telegram-web-app.js` with `beforeInteractive`. That script sets `--tg-viewport-height` styles on `<html>` before React hydrates, so React logs a hydration mismatch. Fix in tonle-event: add `suppressHydrationWarning` to the `<html>` element.
2. **Zoom is disabled site-wide.** The root `viewport` sets `maximumScale: 1`. The Journal's own layout overrides it for its pages (reading needs zoom); other public pages may want the same.
3. **Developer sign-in cookies are not signed.** `/api/dev-login` sets `tonle_dev_id` and `tonle_dev_name` as plain cookies, and `lib/workspaces/session.ts` `authenticate()` trusts them whenever `DEV_SECRET` is set. On any non-production deployment with `DEV_SECRET`, anyone can set `tonle_dev_id` to another person's Telegram id and act as them. Fix in tonle-event: sign the cookie value with an HMAC of `DEV_SECRET` and verify it in `authenticate()`, or never set `DEV_SECRET` on shared previews. The Journal does not use these cookies; its developer sign-in checks the secret itself.
