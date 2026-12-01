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
  is_recurring boolean default false,
  last_used_on date,
  spent_on date not null default current_date,
  notes text,
  created_at timestamptz default now()
);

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

-- 4. PROFILES TABLE (Multi-user display name & email)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  created_at timestamptz default now()
);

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
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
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

-- 5. OPTIONAL: AUTO-ADD RECURRING EXPENSES ON 1ST OF EVERY MONTH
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
