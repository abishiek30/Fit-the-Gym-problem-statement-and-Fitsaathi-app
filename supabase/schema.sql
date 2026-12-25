-- FitSaathi AI - Supabase PostgreSQL Schema
-- Run this script in the Supabase Dashboard -> SQL Editor.
-- All tables enforce Row Level Security (RLS) so authenticated users
-- can only read and modify their own records.

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
    user_id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default 'Fitness Explorer' check (char_length(display_name) <= 80),
    fitness_goal text not null default 'general_fitness' check (
        fitness_goal in (
            'general_fitness',
            'build_strength',
            'fat_loss_conditioning',
            'mobility_recovery',
            'consistency_walking'
        )
    ),
    experience_level text not null default 'beginner' check (
        experience_level in ('beginner', 'intermediate', 'experienced')
    ),
    available_minutes integer not null default 30 check (available_minutes between 10 and 120),
    preferred_language text not null default 'en-IN',
    preferred_voice text not null default 'shubh',
    limitations text not null default '' check (char_length(limitations) <= 300),
    onboarding_completed boolean not null default false,
    updated_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
    on public.profiles for select
    using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
    on public.profiles for insert
    with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
    on public.profiles for update
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- 2. Habits (Workout, Walking, Hydration, Sleep Routine, plus custom habits)
create table if not exists public.habits (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    habit_type text not null default 'custom' check (
        habit_type in ('workout', 'walking', 'hydration', 'sleep', 'nutrition', 'mobility', 'custom')
    ),
    target_value numeric(10, 2) not null default 1 check (target_value > 0),
    unit text not null default 'session' check (char_length(unit) <= 24),
    is_active boolean not null default true,
    sort_order integer not null default 0,
    created_at timestamptz not null default now()
);

create index if not exists idx_habits_user_active on public.habits(user_id, is_active);

alter table public.habits enable row level security;

drop policy if exists "Users can manage own habits" on public.habits;
create policy "Users can manage own habits"
    on public.habits for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- 3. Habit Logs (daily completion records)
create table if not exists public.habit_logs (
    id uuid primary key default gen_random_uuid(),
    habit_id uuid not null references public.habits(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    log_date date not null default current_date,
    completed boolean not null default false,
    quantity numeric(10, 2) not null default 0 check (quantity >= 0),
    notes text not null default '' check (char_length(notes) <= 240),
    updated_at timestamptz not null default now(),
    unique (habit_id, log_date)
);

create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, log_date);

alter table public.habit_logs enable row level security;

drop policy if exists "Users can manage own habit logs" on public.habit_logs;
create policy "Users can manage own habit logs"
    on public.habit_logs for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- 4. Workout Plans (AI-generated and starter plans)
create table if not exists public.workout_plans (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    plan_date date not null default current_date,
    title text not null check (char_length(title) <= 120),
    goal text not null default 'general_fitness',
    experience_level text not null default 'beginner',
    focus text not null default 'full_body',
    equipment text not null default 'bodyweight',
    plan_type text not null default 'single' check (plan_type in ('single', 'weekly')),
    duration_minutes integer not null default 30 check (duration_minutes between 5 and 180),
    exercises jsonb not null default '[]'::jsonb,
    weekly_schedule jsonb not null default '[]'::jsonb,
    warmup jsonb not null default '[]'::jsonb,
    cooldown jsonb not null default '[]'::jsonb,
    notes text not null default '',
    safety_note text not null default '',
    source text not null default 'template',
    completed_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists idx_workout_plans_user_date on public.workout_plans(user_id, created_at desc);

alter table public.workout_plans enable row level security;

drop policy if exists "Users can manage own workout plans" on public.workout_plans;
create policy "Users can manage own workout plans"
    on public.workout_plans for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- 5. Optional Chat History (for multi-device AI Coach sync)
create table if not exists public.coach_messages (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    role text not null check (role in ('user', 'assistant')),
    mode text not null default 'coach' check (mode in ('coach', 'nutrition')),
    content text not null check (char_length(content) <= 4000),
    language_code text not null default 'en-IN',
    source text not null default 'sarvam',
    created_at timestamptz not null default now()
);

create index if not exists idx_coach_messages_user_created on public.coach_messages(user_id, created_at desc);

alter table public.coach_messages enable row level security;

drop policy if exists "Users can manage own coach messages" on public.coach_messages;
create policy "Users can manage own coach messages"
    on public.coach_messages for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- Automatically provision default profile & starter habits on new auth user signup
create or replace function public.handle_new_fitsaathi_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (user_id, display_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Fitness Explorer'))
    on conflict (user_id) do nothing;

    insert into public.habits (user_id, title, habit_type, target_value, unit, sort_order)
    values
        (new.id, 'Workout', 'workout', 30, 'min', 1),
        (new.id, 'Walking', 'walking', 6000, 'steps', 2),
        (new.id, 'Hydration', 'hydration', 8, 'glasses', 3),
        (new.id, 'Sleep Routine', 'sleep', 7, 'hrs', 4);

    return new;
end;
$$;

drop trigger if exists on_auth_user_created_fitsaathi on auth.users;
create trigger on_auth_user_created_fitsaathi
    after insert on auth.users
    for each row execute function public.handle_new_fitsaathi_user();
