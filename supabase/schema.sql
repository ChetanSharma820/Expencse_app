-- ============================================================
-- Expense Tracker - Complete Supabase / Postgres Schema
-- Run this entire file in Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. EXPENSES TABLE
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null default auth.uid(),
  title text not null,
  amount numeric not null check (amount >= 0),
  category text not null,
  type text check (type in ('need', 'want', 'subscription')),
  payment_mode text not null default 'Online' check (payment_mode in ('Cash', 'Online', 'Card')),
  is_recurring boolean default false,
  last_used_on date,
  spent_on date not null default current_date,
  notes text,
  created_at timestamptz default now()
);

alter table public.expenses add column if not exists payment_mode text not null default 'Online';

-- 2. BUDGETS TABLE
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null default auth.uid(),
  category text not null,
  monthly_limit numeric not null check (monthly_limit >= 0),
  created_at timestamptz default now(),
  unique (user_id, category)
);

-- 3. ROW LEVEL SECURITY (RLS) FOR EXPENSES & BUDGETS
alter table public.expenses enable row level security;
alter table public.budgets  enable row level security;

drop policy if exists "own expenses" on public.expenses;
create policy "own expenses" on public.expenses
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own budgets" on public.budgets;
create policy "own budgets" on public.budgets
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4. PROFILES TABLE (Multi-user display name, email, mobile_no, password)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  mobile_no text,
  password text,
  display_name text,
  password_updated_at timestamptz default now(),
  created_at timestamptz default now()
);

-- Safe migrations if profiles table already exists
alter table public.profiles add column if not exists mobile_no text;
alter table public.profiles add column if not exists password text;
alter table public.profiles add column if not exists password_updated_at timestamptz default now();

alter table public.profiles enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile" on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Auto-create profile row when a new user is added in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, mobile_no, password, display_name)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'mobile_no',
    new.raw_user_meta_data->>'password_plain',
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do update
    set mobile_no = coalesce(excluded.mobile_no, public.profiles.mobile_no),
        password = coalesce(excluded.password, public.profiles.password),
        display_name = coalesce(excluded.display_name, public.profiles.display_name);
  return new;
end;
$$;

-- Check email/mobile_no + password against profiles table for login
create or replace function public.verify_profile_login(p_identifier text, p_password text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  select email into v_email
  from public.profiles
  where (lower(email) = lower(trim(p_identifier)) or mobile_no = trim(p_identifier))
    and password = p_password
  limit 1;

  return v_email;
end;
$$;

-- Create user account directly in auth.users + auth.identities + profiles (bypasses email rate limits)
create or replace function public.create_user_account(
  p_email text,
  p_password text,
  p_display_name text,
  p_mobile_no text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_email text := lower(trim(p_email));
  v_name text := coalesce(nullif(trim(p_display_name), ''), split_part(v_email, '@', 1));
  v_mobile text := nullif(trim(p_mobile_no), '');
begin
  select id into v_id
  from auth.users
  where lower(email) = v_email
  limit 1;

  if v_id is not null then
    raise exception 'Account already exists with this email. Please login.';
  end if;

  v_id := gen_random_uuid();

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    phone_change,
    phone_change_token,
    email_change_token_current,
    reauthentication_token,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    v_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'display_name', v_name,
      'mobile_no', v_mobile,
      'password_plain', p_password
    ),
    now(),
    now()
  );

  insert into auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values (
    v_id,
    v_id,
    v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email),
    'email',
    now(),
    now(),
    now()
  )
  on conflict do nothing;

  insert into public.profiles (
    id,
    email,
    display_name,
    mobile_no,
    password,
    password_updated_at,
    created_at
  )
  values (
    v_id,
    v_email,
    v_name,
    v_mobile,
    p_password,
    now(),
    now()
  )
  on conflict (id) do update
    set display_name = excluded.display_name,
        mobile_no = excluded.mobile_no,
        password = excluded.password,
        password_updated_at = now();

  return v_id;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any users that already exist
insert into public.profiles (id, email, display_name)
select id, email, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- 5. OTP CODES TABLE (Stores per-user generated OTPs for Email / Mobile verification)
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  email text,
  mobile_no text,
  channel text not null check (channel in ('email', 'mobile')),
  otp_code text not null,
  verified boolean default false,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  created_at timestamptz default now()
);

alter table public.otp_codes enable row level security;

drop policy if exists "read own otps" on public.otp_codes;
create policy "read own otps" on public.otp_codes
  for select using (user_id = auth.uid());

-- Generate a 6-digit OTP for a user (used by Edge Function / SMS/Email provider)
create or replace function public.generate_user_otp(p_identifier text, p_channel text)
returns table (otp_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.profiles%rowtype;
  v_code text;
  v_id uuid;
  v_exp timestamptz;
begin
  if p_channel not in ('email', 'mobile') then
    raise exception 'Invalid channel';
  end if;

  select * into v_user
  from public.profiles
  where (p_channel = 'email' and lower(email) = lower(trim(p_identifier)))
     or (p_channel = 'mobile' and mobile_no = trim(p_identifier))
  limit 1;

  if v_user.id is null then
    raise exception 'No account found for this %', p_channel;
  end if;

  v_code := lpad(floor(random() * 1000000)::int::text, 6, '0');
  v_exp := now() + interval '10 minutes';

  insert into public.otp_codes (user_id, email, mobile_no, channel, otp_code, expires_at)
  values (v_user.id, v_user.email, v_user.mobile_no, p_channel, v_code, v_exp)
  returning id into v_id;

  return query select v_id, v_exp;
end;
$$;

-- Verify 6-digit OTP against public.otp_codes
create or replace function public.verify_user_otp(
  p_identifier text,
  p_channel text,
  p_otp text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_otp_id uuid;
begin
  select id into v_otp_id
  from public.otp_codes
  where channel = p_channel
    and (
      (p_channel = 'email' and lower(email) = lower(trim(p_identifier)))
      or (p_channel = 'mobile' and mobile_no = trim(p_identifier))
    )
    and otp_code = trim(p_otp)
    and verified = false
    and expires_at > now()
  order by created_at desc
  limit 1;

  if v_otp_id is null then
    return false;
  end if;

  update public.otp_codes set verified = true where id = v_otp_id;
  return true;
end;
$$;

-- Reset password in both profiles and auth.users after OTP verification
create or replace function public.reset_profile_password(
  p_identifier text,
  p_channel text,
  p_otp text,
  p_new_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.otp_codes%rowtype;
begin
  select * into v_row
  from public.otp_codes
  where channel = p_channel
    and (
      (p_channel = 'email' and lower(email) = lower(trim(p_identifier)))
      or (p_channel = 'mobile' and mobile_no = trim(p_identifier))
    )
    and otp_code = trim(p_otp)
    and verified = true
    and expires_at > now()
  order by created_at desc
  limit 1;

  if v_row.id is null then
    return false;
  end if;

  update public.profiles
  set password = p_new_password,
      password_updated_at = now()
  where id = v_row.user_id;

  update auth.users
  set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
      updated_at = now()
  where id = v_row.user_id;

  delete from public.otp_codes where user_id = v_row.user_id;
  return true;
end;
$$;

grant execute on function public.generate_user_otp(text, text) to anon, authenticated;
grant execute on function public.verify_user_otp(text, text, text) to anon, authenticated;
grant execute on function public.reset_profile_password(text, text, text, text) to anon, authenticated;

-- 7. INCOMES TABLE (Date-wise Income tracking)
create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null default auth.uid(),
  title text not null,
  amount numeric not null check (amount >= 0),
  category text not null default 'Salary',
  payment_mode text not null default 'Online' check (payment_mode in ('Cash', 'Online', 'Card')),
  received_on date not null default current_date,
  notes text,
  created_at timestamptz default now()
);

alter table public.incomes add column if not exists payment_mode text not null default 'Online';

alter table public.incomes enable row level security;

drop policy if exists "own incomes" on public.incomes;
create policy "own incomes" on public.incomes
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 8. UDHAAR / LEN-DEN TABLE (Paise Liye / Paise Diye)
create table if not exists public.udhaar (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null default auth.uid(),
  person_name text not null,
  amount numeric not null check (amount >= 0),
  direction text not null check (direction in ('taken', 'given')),
  txn_date date not null default current_date,
  due_date date,
  is_settled boolean default false,
  settled_expense_id uuid,
  settled_income_id uuid,
  notes text,
  created_at timestamptz default now()
);

alter table public.udhaar add column if not exists settled_expense_id uuid;
alter table public.udhaar add column if not exists settled_income_id uuid;

alter table public.udhaar enable row level security;

drop policy if exists "own udhaar" on public.udhaar;
create policy "own udhaar" on public.udhaar
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 9. MODE TRANSFERS TABLE (Online <-> Cash conversion tracking)
create table if not exists public.mode_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null default auth.uid(),
  direction text not null check (direction in ('online_to_cash', 'cash_to_online')),
  amount numeric not null check (amount >= 0),
  transfer_date date not null default current_date,
  notes text,
  created_at timestamptz default now()
);

alter table public.mode_transfers enable row level security;

drop policy if exists "own mode_transfers" on public.mode_transfers;
create policy "own mode_transfers" on public.mode_transfers
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 10. OPTIONAL: AUTO-ADD RECURRING EXPENSES ON 1ST OF EVERY MONTH
-- First enable pg_cron in Supabase Dashboard -> Database -> Extensions -> pg_cron
-- Then uncomment and run the block below:
/*
select cron.schedule('add-recurring', '0 6 1 * *', $$
  insert into public.expenses (user_id, title, amount, category, type, is_recurring, last_used_on, spent_on, notes)
  select user_id, title, amount, category, type, true, last_used_on, current_date, notes
  from public.expenses
  where is_recurring
    and spent_on >= date_trunc('month', current_date - interval '1 month')
    and spent_on <  date_trunc('month', current_date);
$$);
*/
