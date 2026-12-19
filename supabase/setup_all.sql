-- ============================================================================
-- ARTISAN CONNECT — ALL-IN-ONE SUPABASE DATABASE SETUP (SAFE & IDEMPOTENT)
--
-- Run THIS SINGLE FILE in:
--   Supabase Dashboard -> SQL Editor -> New Query -> Paste -> RUN
--
-- What this does (WITHOUT dropping or deleting your existing data):
--   1. Ensures all 6 core tables + announcements have every required column
--   2. Grants schema/table privileges (fixes ERROR 42501: permission denied)
--   3. Creates all automatic triggers:
--        - Auth signup -> profiles + vendor_profiles (supports Google OAuth!)
--        - Admin auto-assignment for santoshmodekruthi4@gmail.com
--        - Service price changes -> vendor starting_price sync
--        - Completed booking -> automatic welfare_ledger entry
--        - Review submitted -> booking marked reviewed + vendor rating sync
--   4. Enables strict Row Level Security (RLS) on every table
--   5. Configures vendor-images & service-images Storage buckets + policies
--   6. Optionally inserts clearly labelled DEMO vendors & services (idempotent)
--   7. Reloads PostgREST schema cache immediately
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------- 1. ENSURE TABLES & REQUIRED COLUMNS EXIST ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user',
  full_name text not null default '',
  email text unique,
  phone text not null default '',
  address text not null default '',
  city text not null default 'Hyderabad',
  state text not null default 'Telangana',
  pin_code text not null default '',
  preferred_language text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid unique references public.profiles(id) on delete cascade,
  owner_name text not null default '',
  shop_name text not null default '',
  phone text not null default '',
  alt_phone text,
  email text not null default '',
  primary_category text not null default 'electrician',
  skills text[] not null default '{}',
  experience_years integer not null default 0,
  address text not null default '',
  location_area text not null default 'Kukatpally',
  city text not null default 'Hyderabad',
  state text not null default 'Telangana',
  pin_code text not null default '',
  lat double precision not null default 17.4483,
  lng double precision not null default 78.3915,
  working_hours text not null default '8:00 AM - 8:00 PM',
  starting_price integer not null default 199,
  available boolean not null default true,
  verification_status text not null default 'pending',
  profile_image text not null default '/images/services/electrician.jpg',
  shop_images text[] not null default '{}',
  description text not null default '',
  rating numeric(2,1) not null default 0.0,
  review_count integer not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  category text not null default 'electrician',
  title text not null default '',
  price integer not null default 199,
  description text not null default '',
  image_url text,
  available boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default ('BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  user_name text not null default '',
  user_phone text not null default '',
  vendor_name text not null default '',
  shop_name text not null default '',
  service_title text not null default '',
  category text not null default 'electrician',
  price integer not null default 0,
  address text not null default '',
  preferred_date date not null default current_date,
  preferred_time text not null default '10:00',
  instructions text not null default '',
  is_emergency boolean not null default false,
  status text not null default 'pending',
  reviewed boolean not null default false,
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text not null default '',
  rating integer not null default 5,
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.welfare_ledger (
  id uuid primary key default gen_random_uuid(),
  txn_code text not null unique default ('TXN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  vendor_name text not null default '',
  service_title text not null default '',
  gross_amount integer not null default 0,
  cooperative_fee integer not null default 0,
  welfare_contribution integer not null default 0,
  insurance_contribution integer not null default 0,
  net_payable integer not null default 0,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null default 'all',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Add any missing columns on pre-existing tables without dropping data
alter table public.profiles
  add column if not exists role text not null default 'user',
  add column if not exists full_name text not null default '',
  add column if not exists email text,
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists city text not null default 'Hyderabad',
  add column if not exists state text not null default 'Telangana',
  add column if not exists pin_code text not null default '',
  add column if not exists preferred_language text not null default 'en',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.vendor_profiles
  add column if not exists owner_user_id uuid,
  add column if not exists owner_name text not null default '',
  add column if not exists shop_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists alt_phone text,
  add column if not exists email text not null default '',
  add column if not exists primary_category text not null default 'electrician',
  add column if not exists skills text[] not null default '{}',
  add column if not exists experience_years integer not null default 0,
  add column if not exists address text not null default '',
  add column if not exists location_area text not null default 'Kukatpally',
  add column if not exists city text not null default 'Hyderabad',
  add column if not exists state text not null default 'Telangana',
  add column if not exists pin_code text not null default '',
  add column if not exists lat double precision not null default 17.4483,
  add column if not exists lng double precision not null default 78.3915,
  add column if not exists working_hours text not null default '8:00 AM - 8:00 PM',
  add column if not exists starting_price integer not null default 199,
  add column if not exists available boolean not null default true,
  add column if not exists verification_status text not null default 'pending',
  add column if not exists profile_image text not null default '/images/services/electrician.jpg',
  add column if not exists shop_images text[] not null default '{}',
  add column if not exists description text not null default '',
  add column if not exists rating numeric(2,1) not null default 0.0,
  add column if not exists review_count integer not null default 0,
  add column if not exists is_demo boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.services
  add column if not exists vendor_id uuid,
  add column if not exists category text not null default 'electrician',
  add column if not exists title text not null default '',
  add column if not exists price integer not null default 199,
  add column if not exists description text not null default '',
  add column if not exists image_url text,
  add column if not exists available boolean not null default true,
  add column if not exists is_demo boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.bookings
  add column if not exists booking_code text default ('BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  add column if not exists user_id uuid,
  add column if not exists vendor_id uuid,
  add column if not exists service_id uuid,
  add column if not exists user_name text not null default '',
  add column if not exists user_phone text not null default '',
  add column if not exists vendor_name text not null default '',
  add column if not exists shop_name text not null default '',
  add column if not exists service_title text not null default '',
  add column if not exists category text not null default 'electrician',
  add column if not exists price integer not null default 0,
  add column if not exists address text not null default '',
  add column if not exists preferred_date date not null default current_date,
  add column if not exists preferred_time text not null default '10:00',
  add column if not exists instructions text not null default '',
  add column if not exists is_emergency boolean not null default false,
  add column if not exists status text not null default 'pending',
  add column if not exists reviewed boolean not null default false,
  add column if not exists status_history jsonb not null default '[]'::jsonb,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.reviews
  add column if not exists booking_id uuid,
  add column if not exists vendor_id uuid,
  add column if not exists user_id uuid,
  add column if not exists user_name text not null default '',
  add column if not exists rating integer not null default 5,
  add column if not exists comment text not null default '',
  add column if not exists created_at timestamptz not null default now();

alter table public.welfare_ledger
  add column if not exists txn_code text default ('TXN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  add column if not exists booking_id uuid,
  add column if not exists vendor_id uuid,
  add column if not exists vendor_name text not null default '',
  add column if not exists service_title text not null default '',
  add column if not exists gross_amount integer not null default 0,
  add column if not exists cooperative_fee integer not null default 0,
  add column if not exists welfare_contribution integer not null default 0,
  add column if not exists insurance_contribution integer not null default 0,
  add column if not exists net_payable integer not null default 0,
  add column if not exists is_demo boolean not null default true,
  add column if not exists created_at timestamptz not null default now();

-- ---------- 2. GRANT MINIMUM REQUIRED PRIVILEGES (FIXES 42501!) ----------
grant usage on schema public to anon, authenticated;

grant select on public.vendor_profiles, public.services, public.reviews, public.announcements to anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.vendor_profiles to authenticated;
grant select, insert, update, delete on public.services to authenticated;
grant select, insert, update on public.bookings to authenticated;
grant select, insert on public.reviews to authenticated;
grant select on public.welfare_ledger to authenticated;
grant select, insert on public.announcements to authenticated;

-- ---------- 3. HELPER FUNCTIONS & AUTOMATIC TRIGGERS ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_vendor_updated on public.vendor_profiles;
create trigger trg_vendor_updated before update on public.vendor_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_services_updated on public.services;
create trigger trg_services_updated before update on public.services
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated on public.bookings;
create trigger trg_bookings_updated before update on public.bookings
  for each row execute function public.set_updated_at();

-- Auto-create profile (+ vendor_profiles if vendor) on Email or Google signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_full_name text;
  v_phone text;
  v_address text;
  v_city text;
  v_state text;
  v_pin text;
  v_lang text;
  v_shop text;
  v_category text;
  v_area text;
  v_exp integer;
begin
  v_role := case
    when lower(coalesce(new.email, '')) = 'santoshmodekruthi4@gmail.com' then 'admin'
    when coalesce(new.raw_user_meta_data->>'role', 'user') = 'vendor' then 'vendor'
    else 'user'
  end;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );
  v_phone := coalesce(new.raw_user_meta_data->>'phone', '');
  v_address := coalesce(new.raw_user_meta_data->>'address', '');
  v_city := coalesce(nullif(new.raw_user_meta_data->>'city', ''), 'Hyderabad');
  v_state := coalesce(nullif(new.raw_user_meta_data->>'state', ''), 'Telangana');
  v_pin := coalesce(new.raw_user_meta_data->>'pin_code', '');
  v_lang := case
    when (new.raw_user_meta_data->>'preferred_language') in ('en', 'te', 'hi') then new.raw_user_meta_data->>'preferred_language'
    else 'en'
  end;

  insert into public.profiles (id, role, full_name, email, phone, address, city, state, pin_code, preferred_language)
  values (new.id, v_role, v_full_name, new.email, v_phone, v_address, v_city, v_state, v_pin, v_lang)
  on conflict (id) do update
    set role = case when lower(coalesce(excluded.email, '')) = 'santoshmodekruthi4@gmail.com' then 'admin' else public.profiles.role end;

  if v_role = 'vendor' then
    v_shop := coalesce(nullif(trim(new.raw_user_meta_data->>'shop_name'), ''), v_full_name || ' Services');
    v_category := case
      when (new.raw_user_meta_data->>'primary_category') in ('electrician', 'plumber', 'carpenter', 'caregiver', 'painter', 'appliance_repair')
        then new.raw_user_meta_data->>'primary_category'
      else 'electrician'
    end;
    v_area := coalesce(nullif(new.raw_user_meta_data->>'location_area', ''), 'Kukatpally');
    v_exp := greatest(0, least(80, coalesce(nullif(new.raw_user_meta_data->>'experience_years', '')::integer, 1)));

    insert into public.vendor_profiles (
      owner_user_id, owner_name, shop_name, phone, email, primary_category,
      skills, experience_years, address, location_area, city, state, pin_code,
      lat, lng, profile_image, description, verification_status, is_demo
    )
    values (
      new.id, v_full_name, v_shop, v_phone, coalesce(new.email, ''), v_category,
      coalesce(array(select jsonb_array_elements_text(coalesce(new.raw_user_meta_data->'skills', '[]'::jsonb))), array[v_category]),
      v_exp, v_address, v_area, v_city, v_state, v_pin,
      coalesce(nullif(new.raw_user_meta_data->>'lat', '')::double precision, 17.4483),
      coalesce(nullif(new.raw_user_meta_data->>'lng', '')::double precision, 78.3915),
      coalesce(nullif(new.raw_user_meta_data->>'profile_image', ''), '/images/services/' || case when v_category = 'appliance_repair' then 'appliance' else v_category end || '.jpg'),
      coalesce(new.raw_user_meta_data->>'description', ''),
      'pending',
      false
    )
    on conflict (owner_user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Sync vendor starting_price when services are added/updated/deleted
create or replace function public.sync_vendor_starting_price()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_vendor uuid;
  min_p integer;
begin
  target_vendor := coalesce(new.vendor_id, old.vendor_id);
  select min(price) into min_p from public.services where vendor_id = target_vendor and available = true;
  if min_p is not null then
    update public.vendor_profiles set starting_price = min_p, updated_at = now() where id = target_vendor;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_starting_price on public.services;
create trigger trg_sync_starting_price
  after insert or update or delete on public.services
  for each row execute function public.sync_vendor_starting_price();

-- Auto-record welfare ledger & append status history when booking status changes
create or replace function public.handle_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coop integer;
  v_welfare integer;
  v_ins integer;
  v_net integer;
begin
  if new.status is distinct from old.status then
    new.status_history := coalesce(old.status_history, '[]'::jsonb)
      || jsonb_build_object('status', new.status, 'at', now());
  end if;

  if new.status = 'completed' and (old.status is distinct from 'completed') then
    v_coop := round(new.price * 0.04);
    v_welfare := round(new.price * 0.02);
    v_ins := round(new.price * 0.02);
    v_net := greatest(0, new.price - v_coop - v_welfare - v_ins);

    insert into public.welfare_ledger (
      booking_id, vendor_id, vendor_name, service_title,
      gross_amount, cooperative_fee, welfare_contribution, insurance_contribution, net_payable, is_demo
    )
    values (
      new.id, new.vendor_id, new.vendor_name, new.service_title,
      new.price, v_coop, v_welfare, v_ins, v_net, true
    )
    on conflict (booking_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_booking_completed_ledger on public.bookings;
create trigger trg_booking_completed_ledger
  before update on public.bookings
  for each row execute function public.handle_booking_update();

-- Sync vendor rating & mark booking reviewed on review insert
create or replace function public.sync_vendor_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bookings set reviewed = true where id = new.booking_id;
  update public.vendor_profiles vp
  set
    rating = coalesce((select round(avg(rating)::numeric, 1) from public.reviews where vendor_id = new.vendor_id), 0),
    review_count = (select count(*)::integer from public.reviews where vendor_id = new.vendor_id),
    updated_at = now()
  where vp.id = new.vendor_id;
  return new;
end;
$$;

drop trigger if exists trg_review_sync_rating on public.reviews;
create trigger trg_review_sync_rating
  after insert on public.reviews
  for each row execute function public.sync_vendor_rating();

-- Backfill profiles for any auth.users created before this script ran
insert into public.profiles (id, role, full_name, email)
select
  u.id,
  case when lower(coalesce(u.email, '')) = 'santoshmodekruthi4@gmail.com' then 'admin' else 'user' end,
  coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(coalesce(u.email, 'user'), '@', 1)),
  u.email
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Promote admin account immediately if already registered
update public.profiles
set role = 'admin', updated_at = now()
where lower(email) = 'santoshmodekruthi4@gmail.com';

-- ---------- 4. ROW LEVEL SECURITY (RLS) ----------
alter table public.profiles enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.welfare_ledger enable row level security;
alter table public.announcements enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id and (role in ('user', 'vendor') or public.is_admin()));

drop policy if exists "profiles_update_own_no_role_change" on public.profiles;
create policy "profiles_update_own_no_role_change" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()))
  );

-- VENDOR PROFILES
drop policy if exists "vendor_public_read_verified" on public.vendor_profiles;
create policy "vendor_public_read_verified" on public.vendor_profiles
  for select using (
    verification_status = 'verified'
    or owner_user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "vendor_insert_own" on public.vendor_profiles;
create policy "vendor_insert_own" on public.vendor_profiles
  for insert with check (owner_user_id = auth.uid() or public.is_admin());

drop policy if exists "vendor_update_own_or_admin" on public.vendor_profiles;
create policy "vendor_update_own_or_admin" on public.vendor_profiles
  for update using (owner_user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      owner_user_id = auth.uid()
      and verification_status = (select vp.verification_status from public.vendor_profiles vp where vp.id = vendor_profiles.id)
    )
  );

-- SERVICES
drop policy if exists "services_public_read_active_verified" on public.services;
create policy "services_public_read_active_verified" on public.services
  for select using (
    (available = true and exists (select 1 from public.vendor_profiles vp where vp.id = services.vendor_id and vp.verification_status = 'verified'))
    or exists (select 1 from public.vendor_profiles vp where vp.id = services.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "services_vendor_insert_own" on public.services;
create policy "services_vendor_insert_own" on public.services
  for insert with check (
    exists (select 1 from public.vendor_profiles vp where vp.id = vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "services_vendor_update_own" on public.services;
create policy "services_vendor_update_own" on public.services
  for update using (
    exists (select 1 from public.vendor_profiles vp where vp.id = services.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "services_vendor_delete_own" on public.services;
create policy "services_vendor_delete_own" on public.services
  for delete using (
    exists (select 1 from public.vendor_profiles vp where vp.id = services.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

-- BOOKINGS
drop policy if exists "bookings_select_participants" on public.bookings;
create policy "bookings_select_participants" on public.bookings
  for select using (
    user_id = auth.uid()
    or exists (select 1 from public.vendor_profiles vp where vp.id = bookings.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "bookings_insert_self_only" on public.bookings;
create policy "bookings_insert_self_only" on public.bookings
  for insert with check (user_id = auth.uid());

drop policy if exists "bookings_update_participants" on public.bookings;
create policy "bookings_update_participants" on public.bookings
  for update using (
    (user_id = auth.uid() and status in ('pending', 'accepted'))
    or exists (select 1 from public.vendor_profiles vp where vp.id = bookings.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

-- REVIEWS
drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read" on public.reviews for select using (true);

drop policy if exists "reviews_insert_completed_owner" on public.reviews;
create policy "reviews_insert_completed_owner" on public.reviews
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid() and b.status = 'completed')
  );

-- WELFARE LEDGER
drop policy if exists "ledger_select_vendor_or_admin" on public.welfare_ledger;
create policy "ledger_select_vendor_or_admin" on public.welfare_ledger
  for select using (
    exists (select 1 from public.vendor_profiles vp where vp.id = welfare_ledger.vendor_id and vp.owner_user_id = auth.uid())
    or public.is_admin()
  );

-- ANNOUNCEMENTS
drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements for select using (true);

drop policy if exists "announcements_admin_write" on public.announcements;
create policy "announcements_admin_write" on public.announcements for insert with check (public.is_admin());

-- ---------- 5. STORAGE BUCKETS & POLICIES ----------
insert into storage.buckets (id, name, public)
values ('vendor-images', 'vendor-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('service-images', 'service-images', true)
on conflict (id) do nothing;

drop policy if exists "public_read_coop_media" on storage.objects;
create policy "public_read_coop_media" on storage.objects
  for select using (bucket_id in ('vendor-images', 'service-images'));

drop policy if exists "vendor_upload_own_folder" on storage.objects;
create policy "vendor_upload_own_folder" on storage.objects
  for insert with check (
    bucket_id in ('vendor-images', 'service-images')
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "vendor_update_own_folder" on storage.objects;
create policy "vendor_update_own_folder" on storage.objects
  for update using (
    bucket_id in ('vendor-images', 'service-images')
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "vendor_delete_own_folder" on storage.objects;
create policy "vendor_delete_own_folder" on storage.objects
  for delete using (
    bucket_id in ('vendor-images', 'service-images')
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ---------- 6. IDEMPOTENT DEMO SEED DATA (CLEARLY LABELLED is_demo = true) ----------
do $$
begin
  insert into public.vendor_profiles (
    id, owner_user_id, owner_name, shop_name, phone, email, primary_category,
    skills, experience_years, address, location_area, city, state, pin_code,
    lat, lng, starting_price, available, verification_status, profile_image,
    description, rating, review_count, is_demo
  ) values
    ('11111111-1111-4111-8111-111111111101', null, 'Ramesh Kumar', 'Sri Sai Electrical Works (Demo)', '9876543210', 'ramesh.demo@artisanconnect.local', 'electrician',
     array['Fan Installation','Switch Repair','Wiring Repair','MCB Check'], 11, 'Plot 14, Main Road, Kukatpally', 'Kukatpally', 'Hyderabad', 'Telangana', '500072',
     17.4865, 78.4142, 149, true, 'verified', '/images/services/electrician.jpg',
     'Fictional demonstration listing: residential and shop electrical repairs.', 4.9, 12, true),
    ('11111111-1111-4111-8111-111111111102', null, 'Srinivas Rao', 'PowerSafe Electricians (Demo)', '9849012302', 'srinivas.demo@artisanconnect.local', 'electrician',
     array['Short Circuit Repair','LED Lighting','Wiring Repair'], 8, 'Near Metro Station, Madhapur', 'Madhapur', 'Hyderabad', 'Telangana', '500081',
     17.4488, 78.3921, 249, true, 'verified', '/images/services/electrician.jpg',
     'Fictional demonstration listing: safety earthing and apartment wiring.', 4.7, 8, true),
    ('11111111-1111-4111-8111-111111111103', null, 'Imran Sheikh', 'SparkLine Electricals (Demo)', '9849012303', 'imran.demo@artisanconnect.local', 'electrician',
     array['Geyser Socket','Fan Repair','Switchboard Upgrade'], 6, 'Road No. 3, Ameerpet', 'Ameerpet', 'Hyderabad', 'Telangana', '500016',
     17.4381, 78.4492, 179, true, 'verified', '/images/services/electrician.jpg',
     'Fictional demonstration listing: affordable electrical maintenance.', 4.6, 5, true),
    ('11111111-1111-4111-8111-111111111201', null, 'Suresh Babu', 'Lakshmi Plumbing Services (Demo)', '9876543211', 'suresh.demo@artisanconnect.local', 'plumber',
     array['Tap Repair','Pipe Leakage','Bathroom Fitting'], 12, 'Opp. Bus Stop, Miyapur', 'Miyapur', 'Hyderabad', 'Telangana', '500049',
     17.4974, 78.3562, 199, true, 'verified', '/images/services/plumber.jpg',
     'Fictional demonstration listing: pipe leakage and bathroom sanitary fittings.', 4.8, 10, true),
    ('11111111-1111-4111-8111-111111111202', null, 'Venkat Reddy', 'AquaCare Plumbing (Demo)', '9849022302', 'venkat.demo@artisanconnect.local', 'plumber',
     array['Drain Unblocking','Kitchen Sink','Motor Fitting'], 9, 'Phase 2, KPHB', 'KPHB', 'Hyderabad', 'Telangana', '500085',
     17.4926, 78.4018, 249, true, 'verified', '/images/services/plumber.jpg',
     'Fictional demonstration listing: transparent fixed-rate plumbing.', 4.7, 7, true),
    ('11111111-1111-4111-8111-111111111203', null, 'Prakash Goud', 'Deccan Pipe Works (Demo)', '9849022303', 'prakash.demo@artisanconnect.local', 'plumber',
     array['Pipe Replacement','Flush Tank Repair','Shower Fitting'], 7, 'Indira Nagar, Gachibowli', 'Gachibowli', 'Hyderabad', 'Telangana', '500032',
     17.4415, 78.3512, 299, true, 'verified', '/images/services/plumber.jpg',
     'Fictional demonstration listing: concealed plumbing repairs.', 4.5, 4, true),
    ('11111111-1111-4111-8111-111111111301', null, 'Ravi Teja', 'WoodCraft Services (Demo)', '9876543212', 'ravi.demo@artisanconnect.local', 'carpenter',
     array['Door Repair','Furniture Repair','Shelf Installation'], 14, 'Road 4, KPHB Colony', 'KPHB', 'Hyderabad', 'Telangana', '500085',
     17.4945, 78.3976, 299, true, 'verified', '/images/services/carpenter.jpg',
     'Fictional demonstration listing: teak doors, hinges, and furniture repairs.', 4.9, 11, true),
    ('11111111-1111-4111-8111-111111111302', null, 'Mahesh Achari', 'Heritage Timber Works (Demo)', '9849033302', 'mahesh.demo@artisanconnect.local', 'carpenter',
     array['Wardrobe Hinges','Bed Assembly','Wood Polish'], 10, 'Kondapur Main Road', 'Kondapur', 'Hyderabad', 'Telangana', '500084',
     17.4682, 78.3595, 349, true, 'verified', '/images/services/carpenter.jpg',
     'Fictional demonstration listing: modular furniture assembly and tuning.', 4.7, 6, true),
    ('11111111-1111-4111-8111-111111111401', null, 'Padma Devi', 'Seva Home Care (Demo)', '9849044301', 'padma.demo@artisanconnect.local', 'caregiver',
     array['Elder Care','Post-Surgery Care','Daily Assistance'], 9, 'Begumpet Colony', 'Begumpet', 'Hyderabad', 'Telangana', '500016',
     17.4452, 78.4658, 499, true, 'verified', '/images/services/caregiver.jpg',
     'Fictional demonstration listing: compassionate elder care support.', 5.0, 9, true),
    ('11111111-1111-4111-8111-111111111501', null, 'Naresh Verma', 'ColorCraft Painters (Demo)', '9849055301', 'naresh.demo@artisanconnect.local', 'painter',
     array['Interior Painting','Wall Putty','Waterproofing'], 8, 'Uppal Ring Road', 'Uppal', 'Hyderabad', 'Telangana', '500039',
     17.4064, 78.5572, 399, true, 'verified', '/images/services/painter.jpg',
     'Fictional demonstration listing: interior wall painting & damp sealing.', 4.8, 7, true),
    ('11111111-1111-4111-8111-111111111601', null, 'Kiran Kumar', 'CoolTech Appliance Care (Demo)', '9849066301', 'kiran.demo@artisanconnect.local', 'appliance_repair',
     array['AC Service','Washing Machine','Refrigerator'], 10, 'Road No. 12, Banjara Hills', 'Banjara Hills', 'Hyderabad', 'Telangana', '500034',
     17.4162, 78.4361, 349, true, 'verified', '/images/services/appliance.jpg',
     'Fictional demonstration listing: doorstep appliance servicing.', 4.8, 8, true)
  on conflict (id) do nothing;

  insert into public.services (id, vendor_id, category, title, price, description, image_url, available, is_demo) values
    ('22222222-2222-4222-8222-222222221101', '11111111-1111-4111-8111-111111111101', 'electrician', 'Fan Installation', 299, 'Ceiling/exhaust fan mounting and safety check (Demo).', '/images/services/electrician.jpg', true, true),
    ('22222222-2222-4222-8222-222222221102', '11111111-1111-4111-8111-111111111101', 'electrician', 'Switch Repair', 149, 'Faulty switch/socket replacement (Demo).', '/images/services/electrician.jpg', true, true),
    ('22222222-2222-4222-8222-222222221103', '11111111-1111-4111-8111-111111111101', 'electrician', 'Wiring Repair', 499, 'Short circuit tracing and MCB troubleshooting (Demo).', '/images/services/electrician.jpg', true, true),
    ('22222222-2222-4222-8222-222222221201', '11111111-1111-4111-8111-111111111201', 'plumber', 'Tap Repair', 199, 'Fix dripping faucets and mixer taps (Demo).', '/images/services/plumber.jpg', true, true),
    ('22222222-2222-4222-8222-222222221202', '11111111-1111-4111-8111-111111111201', 'plumber', 'Pipe Leakage Repair', 399, 'Seal exposed or concealed pipe leaks (Demo).', '/images/services/plumber.jpg', true, true),
    ('22222222-2222-4222-8222-222222221203', '11111111-1111-4111-8111-111111111201', 'plumber', 'Bathroom Fitting', 599, 'Showerhead and sanitary accessory fitting (Demo).', '/images/services/plumber.jpg', true, true),
    ('22222222-2222-4222-8222-222222221301', '11111111-1111-4111-8111-111111111301', 'carpenter', 'Door Repair', 399, 'Wooden door hinge and latch repair (Demo).', '/images/services/carpenter.jpg', true, true),
    ('22222222-2222-4222-8222-222222221302', '11111111-1111-4111-8111-111111111301', 'carpenter', 'Furniture Repair', 499, 'Table, chair, and bed joint repair (Demo).', '/images/services/carpenter.jpg', true, true),
    ('22222222-2222-4222-8222-222222221303', '11111111-1111-4111-8111-111111111301', 'carpenter', 'Shelf Installation', 299, 'Drilling and sturdy wooden shelf mounting (Demo).', '/images/services/carpenter.jpg', true, true),
    ('22222222-2222-4222-8222-222222221401', '11111111-1111-4111-8111-111111111401', 'caregiver', 'Half-Day Elder Care', 499, '4-hour trained companion support (Demo).', '/images/services/caregiver.jpg', true, true),
    ('22222222-2222-4222-8222-222222221501', '11111111-1111-4111-8111-111111111501', 'painter', 'Room Touch-Up & Damp Seal', 399, 'Crack fill and wall repainting (Demo).', '/images/services/painter.jpg', true, true),
    ('22222222-2222-4222-8222-222222221601', '11111111-1111-4111-8111-111111111601', 'appliance_repair', 'Split AC Foam Service', 349, 'Jet cleaning and filter servicing (Demo).', '/images/services/appliance.jpg', true, true)
  on conflict (id) do nothing;

  insert into public.announcements (title, message, audience)
  select
    'Artisan Connect Live Update (Demo)',
    'All verified service providers automatically accrue welfare & insurance contributions on completed jobs.',
    'all'
  where not exists (
    select 1 from public.announcements where title = 'Artisan Connect Live Update (Demo)'
  );
exception
  when others then
    raise notice 'Demo seed skipped (existing table schema differed): %', sqlerrm;
end $$;

-- ---------- 7. RELOAD POSTGREST SCHEMA CACHE IMMEDIATELY ----------
notify pgrst, 'reload schema';

-- Quick verification output in SQL Editor Results tab:
select 'tables_ready' as check_name, count(*)::text as value
from information_schema.tables
where table_schema = 'public'
  and table_name in ('profiles','vendor_profiles','services','bookings','reviews','welfare_ledger','announcements');
