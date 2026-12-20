do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  user_c uuid := gen_random_uuid();
  user_d uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  card_1 uuid := gen_random_uuid();
  n integer;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'rls-a@test.local'), (user_b, 'rls-b@test.local'), (user_c, 'rls-c@test.local'), (user_d, 'rls-d@test.local')) as u(id, email);

  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A');
  insert into public.cards (id, deck_id, front, back, position) values (card_1, deck_a, 'front 1', 'back 1', 0), (gen_random_uuid(), deck_a, 'front 2', 'back 2', 1);
  insert into public.deck_members (deck_id, user_id, role) values (deck_a, user_b, 'viewer'), (deck_a, user_c, 'editor');

  perform set_config('request.jwt.claims', json_build_object('sub', user_d, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.decks;
  report := report || format('D_decks=%s(expect 0); ', n);
  select count(*) into n from public.cards;
  report := report || format('D_cards=%s(expect 0); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.cards;
  report := report || format('B_cards=%s(expect 2); ', n);
  begin
    insert into public.cards (deck_id, front, back) values (deck_a, 'x', 'y');
    report := report || 'B_insert_card=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'B_insert_card=denied; ';
  end;
  update public.cards set front = 'hacked' where id = card_1;
  get diagnostics n = row_count;
  report := report || format('B_update_card=%s(expect 0); ', n);
  update public.decks set title = 'hacked' where id = deck_a;
  get diagnostics n = row_count;
  report := report || format('B_update_deck=%s(expect 0); ', n);
  begin
    insert into public.decks (owner_id, title) values (user_a, 'spoofed owner');
    report := report || 'B_spoof_owner=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'B_spoof_owner=denied; ';
  end;
  begin
    insert into public.deck_members (deck_id, user_id, role) values (deck_a, user_b, 'editor');
    report := report || 'B_self_promote=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'B_self_promote=denied; ';
  end;
  update public.deck_members set role = 'editor' where deck_id = deck_a and user_id = user_b;
  get diagnostics n = row_count;
  report := report || format('B_update_own_role=%s(expect 0); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_c, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.cards (deck_id, front, back, position) values (deck_a, 'by C', 'editor card', 2);
  report := report || 'C_insert_card=ok; ';
  update public.cards set back = 'edited by C' where id = card_1;
  get diagnostics n = row_count;
  report := report || format('C_update_card=%s(expect 1); ', n);
  delete from public.decks where id = deck_a;
  get diagnostics n = row_count;
  report := report || format('C_delete_deck=%s(expect 0); ', n);
  begin
    update public.cards set deck_id = gen_random_uuid() where id = card_1;
    report := report || 'C_move_card=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'C_move_card=denied; ';
  end;
  select count(*) into n from public.deck_members;
  report := report || format('C_sees_members=%s(expect 1); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.deck_members;
  report := report || format('A_sees_members=%s(expect 2); ', n);
  update public.deck_members set role = 'copier' where deck_id = deck_a and user_id = user_b;
  get diagnostics n = row_count;
  report := report || format('A_changes_role=%s(expect 1); ', n);
  update public.decks set title = 'renamed' where id = deck_a;
  get diagnostics n = row_count;
  report := report || format('A_update_deck=%s(expect 1); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  delete from public.deck_members where deck_id = deck_a and user_id = user_b;
  get diagnostics n = row_count;
  report := report || format('B_leaves=%s(expect 1); ', n);
  select count(*) into n from public.decks;
  report := report || format('B_decks_after_leave=%s(expect 0); ', n);

  perform set_config('role', 'none', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.cards;
    report := report || 'anon_cards=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'anon_cards=denied; ';
  end;

  raise exception 'RLS REPORT (rolled back): %', report;
end;
$$;
