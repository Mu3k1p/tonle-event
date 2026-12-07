-- One raffle ticket per (source, source_id, user_id).
-- Stops the offline queue from awarding duplicate tickets when a
-- feedback submit is replayed.

create unique index if not exists raffle_tickets_dedup_idx
  on public.raffle_tickets (source, source_id, user_id)
  where source_id is not null;
