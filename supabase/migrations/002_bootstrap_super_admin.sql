-- ============================================================================
-- Mother's Public School Alumni Network - First Super-Admin Bootstrap Script
-- Run this in the Supabase SQL Editor AFTER signing in once with Google
-- and submitting your basic alumni profile through the app.
-- Replace 'YOUR_ADMIN_EMAIL@gmail.com' with your exact Google email.
-- ============================================================================

do $$
declare
  v_email text := 'YOUR_ADMIN_EMAIL@gmail.com';
  v_uid uuid;
begin
  select id into v_uid
  from auth.users
  where lower(email) = lower(v_email)
  limit 1;

  if v_uid is null then
    raise exception 'No user found in auth.users with email %. Register first via Join Network.', v_email;
  end if;

  update public.profiles
  set
    status = 'APPROVED',
    reviewed_at = timezone('utc', now())
  where id = v_uid;

  insert into public.admin_users (user_id, role, notes)
  values (v_uid, 'SUPER_ADMIN'::public.admin_role, 'Initial network super administrator')
  on conflict (user_id) do update
    set role = 'SUPER_ADMIN'::public.admin_role;
end $$;

-- Verify result
select
  u.email,
  p.full_name,
  p.status,
  a.role
from public.admin_users a
join auth.users u on u.id = a.user_id
left join public.profiles p on p.id = a.user_id;
