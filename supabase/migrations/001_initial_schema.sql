-- ============================================================================
-- Mother's Public School Alumni Network - Supabase PostgreSQL Schema
-- File: supabase/migrations/001_initial_schema.sql
-- Safe to run and re-run in the Supabase SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto" with schema extensions;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.profile_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'DEACTIVATED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role as enum ('ADMIN', 'SUPER_ADMIN');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.connection_request_status as enum ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 120),
  passing_year integer not null check (passing_year >= 2016 and passing_year <= 2100),
  class_name text not null check (char_length(trim(class_name)) >= 1 and char_length(class_name) <= 40),
  avatar_url text check (avatar_url is null or avatar_url = '' or avatar_url ~ '^https?://'),
  current_city text not null check (char_length(trim(current_city)) >= 1 and char_length(current_city) <= 100),
  country text not null check (char_length(trim(country)) >= 1 and char_length(country) <= 100),
  current_education text not null default '' check (char_length(current_education) <= 160),
  college text not null default '' check (char_length(college) <= 180),
  profession text not null default '' check (char_length(profession) <= 140),
  industry text not null default '' check (char_length(industry) <= 100),
  bio text not null default '' check (char_length(bio) <= 1500),
  linkedin_url text check (linkedin_url is null or linkedin_url = '' or linkedin_url ~ '^https?://'),
  website_url text check (website_url is null or website_url = '' or website_url ~ '^https?://'),
  twitter_url text check (twitter_url is null or twitter_url = '' or twitter_url ~ '^https?://'),
  status public.profile_status not null default 'PENDING',
  is_featured boolean not null default false,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_status on public.profiles(status);
create index if not exists idx_profiles_passing_year on public.profiles(passing_year desc);
create index if not exists idx_profiles_city_country on public.profiles(current_city, country);
create index if not exists idx_profiles_industry on public.profiles(industry);
create index if not exists idx_profiles_featured on public.profiles(is_featured) where status = 'APPROVED';
create index if not exists idx_profiles_full_name_lower on public.profiles(lower(full_name));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 2. ADMIN_USERS TABLE (strictly server / super-admin managed)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.admin_role not null default 'ADMIN',
  granted_by uuid references auth.users(id) on delete set null,
  notes text default '' check (char_length(notes) <= 300),
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.is_admin(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = check_uid
  );
$$;

create or replace function public.is_super_admin(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = check_uid and role = 'SUPER_ADMIN'
  );
$$;

create or replace function public.is_approved_alumnus(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = check_uid and status = 'APPROVED'
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. CONNECTION_REQUESTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 300),
  status public.connection_request_status not null default 'PENDING',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_conn_req_no_self check (sender_id <> receiver_id)
);

create unique index if not exists idx_unique_pending_conn_req_pair
  on public.connection_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'PENDING';

create index if not exists idx_conn_req_receiver on public.connection_requests(receiver_id, status);
create index if not exists idx_conn_req_sender on public.connection_requests(sender_id, status);

drop trigger if exists trg_connection_requests_updated_at on public.connection_requests;
create trigger trg_connection_requests_updated_at
  before update on public.connection_requests
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 4. CONNECTIONS TABLE (Canonical ordered pairs: user_a < user_b)
-- ----------------------------------------------------------------------------
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  constraint chk_conn_ordered check (user_a < user_b),
  constraint uq_conn_pair unique (user_a, user_b)
);

create index if not exists idx_connections_user_a on public.connections(user_a);
create index if not exists idx_connections_user_b on public.connections(user_b);

create or replace function public.are_connected(uid_one uuid, uid_two uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.connections
    where user_a = least(uid_one, uid_two)
      and user_b = greatest(uid_one, uid_two)
  );
$$;

create or replace function public.count_connections(target_uid uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.connections
  where user_a = target_uid or user_b = target_uid;
$$;

create or replace function public.accept_connection_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.connection_requests%rowtype;
  v_conn_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_approved_alumnus(auth.uid()) then
    raise exception 'Only approved alumni can accept connection requests';
  end if;

  select * into v_req
  from public.connection_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Connection request not found';
  end if;

  if v_req.receiver_id <> auth.uid() then
    raise exception 'Only the recipient can accept this request';
  end if;

  if v_req.status <> 'PENDING' then
    raise exception 'Connection request is no longer pending';
  end if;

  if not public.is_approved_alumnus(v_req.sender_id) then
    raise exception 'Sender account is not approved';
  end if;

  update public.connection_requests
  set status = 'ACCEPTED', updated_at = timezone('utc', now())
  where id = p_request_id;

  insert into public.connections (user_a, user_b)
  values (least(v_req.sender_id, v_req.receiver_id), greatest(v_req.sender_id, v_req.receiver_id))
  on conflict (user_a, user_b) do update set user_a = excluded.user_a
  returning id into v_conn_id;

  return v_conn_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. CONVERSATIONS, 6. CONVERSATION_MEMBERS, 7. MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  direct_pair_key text unique,
  last_message_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default timezone('utc', now()),
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (conversation_id, user_id)
);

create index if not exists idx_conv_members_user on public.conversation_members(user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) >= 1 and char_length(body) <= 4000),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_messages_conversation_time
  on public.messages(conversation_id, created_at asc);

create or replace function public.is_conversation_member(p_conv_id uuid, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conv_id and user_id = p_uid
  );
$$;

create or replace function public.get_or_create_conversation(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_pair_key text;
  v_conv_id uuid;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if v_me = p_other_user_id then
    raise exception 'Cannot message yourself';
  end if;
  if not public.is_approved_alumnus(v_me) or not public.is_approved_alumnus(p_other_user_id) then
    raise exception 'Both users must be approved alumni';
  end if;
  if not public.are_connected(v_me, p_other_user_id) then
    raise exception 'Messaging is only permitted between connected alumni';
  end if;

  v_pair_key := least(v_me, p_other_user_id)::text || ':' || greatest(v_me, p_other_user_id)::text;

  select id into v_conv_id from public.conversations where direct_pair_key = v_pair_key;

  if v_conv_id is null then
    insert into public.conversations (direct_pair_key)
    values (v_pair_key)
    on conflict (direct_pair_key) do update set direct_pair_key = excluded.direct_pair_key
    returning id into v_conv_id;

    insert into public.conversation_members (conversation_id, user_id)
    values (v_conv_id, v_me), (v_conv_id, p_other_user_id)
    on conflict do nothing;
  end if;

  return v_conv_id;
end;
$$;

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_messages_touch_conv on public.messages;
create trigger trg_messages_touch_conv
  after insert on public.messages
  for each row execute function public.touch_conversation_on_message();

-- ----------------------------------------------------------------------------
-- 8. ALUMNI_UPDATES
-- ----------------------------------------------------------------------------
create table if not exists public.alumni_updates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 3 and char_length(title) <= 180),
  category text not null default 'Announcement' check (category in ('Announcement', 'Reunion', 'Milestone', 'Memory')),
  summary text not null check (char_length(trim(summary)) >= 10 and char_length(summary) <= 2000),
  image_url text check (image_url is null or image_url = '' or image_url ~ '^https?://'),
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_alumni_updates_published on public.alumni_updates(is_published, created_at desc);

-- ----------------------------------------------------------------------------
-- 9. CONTENT_REPORTS
-- ----------------------------------------------------------------------------
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_profile_id uuid references public.profiles(id) on delete cascade,
  reported_update_id uuid references public.alumni_updates(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 5 and char_length(reason) <= 600),
  status public.report_status not null default 'OPEN',
  admin_note text default '' check (char_length(admin_note) <= 500),
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 10. CONTACT_MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  passing_year text check (passing_year is null or char_length(passing_year) <= 12),
  subject text not null check (char_length(trim(subject)) >= 3 and char_length(subject) <= 160),
  message text not null check (char_length(trim(message)) >= 10 and char_length(message) <= 3000),
  resolved boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- PUBLIC DIRECTORY VIEW (approved alumni only, no private contact fields)
-- ----------------------------------------------------------------------------
create or replace view public.public_alumni_directory
with (security_invoker = true) as
select
  p.id,
  p.full_name,
  p.passing_year,
  p.class_name,
  p.avatar_url,
  p.current_city,
  p.country,
  p.current_education,
  p.college,
  p.profession,
  p.industry,
  p.bio,
  p.linkedin_url,
  p.website_url,
  p.twitter_url,
  p.is_featured,
  p.created_at,
  public.count_connections(p.id) as connection_count
from public.profiles p
where p.status = 'APPROVED';

grant select on public.public_alumni_directory to anon, authenticated;

-- ----------------------------------------------------------------------------
-- PREVENT SELF-ESCALATION TRIGGER ON PROFILES
-- Allows SQL Editor (postgres/supabase_admin), service_role, and admins.
-- Blocks regular users from modifying status, is_featured, or review columns.
-- ----------------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or coalesce(auth.role(), '') = 'service_role'
     or public.is_admin(auth.uid()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'PENDING';
    new.is_featured := false;
    new.rejection_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status
      or new.is_featured is distinct from old.is_featured
      or new.rejection_reason is distinct from old.rejection_reason
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Only administrators may modify approval status or featured state';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_cols on public.profiles;
create trigger trg_protect_profile_cols
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.connection_requests enable row level security;
alter table public.connections enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.alumni_updates enable row level security;
alter table public.content_reports enable row level security;
alter table public.contact_messages enable row level security;

-- PROFILES
drop policy if exists "Public reads approved profiles" on public.profiles;
create policy "Public reads approved profiles" on public.profiles
  for select using (status = 'APPROVED' or auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "User inserts own pending profile" on public.profiles;
create policy "User inserts own pending profile" on public.profiles
  for insert with check (auth.uid() = id and status = 'PENDING');

drop policy if exists "User edits own profile or admin updates" on public.profiles;
create policy "User edits own profile or admin updates" on public.profiles
  for update using (auth.uid() = id or public.is_admin(auth.uid()))
  with check (auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "Admins delete profiles" on public.profiles;
create policy "Admins delete profiles" on public.profiles
  for delete using (public.is_admin(auth.uid()));

-- ADMIN_USERS
drop policy if exists "Admins read admin_users" on public.admin_users;
create policy "Admins read admin_users" on public.admin_users
  for select using (auth.uid() = user_id or public.is_admin(auth.uid()));

drop policy if exists "Super admins manage admin_users" on public.admin_users;
create policy "Super admins manage admin_users" on public.admin_users
  for all using (public.is_super_admin(auth.uid()))
  with check (public.is_super_admin(auth.uid()));

-- CONNECTION_REQUESTS
drop policy if exists "Approved users view own requests" on public.connection_requests;
create policy "Approved users view own requests" on public.connection_requests
  for select using (
    (auth.uid() = sender_id or auth.uid() = receiver_id)
    and public.is_approved_alumnus(auth.uid())
  );

drop policy if exists "Approved users send requests" on public.connection_requests;
create policy "Approved users send requests" on public.connection_requests
  for insert with check (
    auth.uid() = sender_id
    and status = 'PENDING'
    and public.is_approved_alumnus(auth.uid())
    and public.is_approved_alumnus(receiver_id)
    and not public.are_connected(sender_id, receiver_id)
  );

drop policy if exists "Participants update pending requests" on public.connection_requests;
create policy "Participants update pending requests" on public.connection_requests
  for update using (
    (auth.uid() = sender_id or auth.uid() = receiver_id)
    and public.is_approved_alumnus(auth.uid())
  )
  with check (
    (auth.uid() = sender_id and status = 'CANCELLED')
    or (auth.uid() = receiver_id and status in ('REJECTED', 'ACCEPTED'))
  );

-- CONNECTIONS
drop policy if exists "Public counts / members view connections" on public.connections;
create policy "Public counts / members view connections" on public.connections
  for select using (
    auth.uid() = user_a
    or auth.uid() = user_b
    or public.is_admin(auth.uid())
  );

drop policy if exists "Connected users remove connection" on public.connections;
create policy "Connected users remove connection" on public.connections
  for delete using (
    auth.uid() = user_a or auth.uid() = user_b or public.is_admin(auth.uid())
  );

-- CONVERSATIONS
drop policy if exists "Members read own conversations" on public.conversations;
create policy "Members read own conversations" on public.conversations
  for select using (public.is_conversation_member(id, auth.uid()));

-- CONVERSATION_MEMBERS
drop policy if exists "Members read conversation memberships" on public.conversation_members;
create policy "Members read conversation memberships" on public.conversation_members
  for select using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "Members update own last_read_at" on public.conversation_members;
create policy "Members update own last_read_at" on public.conversation_members
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- MESSAGES
drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages
  for select using (
    public.is_approved_alumnus(auth.uid())
    and public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "Connected members send messages" on public.messages;
create policy "Connected members send messages" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_approved_alumnus(auth.uid())
    and public.is_conversation_member(conversation_id, auth.uid())
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id <> auth.uid()
        and public.is_approved_alumnus(cm.user_id)
        and public.are_connected(auth.uid(), cm.user_id)
    )
  );

-- ALUMNI_UPDATES
drop policy if exists "Public reads published updates" on public.alumni_updates;
create policy "Public reads published updates" on public.alumni_updates
  for select using (is_published = true or public.is_admin(auth.uid()));

drop policy if exists "Admins manage updates" on public.alumni_updates;
create policy "Admins manage updates" on public.alumni_updates
  for all using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- CONTENT_REPORTS
drop policy if exists "Approved users submit reports" on public.content_reports;
create policy "Approved users submit reports" on public.content_reports
  for insert with check (auth.uid() = reporter_id and public.is_approved_alumnus(auth.uid()));

drop policy if exists "Admins read and update reports" on public.content_reports;
create policy "Admins read and update reports" on public.content_reports
  for select using (public.is_admin(auth.uid()));

drop policy if exists "Admins resolve reports" on public.content_reports;
create policy "Admins resolve reports" on public.content_reports
  for update using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- CONTACT_MESSAGES
drop policy if exists "Anyone submits contact message" on public.contact_messages;
create policy "Anyone submits contact message" on public.contact_messages
  for insert with check (true);

drop policy if exists "Admins read contact messages" on public.contact_messages;
create policy "Admins read contact messages" on public.contact_messages
  for select using (public.is_admin(auth.uid()));

drop policy if exists "Admins update contact messages" on public.contact_messages;
create policy "Admins update contact messages" on public.contact_messages
  for update using (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.connection_requests;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & POLICIES (avatars, memories)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('memories', 'memories', true)
on conflict (id) do nothing;

do $$ begin
  drop policy if exists "Public reads avatars" on storage.objects;
  create policy "Public reads avatars" on storage.objects
    for select using (bucket_id = 'avatars');

  drop policy if exists "Users upload own avatar" on storage.objects;
  create policy "Users upload own avatar" on storage.objects
    for insert with check (
      bucket_id = 'avatars'
      and auth.uid()::text = (storage.foldername(name))[1]
    );

  drop policy if exists "Users update own avatar" on storage.objects;
  create policy "Users update own avatar" on storage.objects
    for update using (
      bucket_id = 'avatars'
      and auth.uid()::text = (storage.foldername(name))[1]
    );

  drop policy if exists "Public reads memories" on storage.objects;
  create policy "Public reads memories" on storage.objects
    for select using (bucket_id = 'memories');

  drop policy if exists "Admins upload memories" on storage.objects;
  create policy "Admins upload memories" on storage.objects
    for insert with check (
      bucket_id = 'memories'
      and (public.is_admin(auth.uid()) or public.is_approved_alumnus(auth.uid()))
      and auth.uid()::text = (storage.foldername(name))[1]
    );
exception
  when insufficient_privilege then null;
end $$;
