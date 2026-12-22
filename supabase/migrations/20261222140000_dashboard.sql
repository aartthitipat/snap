alter table public.profiles
  add column daily_goal integer not null default 20 check (daily_goal between 5 and 500),
  add column tutorial_done boolean not null default false;

grant update (daily_goal, tutorial_done) on table public.profiles to authenticated;

create function public.my_dashboard(time_zone text default 'Asia/Bangkok')
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  today as (select (now() at time zone time_zone)::date as day),
  logs as (
    select (l.reviewed_at at time zone time_zone)::date as day, l.rating
    from public.review_logs l, me
    where l.user_id = me.id and l.reviewed_at > now() - interval '86 days'
  ),
  due_days as (
    select greatest((r.due at time zone time_zone)::date, today.day) as day
    from public.reviews r, me, today
    where r.user_id = me.id and r.due < now() + interval '8 days'
  )
  select jsonb_build_object(
    'today', (select day from today),
    'activity', coalesce((
      select jsonb_agg(jsonb_build_object('day', a.day, 'count', a.total) order by a.day)
      from (
        select logs.day, count(*) as total from logs, today
        where logs.day > today.day - 84
        group by logs.day
      ) a
    ), '[]'::jsonb),
    'recent_total', (select count(*) from logs, today where logs.day > today.day - 30),
    'recent_remembered', (select count(*) from logs, today where logs.day > today.day - 30 and logs.rating > 1),
    'learned', (select count(*) from public.reviews r, me where r.user_id = me.id and r.state = 2),
    'forecast', (
      select jsonb_agg(jsonb_build_object(
        'day', today.day + step.n,
        'count', (select count(*) from due_days where due_days.day = today.day + step.n)
      ) order by step.n)
      from generate_series(0, 6) as step(n), today
    ),
    'weak_cards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'card_id', w.card_id, 'deck_id', w.deck_id, 'front', w.front, 'back', w.back, 'lapses', w.lapses
      ) order by w.lapses desc, w.front)
      from (
        select r.card_id, c.deck_id, c.front, c.back, r.lapses
        from public.reviews r join public.cards c on c.id = r.card_id, me
        where r.user_id = me.id and r.lapses > 0
        order by r.lapses desc, c.front
        limit 5
      ) w
    ), '[]'::jsonb),
    'quizzes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'deck_id', q.deck_id, 'deck_title', q.title, 'mode', q.mode,
        'score', q.score, 'total', q.total, 'taken_at', q.created_at
      ) order by q.created_at desc)
      from (
        select z.id, z.deck_id, d.title, z.mode, z.score, z.total, z.created_at
        from public.quiz_results z join public.decks d on d.id = z.deck_id, me
        where z.user_id = me.id
        order by z.created_at desc
        limit 5
      ) q
    ), '[]'::jsonb),
    'has_reviewed', exists (select 1 from public.review_logs l, me where l.user_id = me.id),
    'has_shared', exists (select 1 from public.invites i where i.kind = 'deck')
  );
$$;

revoke execute on function public.my_dashboard(text) from public, anon;
grant execute on function public.my_dashboard(text) to authenticated;

do $$
declare
  definition text := pg_get_functiondef('public.export_my_data()'::regprocedure);
  updated text := replace(definition, '''friend_code'', p.friend_code,', '''friend_code'', p.friend_code, ''daily_goal'', p.daily_goal,');
begin
  if updated = definition then
    raise exception 'export_my_data was not updated';
  end if;
  execute updated;
end;
$$;
