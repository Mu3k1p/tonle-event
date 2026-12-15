-- TONLE JOURNAL: scheduled jobs inside the database (pg_cron), so they run on
-- time on any hosting plan. Newsletter sending stays on the server (it needs
-- the email provider), see app/api/journal/cron.

create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'journal-publish-due') then
    perform cron.unschedule('journal-publish-due');
  end if;
  if exists (select 1 from cron.job where jobname = 'journal-purge-trash') then
    perform cron.unschedule('journal-purge-trash');
  end if;
end $$;

-- Every minute: record scheduled articles whose time has come as published.
-- (They are already public at their time; this keeps status and the log accurate.)
select cron.schedule('journal-publish-due', '* * * * *', $$select journal.publish_due()$$);

-- Daily at 20:15 UTC (03:15 in Phnom Penh): empty Trash past each workspace's retention.
select cron.schedule('journal-purge-trash', '15 20 * * *', $$select journal.purge_trash()$$);
