create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  subject text check (subject is null or char_length(subject) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index decks_owner_id_idx on public.decks (owner_id);

create table public.deck_members (
  deck_id uuid not null references public.decks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('viewer', 'copier', 'editor')),
  created_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);

create index deck_members_user_id_idx on public.deck_members (user_id);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks (id) on delete cascade,
  front text not null check (char_length(btrim(front)) between 1 and 1000),
  back text not null check (char_length(btrim(back)) between 1 and 1000),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index cards_deck_id_position_idx on public.cards (deck_id, position);

create function public.deck_role(target_deck uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.decks d
      where d.id = target_deck and d.owner_id = (select auth.uid())
    ) then 'owner'
    else (
      select m.role from public.deck_members m
      where m.deck_id = target_deck and m.user_id = (select auth.uid())
    )
  end;
$$;

create function public.can_read_deck(target_deck uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.deck_role(target_deck) is not null;
$$;

create function public.can_edit_deck_cards(target_deck uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.deck_role(target_deck) in ('owner', 'editor'), false);
$$;

revoke execute on function public.deck_role(uuid) from public, anon;
revoke execute on function public.can_read_deck(uuid) from public, anon;
revoke execute on function public.can_edit_deck_cards(uuid) from public, anon;
grant execute on function public.deck_role(uuid) to authenticated;
grant execute on function public.can_read_deck(uuid) to authenticated;
grant execute on function public.can_edit_deck_cards(uuid) to authenticated;

alter table public.decks enable row level security;
alter table public.deck_members enable row level security;
alter table public.cards enable row level security;

revoke all on table public.decks from anon, authenticated;
revoke all on table public.deck_members from anon, authenticated;
revoke all on table public.cards from anon, authenticated;

grant select, insert, delete on table public.decks to authenticated;
grant update (title, subject) on table public.decks to authenticated;
grant select, delete on table public.deck_members to authenticated;
grant update (role) on table public.deck_members to authenticated;
grant select, insert, delete on table public.cards to authenticated;
grant update (front, back, position) on table public.cards to authenticated;

create policy "members read decks"
  on public.decks for select to authenticated
  using (public.can_read_deck(id));

create policy "users create own decks"
  on public.decks for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "owners update decks"
  on public.decks for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "owners delete decks"
  on public.decks for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "members and owners read membership"
  on public.deck_members for select to authenticated
  using (user_id = (select auth.uid()) or public.deck_role(deck_id) = 'owner');

create policy "owners change member roles"
  on public.deck_members for update to authenticated
  using (public.deck_role(deck_id) = 'owner')
  with check (public.deck_role(deck_id) = 'owner');

create policy "owners remove members and members leave"
  on public.deck_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.deck_role(deck_id) = 'owner');

create policy "members read cards"
  on public.cards for select to authenticated
  using (public.can_read_deck(deck_id));

create policy "owners and editors add cards"
  on public.cards for insert to authenticated
  with check (public.can_edit_deck_cards(deck_id));

create policy "owners and editors update cards"
  on public.cards for update to authenticated
  using (public.can_edit_deck_cards(deck_id))
  with check (public.can_edit_deck_cards(deck_id));

create policy "owners and editors delete cards"
  on public.cards for delete to authenticated
  using (public.can_edit_deck_cards(deck_id));

create trigger decks_touch_updated_at
  before update on public.decks
  for each row execute function public.touch_updated_at();

create trigger cards_touch_updated_at
  before update on public.cards
  for each row execute function public.touch_updated_at();
