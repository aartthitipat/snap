alter table public.decks
  add column description text check (description is null or char_length(description) <= 300),
  add column color text not null default 'indigo'
    check (color in ('indigo', 'sun', 'mint', 'rose', 'sky', 'violet'));

grant update (description, color) on table public.decks to authenticated;

create table public.deck_preferences (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  new_per_session integer not null default 20 check (new_per_session between 0 and 200),
  new_order text not null default 'ordered' check (new_order in ('ordered', 'random')),
  direction text not null default 'front' check (direction in ('front', 'back', 'mixed')),
  retention numeric(3, 2) not null default 0.90 check (retention between 0.70 and 0.97),
  auto_speak boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, deck_id)
);

create index deck_preferences_deck_id_idx on public.deck_preferences (deck_id);

alter table public.deck_preferences enable row level security;
revoke all on table public.deck_preferences from anon, authenticated;
grant select, delete on table public.deck_preferences to authenticated;
grant insert (deck_id, new_per_session, new_order, direction, retention, auto_speak)
  on table public.deck_preferences to authenticated;
grant update (new_per_session, new_order, direction, retention, auto_speak)
  on table public.deck_preferences to authenticated;

create policy "users read own deck preferences"
  on public.deck_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users add preferences for readable decks"
  on public.deck_preferences for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_deck(deck_id));

create policy "users change own deck preferences"
  on public.deck_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "users remove own deck preferences"
  on public.deck_preferences for delete to authenticated
  using (user_id = (select auth.uid()));

create trigger deck_preferences_touch_updated_at
  before update on public.deck_preferences
  for each row execute function public.touch_updated_at();

create function public.save_deck_preferences(
  target_deck uuid,
  new_per_session_value integer,
  new_order_value text,
  direction_value text,
  retention_value numeric,
  auto_speak_value boolean
)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.deck_preferences (deck_id, new_per_session, new_order, direction, retention, auto_speak)
  values (target_deck, new_per_session_value, new_order_value, direction_value, retention_value, auto_speak_value)
  on conflict (user_id, deck_id) do update set
    new_per_session = excluded.new_per_session,
    new_order = excluded.new_order,
    direction = excluded.direction,
    retention = excluded.retention,
    auto_speak = excluded.auto_speak;
$$;

revoke execute on function public.save_deck_preferences(uuid, integer, text, text, numeric, boolean) from public, anon;
grant execute on function public.save_deck_preferences(uuid, integer, text, text, numeric, boolean) to authenticated;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (
      select jsonb_build_object(
        'display_name', p.display_name,
        'friend_code', p.friend_code,
        'created_at', p.created_at
      )
      from public.profiles p, me where p.id = me.id
    ),
    'account', (
      select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at)
      from auth.users u, me where u.id = me.id
    ),
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', d.title,
        'subject', d.subject,
        'description', d.description,
        'color', d.color,
        'created_at', d.created_at,
        'cards', coalesce((
          select jsonb_agg(jsonb_build_object('front', c.front, 'back', c.back) order by c.position)
          from public.cards c where c.deck_id = d.id
        ), '[]'::jsonb)
      ) order by d.created_at)
      from public.decks d, me where d.owner_id = me.id
    ), '[]'::jsonb),
    'shared_with_me', coalesce((
      select jsonb_agg(jsonb_build_object('deck_title', d.title, 'role', m.role, 'joined_at', m.created_at))
      from public.deck_members m join public.decks d on d.id = m.deck_id, me
      where m.user_id = me.id
    ), '[]'::jsonb),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('display_name', p.display_name, 'status', f.status, 'since', f.updated_at))
      from public.friendships f
      join public.profiles p on p.id = case when f.user_a = (select id from me) then f.user_b else f.user_a end
      where (select id from me) in (f.user_a, f.user_b)
        and (f.status <> 'blocked' or f.requested_by = (select id from me))
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'card_front', c.front, 'due', r.due, 'stability', r.stability, 'difficulty', r.difficulty,
        'reps', r.reps, 'lapses', r.lapses, 'state', r.state, 'last_review', r.last_review
      ))
      from public.reviews r join public.cards c on c.id = r.card_id, me
      where r.user_id = me.id
    ), '[]'::jsonb),
    'review_logs', coalesce((
      select jsonb_agg(jsonb_build_object('card_id', l.card_id, 'rating', l.rating, 'reviewed_at', l.reviewed_at)
        order by l.reviewed_at)
      from public.review_logs l, me where l.user_id = me.id
    ), '[]'::jsonb),
    'quiz_results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'deck_id', q.deck_id, 'mode', q.mode, 'score', q.score, 'total', q.total,
        'duration_seconds', q.duration_seconds, 'taken_at', q.created_at
      ) order by q.created_at)
      from public.quiz_results q, me where q.user_id = me.id
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', i.kind, 'role', i.role, 'friends_only', i.friends_only, 'expires_at', i.expires_at,
        'use_count', i.use_count, 'revoked_at', i.revoked_at, 'created_at', i.created_at
      ))
      from public.invites i, me where i.created_by = me.id
    ), '[]'::jsonb),
    'deck_preferences', coalesce((
      select jsonb_agg(jsonb_build_object(
        'deck_title', d.title, 'new_per_session', p.new_per_session, 'new_order', p.new_order,
        'direction', p.direction, 'retention', p.retention, 'auto_speak', p.auto_speak
      ))
      from public.deck_preferences p join public.decks d on d.id = p.deck_id, me
      where p.user_id = me.id
    ), '[]'::jsonb)
  );
$$;
