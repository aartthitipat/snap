create function public.enforce_deck_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.decks d where d.owner_id = new.owner_id) >= 300 then
    raise exception 'deck_limit_reached' using errcode = 'P0001', hint = 'max 300 decks per user';
  end if;
  return new;
end;
$$;

create function public.enforce_card_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.cards c where c.deck_id = new.deck_id) >= 2000 then
    raise exception 'card_limit_reached' using errcode = 'P0001', hint = 'max 2000 cards per deck';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_deck_limit() from public, anon, authenticated;
revoke execute on function public.enforce_card_limit() from public, anon, authenticated;

create trigger decks_enforce_limit
  before insert on public.decks
  for each row execute function public.enforce_deck_limit();

create trigger cards_enforce_limit
  before insert on public.cards
  for each row execute function public.enforce_card_limit();

create function public.export_my_data()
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
    ), '[]'::jsonb)
  );
$$;

create function public.close_my_account(confirm_text text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  last_auth bigint;
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if confirm_text is distinct from 'ลบบัญชี' then
    return 'confirm_mismatch';
  end if;

  select max((entry ->> 'timestamp')::bigint) into last_auth
  from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) as entry;

  if last_auth is null or last_auth < extract(epoch from now() - interval '15 minutes') then
    return 'reauth_required';
  end if;

  delete from auth.users where id = me;
  return 'closed';
end;
$$;

revoke execute on function public.export_my_data() from public, anon;
revoke execute on function public.close_my_account(text) from public, anon;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.close_my_account(text) to authenticated;
