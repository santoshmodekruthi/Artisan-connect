-- ============================================================================
-- COOPERATIVE CONNECT (CH-08) — SUPABASE SCHEMA, TRIGGERS, RLS & STORAGE
-- Execute this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------- ENUM / CHECK HELPER TYPES ----------
-- Using CHECK constraints keeps migrations easy to evolve in Supabase SQL Editor.

-- ---------- 1. PROFILES TABLE (linked 1:1 to auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'vendor', 'admin')),
  full_name text not null check (char_length(trim(full_name)) >= 1),
  email text not null unique,
  phone text not null default '',
  address text not null default '',
  city text not null default 'Hyderabad',
  state text not null default 'Telangana',
  pin_code text not null default '',
  preferred_language text not null default 'en' check (preferred_language in ('en', 'te', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 2. VENDOR PROFILES TABLE ----------
create table if not exists public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid unique references public.profiles(id) on delete cascade,
  owner_name text not null,
  shop_name text not null,
  phone text not null,
  alt_phone text,
  email text not null,
  primary_category text not null check (primary_category in ('electrician', 'plumber', 'carpenter', 'caregiver', 'painter', 'appliance_repair')),
  skills text[] not null default '{}',
  experience_years integer not null default 0 check (experience_years >= 0 and experience_years <= 80),
  address text not null default '',
  location_area text not null default 'Kukatpally',
  city text not null default 'Hyderabad',
  state text not null default 'Telangana',
  pin_code text not null default '',
  lat double precision not null default 17.4483,
  lng double precision not null default 78.3915,
  working_hours text not null default '8:00 AM - 8:00 PM',
  starting_price integer not null default 199 check (starting_price >= 0),
  available boolean not null default true,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  profile_image text not null default '/images/services/electrician.jpg',
  shop_images text[] not null default '{}',
  description text not null default '',
  rating numeric(2,1) not null default 0.0 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0 check (review_count >= 0),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 3. SERVICES TABLE ----------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  category text not null check (category in ('electrician', 'plumber', 'carpenter', 'caregiver', 'painter', 'appliance_repair')),
  title text not null check (char_length(trim(title)) >= 2),
  price integer not null check (price > 0 and price <= 500000),
  description text not null default '',
  image_url text,
  available boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 4. BOOKINGS TABLE ----------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default ('BK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  user_name text not null,
  user_phone text not null,
  vendor_name text not null,
  shop_name text not null,
  service_title text not null,
  category text not null check (category in ('electrician', 'plumber', 'carpenter', 'caregiver', 'painter', 'appliance_repair')),
  price integer not null check (price >= 0),
  address text not null,
  preferred_date date not null default current_date,
  preferred_time text not null default '10:00',
  instructions text not null default '',
  is_emergency boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'worker_assigned', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'rejected')),
  reviewed boolean not null default false,
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 5. REVIEWS TABLE ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null check (char_length(trim(comment)) >= 2),
  created_at timestamptz not null default now()
);

-- ---------- 6. WELFARE LEDGER TABLE ----------
create table if not exists public.welfare_ledger (
  id uuid primary key default gen_random_uuid(),
  txn_code text not null unique default ('TXN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  vendor_name text not null,
  service_title text not null,
  gross_amount integer not null check (gross_amount >= 0),
  cooperative_fee integer not null check (cooperative_fee >= 0),
  welfare_contribution integer not null check (welfare_contribution >= 0),
  insurance_contribution integer not null check (insurance_contribution >= 0),
  net_payable integer not null check (net_payable >= 0),
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- 7. ANNOUNCEMENTS TABLE ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null default 'all' check (audience in ('all', 'users', 'vendors')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- USEFUL INDEXES ----------
create index if not exists idx_vendor_category on public.vendor_profiles(primary_category);
create index if not exists idx_vendor_area on public.vendor_profiles(location_area);
create index if not exists idx_vendor_status on public.vendor_profiles(verification_status, available);
create index if not exists idx_services_vendor on public.services(vendor_id);
create index if not exists idx_services_category on public.services(category, available);
create index if not exists idx_bookings_user on public.bookings(user_id, created_at desc);
create index if not exists idx_bookings_vendor on public.bookings(vendor_id, created_at desc);
create index if not exists idx_reviews_vendor on public.reviews(vendor_id, created_at desc);
create index if not exists idx_ledger_vendor on public.welfare_ledger(vendor_id, created_at desc);

-- ---------- HELPER FUNCTIONS ----------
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

-- Apply updated_at triggers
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

-- ---------- AUTOMATIC PROFILE + VENDOR CREATION TRIGGER ON AUTH SIGNUP ----------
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
    when coalesce(new.raw_user_meta_data->>'role', 'user') = 'vendor' then 'vendor'
    else 'user' -- Never allow client signup metadata to self-assign 'admin'!
  end;
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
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
  on conflict (id) do nothing;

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
      new.id, v_full_name, v_shop, v_phone, new.email, v_category,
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

-- ---------- SYNC VENDOR STARTING PRICE ON SERVICE CHANGES ----------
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

-- ---------- AUTO-RECORD WELFARE LEDGER WHEN BOOKING COMPLETED ----------
create or replace function public.record_welfare_on_complete()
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
  after update on public.bookings
  for each row execute function public.record_welfare_on_complete();

-- ---------- AUTO-UPDATE VENDOR RATING ON REVIEW INSERT ----------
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

-- ---------- ROW LEVEL SECURITY (RLS) ----------
alter table public.profiles enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.welfare_ledger enable row level security;
alter table public.announcements enable row level security;

-- PROFILES POLICIES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own_no_role_change" on public.profiles;
create policy "profiles_update_own_no_role_change" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()))
  );

-- VENDOR PROFILES POLICIES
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

-- SERVICES POLICIES
drop policy if exists "services_public_read_active_verified" on public.services;
create policy "services_public_read_active_verified" on public.services
  for select using (
    (
      available = true
      and exists (
        select 1 from public.vendor_profiles vp
        where vp.id = services.vendor_id and vp.verification_status = 'verified'
      )
    )
    or exists (
      select 1 from public.vendor_profiles vp
      where vp.id = services.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "services_vendor_insert_own" on public.services;
create policy "services_vendor_insert_own" on public.services
  for insert with check (
    exists (
      select 1 from public.vendor_profiles vp
      where vp.id = vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "services_vendor_update_own" on public.services;
create policy "services_vendor_update_own" on public.services
  for update using (
    exists (
      select 1 from public.vendor_profiles vp
      where vp.id = services.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "services_vendor_delete_own" on public.services;
create policy "services_vendor_delete_own" on public.services
  for delete using (
    exists (
      select 1 from public.vendor_profiles vp
      where vp.id = services.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

-- BOOKINGS POLICIES
drop policy if exists "bookings_select_participants" on public.bookings;
create policy "bookings_select_participants" on public.bookings
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.vendor_profiles vp
      where vp.id = bookings.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "bookings_insert_self_only" on public.bookings;
create policy "bookings_insert_self_only" on public.bookings
  for insert with check (user_id = auth.uid());

drop policy if exists "bookings_update_participants" on public.bookings;
create policy "bookings_update_participants" on public.bookings
  for update using (
    (user_id = auth.uid() and status in ('pending', 'accepted'))
    or exists (
      select 1 from public.vendor_profiles vp
      where vp.id = bookings.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

-- REVIEWS POLICIES
drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read" on public.reviews
  for select using (true);

drop policy if exists "reviews_insert_completed_owner" on public.reviews;
create policy "reviews_insert_completed_owner" on public.reviews
  for insert with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid() and b.status = 'completed'
    )
  );

-- WELFARE LEDGER POLICIES
drop policy if exists "ledger_select_vendor_or_admin" on public.welfare_ledger;
create policy "ledger_select_vendor_or_admin" on public.welfare_ledger
  for select using (
    exists (
      select 1 from public.vendor_profiles vp
      where vp.id = welfare_ledger.vendor_id and vp.owner_user_id = auth.uid()
    )
    or public.is_admin()
  );

-- ANNOUNCEMENTS POLICIES
drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements
  for select using (true);

drop policy if exists "announcements_admin_write" on public.announcements;
create policy "announcements_admin_write" on public.announcements
  for insert with check (public.is_admin());

-- ---------- SUPABASE STORAGE BUCKETS & POLICIES ----------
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
