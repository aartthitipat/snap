do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  big_deck uuid := gen_random_uuid();
  exported jsonb;
  n integer;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'pv-a@test.local'), (user_b, 'pv-b@test.local')) as u(id, email);
  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A'), (big_deck, user_b, 'big');
  insert into public.cards (deck_id, front, back, position) values (deck_a, 'f1', 'b1', 0);
  insert into public.cards (deck_id, front, back, position) select big_deck, 'q' || g, 'a' || g, g from generate_series(1, 1999) g;
  insert into public.decks (owner_id, title) select user_b, 'd' || g from generate_series(1, 298) g;

  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated', 'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now() - interval '2 hours')::bigint)))::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.cards (deck_id, front, back, position) values (big_deck, 'last', 'ok', 2000);
  report := report || 'B_card_2000=ok; ';
  begin
    insert into public.cards (deck_id, front, back, position) values (big_deck, 'over', 'no', 2001);
    report := report || 'B_card_2001=ALLOWED(BAD); ';
  exception when raise_exception then
    report := report || format('B_card_2001=blocked(%s); ', sqlerrm);
  end;
  insert into public.decks (title) values ('deck 300');
  report := report || 'B_deck_300=ok; ';
  begin
    insert into public.decks (title) values ('deck 301');
    report := report || 'B_deck_301=ALLOWED(BAD); ';
  exception when raise_exception then
    report := report || format('B_deck_301=blocked(%s); ', sqlerrm);
  end;
  report := report || format('B_close_wrong_text=%s; ', public.close_my_account('yes'));
  report := report || format('B_close_stale_login=%s; ', public.close_my_account('ลบบัญชี'));
  exported := public.export_my_data();
  report := report || format('B_export_decks=%s(expect 300) has_other_users_deck=%s; ', jsonb_array_length(exported -> 'decks'), exported::text like '%deck of A%');

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated', 'amr', json_build_array(json_build_object('method', 'oauth', 'timestamp', extract(epoch from now() - interval '1 minute')::bigint)))::text, true);
  perform set_config('role', 'authenticated', true);
  exported := public.export_my_data();
  report := report || format('A_export email=%s cards=%s; ', exported #>> '{account,email}', jsonb_array_length(exported #> '{decks,0,cards}'));
  report := report || format('A_close_fresh_login=%s; ', public.close_my_account('ลบบัญชี'));

  perform set_config('role', 'none', true);
  select count(*) into n from auth.users where id = user_a;
  report := report || format('A_auth_rows_left=%s; ', n);
  select count(*) into n from public.profiles where id = user_a;
  report := report || format('A_profile_left=%s; ', n);
  select count(*) into n from public.decks where id = deck_a;
  report := report || format('A_decks_left=%s; ', n);

  perform set_config('role', 'anon', true);
  begin
    perform public.export_my_data();
    report := report || 'anon_export=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'anon_export=denied; ';
  end;

  raise exception 'PRIVACY REPORT (rolled back): %', report;
end;
$$;
