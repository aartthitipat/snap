do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  user_d uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  n integer;
  r record;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'ds-a@test.local'), (user_b, 'ds-b@test.local'), (user_d, 'ds-d@test.local')) as u(id, email);
  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A');
  insert into public.deck_members (deck_id, user_id, role) values (deck_a, user_b, 'viewer');

  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  update public.decks set description = 'บทที่ 1', color = 'mint' where id = deck_a;
  get diagnostics n = row_count;
  report := report || format('A_update_desc_color=%s(expect 1); ', n);
  begin
    update public.decks set color = 'black' where id = deck_a;
    report := report || 'A_bad_color=ALLOWED(BAD); ';
  exception when check_violation then report := report || 'A_bad_color=denied; ';
  end;
  perform public.save_deck_preferences(deck_a, 30, 'random', 'mixed', 0.85, true);
  perform public.save_deck_preferences(deck_a, 10, 'ordered', 'back', 0.95, false);
  select * into r from public.deck_preferences where deck_id = deck_a;
  report := report || format('A_prefs_upsert new=%s dir=%s ret=%s; ', r.new_per_session, r.direction, r.retention);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  update public.decks set color = 'rose' where id = deck_a;
  get diagnostics n = row_count;
  report := report || format('B_viewer_change_color=%s(expect 0); ', n);
  perform public.save_deck_preferences(deck_a, 5, 'ordered', 'front', 0.9, false);
  select count(*) into n from public.deck_preferences;
  report := report || format('B_sees_prefs=%s(expect 1 own); ', n);
  begin
    perform public.save_deck_preferences(deck_a, 500, 'ordered', 'front', 0.9, false);
    report := report || 'B_new_500=ALLOWED(BAD); ';
  exception when check_violation then report := report || 'B_new_500=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_d, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    perform public.save_deck_preferences(deck_a, 5, 'ordered', 'front', 0.9, false);
    report := report || 'D_prefs_foreign_deck=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'D_prefs_foreign_deck=denied; ';
  end;
  begin
    update public.deck_preferences set new_per_session = 1 where deck_id = deck_a;
    get diagnostics n = row_count;
    report := report || format('D_update_others_prefs=%s(expect 0); ', n);
  end;

  perform set_config('role', 'none', true);
  perform set_config('role', 'anon', true);
  begin
    select count(*) into n from public.deck_preferences;
    report := report || 'anon_prefs=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'anon_prefs=denied; ';
  end;

  raise exception 'DECK SETTINGS REPORT (rolled back): %', report;
end;
$$;
