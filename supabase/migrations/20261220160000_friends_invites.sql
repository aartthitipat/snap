create table public.rate_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null check (action in ('friend_request', 'invite_create', 'invite_accept')),
  created_at timestamptz not null default now()
);

create index rate_events_user_action_idx on public.rate_events (user_id, action, created_at desc);

alter table public.rate_events enable row level security;
revoke all on table public.rate_events from anon, authenticated;

create function public.take_rate_slot(slot_action text, slot_limit integer, slot_window interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  used integer;
begin
  if me is null then
    return false;
  end if;
  delete from public.rate_events
  where user_id = me and created_at < now() - interval '2 days';
  select count(*) into used
  from public.rate_events
  where user_id = me and action = slot_action and created_at > now() - slot_window;
  if used >= slot_limit then
    return false;
  end if;
  insert into public.rate_events (user_id, action) values (me, slot_action);
  return true;
end;
$$;

revoke execute on function public.take_rate_slot(text, integer, interval) from public, anon, authenticated;

create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by in (user_a, user_b))
);

create index friendships_user_b_idx on public.friendships (user_b);
create index friendships_requested_by_idx on public.friendships (requested_by);

alter table public.friendships enable row level security;
revoke all on table public.friendships from anon, authenticated;
grant select on table public.friendships to authenticated;

create policy "users read own friendships"
  on public.friendships for select to authenticated
  using (
    (select auth.uid()) in (user_a, user_b)
    and (status <> 'blocked' or requested_by = (select auth.uid()))
  );

create trigger friendships_touch_updated_at
  before update on public.friendships
  for each row execute function public.touch_updated_at();

create function public.are_friends(first_user uuid, second_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.user_a = least(first_user, second_user)
      and f.user_b = greatest(first_user, second_user)
      and f.status = 'accepted'
  );
$$;

create function public.is_blocked_between(first_user uuid, second_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.user_a = least(first_user, second_user)
      and f.user_b = greatest(first_user, second_user)
      and f.status = 'blocked'
  );
$$;

revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

create function public.send_friend_request(code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  other uuid;
  existing public.friendships;
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.take_rate_slot('friend_request', 30, interval '1 day') then
    return 'rate_limited';
  end if;

  select p.id into other
  from public.profiles p
  where p.friend_code = upper(btrim(coalesce(code, '')));

  if other is null then
    return 'not_found';
  end if;
  if other = me then
    return 'self';
  end if;

  select * into existing
  from public.friendships f
  where f.user_a = least(me, other) and f.user_b = greatest(me, other)
  for update;

  if found then
    if existing.status = 'blocked' then
      return 'not_found';
    elsif existing.status = 'accepted' then
      return 'already_friends';
    elsif existing.requested_by = other then
      update public.friendships
      set status = 'accepted'
      where user_a = existing.user_a and user_b = existing.user_b;
      return 'accepted';
    else
      return 'pending';
    end if;
  end if;

  insert into public.friendships (user_a, user_b, requested_by, status)
  values (least(me, other), greatest(me, other), me, 'pending');
  return 'requested';
end;
$$;

create function public.respond_friend_request(other uuid, accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if accept then
    update public.friendships
    set status = 'accepted'
    where user_a = least(me, other) and user_b = greatest(me, other)
      and status = 'pending' and requested_by = other;
  else
    delete from public.friendships
    where user_a = least(me, other) and user_b = greatest(me, other)
      and status = 'pending' and requested_by = other;
  end if;
  if not found then
    return 'not_found';
  end if;
  return case when accept then 'accepted' else 'declined' end;
end;
$$;

create function public.remove_friend(other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  delete from public.friendships
  where user_a = least(me, other) and user_b = greatest(me, other)
    and (status in ('pending', 'accepted') or requested_by = me);
end;
$$;

create function public.block_user(other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if other = me or not exists (select 1 from public.profiles where id = other) then
    return;
  end if;
  insert into public.friendships (user_a, user_b, requested_by, status)
  values (least(me, other), greatest(me, other), me, 'blocked')
  on conflict (user_a, user_b) do update
    set status = 'blocked', requested_by = me
    where public.friendships.status <> 'blocked';
  delete from public.deck_members m
  using public.decks d
  where m.deck_id = d.id
    and ((d.owner_id = me and m.user_id = other) or (d.owner_id = other and m.user_id = me));
end;
$$;

create function public.my_friends()
returns table (
  user_id uuid,
  display_name text,
  status text,
  direction text,
  since timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.display_name,
    f.status,
    case
      when f.status = 'accepted' then 'mutual'
      when f.requested_by = (select auth.uid()) then 'outgoing'
      else 'incoming'
    end,
    f.updated_at
  from public.friendships f
  join public.profiles p
    on p.id = case when f.user_a = (select auth.uid()) then f.user_b else f.user_a end
  where (select auth.uid()) in (f.user_a, f.user_b)
    and (f.status <> 'blocked' or f.requested_by = (select auth.uid()))
  order by f.status, p.display_name;
$$;

revoke execute on function public.send_friend_request(text) from public, anon;
revoke execute on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.my_friends() from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.my_friends() to authenticated;

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('deck', 'friend')),
  deck_id uuid references public.decks (id) on delete cascade,
  role text check (role in ('viewer', 'copier', 'editor')),
  friends_only boolean not null default false,
  expires_at timestamptz not null default now() + interval '7 days',
  max_uses integer check (max_uses is null or max_uses between 1 and 1000),
  use_count integer not null default 0 check (use_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'deck') = (deck_id is not null and role is not null)),
  check (kind = 'deck' or not friends_only)
);

create index invites_created_by_idx on public.invites (created_by, created_at desc);
create index invites_deck_id_idx on public.invites (deck_id);

alter table public.invites enable row level security;
revoke all on table public.invites from anon, authenticated;
grant select (id, kind, deck_id, role, friends_only, expires_at, max_uses, use_count, revoked_at, created_at)
  on table public.invites to authenticated;
grant update (revoked_at) on table public.invites to authenticated;

create policy "creators read own invites"
  on public.invites for select to authenticated
  using (created_by = (select auth.uid()));

create policy "creators revoke own invites"
  on public.invites for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()) and revoked_at is not null);

create function public.hash_invite_token(raw_token text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select sha256(convert_to(coalesce(raw_token, ''), 'UTF8'));
$$;

revoke execute on function public.hash_invite_token(text) from public, anon, authenticated;

create function public.create_invite(
  invite_deck uuid,
  invite_role text default 'viewer',
  invite_friends_only boolean default false,
  invite_hours integer default 168,
  invite_max_uses integer default null
)
returns table (token text, invite_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  raw_token text;
  new_id uuid;
  new_expiry timestamptz;
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if invite_hours is null or invite_hours not between 1 and 720 then
    raise exception 'invite_hours must be between 1 and 720' using errcode = '22023';
  end if;
  if invite_deck is not null then
    if not exists (select 1 from public.decks d where d.id = invite_deck and d.owner_id = me) then
      raise exception 'only the owner can share this deck' using errcode = '42501';
    end if;
    if coalesce(invite_role, '') not in ('viewer', 'copier', 'editor') then
      raise exception 'invalid role' using errcode = '22023';
    end if;
  end if;
  if not public.take_rate_slot('invite_create', 20, interval '1 day') then
    raise exception 'rate_limited' using errcode = 'P0001', hint = 'invite_create';
  end if;

  raw_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.invites (token_hash, created_by, kind, deck_id, role, friends_only, expires_at, max_uses)
  values (
    public.hash_invite_token(raw_token),
    me,
    case when invite_deck is null then 'friend' else 'deck' end,
    invite_deck,
    case when invite_deck is null then null else invite_role end,
    invite_deck is not null and coalesce(invite_friends_only, false),
    now() + make_interval(hours => invite_hours),
    invite_max_uses
  )
  returning id, public.invites.expires_at into new_id, new_expiry;

  return query select raw_token, new_id, new_expiry;
end;
$$;

create function public.invite_problem(target public.invites, viewer uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target.id is null then 'not_found'
    when target.revoked_at is not null then 'revoked'
    when target.expires_at <= now() then 'expired'
    when target.max_uses is not null and target.use_count >= target.max_uses then 'used_up'
    when viewer is not null and viewer <> target.created_by
      and public.is_blocked_between(viewer, target.created_by) then 'not_found'
    when target.friends_only and (viewer is null or (viewer <> target.created_by
      and not public.are_friends(viewer, target.created_by))) then 'friends_only'
    else null
  end;
$$;

revoke execute on function public.invite_problem(public.invites, uuid) from public, anon, authenticated;

create function public.preview_invite(raw_token text)
returns table (
  kind text,
  problem text,
  inviter_name text,
  deck_title text,
  deck_subject text,
  card_count integer,
  role text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  found_invite public.invites;
  viewer uuid := (select auth.uid());
  issue text;
begin
  select * into found_invite
  from public.invites i
  where i.token_hash = public.hash_invite_token(raw_token);

  issue := public.invite_problem(found_invite, viewer);

  if issue in ('not_found') then
    return query select null::text, issue, null::text, null::text, null::text, null::integer, null::text;
    return;
  end if;

  return query
  select
    found_invite.kind,
    issue,
    p.display_name,
    case when issue is null then d.title end,
    case when issue is null then d.subject end,
    case when issue is null and d.id is not null
      then (select count(*)::integer from public.cards c where c.deck_id = d.id) end,
    found_invite.role
  from public.profiles p
  left join public.decks d on d.id = found_invite.deck_id
  where p.id = found_invite.created_by;
end;
$$;

create function public.accept_invite(raw_token text)
returns table (kind text, result text, deck_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  found_invite public.invites;
  issue text;
  existing_role text;
  rank_old integer;
  rank_new integer;
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.take_rate_slot('invite_accept', 60, interval '1 hour') then
    return query select null::text, 'rate_limited'::text, null::uuid;
    return;
  end if;

  select * into found_invite
  from public.invites i
  where i.token_hash = public.hash_invite_token(raw_token)
  for update;

  issue := public.invite_problem(found_invite, me);
  if issue is not null then
    return query select found_invite.kind, issue, null::uuid;
    return;
  end if;

  if found_invite.created_by = me then
    return query select found_invite.kind, 'own_invite'::text, found_invite.deck_id;
    return;
  end if;

  if found_invite.kind = 'friend' then
    insert into public.friendships (user_a, user_b, requested_by, status)
    values (least(me, found_invite.created_by), greatest(me, found_invite.created_by), found_invite.created_by, 'accepted')
    on conflict (user_a, user_b) do update
      set status = 'accepted'
      where public.friendships.status = 'pending';
    update public.invites set use_count = use_count + 1 where id = found_invite.id;
    return query select 'friend'::text, 'joined'::text, null::uuid;
    return;
  end if;

  select m.role into existing_role
  from public.deck_members m
  where m.deck_id = found_invite.deck_id and m.user_id = me;

  rank_new := array_position(array['viewer', 'copier', 'editor'], found_invite.role);
  rank_old := coalesce(array_position(array['viewer', 'copier', 'editor'], existing_role), 0);

  if rank_old >= rank_new then
    return query select 'deck'::text, 'already_member'::text, found_invite.deck_id;
    return;
  end if;

  insert into public.deck_members (deck_id, user_id, role)
  values (found_invite.deck_id, me, found_invite.role)
  on conflict on constraint deck_members_pkey do update set role = excluded.role;

  update public.invites set use_count = use_count + 1 where id = found_invite.id;
  return query select 'deck'::text, 'joined'::text, found_invite.deck_id;
end;
$$;

create function public.deck_member_list(target_deck uuid)
returns table (user_id uuid, display_name text, role text, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.display_name, m.role, m.created_at
  from public.deck_members m
  join public.profiles p on p.id = m.user_id
  where m.deck_id = target_deck
    and exists (
      select 1 from public.decks d
      where d.id = target_deck and d.owner_id = (select auth.uid())
    )
  order by m.created_at;
$$;

create function public.deck_owner_names(target_decks uuid[])
returns table (deck_id uuid, owner_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, p.display_name
  from public.decks d
  join public.profiles p on p.id = d.owner_id
  where d.id = any (target_decks)
    and public.can_read_deck(d.id);
$$;

create function public.copy_deck(source_deck uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source_title text;
  source_subject text;
  new_deck_id uuid;
begin
  if coalesce(public.deck_role(source_deck), '') not in ('owner', 'copier', 'editor') then
    raise exception 'you cannot copy this deck' using errcode = '42501';
  end if;

  select d.title, d.subject into source_title, source_subject
  from public.decks d where d.id = source_deck;

  insert into public.decks (title, subject)
  values (left('สำเนา ' || source_title, 120), source_subject)
  returning id into new_deck_id;

  insert into public.cards (deck_id, front, back, position)
  select new_deck_id, c.front, c.back, c.position
  from public.cards c
  where c.deck_id = source_deck
  order by c.position
  limit 500;

  return new_deck_id;
end;
$$;

revoke execute on function public.create_invite(uuid, text, boolean, integer, integer) from public, anon;
revoke execute on function public.preview_invite(text) from public;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.deck_member_list(uuid) from public, anon;
revoke execute on function public.deck_owner_names(uuid[]) from public, anon;
revoke execute on function public.copy_deck(uuid) from public, anon;
grant execute on function public.create_invite(uuid, text, boolean, integer, integer) to authenticated;
grant execute on function public.preview_invite(text) to anon, authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.deck_member_list(uuid) to authenticated;
grant execute on function public.deck_owner_names(uuid[]) to authenticated;
grant execute on function public.copy_deck(uuid) to authenticated;
