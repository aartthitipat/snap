revoke insert on table public.decks from authenticated;
grant insert (title, subject) on table public.decks to authenticated;

revoke insert on table public.cards from authenticated;
grant insert (deck_id, front, back, position) on table public.cards to authenticated;

revoke update (avatar_path) on table public.profiles from authenticated;

alter table public.cards
  add column created_by uuid references public.profiles (id) on delete set null;

update public.cards c
set created_by = d.owner_id
from public.decks d
where d.id = c.deck_id and c.created_by is null;

create index cards_created_by_time_idx on public.cards (created_by, created_at desc);

create function public.stamp_card_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_by := coalesce((select auth.uid()), new.created_by);
  return new;
end;
$$;

create function public.enforce_daily_write_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  used integer;
begin
  if me is null then
    return null;
  end if;
  if tg_table_name = 'cards' then
    select count(*) into used from public.cards
    where created_by = me and created_at > now() - interval '1 day';
    if used > 3000 then
      raise exception 'daily_card_limit' using errcode = 'P0001', hint = 'max 3000 new cards per day';
    end if;
  elsif tg_table_name = 'review_logs' then
    select count(*) into used from public.review_logs
    where user_id = me and reviewed_at > now() - interval '1 day';
    if used > 5000 then
      raise exception 'daily_review_limit' using errcode = 'P0001', hint = 'max 5000 reviews per day';
    end if;
  elsif tg_table_name = 'quiz_results' then
    select count(*) into used from public.quiz_results
    where user_id = me and created_at > now() - interval '1 day';
    if used > 300 then
      raise exception 'daily_quiz_limit' using errcode = 'P0001', hint = 'max 300 quiz results per day';
    end if;
  end if;
  return null;
end;
$$;

revoke execute on function public.stamp_card_creator() from public, anon, authenticated;
revoke execute on function public.enforce_daily_write_limits() from public, anon, authenticated;

create trigger cards_stamp_creator
  before insert on public.cards
  for each row execute function public.stamp_card_creator();

create trigger cards_daily_limit
  after insert on public.cards
  for each statement execute function public.enforce_daily_write_limits();

create trigger review_logs_daily_limit
  after insert on public.review_logs
  for each statement execute function public.enforce_daily_write_limits();

create trigger quiz_results_daily_limit
  after insert on public.quiz_results
  for each statement execute function public.enforce_daily_write_limits();
