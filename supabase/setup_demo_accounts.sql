-- ============================================================================
-- ARTISAN CONNECT — DEMO ACCOUNTS + FULL MOCK MARKETPLACE IN SUPABASE
--
-- Creates directly inside YOUR Supabase database (no emails sent to anyone):
--   Demo User:   user@gmail.com   / 123456   (Ananya Rao, Kukatpally)
--   Demo Vendor: vendor@gmail.com / 123456   (Ramesh Kumar — Sri Sai Electrical Works)
--
-- Also seeds:
--   - 11 verified demo vendors (with natural Indian service images)
--   - 12 demo services linked to those vendors
--   - 2 demo bookings (1 completed, 1 pending) linked to user@gmail.com & vendor@gmail.com
--   - 2 demo reviews + 1 demo welfare ledger entry + 1 announcement
--
-- Run ONCE in: Supabase Dashboard -> SQL Editor -> New Query -> Paste -> RUN
-- Safe to re-run (idempotent).
-- ============================================================================

create extension if not exists "pgcrypto";

-- Allow demo vendor listings without a linked auth account
alter table public.vendor_profiles alter column owner_user_id drop not null;

-- Helper: create or update confirmed demo auth accounts cleanly
do $$
declare
  v_user_id   uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001';
  v_vendor_uid uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0001';
  v_existing_u uuid;
  v_existing_v uuid;
begin
  -- ===== 1. DEMO USER: user@gmail.com / 123456 =====
  select id into v_existing_u from auth.users where lower(email) = 'user@gmail.com' limit 1;
  if v_existing_u is not null then
    v_user_id := v_existing_u;
    update auth.users
    set encrypted_password = crypt('123456', gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change = coalesce(email_change, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        updated_at = now()
    where id = v_user_id;
  else
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
      'user@gmail.com', crypt('123456', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"user","full_name":"Ananya Rao","phone":"9848011223","address":"Flat 302, Green Park Residency, Kukatpally","city":"Hyderabad","preferred_language":"en"}'::jsonb,
      now(), now(), '', '', '', ''
    );
  end if;

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  )
  select
    gen_random_uuid(), v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', 'user@gmail.com', 'email_verified', true, 'phone_verified', false),
    'email', v_user_id::text, now(), now(), now()
  where not exists (
    select 1 from auth.identities where user_id = v_user_id and provider = 'email'
  );

  insert into public.profiles (id, role, full_name, email, phone, address, city, state, pin_code, preferred_language)
  values (v_user_id, 'user', 'Ananya Rao', 'user@gmail.com', '9848011223', 'Flat 302, Green Park Residency, Kukatpally', 'Hyderabad', 'Telangana', '500072', 'en')
  on conflict (id) do update set
    role = 'user',
    full_name = excluded.full_name,
    phone = excluded.phone,
    address = excluded.address,
    city = excluded.city,
    updated_at = now();

  -- ===== 2. DEMO VENDOR: vendor@gmail.com / 123456 =====
  select id into v_existing_v from auth.users where lower(email) = 'vendor@gmail.com' limit 1;
  if v_existing_v is not null then
    v_vendor_uid := v_existing_v;
    update auth.users
    set encrypted_password = crypt('123456', gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change = coalesce(email_change, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        updated_at = now()
    where id = v_vendor_uid;
  else
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_vendor_uid, 'authenticated', 'authenticated',
      'vendor@gmail.com', crypt('123456', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"vendor","full_name":"Ramesh Kumar","shop_name":"Sri Sai Electrical Works","phone":"9876543210","primary_category":"electrician","location_area":"Kukatpally","city":"Hyderabad"}'::jsonb,
      now(), now(), '', '', '', ''
    );
  end if;

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  )
  select
    gen_random_uuid(), v_vendor_uid,
    jsonb_build_object('sub', v_vendor_uid::text, 'email', 'vendor@gmail.com', 'email_verified', true, 'phone_verified', false),
    'email', v_vendor_uid::text, now(), now(), now()
  where not exists (
    select 1 from auth.identities where user_id = v_vendor_uid and provider = 'email'
  );

  insert into public.profiles (id, role, full_name, email, phone, address, city, state, pin_code, preferred_language)
  values (v_vendor_uid, 'vendor', 'Ramesh Kumar', 'vendor@gmail.com', '9876543210', 'Plot 14, Main Road, Kukatpally', 'Hyderabad', 'Telangana', '500072', 'te')
  on conflict (id) do update set
    role = 'vendor',
    full_name = excluded.full_name,
    phone = excluded.phone,
    address = excluded.address,
    city = excluded.city,
    updated_at = now();

  -- ===== 3. DEMO VENDOR PROFILES (11 verified shops with attractive natural photos) =====
  insert into public.vendor_profiles (
    id, owner_user_id, owner_name, shop_name, phone, email, primary_category,
    skills, experience_years, address, location_area, city, state, pin_code,
    lat, lng, starting_price, available, verification_status, profile_image,
    description, rating, review_count, is_demo
  ) values
    ('11111111-1111-4111-8111-111111111101', v_vendor_uid, 'Ramesh Kumar', 'Sri Sai Electrical Works (Demo)', '9876543210', 'vendor@gmail.com', 'electrician',
     array['Fan Installation','Switch Repair','Wiring Repair','MCB Check'], 11, 'Plot 14, Main Road, Kukatpally', 'Kukatpally', 'Hyderabad', 'Telangana', '500072',
     17.4865, 78.4142, 149, true, 'verified', '/images/services/electrician.jpg',
     'Certified residential and shop electrical repairs, wiring safety, and inverter setup (Demo Listing).', 4.9, 1, true),
    ('11111111-1111-4111-8111-111111111102', null, 'Srinivas Rao', 'PowerSafe Electricians (Demo)', '9849012302', 'srinivas.demo@artisanconnect.local', 'electrician',
     array['Short Circuit Repair','LED Lighting','Wiring Repair'], 8, 'Near Metro Station, Madhapur', 'Madhapur', 'Hyderabad', 'Telangana', '500081',
     17.4488, 78.3921, 249, true, 'verified', '/images/services/electrician.jpg',
     'Fast electrical troubleshooting and safety earthing for apartments and offices (Demo Listing).', 4.7, 0, true),
    ('11111111-1111-4111-8111-111111111103', null, 'Imran Sheikh', 'SparkLine Electricals (Demo)', '9849012303', 'imran.demo@artisanconnect.local', 'electrician',
     array['Geyser Socket','Fan Repair','Switchboard Upgrade'], 6, 'Road No. 3, Ameerpet', 'Ameerpet', 'Hyderabad', 'Telangana', '500016',
     17.4381, 78.4492, 179, true, 'verified', '/images/services/electrician.jpg',
     'Affordable switchboard upgrades and fan servicing (Demo Listing).', 4.6, 0, true),
    ('11111111-1111-4111-8111-111111111201', null, 'Suresh Babu', 'Lakshmi Plumbing Services (Demo)', '9876543211', 'suresh.demo@artisanconnect.local', 'plumber',
     array['Tap Repair','Pipe Leakage','Bathroom Fitting'], 12, 'Opp. Bus Stop, Miyapur', 'Miyapur', 'Hyderabad', 'Telangana', '500049',
     17.4974, 78.3562, 199, true, 'verified', '/images/services/plumber.jpg',
     'Reliable pipe leakage repair and bathroom sanitary fittings (Demo Listing).', 4.8, 0, true),
    ('11111111-1111-4111-8111-111111111202', null, 'Venkat Reddy', 'AquaCare Plumbing (Demo)', '9849022302', 'venkat.demo@artisanconnect.local', 'plumber',
     array['Drain Unblocking','Kitchen Sink','Motor Fitting'], 9, 'Phase 2, KPHB', 'KPHB', 'Hyderabad', 'Telangana', '500085',
     17.4926, 78.4018, 249, true, 'verified', '/images/services/plumber.jpg',
     'Transparent fixed-rate plumbing for homes and hostels (Demo Listing).', 4.7, 0, true),
    ('11111111-1111-4111-8111-111111111203', null, 'Prakash Goud', 'Deccan Pipe Works (Demo)', '9849022303', 'prakash.demo@artisanconnect.local', 'plumber',
     array['Pipe Replacement','Flush Tank Repair','Shower Fitting'], 7, 'Indira Nagar, Gachibowli', 'Gachibowli', 'Hyderabad', 'Telangana', '500032',
     17.4415, 78.3512, 299, true, 'verified', '/images/services/plumber.jpg',
     'Emergency leakage dispatch and concealed plumbing repairs (Demo Listing).', 4.5, 0, true),
    ('11111111-1111-4111-8111-111111111301', null, 'Ravi Teja', 'WoodCraft Services (Demo)', '9876543212', 'ravi.demo@artisanconnect.local', 'carpenter',
     array['Door Repair','Furniture Repair','Shelf Installation'], 14, 'Road 4, KPHB Colony', 'KPHB', 'Hyderabad', 'Telangana', '500085',
     17.4945, 78.3976, 299, true, 'verified', '/images/services/carpenter.jpg',
     'Skilled teak doors, modular hinges, and furniture repairs (Demo Listing).', 4.9, 0, true),
    ('11111111-1111-4111-8111-111111111302', null, 'Mahesh Achari', 'Heritage Timber Works (Demo)', '9849033302', 'mahesh.demo@artisanconnect.local', 'carpenter',
     array['Wardrobe Hinges','Bed Assembly','Wood Polish'], 10, 'Kondapur Main Road', 'Kondapur', 'Hyderabad', 'Telangana', '500084',
     17.4682, 78.3595, 349, true, 'verified', '/images/services/carpenter.jpg',
     'Home furniture repair and modular wardrobe tuning (Demo Listing).', 4.7, 0, true),
    ('11111111-1111-4111-8111-111111111401', null, 'Padma Devi', 'Seva Home Care (Demo)', '9849044301', 'padma.demo@artisanconnect.local', 'caregiver',
     array['Elder Care','Post-Surgery Care','Daily Assistance'], 9, 'Begumpet Colony', 'Begumpet', 'Hyderabad', 'Telangana', '500016',
     17.4452, 78.4658, 499, true, 'verified', '/images/services/caregiver.jpg',
     'Compassionate trained caregivers for seniors and patients (Demo Listing).', 5.0, 0, true),
    ('11111111-1111-4111-8111-111111111501', null, 'Naresh Verma', 'ColorCraft Painters (Demo)', '9849055301', 'naresh.demo@artisanconnect.local', 'painter',
     array['Interior Painting','Wall Putty','Waterproofing'], 8, 'Uppal Ring Road', 'Uppal', 'Hyderabad', 'Telangana', '500039',
     17.4064, 78.5572, 399, true, 'verified', '/images/services/painter.jpg',
     'Clean low-VOC interior painting and damp-wall waterproofing (Demo Listing).', 4.8, 0, true),
    ('11111111-1111-4111-8111-111111111601', null, 'Kiran Kumar', 'CoolTech Appliance Care (Demo)', '9849066301', 'kiran.demo@artisanconnect.local', 'appliance_repair',
     array['AC Service','Washing Machine','Refrigerator'], 10, 'Road No. 12, Banjara Hills', 'Banjara Hills', 'Hyderabad', 'Telangana', '500034',
     17.4162, 78.4361, 349, true, 'verified', '/images/services/appliance.jpg',
     'Certified doorstep appliance diagnostics and servicing (Demo Listing).', 4.8, 0, true)
  on conflict (id) do update set
    owner_user_id = case when excluded.id = '11111111-1111-4111-8111-111111111101' then v_vendor_uid else public.vendor_profiles.owner_user_id end,
    profile_image = excluded.profile_image,
    verification_status = 'verified',
    available = true,
    updated_at = now();

  -- ===== 4. DEMO SERVICES (12 listings) =====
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

  -- ===== 5. DEMO BOOKINGS (linked to user@gmail.com & vendor@gmail.com) =====
  insert into public.bookings (
    id, user_id, vendor_id, service_id, user_name, user_phone, vendor_name, shop_name,
    service_title, category, price, address, preferred_date, preferred_time,
    instructions, is_emergency, status, reviewed, status_history
  ) values
    ('33333333-3333-4333-8333-333333330001', v_user_id, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222221103',
     'Ananya Rao', '9848011223', 'Ramesh Kumar', 'Sri Sai Electrical Works (Demo)',
     'Wiring Repair', 'electrician', 500, 'Flat 302, Green Park Residency, Kukatpally',
     current_date - 2, '10:00', 'Living room socket tripping occasionally.', false, 'completed', true,
     jsonb_build_array(jsonb_build_object('status','pending','at',now() - interval '2 days'), jsonb_build_object('status','completed','at',now() - interval '1 day'))),
    ('33333333-3333-4333-8333-333333330002', v_user_id, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222221101',
     'Ananya Rao', '9848011223', 'Ramesh Kumar', 'Sri Sai Electrical Works (Demo)',
     'Fan Installation', 'electrician', 299, 'Flat 302, Green Park Residency, Kukatpally',
     current_date + 1, '11:30', 'Install new ceiling fan in bedroom.', false, 'pending', false,
     jsonb_build_array(jsonb_build_object('status','pending','at',now())))
  on conflict (id) do nothing;

  -- ===== 6. DEMO REVIEW & WELFARE LEDGER ENTRY =====
  insert into public.reviews (id, booking_id, vendor_id, user_id, user_name, rating, comment)
  values (
    '44444444-4444-4444-8444-444444440001',
    '33333333-3333-4333-8333-333333330001',
    '11111111-1111-4111-8111-111111111101',
    v_user_id, 'Ananya Rao', 5,
    'On-time arrival, transparent pricing, and clean electrical safety work!'
  )
  on conflict (id) do nothing;

  insert into public.welfare_ledger (
    id, booking_id, vendor_id, vendor_name, service_title,
    gross_amount, cooperative_fee, welfare_contribution, insurance_contribution, net_payable, is_demo
  ) values (
    '55555555-5555-4555-8555-555555550001',
    '33333333-3333-4333-8333-333333330001',
    '11111111-1111-4111-8111-111111111101',
    'Ramesh Kumar', 'Wiring Repair',
    500, 20, 10, 10, 460, true
  )
  on conflict (booking_id) do nothing;

  insert into public.announcements (title, message, audience)
  select
    'Artisan Connect Live Update (Demo)',
    'All verified service providers automatically accrue welfare & insurance contributions on completed jobs.',
    'all'
  where not exists (
    select 1 from public.announcements where title = 'Artisan Connect Live Update (Demo)'
  );
end $$;

-- Reload PostgREST cache & verify row counts!
notify pgrst, 'reload schema';

select 'profiles' as table_name, count(*) as rows from public.profiles
union all select 'vendor_profiles', count(*) from public.vendor_profiles
union all select 'services', count(*) from public.services
union all select 'bookings', count(*) from public.bookings
union all select 'reviews', count(*) from public.reviews
union all select 'welfare_ledger', count(*) from public.welfare_ledger
union all select 'announcements', count(*) from public.announcements;
