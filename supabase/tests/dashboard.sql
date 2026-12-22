do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  card_1 uuid := gen_random_uuid();
  card_2 uuid := gen_random_uuid();
  board jsonb;
  link_token text;
  row_data record;
  n integer;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'db-a@test.local'), (user_b, 'db-b@test.local')) as u(id, email);
  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A');
  insert into public.cards (id, deck_id, front, back, position) values (card_1, deck_a, 'f1', 'b1', 0), (card_2, deck_a, 'f2', 'b2', 1);
  insert into public.reviews (user_id, card_id, due, state, lapses) values
    (user_a, card_1, now() - interval '3 days', 2, 4), (user_a, card_2, now() + interval '2 days', 1, 0);
  insert into public.review_logs (user_id, card_id, rating, reviewed_at) values
    (user_a, card_1, 1, now()), (user_a, card_1, 3, now()), (user_a, card_2, 4, now() - interval '1 day'),
    (user_a, card_2, 4, now() - interval '200 days');
  insert into public.quiz_results (user_id, deck_id, mode, score, total) values (user_a, deck_a, 'choice', 3, 4);

  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  board := public.my_dashboard('Asia/Bangkok');
  report := report || format('A activity=%s(expect 2 days) recent=%s/%s(expect 2/3) learned=%s(expect 1) forecast_days=%s today_due=%s(expect 1) due_sum=%s(expect 2) weak=%s(expect 1) quizzes=%s shared=%s(expect false); ',
    jsonb_array_length(board -> 'activity'), board ->> 'recent_remembered', board ->> 'recent_total', board ->> 'learned',
    jsonb_array_length(board -> 'forecast'), board #>> '{forecast,0,count}',
    (select sum((f ->> 'count')::integer) from jsonb_array_elements(board -> 'forecast') f),
    jsonb_array_length(board -> 'weak_cards'), jsonb_array_length(board -> 'quizzes'), board ->> 'has_shared');
  update public.profiles set daily_goal = 30, tutorial_done = true where id = user_a;
  report := report || format('A export goal=%s(expect 30); ', public.export_my_data() #>> '{profile,daily_goal}');
  begin
    update public.profiles set daily_goal = 9999 where id = user_a;
    report := report || 'A_goal_9999=ALLOWED(BAD); ';
  exception when check_violation then report := report || 'A_goal_9999=denied; ';
  end;
  select token into link_token from public.create_invite(deck_a, 'viewer', false, 168, null);
  report := report || format('A shared_after_link=%s(expect true); ', public.my_dashboard('Asia/Bangkok') ->> 'has_shared');

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  board := public.my_dashboard('Asia/Bangkok');
  report := report || format('B sees activity=%s learned=%s weak=%s quizzes=%s shared=%s(expect all empty); ',
    jsonb_array_length(board -> 'activity'), board ->> 'learned', jsonb_array_length(board -> 'weak_cards'), jsonb_array_length(board -> 'quizzes'), board ->> 'has_shared');
  update public.profiles set daily_goal = 50 where id = user_a;
  get diagnostics n = row_count;
  report := report || format('B_change_A_goal=%s(expect 0); ', n);
  select * into row_data from public.accept_invite(link_token);
  select count(*) into n from public.my_friends();
  report := report || format('B_not_friend_accepts=%s role=%s friends=%s(expect joined viewer 0); ', row_data.result, public.deck_role(deck_a), n);

  perform set_config('role', 'none', true);
  perform set_config('role', 'anon', true);
  begin
    perform public.my_dashboard('Asia/Bangkok');
    report := report || 'anon_dashboard=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'anon_dashboard=denied; ';
  end;

  raise exception 'DASHBOARD REPORT (rolled back): %', report;
end;
$$;
