do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  user_c uuid := gen_random_uuid();
  user_d uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  code_a text;
  code_b text;
  code_c text;
  token_copier text;
  token_viewer text;
  token_friend text;
  invite_copier uuid;
  status_text text;
  copied uuid;
  n integer;
  row_data record;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'fr-a@test.local'), (user_b, 'fr-b@test.local'), (user_c, 'fr-c@test.local'), (user_d, 'fr-d@test.local')) as u(id, email);
  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A');
  insert into public.cards (deck_id, front, back, position) values (deck_a, 'f1', 'b1', 0), (deck_a, 'f2', 'b2', 1);
  select friend_code into code_a from public.profiles where id = user_a;
  select friend_code into code_b from public.profiles where id = user_b;
  select friend_code into code_c from public.profiles where id = user_c;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  report := report || format('B_request_A=%s; ', public.send_friend_request(lower(code_a)));
  report := report || format('B_request_A_again=%s; ', public.send_friend_request(code_a));

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  report := report || format('A_request_B=%s(expect accepted); ', public.send_friend_request(code_b));
  select count(*) into n from public.my_friends() where status = 'accepted';
  report := report || format('A_friends=%s(expect 1); ', n);
  select token, invite_id into token_copier, invite_copier from public.create_invite(deck_a, 'copier', true, 24, 2);
  select token into token_viewer from public.create_invite(deck_a, 'viewer', false, 24, null);
  select token into token_friend from public.create_invite(null, null, false, 24, 1);
  begin
    perform token_hash from public.invites;
    report := report || 'A_read_token_hash=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'A_read_token_hash=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_c, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  report := report || format('C_request_self=%s; ', public.send_friend_request(code_c));
  report := report || format('C_request_bad_code=%s; ', public.send_friend_request('ZZZZ-ZZZZ'));
  begin
    perform public.create_invite(deck_a, 'editor', false, 24, null);
    report := report || 'C_invite_foreign_deck=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'C_invite_foreign_deck=denied; ';
  end;
  select * into row_data from public.accept_invite(token_copier);
  report := report || format('C_accept_friends_only=%s; ', row_data.result);
  select * into row_data from public.accept_invite(token_viewer);
  report := report || format('C_accept_viewer=%s; role=%s; ', row_data.result, public.deck_role(deck_a));
  begin
    perform public.copy_deck(deck_a);
    report := report || 'C_viewer_copy=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'C_viewer_copy=denied; ';
  end;
  select * into row_data from public.accept_invite(token_friend);
  report := report || format('C_accept_friend_link=%s; ', row_data.result);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_d, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.friendships;
  report := report || format('D_sees_friendships=%s(expect 0); ', n);
  begin
    insert into public.friendships (user_a, user_b, requested_by, status) values (least(user_d, user_a), greatest(user_d, user_a), user_d, 'accepted');
    report := report || 'D_forge_friendship=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'D_forge_friendship=denied; ';
  end;
  select * into row_data from public.preview_invite(token_copier);
  report := report || format('D_preview_friends_only problem=%s title=%s; ', row_data.problem, coalesce(row_data.deck_title, 'hidden'));
  select * into row_data from public.accept_invite(token_friend);
  report := report || format('D_accept_used_link=%s; ', row_data.result);
  select * into row_data from public.accept_invite('not-a-real-token');
  report := report || format('D_accept_bad_token=%s; ', row_data.result);
  select count(*) into n from public.deck_member_list(deck_a);
  report := report || format('D_member_list=%s(expect 0); ', n);
  select count(*) into n from public.deck_owner_names(array[deck_a]);
  report := report || format('D_owner_names=%s(expect 0); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select * into row_data from public.accept_invite(token_copier);
  report := report || format('B_accept_copier=%s role=%s; ', row_data.result, public.deck_role(deck_a));
  copied := public.copy_deck(deck_a);
  select count(*) into n from public.cards where deck_id = copied;
  report := report || format('B_copy_cards=%s(expect 2); ', n);
  select owner_name into status_text from public.deck_owner_names(array[deck_a]);
  report := report || format('B_sees_owner_name=%s; ', status_text is not null);
  begin
    update public.invites set revoked_at = now() where id = invite_copier;
    get diagnostics n = row_count;
    report := report || format('B_revoke_A_invite_rows=%s(expect 0); ', n);
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  select * into row_data from public.preview_invite(token_viewer);
  report := report || format('anon_preview title=%s cards=%s; ', row_data.deck_title, row_data.card_count);
  begin
    perform public.accept_invite(token_viewer);
    report := report || 'anon_accept=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'anon_accept=denied; ';
  end;
  begin
    perform public.my_friends();
    report := report || 'anon_my_friends=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'anon_my_friends=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.deck_member_list(deck_a);
  report := report || format('A_member_list=%s(expect 2); ', n);
  update public.invites set revoked_at = now() where id = invite_copier;
  begin
    update public.invites set revoked_at = null where id = invite_copier;
    report := report || 'A_unrevoke=ALLOWED(BAD); ';
  exception when insufficient_privilege or check_violation then
    report := report || 'A_unrevoke=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select * into row_data from public.preview_invite(token_copier);
  report := report || format('B_preview_revoked=%s; ', row_data.problem);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_c, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.block_user(user_a);
  report := report || format('C_after_block_role=%s; ', coalesce(public.deck_role(deck_a), 'none'));

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  report := report || format('A_request_blocker=%s(expect not_found); ', public.send_friend_request(code_c));
  select count(*) into n from public.my_friends() where user_id = user_c;
  report := report || format('A_sees_C=%s(expect 0); ', n);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_c, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select * into row_data from public.accept_invite(token_viewer);
  report := report || format('C_accept_after_block=%s; ', row_data.result);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_d, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  for n in 1..31 loop
    status_text := public.send_friend_request('ABCD-EFGH');
  end loop;
  report := report || format('D_31st_request=%s; ', status_text);

  raise exception 'FRIENDS REPORT (rolled back): %', report;
end;
$$;
