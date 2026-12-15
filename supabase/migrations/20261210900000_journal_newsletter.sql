-- TONLE JOURNAL: newsletter and statistics.
-- All functions are service_role only; the server routes decide who may call them.

-- ---------------------------------------------------------------- subscribers

-- Sign-up with double opt-in. Returns whether a confirmation email should go out,
-- so the route can answer every visitor with the same neutral message.
create or replace function journal.subscribe(p_workspace uuid, p_email text, p_ip_hash text)
returns table (token uuid, send_confirmation boolean)
language plpgsql security definer
set search_path = ''
as $$
declare
  s journal.subscribers;
  v_email text := lower(btrim(p_email));
begin
  select * into s from journal.subscribers where workspace_id = p_workspace and email = v_email for update;
  if not found then
    insert into journal.subscribers (workspace_id, email, status, consent_ip_hash, verification_sent_at)
    values (p_workspace, v_email, 'pending', left(coalesce(p_ip_hash, ''), 64), now())
    returning * into s;
    return query select s.token, true;
    return;
  end if;

  if s.status = 'active' then
    return query select s.token, false;   -- already subscribed: say nothing different
    return;
  end if;

  -- pending or unsubscribed: (re)send, at most every 10 minutes
  if s.verification_sent_at is null or s.verification_sent_at < now() - interval '10 minutes' then
    update journal.subscribers
       set status = 'pending', verification_sent_at = now(), consent_ip_hash = left(coalesce(p_ip_hash, ''), 64)
     where id = s.id;
    return query select s.token, true;
  else
    return query select s.token, false;
  end if;
end;
$$;

create or replace function journal.confirm_subscription(p_token uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  s journal.subscribers;
begin
  select * into s from journal.subscribers where token = p_token for update;
  if not found then return 'not_found'; end if;
  if s.status = 'active' then return 'already'; end if;
  if s.status = 'unsubscribed' then return 'unsubscribed'; end if;
  update journal.subscribers set status = 'active', verified_at = now(), consent_at = now(), unsubscribed_at = null
   where id = s.id;
  return 'confirmed';
end;
$$;

-- Accepts a subscriber token or a delivery token, so every email's link works.
create or replace function journal.unsubscribe(p_token uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from journal.subscribers where token = p_token;
  if v_id is null then
    select subscriber_id into v_id from journal.deliveries where token = p_token;
  end if;
  if v_id is null then return 'not_found'; end if;
  update journal.subscribers set status = 'unsubscribed', unsubscribed_at = coalesce(unsubscribed_at, now())
   where id = v_id and status <> 'unsubscribed';
  return 'unsubscribed';
end;
$$;

-- ---------------------------------------------------------------- campaigns

-- Queue a campaign: one delivery per active subscriber, then mark it sending.
create or replace function journal.start_campaign(p_campaign uuid)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  c journal.campaigns;
  n int;
begin
  select * into c from journal.campaigns where id = p_campaign for update;
  if not found then raise exception 'not_found: campaign %', p_campaign; end if;
  if c.status not in ('draft', 'scheduled') then
    raise exception 'invalid_transition: this newsletter is already %', c.status;
  end if;
  insert into journal.deliveries (workspace_id, campaign_id, subscriber_id)
  select c.workspace_id, c.id, s.id from journal.subscribers s
   where s.workspace_id = c.workspace_id and s.status = 'active'
  on conflict (campaign_id, subscriber_id) do nothing;
  get diagnostics n = row_count;
  update journal.campaigns set status = 'sending', scheduled_for = coalesce(scheduled_for, now()) where id = c.id;
  insert into journal.activity_log (workspace_id, verb, target_type, target_id, target_label, metadata)
  values (c.workspace_id, 'campaign.started', 'campaign', c.id::text, left(c.subject, 300), jsonb_build_object('recipients', n));
  return n;
end;
$$;

-- Claim up to p_limit unsent deliveries. A claimed row is never handed out twice,
-- even to two senders running at the same moment.
create or replace function journal.claim_deliveries(p_campaign uuid, p_limit int default 50)
returns table (delivery_id uuid, delivery_token uuid, email text)
language sql security definer
set search_path = ''
as $$
  with picked as (
    select d.id from journal.deliveries d
     join journal.subscribers s on s.id = d.subscriber_id
    where d.campaign_id = p_campaign and d.sent_at is null and d.error = '' and s.status = 'active'
    order by d.id
    limit least(greatest(p_limit, 1), 500)
    for update of d skip locked
  )
  update journal.deliveries d set sent_at = now()
    from picked, journal.subscribers s
   where d.id = picked.id and s.id = d.subscriber_id
  returning d.id, d.token, s.email;
$$;

-- When nothing is left to send, the campaign is done.
create or replace function journal.finish_campaign(p_campaign uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from journal.deliveries d join journal.subscribers s on s.id = d.subscriber_id
     where d.campaign_id = p_campaign and d.sent_at is null and d.error = '' and s.status = 'active'
  ) then
    return false;
  end if;
  update journal.campaigns set status = 'sent', sent_at = coalesce(sent_at, now()) where id = p_campaign and status = 'sending';
  return true;
end;
$$;

-- Due scheduled campaigns, for the cron route.
create or replace function journal.due_campaigns()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select id from journal.campaigns
   where (status = 'scheduled' and scheduled_for <= now()) or status = 'sending'
   order by scheduled_for nulls first;
$$;

-- First click per delivery.
create or replace function journal.record_click(p_delivery_token uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update journal.deliveries set clicked_at = now() where token = p_delivery_token and clicked_at is null;
$$;

-- ---------------------------------------------------------------- statistics

create or replace function journal.analytics(p_workspace uuid, p_days int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  d int := least(greatest(p_days, 1), 365);
  since timestamptz := date_trunc('day', now() at time zone 'Asia/Phnom_Penh') at time zone 'Asia/Phnom_Penh' - make_interval(days => d - 1);
  prev timestamptz := since - make_interval(days => d);
begin
  return jsonb_build_object(
    'days', d,
    'totals', (select jsonb_build_object(
        'reads', count(*), 'readers', count(distinct visitor_hash),
        'prev_reads', (select count(*) from journal.article_views where workspace_id = p_workspace and viewed_at >= prev and viewed_at < since))
      from journal.article_views where workspace_id = p_workspace and viewed_at >= since),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', g.day, 'reads', coalesce(v.reads, 0), 'readers', coalesce(v.readers, 0)) order by g.day), '[]')
      from generate_series(0, d - 1) as i
      cross join lateral (select ((since at time zone 'Asia/Phnom_Penh')::date + i) as day) g
      left join (
        select (viewed_at at time zone 'Asia/Phnom_Penh')::date as day, count(*) as reads, count(distinct visitor_hash) as readers
          from journal.article_views where workspace_id = p_workspace and viewed_at >= since group by 1
      ) v on v.day = g.day),
    'top_articles', (select coalesce(jsonb_agg(x order by x.reads desc), '[]') from (
      select a.id, a.title, a.slug, count(*) as reads from journal.article_views v join journal.articles a on a.id = v.article_id
       where v.workspace_id = p_workspace and v.viewed_at >= since group by a.id order by reads desc limit 10) x),
    'referrers', (select coalesce(jsonb_agg(x order by x.reads desc), '[]') from (
      select coalesce(nullif(referrer_domain, ''), 'direct') as domain, count(*) as reads from journal.article_views
       where workspace_id = p_workspace and viewed_at >= since group by 1 order by reads desc limit 10) x),
    'devices', (select coalesce(jsonb_agg(x order by x.reads desc), '[]') from (
      select device, count(*) as reads from journal.article_views where workspace_id = p_workspace and viewed_at >= since group by 1) x),
    'pillars', (select coalesce(jsonb_agg(x order by x.reads desc), '[]') from (
      select c.name, count(*) as reads from journal.article_views v join journal.articles a on a.id = v.article_id
        join journal.categories c on c.id = a.category_id
       where v.workspace_id = p_workspace and v.viewed_at >= since group by c.name) x),
    'subscribers', (select jsonb_build_object(
        'active', count(*) filter (where status = 'active'),
        'pending', count(*) filter (where status = 'pending'),
        'joined', count(*) filter (where status = 'active' and verified_at >= since),
        'left', count(*) filter (where status = 'unsubscribed' and unsubscribed_at >= since))
      from journal.subscribers where workspace_id = p_workspace),
    'campaigns', (select coalesce(jsonb_agg(x order by x.sent_at desc), '[]') from (
      select c.id, c.subject, c.sent_at, count(dl.id) filter (where dl.sent_at is not null) as sent,
             count(dl.id) filter (where dl.clicked_at is not null) as clicked
        from journal.campaigns c left join journal.deliveries dl on dl.campaign_id = c.id
       where c.workspace_id = p_workspace and c.status = 'sent' group by c.id order by c.sent_at desc limit 10) x)
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'journal.subscribe(uuid, text, text)', 'journal.confirm_subscription(uuid)', 'journal.unsubscribe(uuid)',
    'journal.start_campaign(uuid)', 'journal.claim_deliveries(uuid, int)', 'journal.finish_campaign(uuid)',
    'journal.due_campaigns()', 'journal.record_click(uuid)', 'journal.analytics(uuid, int)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
