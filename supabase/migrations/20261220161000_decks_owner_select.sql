drop policy "members read decks" on public.decks;

create policy "members read decks"
  on public.decks for select to authenticated
  using (owner_id = (select auth.uid()) or public.can_read_deck(id));
