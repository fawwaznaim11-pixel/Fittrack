-- ════════════════════════════════════════════════════════════════════
--  FITTRACK — Supabase / PostgreSQL schema
--  Run this first in the Supabase SQL editor, then run seed.sql.
--  Every user-owned table has Row Level Security: users can only
--  read and write rows where user_id = auth.uid().
-- ════════════════════════════════════════════════════════════════════

-- ───────────── 1. Users (mirror of auth.users) ─────────────
create table if not exists public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── 2. User profiles ─────────────
create table if not exists public.user_profiles (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  name              text not null default '' check (char_length(name) <= 40),
  age               int check (age between 13 and 100),
  gender            text not null default '' check (gender in ('', 'male', 'female', 'other')),
  height_cm         numeric(5,1) check (height_cm between 100 and 250),
  weight_kg         numeric(5,1) check (weight_kg between 30 and 300),
  target_weight_kg  numeric(5,1) check (target_weight_kg between 30 and 300),
  goal              text check (goal in ('build_muscle','lose_fat','lean_muscle','strength','endurance','general','maintain')),
  experience        text check (experience in ('beginner','intermediate','advanced')),
  days_per_week     int check (days_per_week between 1 and 7),
  duration_min      int check (duration_min between 10 and 240),
  location          text check (location in ('home','gym','outdoors')),
  limitations       text[] not null default '{}',
  avoid_text        text not null default '' check (char_length(avoid_text) <= 300),
  split_preference  text not null default 'auto',
  onboarded         boolean not null default false,
  settings          jsonb not null default '{}'::jsonb,
  nutrition_targets jsonb,
  updated_at        timestamptz not null default now()
);

-- ───────────── 3. Equipment catalogue ─────────────
create table if not exists public.equipment (
  id        text primary key,
  name      text not null,
  category  text not null
);

-- ───────────── 4. User equipment ─────────────
create table if not exists public.user_equipment (
  user_id       uuid not null references auth.users (id) on delete cascade,
  equipment_id  text not null references public.equipment (id) on delete cascade,
  quantity      int not null default 1 check (quantity between 0 and 50),
  notes         text not null default '',
  primary key (user_id, equipment_id)
);

-- ───────────── 5. Exercises (global library + user custom) ─────────────
create table if not exists public.exercises (
  id            text primary key,
  user_id       uuid references auth.users (id) on delete cascade, -- null = built-in
  name          text not null,
  muscle        text not null,
  secondary     text[] not null default '{}',
  pattern       text not null,
  type          text not null,
  difficulty    text not null check (difficulty in ('beginner','intermediate','advanced')),
  requires      text[] not null default '{}',
  stress        text[] not null default '{}',
  reps_min      int not null,
  reps_max      int not null,
  timed         boolean not null default false,
  unilateral    boolean not null default false,
  instructions  text[] not null default '{}',
  mistakes      text[] not null default '{}',
  created_at    timestamptz not null default now()
);
create index if not exists exercises_user_idx on public.exercises (user_id);

-- ───────────── 6–8. Workout plans → days → exercises ─────────────
create table if not exists public.workout_plans (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  split       text not null,
  rationale   text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists workout_plans_user_idx on public.workout_plans (user_id);

create table if not exists public.workout_days (
  id        uuid primary key,
  plan_id   uuid not null references public.workout_plans (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  weekday   int not null check (weekday between 0 and 6),
  title     text not null,
  focus     text not null,
  warmup    text[] not null default '{}',
  cooldown  text[] not null default '{}',
  position  int not null default 0
);
create index if not exists workout_days_plan_idx on public.workout_days (plan_id);

create table if not exists public.workout_exercises (
  id           uuid primary key,
  day_id       uuid not null references public.workout_days (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  exercise_id  text not null references public.exercises (id) on delete cascade,
  position     int not null default 0,
  sets         int not null check (sets between 1 and 20),
  reps_min     int not null,
  reps_max     int not null,
  rest_sec     int not null,
  notes        text not null default ''
);
create index if not exists workout_exercises_day_idx on public.workout_exercises (day_id);

-- ───────────── 9–10. Sessions → exercises → sets ─────────────
create table if not exists public.workout_sessions (
  id                 uuid primary key,
  user_id            uuid not null references auth.users (id) on delete cascade,
  plan_day_id        uuid, -- soft reference: plans can be regenerated without losing history
  title              text not null,
  started_at         timestamptz not null,
  ended_at           timestamptz,
  feedback           jsonb,
  calories_estimate  int
);
create index if not exists workout_sessions_user_idx on public.workout_sessions (user_id, started_at desc);

create table if not exists public.session_exercises (
  id           uuid primary key,
  session_id   uuid not null references public.workout_sessions (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  exercise_id  text not null references public.exercises (id),
  position     int not null default 0,
  reps_min     int not null,
  reps_max     int not null,
  rest_sec     int not null,
  skipped      boolean not null default false,
  pain         boolean not null default false
);
create index if not exists session_exercises_session_idx on public.session_exercises (session_id);

create table if not exists public.exercise_sets (
  id                   uuid primary key,
  session_exercise_id  uuid not null references public.session_exercises (id) on delete cascade,
  session_id           uuid not null references public.workout_sessions (id) on delete cascade,
  user_id              uuid not null references auth.users (id) on delete cascade,
  set_number           int not null,
  weight               numeric(6,2) check (weight >= 0),
  reps                 int check (reps >= 0),
  completed            boolean not null default false
);
create index if not exists exercise_sets_se_idx on public.exercise_sets (session_exercise_id);

-- ───────────── 11. Body measurements ─────────────
create table if not exists public.body_measurements (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  weight     numeric(5,1), height numeric(5,1), chest numeric(5,1), waist numeric(5,1),
  shoulders  numeric(5,1), arms numeric(5,1), forearms numeric(5,1), thighs numeric(5,1),
  calves     numeric(5,1), neck numeric(5,1),
  notes      text not null default ''
);
create index if not exists body_measurements_user_idx on public.body_measurements (user_id, date);

-- ───────────── 12. Weight history ─────────────
create table if not exists public.weight_history (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  weight_kg  numeric(5,1) not null check (weight_kg between 30 and 300)
);
create index if not exists weight_history_user_idx on public.weight_history (user_id, date);

-- ───────────── 13. Nutrition logs + water ─────────────
create table if not exists public.nutrition_logs (
  id        uuid primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  date      date not null,
  meal      text not null check (meal in ('breakfast','lunch','dinner','snack')),
  name      text not null,
  calories  numeric(7,1) not null default 0,
  protein   numeric(6,1) not null default 0,
  carbs     numeric(6,1) not null default 0,
  fat       numeric(6,1) not null default 0
);
create index if not exists nutrition_logs_user_idx on public.nutrition_logs (user_id, date);

create table if not exists public.water_logs (
  user_id  uuid not null references auth.users (id) on delete cascade,
  date     date not null,
  ml       int not null default 0 check (ml between 0 and 10000),
  primary key (user_id, date)
);

-- ───────────── 14. Personal records ─────────────
create table if not exists public.personal_records (
  user_id      uuid not null references auth.users (id) on delete cascade,
  exercise_id  text not null references public.exercises (id) on delete cascade,
  weight       numeric(6,2) not null default 0,
  reps         int not null,
  e1rm         numeric(6,2) not null default 0,
  date         date not null,
  session_id   uuid references public.workout_sessions (id) on delete set null,
  primary key (user_id, exercise_id)
);

-- ───────────── 15. Favourite exercises ─────────────
create table if not exists public.favourite_exercises (
  user_id      uuid not null references auth.users (id) on delete cascade,
  exercise_id  text not null references public.exercises (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

-- ───────────── 16. Progress photos (metadata; files live in Storage) ─────────────
create table if not exists public.progress_photos (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  date          date not null,
  note          text not null default '',
  storage_path  text not null
);

-- ════════════════════════════════════════════════════════════════════
--  ROW LEVEL SECURITY
-- ════════════════════════════════════════════════════════════════════
alter table public.users enable row level security;
drop policy if exists "users: own row" on public.users;
create policy "users: own row" on public.users for select using (id = auth.uid());

alter table public.equipment enable row level security;
drop policy if exists "equipment: readable by signed-in users" on public.equipment;
create policy "equipment: readable by signed-in users" on public.equipment for select to authenticated using (true);

alter table public.exercises enable row level security;
drop policy if exists "exercises: read built-in and own" on public.exercises;
create policy "exercises: read built-in and own" on public.exercises for select to authenticated using (user_id is null or user_id = auth.uid());
drop policy if exists "exercises: insert own" on public.exercises;
create policy "exercises: insert own" on public.exercises for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "exercises: update own" on public.exercises;
create policy "exercises: update own" on public.exercises for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "exercises: delete own" on public.exercises;
create policy "exercises: delete own" on public.exercises for delete to authenticated using (user_id = auth.uid());

-- Identical "owner only" policy for every user-owned table.
do $$
declare t text;
begin
  foreach t in array array[
    'user_profiles','user_equipment','workout_plans','workout_days','workout_exercises',
    'workout_sessions','session_exercises','exercise_sets','body_measurements','weight_history',
    'nutrition_logs','water_logs','personal_records','favourite_exercises','progress_photos'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format(
      'create policy "owner full access" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Child rows must point at parents owned by the same user.
drop policy if exists "owner full access" on public.workout_days;
create policy "owner full access" on public.workout_days for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.workout_plans p where p.id = plan_id and p.user_id = auth.uid()));

drop policy if exists "owner full access" on public.workout_exercises;
create policy "owner full access" on public.workout_exercises for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.workout_days d where d.id = day_id and d.user_id = auth.uid()));

drop policy if exists "owner full access" on public.session_exercises;
create policy "owner full access" on public.session_exercises for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = auth.uid()));

drop policy if exists "owner full access" on public.exercise_sets;
create policy "owner full access" on public.exercise_sets for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.session_exercises e where e.id = session_exercise_id and e.user_id = auth.uid()));

-- ════════════════════════════════════════════════════════════════════
--  STORAGE: private bucket for progress photos ("<user_id>/<photo_id>")
-- ════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public) values ('progress-photos', 'progress-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "photos: owner read" on storage.objects;
create policy "photos: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: owner insert" on storage.objects;
create policy "photos: owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: owner update" on storage.objects;
create policy "photos: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: owner delete" on storage.objects;
create policy "photos: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
