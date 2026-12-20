create function public.can_read_card(target_card uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.can_read_deck(c.deck_id) from public.cards c where c.id = target_card), false);
$$;

revoke execute on function public.can_read_card(uuid) from public, anon;
grant execute on function public.can_read_card(uuid) to authenticated;

create table public.reviews (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  due timestamptz not null,
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0 check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  state smallint not null default 0 check (state between 0 and 3),
  last_review timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create index reviews_card_id_idx on public.reviews (card_id);
create index reviews_user_due_idx on public.reviews (user_id, due);

create table public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  reviewed_at timestamptz not null default now()
);

create index review_logs_user_time_idx on public.review_logs (user_id, reviewed_at desc);
create index review_logs_card_id_idx on public.review_logs (card_id);

create table public.quiz_results (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  mode text not null check (mode in ('choice', 'truefalse', 'typing', 'matching')),
  score integer not null check (score >= 0),
  total integer not null check (total between 1 and 500 and score <= total),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  created_at timestamptz not null default now()
);

create index quiz_results_user_time_idx on public.quiz_results (user_id, created_at desc);
create index quiz_results_deck_id_idx on public.quiz_results (deck_id);

alter table public.reviews enable row level security;
alter table public.review_logs enable row level security;
alter table public.quiz_results enable row level security;

revoke all on table public.reviews from anon, authenticated;
revoke all on table public.review_logs from anon, authenticated;
revoke all on table public.quiz_results from anon, authenticated;

grant select, delete on table public.reviews to authenticated;
grant insert (card_id, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review)
  on table public.reviews to authenticated;
grant update (due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review)
  on table public.reviews to authenticated;
grant select on table public.review_logs to authenticated;
grant insert (card_id, rating) on table public.review_logs to authenticated;
grant select on table public.quiz_results to authenticated;
grant insert (deck_id, mode, score, total, duration_seconds) on table public.quiz_results to authenticated;

create policy "users read own reviews"
  on public.reviews for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users add reviews for readable cards"
  on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_card(card_id));

create policy "users update own reviews"
  on public.reviews for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_read_card(card_id));

create policy "users delete own reviews"
  on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "users read own review logs"
  on public.review_logs for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users log reviews for readable cards"
  on public.review_logs for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_card(card_id));

create policy "users read own quiz results"
  on public.quiz_results for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users save quiz results for readable decks"
  on public.quiz_results for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_read_deck(deck_id));

create trigger reviews_touch_updated_at
  before update on public.reviews
  for each row execute function public.touch_updated_at();

create function public.deck_due_counts()
returns table (deck_id uuid, new_count integer, due_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.deck_id,
    (count(*) filter (where r.card_id is null))::integer,
    (count(*) filter (where r.due <= now()))::integer
  from public.cards c
  left join public.reviews r on r.card_id = c.id and r.user_id = (select auth.uid())
  group by c.deck_id;
$$;

create function public.my_study_stats(time_zone text default 'Asia/Bangkok')
returns table (reviewed_today integer, streak_days integer, due_now integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with my_days as (
    select distinct (l.reviewed_at at time zone time_zone)::date as day
    from public.review_logs l
    where l.user_id = (select auth.uid())
  ),
  today as (
    select (now() at time zone time_zone)::date as day
  ),
  anchor as (
    select case
      when exists (select 1 from my_days, today where my_days.day = today.day) then today.day
      else today.day - 1
    end as day
    from today
  ),
  ranked as (
    select (select day from anchor) - d.day as gap, (row_number() over (order by d.day desc) - 1)::integer as position
    from my_days d
    where d.day <= (select day from anchor)
  )
  select
    (select count(*)::integer from public.review_logs l, today
      where l.user_id = (select auth.uid()) and (l.reviewed_at at time zone time_zone)::date = today.day),
    (select count(*)::integer from ranked where gap = position),
    (select count(*)::integer from public.reviews r where r.user_id = (select auth.uid()) and r.due <= now());
$$;

revoke execute on function public.deck_due_counts() from public, anon;
revoke execute on function public.my_study_stats(text) from public, anon;
grant execute on function public.deck_due_counts() to authenticated;
grant execute on function public.my_study_stats(text) to authenticated;
