-- CI-only PostgreSQL compatibility test.
-- GitHub Actions creates a minimal auth schema to emulate the Supabase Auth objects
-- used by the initial migration. This is not run against the owner's real project.

do $profile_backfill_check$
begin
  if not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-000000000001') then
    raise exception 'Auth test user A missing';
  end if;
  if not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-000000000002') then
    raise exception 'Auth test user B missing';
  end if;
  if (select count(*) from public.profiles where id in (
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002'
  )) <> 2 then
    raise exception 'Auth profile bootstrap/backfill did not create both profiles';
  end if;
  if (select count(*) from public.roles) <> 7 then
    raise exception 'Expected seven seeded platform roles';
  end if;
  if (select count(*) from public.institute_memberships where role_code = 'platform_owner') <> 0 then
    raise exception 'Platform Owner must not be pre-seeded';
  end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity) <> 46 then
    raise exception 'Expected RLS to be enabled on all 46 application tables';
  end if;
end;
$profile_backfill_check$;

-- Verify that the Auth trigger also creates profiles for accounts created after migration.
insert into auth.users (id, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000003', '{"full_name":"New Signup"}');

do $auth_trigger_check$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-0000-0000-000000000003'
      and full_name = 'New Signup'
  ) then
    raise exception 'Auth signup trigger did not create a profile';
  end if;
end;
$auth_trigger_check$;

insert into public.institutes (id, name, slug, created_by) values
  ('10000000-0000-0000-0000-000000000001','Tenant A','tenant-a','00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002','Tenant B','tenant-b','00000000-0000-0000-0000-000000000002');

insert into public.institute_memberships (institute_id, user_id, role_code) values
  ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','institute_admin'),
  ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','institute_admin');

insert into public.courses (id, institute_id, name, code) values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Course A','A-101'),
  ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','Course B','B-101');

do $$
begin
  begin
    insert into public.subjects (institute_id, course_id, name, code)
    values (
      '10000000-0000-0000-0000-000000000002',
      '20000000-0000-0000-0000-000000000001',
      'Cross-tenant subject',
      'CROSS-001'
    );
    raise exception 'Cross-institute course relationship was not rejected';
  exception
    when check_violation then
      null;
  end;
end;
$$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);

do $$
begin
  if (select count(*) from public.institutes) <> 1 then
    raise exception 'RLS did not limit institute visibility to the signed-in member';
  end if;
  if exists (select 1 from public.institutes where slug = 'tenant-b') then
    raise exception 'Tenant A can read Tenant B institute';
  end if;
end;
$$;

reset role;

select public.health_check() as database_health;
