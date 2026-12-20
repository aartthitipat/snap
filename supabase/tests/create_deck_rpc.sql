do $$
declare
  user_a uuid := gen_random_uuid();
  new_id uuid;
  n integer;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', user_a, 'authenticated', 'authenticated', 'cd-a@test.local', '{}', '{}', now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  new_id := public.create_deck('ชีวะ', 'วิทย์', '[{"front":"a","back":"b"},{"front":"c","back":"d"}]'::jsonb);
  select count(*) into n from public.cards where deck_id = new_id;
  raise exception 'CREATE_DECK REPORT: id_ok=% cards=%', new_id is not null, n;
end;
$$;
