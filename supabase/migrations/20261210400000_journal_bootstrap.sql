-- TONLE JOURNAL: setting up a publication for a workspace.
--
-- journal.bootstrap_workspace(workspace, first_admin) creates what a new
-- publication starts with: the five TONLE pillar categories, the About and
-- Privacy pages, default settings, and the first admin. Safe to run again.
--
-- Also exposes the journal schema to the Supabase API. On hosted projects the
-- dashboard setting (Project Settings > API > Exposed schemas) must include
-- `journal` as well; see docs/journal/merge-into-tonle-event.md.

alter role authenticator set pgrst.db_schemas = 'public, graphql_public, journal';
notify pgrst, 'reload config';

create or replace function journal.bootstrap_workspace(p_workspace uuid, p_admin uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  pillar record;
begin
  for pillar in
    select * from (values
      (1, 'Portfolio & Projects', 'portfolio-projects',
       'Selected work across websites, film and photography, with the goals, process and results behind each project.'),
      (2, 'Creative Process', 'creative-process',
       'Behind the scenes of our work: development, filming, photography, editing and the decisions that shape each piece.'),
      (3, 'Industry Insights', 'industry-insights',
       'Views on websites, online visibility, visual storytelling and digital change for businesses in Cambodia and beyond.'),
      (4, 'Brand & Culture', 'brand-culture',
       'The ideas, people and milestones behind TONLE.'),
      (5, 'Services & Solutions', 'services-solutions',
       'How TONLE helps businesses, explained plainly: what each service involves and what it changes.')
    ) as t(display_order, name, slug, description)
  loop
    insert into journal.categories (workspace_id, name, slug, description, display_order)
    values (p_workspace, pillar.name, pillar.slug, pillar.description, pillar.display_order)
    on conflict (workspace_id, slug) do nothing;
  end loop;

  insert into journal.pages (workspace_id, slug, title, intro, body, needs_review)
  values (
    p_workspace, 'about', 'About the Journal', 'Ideas, perspectives and creative work from TONLE.',
    jsonb_build_object('blocks', jsonb_build_array(
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'TONLE JOURNAL is the publication of TONLE, an independent creative agency that brings together technology, visual storytelling and digital strategy to help businesses build their presence.')),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'TONLE creates digital experiences and visual identities that help ambitious businesses move forward.')),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'Three disciplines', 'level', 2)),
      jsonb_build_object('type', 'list', 'data', jsonb_build_object('style', 'unordered', 'items',
        jsonb_build_array('Digital Development', 'Cinematography and Visual Production', 'Digital Presence'))),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'What we publish', 'level', 2)),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'Finished projects and the thinking behind them. Notes from our creative process. Views on digital experiences, visual storytelling and modern business. News from the studio, and plain explanations of how we work with clients.')),
      jsonb_build_object('type', 'pullquote', 'data', jsonb_build_object('text', 'A presence that moves business forward.', 'caption', 'TONLE')),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'Sources and credit', 'level', 2)),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'When an article draws on outside information, we name the original publisher and list our sources at the end. We do not present other people''s reporting as our own.'))
    )),
    false
  )
  on conflict (workspace_id, slug) do nothing;

  insert into journal.pages (workspace_id, slug, title, intro, body, needs_review)
  values (
    p_workspace, 'privacy', 'Privacy policy', 'What we collect, and why.',
    jsonb_build_object('blocks', jsonb_build_array(
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        '<b>Draft for review.</b> This page describes what TONLE JOURNAL stores today. Review it and adapt it to your legal obligations before launch.')),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'Newsletter', 'level', 2)),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'If you subscribe, we store your email address, the dates you subscribed and confirmed, and a one-way code made from your network address as a record of consent. We email you only after you confirm. Every email has a link to unsubscribe at once.')),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'Reading statistics', 'level', 2)),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'When you read an article we record the article, the time, the site that sent you and your type of device. To count unique readers we keep a one-way code that changes every day. We do not store your network address and we use no advertising or third-party tracking cookies.')),
      jsonb_build_object('type', 'header', 'data', jsonb_build_object('text', 'Embedded media', 'level', 2)),
      jsonb_build_object('type', 'paragraph', 'data', jsonb_build_object('text',
        'Some articles show videos or posts from services such as YouTube, Vimeo, Instagram or X. Those services may set their own cookies when you play or view them.'))
    )),
    true
  )
  on conflict (workspace_id, slug) do nothing;

  insert into journal.settings (workspace_id, publication_description)
  values (p_workspace, 'Ideas, perspectives and creative work from TONLE.')
  on conflict (workspace_id) do nothing;

  if p_admin is not null then
    insert into journal.staff (workspace_id, user_id, role)
    values (p_workspace, p_admin, 'admin')
    on conflict (workspace_id, user_id) do nothing;
  end if;
end;
$$;

revoke all on function journal.bootstrap_workspace(uuid, uuid) from public, anon, authenticated;
grant execute on function journal.bootstrap_workspace(uuid, uuid) to service_role;
