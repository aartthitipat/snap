create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);

create table public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('suspend', 'unsuspend', 'revoke_link', 'announce', 'end_announcement')),
  target_user uuid references public.profiles (id) on delete set null,
  detail text check (char_length(detail) <= 300),
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(btrim(message)) between 1 and 300),
  tone text not null default 'info' check (tone in ('info', 'warning')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);

create index admin_actions_created_idx on public.admin_actions (created_at desc);
create index admin_actions_admin_idx on public.admin_actions (admin_id);
create index admin_actions_target_idx on public.admin_actions (target_user);
create index announcements_ends_idx on public.announcements (ends_at desc);
create index announcements_created_by_idx on public.announcements (created_by);
create index review_logs_time_idx on public.review_logs (reviewed_at);
create index quiz_results_time_idx on public.quiz_results (created_at);

alter table public.admins enable row level security;
alter table public.admin_actions enable row level security;
alter table public.announcements enable row level security;

revoke all on table public.admins, public.admin_actions, public.announcements from public, anon, authenticated;
grant select (id, message, tone, ends_at) on table public.announcements to authenticated;

create policy "signed in users read live announcements"
  on public.announcements for select to authenticated
  using (ends_at > now());

create function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.am_i_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return (select auth.uid());
end;
$$;

create function public.mask_email(email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when email is null or position('@' in email) = 0 then null
    else left(email, 2) || '•••' || substr(email, position('@' in email))
  end;
$$;

create function public.admin_overview(time_zone text default 'Asia/Bangkok')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date;
  result jsonb;
begin
  perform public.require_admin();
  today := (now() at time zone time_zone)::date;

  with activity as (
    select l.user_id, (l.reviewed_at at time zone time_zone)::date as day, 1 as is_review
    from public.review_logs l where l.reviewed_at > now() - interval '32 days'
    union all
    select q.user_id, (q.created_at at time zone time_zone)::date, 0
    from public.quiz_results q where q.created_at > now() - interval '32 days'
  ),
  signups as (
    select (p.created_at at time zone time_zone)::date as day
    from public.profiles p where p.created_at > now() - interval '32 days'
  ),
  days as (
    select today - 29 + step.n as day from generate_series(0, 29) as step(n)
  ),
  activity_days as (
    select a.day, sum(a.is_review) as reviews, count(distinct a.user_id) as active from activity a group by a.day
  ),
  signup_days as (
    select s.day, count(*) as signups from signups s group by s.day
  )
  select jsonb_build_object(
    'today', today,
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'reviews', coalesce(a.reviews, 0),
        'active', coalesce(a.active, 0),
        'signups', coalesce(s.signups, 0)
      ) order by d.day)
      from days d left join activity_days a on a.day = d.day left join signup_days s on s.day = d.day
    ),
    'users', (select count(*) from public.profiles),
    'users_new_week', (select count(*) from signups where signups.day > today - 7),
    'active_week', (select count(distinct a.user_id) from activity a where a.day > today - 7),
    'active_month', (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '30 days'),
    'reviews_week', (select coalesce(sum(a.is_review), 0) from activity a where a.day > today - 7),
    'reviews_previous_week', (select coalesce(sum(a.is_review), 0) from activity a where a.day > today - 14 and a.day <= today - 7),
    'decks', (select count(*) from public.decks),
    'cards', (select count(*) from public.cards),
    'open_links', (
      select count(*) from public.invites i
      where i.kind = 'deck' and i.revoked_at is null and i.expires_at > now()
        and (i.max_uses is null or i.use_count < i.max_uses)
    ),
    'suspended', (select count(*) from auth.users u where u.banned_until > now()),
    'database_bytes', pg_database_size(current_database())
  ) into result;
  return result;
end;
$$;

create function public.admin_list_users(
  search text default '',
  only_suspended boolean default false,
  page_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  term text := lower(btrim(left(coalesce(search, ''), 100)));
  result jsonb;
begin
  perform public.require_admin();
  with matched as (
    select p.id, p.display_name, p.created_at, u.email, u.last_sign_in_at,
      case when u.banned_until > now() then u.banned_until end as suspended_until
    from public.profiles p join auth.users u on u.id = p.id
    where (term = '' or position(term in lower(p.display_name)) > 0 or lower(u.email) = term or lower(p.friend_code) = term)
      and (not coalesce(only_suspended, false) or u.banned_until > now())
  ),
  page as (
    select * from matched order by created_at desc, id
    limit 20 offset greatest(coalesce(page_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from matched),
    'users', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', page.id,
        'name', page.display_name,
        'email', public.mask_email(page.email),
        'joined_at', page.created_at,
        'last_sign_in_at', page.last_sign_in_at,
        'suspended_until', page.suspended_until,
        'is_admin', exists (select 1 from public.admins a where a.user_id = page.id),
        'decks', (select count(*) from public.decks d where d.owner_id = page.id),
        'reviews_month', (
          select count(*) from public.review_logs l
          where l.user_id = page.id and l.reviewed_at > now() - interval '30 days'
        )
      ) order by page.created_at desc, page.id)
      from page
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.admin_set_suspension(target uuid, suspend_days integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_admin();
begin
  if target = me then
    return 'self';
  end if;
  if exists (select 1 from public.admins where user_id = target) then
    return 'is_admin';
  end if;
  if suspend_days is not null and suspend_days not in (1, 7, 30, 36500) then
    raise exception 'invalid suspend_days' using errcode = '22023';
  end if;

  update auth.users
  set banned_until = case when suspend_days is null then null else now() + make_interval(days => suspend_days) end
  where id = target;
  if not found then
    return 'not_found';
  end if;

  if suspend_days is not null then
    update public.invites set revoked_at = now()
    where created_by = target and revoked_at is null and expires_at > now();
  end if;

  insert into public.admin_actions (admin_id, action, target_user, detail)
  values (me, case when suspend_days is null then 'unsuspend' else 'suspend' end, target,
    case when suspend_days = 36500 then 'permanent' when suspend_days is not null then suspend_days::text end);
  return case when suspend_days is null then 'lifted' else 'suspended' end;
end;
$$;

create function public.admin_list_links(page_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.require_admin();
  with live as (
    select i.id, i.role, i.friends_only, i.use_count, i.max_uses, i.created_at, i.expires_at, d.title, p.display_name
    from public.invites i
    join public.decks d on d.id = i.deck_id
    join public.profiles p on p.id = i.created_by
    where i.kind = 'deck' and i.revoked_at is null and i.expires_at > now()
      and (i.max_uses is null or i.use_count < i.max_uses)
  ),
  page as (
    select * from live order by use_count desc, created_at desc, id
    limit 20 offset greatest(coalesce(page_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from live),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', page.id, 'deck_title', page.title, 'owner_name', page.display_name, 'role', page.role,
        'friends_only', page.friends_only, 'use_count', page.use_count, 'max_uses', page.max_uses,
        'expires_at', page.expires_at
      ) order by page.use_count desc, page.created_at desc, page.id)
      from page
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.admin_revoke_link(link_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_admin();
  link_owner uuid;
begin
  update public.invites set revoked_at = now()
  where id = link_id and kind = 'deck' and revoked_at is null
  returning created_by into link_owner;
  if not found then
    return false;
  end if;
  insert into public.admin_actions (admin_id, action, target_user) values (me, 'revoke_link', link_owner);
  return true;
end;
$$;

create function public.admin_announce(new_message text, new_tone text default 'info', live_hours integer default 72)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_admin();
  new_id uuid;
begin
  if live_hours is null or live_hours not between 1 and 720 then
    raise exception 'live_hours must be between 1 and 720' using errcode = '22023';
  end if;
  update public.announcements set ends_at = now() where ends_at > now();
  insert into public.announcements (message, tone, created_by, ends_at)
  values (btrim(new_message), new_tone, me, now() + make_interval(hours => live_hours))
  returning id into new_id;
  insert into public.admin_actions (admin_id, action, detail) values (me, 'announce', btrim(new_message));
  return new_id;
end;
$$;

create function public.admin_end_announcement()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_admin();
begin
  update public.announcements set ends_at = now() where ends_at > now();
  if not found then
    return false;
  end if;
  insert into public.admin_actions (admin_id, action) values (me, 'end_announcement');
  return true;
end;
$$;

create function public.admin_recent_actions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.require_admin();
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'action', a.action, 'detail', a.detail, 'created_at', a.created_at,
    'admin_name', admin_profile.display_name, 'target_name', target_profile.display_name
  ) order by a.id desc), '[]'::jsonb) into result
  from (select * from public.admin_actions order by id desc limit 50) a
  left join public.profiles admin_profile on admin_profile.id = a.admin_id
  left join public.profiles target_profile on target_profile.id = a.target_user;
  return result;
end;
$$;

revoke execute on function
  public.am_i_admin(), public.require_admin(), public.mask_email(text), public.admin_overview(text),
  public.admin_list_users(text, boolean, integer), public.admin_set_suspension(uuid, integer),
  public.admin_list_links(integer), public.admin_revoke_link(uuid),
  public.admin_announce(text, text, integer), public.admin_end_announcement(), public.admin_recent_actions()
from public, anon, authenticated;

grant execute on function
  public.am_i_admin(), public.admin_overview(text),
  public.admin_list_users(text, boolean, integer), public.admin_set_suspension(uuid, integer),
  public.admin_list_links(integer), public.admin_revoke_link(uuid),
  public.admin_announce(text, text, integer), public.admin_end_announcement(), public.admin_recent_actions()
to authenticated;
