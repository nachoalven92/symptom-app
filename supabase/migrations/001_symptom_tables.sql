-- Symptom App Cloud Schema (PostgreSQL / Supabase)
-- Stores user profiles (preferences, meds, reminders) and daily symptom logs per authenticated Google user.

create table if not exists public.symptom_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  lang text not null default 'es' check (lang in ('es', 'en')),
  meds jsonb not null default '[]'::jsonb,
  reminders jsonb not null default '{"dailyEnabled":false,"dailyTime":"20:00","days":"all"}'::jsonb,
  med_reminders jsonb,
  pin_enabled boolean not null default false,
  pin_hash text,
  onboarded boolean not null default false,
  data_notice_seen boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.symptom_daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  wellbeing smallint not null check (wellbeing between 1 and 5),
  symptoms jsonb not null default '[]'::jsonb,
  sleep text check (sleep in ('low', 'normal', 'high')),
  stress text check (stress in ('calm', 'normal', 'stressed')),
  meds_taken jsonb not null default '{}'::jsonb,
  extra_meds text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- Index for fast retrieval of user's logs ordered by date
create index if not exists symptom_daily_logs_user_date_idx
  on public.symptom_daily_logs (user_id, log_date desc);

-- Trigger to keep updated_at fresh
create or replace function public.set_symptom_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists symptom_profiles_updated_at on public.symptom_profiles;
create trigger symptom_profiles_updated_at
  before update on public.symptom_profiles
  for each row execute function public.set_symptom_updated_at();

drop trigger if exists symptom_daily_logs_updated_at on public.symptom_daily_logs;
create trigger symptom_daily_logs_updated_at
  before update on public.symptom_daily_logs
  for each row execute function public.set_symptom_updated_at();

-- Enable Row Level Security
alter table public.symptom_profiles enable row level security;
alter table public.symptom_daily_logs enable row level security;

-- Explicit API role grants
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.symptom_profiles to authenticated;
grant select, insert, update, delete on public.symptom_daily_logs to authenticated;

-- RLS Policies for symptom_profiles
drop policy if exists "Users can view own profile" on public.symptom_profiles;
create policy "Users can view own profile"
  on public.symptom_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own profile" on public.symptom_profiles;
create policy "Users can insert own profile"
  on public.symptom_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own profile" on public.symptom_profiles;
create policy "Users can update own profile"
  on public.symptom_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own profile" on public.symptom_profiles;
create policy "Users can delete own profile"
  on public.symptom_profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies for symptom_daily_logs
drop policy if exists "Users can view own logs" on public.symptom_daily_logs;
create policy "Users can view own logs"
  on public.symptom_daily_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own logs" on public.symptom_daily_logs;
create policy "Users can insert own logs"
  on public.symptom_daily_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own logs" on public.symptom_daily_logs;
create policy "Users can update own logs"
  on public.symptom_daily_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own logs" on public.symptom_daily_logs;
create policy "Users can delete own logs"
  on public.symptom_daily_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);
