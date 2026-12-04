# Phase 1: apply the migration

The schema lives in `supabase/migrations/20261204000000_init.sql`. Supabase staging gets it one of two ways.

## Easiest: Supabase SQL Editor (no CLI)

1. Open https://supabase.com/dashboard/project/vnoykrwywlocrwpbyvmj/sql/new
2. Copy the full contents of `supabase/migrations/20261204000000_init.sql` and paste.
3. Click **Run**.
4. Verify in **Table Editor**: three new tables — `users`, `workspaces`, `memberships` — each with RLS enabled (a shield icon on the row).

If you change the SQL later, re-paste and re-run. The migration is written so `create table if not exists` and `drop policy if exists` make reruns safe.

## With Supabase CLI (preferred once installed)

If you can get past the PowerShell execution-policy block (install via `cmd.exe` or `scoop install supabase`), then:

```powershell
supabase link --project-ref vnoykrwywlocrwpbyvmj
supabase db push
```

## Running the RLS tests

The pgTAP file in `supabase/tests/0001_rls.sql` runs inside a `begin/rollback` block so it never changes production data.

In the SQL Editor:

1. First enable pgTAP once per project: `create extension if not exists pgtap with schema extensions;`
2. Paste and run `supabase/tests/0001_rls.sql`. Each `select is(...)` prints `ok 1 - ...` on pass or `not ok` on fail.

With the CLI: `supabase test db`.

## After the migration

Open the bot in Telegram → **Create a group** → give it a name → tap **Create group**. You should see the group name and a 6-character join code.

In Supabase → **Table Editor → workspaces**, you should see one row with your group name and that join code.
