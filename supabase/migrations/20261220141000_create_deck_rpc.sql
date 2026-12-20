create function public.create_deck(deck_title text, deck_subject text, deck_cards jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_deck_id uuid;
begin
  if jsonb_typeof(deck_cards) <> 'array' then
    raise exception 'deck_cards must be a json array';
  end if;
  if jsonb_array_length(deck_cards) > 500 then
    raise exception 'a deck can be created with at most 500 cards';
  end if;

  insert into public.decks (title, subject)
  values (btrim(deck_title), nullif(btrim(coalesce(deck_subject, '')), ''))
  returning id into new_deck_id;

  insert into public.cards (deck_id, front, back, position)
  select new_deck_id, btrim(item ->> 'front'), btrim(item ->> 'back'), (ordinality - 1)::integer
  from jsonb_array_elements(deck_cards) with ordinality as entries(item, ordinality);

  return new_deck_id;
end;
$$;

revoke execute on function public.create_deck(text, text, jsonb) from public, anon;
grant execute on function public.create_deck(text, text, jsonb) to authenticated;
