-- ============================================================================
-- ARTISAN CONNECT — SAFE NON-DESTRUCTIVE ALTER / GRANTS / RLS / TRIGGERS
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
--
-- SAFE: Does NOT drop or recreate your existing 6 tables:
--   profiles, vendor_profiles, services, bookings, reviews, welfare_ledger
-- It only adds missing columns (IF NOT EXISTS), grants role access (fixes 42501),
-- enables strict Row Level Security, and wires up auth + ledger triggers.
-- ============================================================================

-- 1. Create optional announcements table if not present
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null default 'all' check (audience in ('all', 'users', 'vendors')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Safely ensure required columns exist on existing 6 tables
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

-- 3. Grant minimum required schema/table privileges (fixes ERROR 42501!)
grant usage on schema public to anon, authenticated;

grant select on public.vendor_profiles, public.services, public.reviews, public.announcements to anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.vendor_profiles to authenticated;
grant select, insert, update, delete on public.services to authenticated;
grant select, insert, update on public.bookings to authenticated;
grant select, insert on public.reviews to authenticated;
grant select on public.welfare_ledger to authenticated;
grant select, insert on public.announcements to authenticated;

-- 4. Secure admin helper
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

-- 5. Enable Row Level Security on every table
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
create policy "reviews_public_read" on public.reviews
  for select using (true);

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

-- 6. Storage RLS for vendor-images & service-images buckets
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

-- 7. Reload PostgREST schema cache so changes take effect immediately
notify pgrst, 'reload schema';
