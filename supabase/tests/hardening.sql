do $$
declare
  user_a uuid := gen_random_uuid();
  deck_id_value uuid;
  n integer;
  creator uuid;
  report text := '';
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', user_a, 'authenticated', 'authenticated', 'hd-a@test.local', '{}', '{}', now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  deck_id_value := public.create_deck('t', null, (select jsonb_agg(jsonb_build_object('front', 'f' || g, 'back', 'b')) from generate_series(1, 500) g));
  select created_by into creator from public.cards where deck_id = deck_id_value limit 1;
  report := report || format('create_deck_ok creator_is_me=%s; ', creator = user_a);
  begin
    insert into public.decks (id, title) values (gen_random_uuid(), 'x');
    report := report || 'choose_deck_id=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'choose_deck_id=denied; ';
  end;
  begin
    insert into public.cards (deck_id, front, back, position, created_by) values (deck_id_value, 'a', 'b', 999, gen_random_uuid());
    report := report || 'forge_creator=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'forge_creator=denied; ';
  end;
  begin
    update public.profiles set avatar_path = 'x' where id = user_a;
    report := report || 'avatar_update=ALLOWED(BAD); ';
  exception when insufficient_privilege then report := report || 'avatar_update=denied; ';
  end;
  update public.profiles set display_name = 'ok' where id = user_a;
  report := report || 'display_name_update=ok; ';

  for n in 1..5 loop
    perform public.create_deck('t' || n, null, (select jsonb_agg(jsonb_build_object('front', 'f' || g, 'back', 'b')) from generate_series(1, 500) g));
  end loop;
  report := report || 'cards_3000=ok; ';
  begin
    insert into public.cards (deck_id, front, back, position) values (deck_id_value, 'over', 'b', 1000);
    report := report || 'card_3001=ALLOWED(BAD); ';
  exception when raise_exception then report := report || format('card_3001=blocked(%s); ', sqlerrm);
  end;

  insert into public.quiz_results (deck_id, mode, score, total) select deck_id_value, 'choice', 1, 1 from generate_series(1, 300);
  report := report || 'quiz_300=ok; ';
  begin
    insert into public.quiz_results (deck_id, mode, score, total) values (deck_id_value, 'choice', 1, 1);
    report := report || 'quiz_301=ALLOWED(BAD); ';
  exception when raise_exception then report := report || format('quiz_301=blocked(%s); ', sqlerrm);
  end;

  raise exception 'HARDENING REPORT (rolled back): %', report;
end;
$$;
