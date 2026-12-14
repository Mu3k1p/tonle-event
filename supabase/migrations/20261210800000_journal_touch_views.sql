-- Counting a read must not change an article's "last edited" time.
-- journal.record_view is the only writer of view_count, so updates that change
-- it skip the updated_at stamp.
drop trigger if exists articles_touch on journal.articles;
create trigger articles_touch before update on journal.articles
  for each row when (old.view_count is not distinct from new.view_count)
  execute function journal.touch_updated_at();
