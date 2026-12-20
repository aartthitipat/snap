do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  user_d uuid := gen_random_uuid();
  deck_a uuid := gen_random_uuid();
  card_1 uuid := gen_random_uuid();
  n integer;
  stats record;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now()
  from (values (user_a, 'rls-a@test.local'), (user_b, 'rls-b@test.local'), (user_d, 'rls-d@test.local')) as u(id, email);
  insert into public.decks (id, owner_id, title) values (deck_a, user_a, 'deck of A');
  insert into public.cards (id, deck_id, front, back) values (card_1, deck_a, 'f', 'b');
  insert into public.deck_members (deck_id, user_id, role) values (deck_a, user_b, 'viewer');
  insert into public.reviews (user_id, card_id, due) values (user_a, card_1, now());
  insert into public.review_logs (user_id, card_id, rating, reviewed_at) values
    (user_b, card_1, 3, now()), (user_b, card_1, 3, now() - interval '1 day'),
    (user_b, card_1, 3, now() - interval '2 days'), (user_b, card_1, 3, now() - interval '4 days');

  perform set_config('request.jwt.claims', json_build_object('sub', user_d, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    insert into public.reviews (card_id, due) values (card_1, now());
    report := report || 'D_review_foreign_card=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'D_review_foreign_card=denied; ';
  end;
  begin
    insert into public.quiz_results (deck_id, mode, score, total) values (deck_a, 'choice', 5, 5);
    report := report || 'D_quiz_foreign_deck=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'D_quiz_foreign_deck=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.reviews;
  report := report || format('B_sees_reviews=%s(expect 0); ', n);
  insert into public.reviews (card_id, due, state, reps) values (card_1, now() + interval '1 day', 2, 1);
  insert into public.review_logs (card_id, rating) values (card_1, 4);
  insert into public.quiz_results (deck_id, mode, score, total) values (deck_a, 'typing', 3, 4);
  report := report || 'B_own_review_log_quiz=ok; ';
  begin
    insert into public.review_logs (card_id, rating, reviewed_at) values (card_1, 4, now() - interval '30 days');
    report := report || 'B_backdate_log=ALLOWED(BAD); ';
  exception when insufficient_privilege then
    report := report || 'B_backdate_log=denied; ';
  end;
  begin
    insert into public.reviews (user_id, card_id, due) values (user_a, card_1, now());
    report := report || 'B_write_for_A=ALLOWED(BAD); ';
  exception when insufficient_privilege or unique_violation then
    report := report || 'B_write_for_A=denied; ';
  end;
  select * into stats from public.my_study_stats('Asia/Bangkok');
  report := report || format('B_stats today=%s streak=%s due=%s (expect today>=1 streak=3 due=0); ', stats.reviewed_today, stats.streak_days, stats.due_now);
  select new_count into n from public.deck_due_counts() where deck_id = deck_a;
  report := report || format('B_new_count=%s(expect 0); ', n);

  raise exception 'RLS REPORT (rolled back): %', report;
end;
$$;
