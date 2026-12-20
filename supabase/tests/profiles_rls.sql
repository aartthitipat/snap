do $$
declare
  user_a uuid := gen_random_uuid();
  user_b uuid := gen_random_uuid();
  visible integer;
  changed integer;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', user_a, 'authenticated', 'authenticated', 'rls-a@test.local', '{"display_name":"ทดสอบ A"}', '{}', now(), now()),
    ('00000000-0000-0000-0000-000000000000', user_b, 'authenticated', 'authenticated', 'rls-b@test.local', '{}', '{}', now(), now());

  if (select count(*) from public.profiles where id in (user_a, user_b)) <> 2 then
    raise exception 'FAIL: profiles were not created for new users';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  select count(*) into visible from public.profiles;
  if visible <> 1 then
    raise exception 'FAIL: user A sees % profiles, expected 1', visible;
  end if;

  update public.profiles set display_name = 'hacked' where id = user_b;
  get diagnostics changed = row_count;
  if changed <> 0 then
    raise exception 'FAIL: user A changed user B';
  end if;

  begin
    update public.profiles set friend_code = 'AAAA-AAAA' where id = user_a;
    raise exception 'FAIL: user A changed own friend_code';
  exception when insufficient_privilege then
    null;
  end;

  perform set_config('role', 'anon', true);
  begin
    select count(*) into visible from public.profiles;
    raise exception 'FAIL: anon can read profiles';
  exception when insufficient_privilege then
    null;
  end;

  raise exception 'ALL PASSED (changes rolled back)';
end;
$$;
