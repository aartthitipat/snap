do $$
declare
  boss uuid := gen_random_uuid();
  other_boss uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  deck_b uuid := gen_random_uuid();
  card_b uuid := gen_random_uuid();
  board jsonb;
  link_id uuid;
  attempt text;
  n integer;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at, last_sign_in_at)
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '{}', '{}', now(), now(), now()
  from (values (boss, 'boss@test.local'), (other_boss, 'boss2@test.local'), (user_b, 'learner-b@test.local')) as u(id, email);
  insert into public.admins (user_id) values (boss), (other_boss);
  insert into public.decks (id, owner_id, title) values (deck_b, user_b, 'deck of B');
  insert into public.cards (id, deck_id, front, back, position) values (card_b, deck_b, 'f', 'b', 0);
  insert into public.review_logs (user_id, card_id, rating) values (user_b, card_b, 3), (user_b, card_b, 4);

  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select invite_id into link_id from public.create_invite(deck_b, 'viewer', false, 168, null);
  report := report || format('B am_i_admin=%s(expect false); ', public.am_i_admin());
  foreach attempt in array array[
    'select public.admin_overview(''Asia/Bangkok'')',
    'select public.admin_list_users('''', false, 0)',
    format('select public.admin_set_suspension(%L, 7)', boss),
    'select public.admin_list_links(0)',
    format('select public.admin_revoke_link(%L)', link_id),
    'select public.admin_announce(''hi'', ''info'', 1)',
    'select public.admin_end_announcement()',
    'select public.admin_recent_actions()',
    'select public.require_admin()',
    'select * from public.admins',
    'select * from public.admin_actions',
    'select created_by from public.announcements',
    format('insert into public.admins (user_id) values (%L)', user_b),
    'insert into public.announcements (message, ends_at) values (''x'', now() + interval ''1 day'')'
  ] loop
    begin
      execute attempt;
      report := report || format('B can run [%s] (BAD); ', attempt);
    exception when insufficient_privilege then report := report || 'denied ';
    end;
  end loop;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  board := public.admin_overview('Asia/Bangkok');
  report := report || format('; boss am_i_admin=%s days=%s(30) today_reviews=%s(>=2) users=%s bytes=%s; ',
    public.am_i_admin(), jsonb_array_length(board -> 'days'), board #>> '{days,29,reviews}', board ->> 'users', board ->> 'database_bytes');
  board := public.admin_list_users('learner-b@test.local', false, 0);
  report := report || format('find B total=%s(1) email=%s(masked) decks=%s reviews=%s; ',
    board ->> 'total', board #>> '{users,0,email}', board #>> '{users,0,decks}', board #>> '{users,0,reviews_month}');
  report := report || format('search percent=%s(expect 0); ', public.admin_list_users('%', false, 0) ->> 'total');
  report := report || format('suspend self=%s other_admin=%s missing=%s B=%s; ',
    public.admin_set_suspension(boss, 7), public.admin_set_suspension(other_boss, 7),
    public.admin_set_suspension(gen_random_uuid(), 7), public.admin_set_suspension(user_b, 7));
  begin
    perform public.admin_set_suspension(user_b, 5);
    report := report || 'suspend_5_days=ALLOWED(BAD); ';
  exception when invalid_parameter_value then report := report || 'suspend_5_days=denied; ';
  end;
  report := report || format('suspended list has B=%s(expect true); ',
    public.admin_list_users('learner-b@test.local', true, 0) ->> 'total' = '1');
  report := report || format('revoke after suspend=%s(expect false, already closed); ', public.admin_revoke_link(link_id));
  report := report || format('lift=%s; ', public.admin_set_suspension(user_b, null));
  perform public.admin_announce('  first  ', 'info', 24);
  perform public.admin_announce('second', 'warning', 24);
  begin
    perform public.admin_announce('   ', 'info', 24);
    report := report || 'empty_announcement=ALLOWED(BAD); ';
  exception when check_violation then report := report || 'empty_announcement=denied; ';
  end;

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*), min(message) into n, attempt from public.announcements;
  report := report || format('B sees %s announcement [%s](expect 1 second); ', n, attempt);

  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  report := report || format('end=%s again=%s ', public.admin_end_announcement(), public.admin_end_announcement());
  report := report || format('log=%s(expect at least 5); ',
    (select count(*) from jsonb_array_elements(public.admin_recent_actions()) e where e ->> 'admin_name' is not null and e ->> 'created_at' >= '2026'));

  perform set_config('role', 'none', true);
  perform set_config('role', 'anon', true);
  foreach attempt in array array['select public.am_i_admin()', 'select public.admin_overview(''Asia/Bangkok'')', 'select id from public.announcements'] loop
    begin
      execute attempt;
      report := report || format('anon can run [%s] (BAD); ', attempt);
    exception when insufficient_privilege then report := report || 'anon_denied ';
    end;
  end loop;

  raise exception 'ADMIN REPORT (rolled back): %', report;
end;
$$;
