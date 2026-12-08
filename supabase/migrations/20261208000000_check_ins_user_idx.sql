-- Hot lookup: did this user check in to this stop? Current index only
-- covers stop_id; user_id becomes a scan as rows grow.

create index if not exists check_ins_user_idx on public.check_ins (user_id);
