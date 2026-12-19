-- ============================================================================
-- COOPERATIVE CONNECT (CH-08) — IDEMPOTENT DEMO SEED DATA
-- Run AFTER 001_cooperative_connect_schema.sql in Supabase SQL Editor.
-- All records are clearly marked is_demo = true (fictional demonstration data).
-- Safe to re-run multiple times — uses deterministic UUIDs and ON CONFLICT DO NOTHING.
-- ============================================================================

insert into public.vendor_profiles (
  id, owner_user_id, owner_name, shop_name, phone, email, primary_category,
  skills, experience_years, address, location_area, city, state, pin_code,
  lat, lng, starting_price, available, verification_status, profile_image,
  description, rating, review_count, is_demo
) values
  -- 3 DEMO ELECTRICIANS
  ('11111111-1111-4111-8111-111111111101', null, 'Ramesh Kumar', 'Sri Sai Electrical Works (Demo)', '9876543210', 'ramesh.demo@coopconnect.local', 'electrician',
   array['Fan Installation','Switch Repair','Wiring Repair','MCB Check'], 11, 'Plot 14, Main Road, Kukatpally', 'Kukatpally', 'Hyderabad', 'Telangana', '500072',
   17.4865, 78.4142, 149, true, 'verified', '/images/services/electrician.jpg',
   'Fictional demonstration listing: residential and shop electrical repairs.', 4.9, 12, true),
  ('11111111-1111-4111-8111-111111111102', null, 'Srinivas Rao', 'PowerSafe Co-op Electricians (Demo)', '9849012302', 'srinivas.demo@coopconnect.local', 'electrician',
   array['Short Circuit Repair','LED Lighting','Wiring Repair'], 8, 'Near Metro Station, Madhapur', 'Madhapur', 'Hyderabad', 'Telangana', '500081',
   17.4488, 78.3921, 249, true, 'verified', '/images/services/electrician.jpg',
   'Fictional demonstration listing: safety earthing and apartment wiring.', 4.7, 8, true),
  ('11111111-1111-4111-8111-111111111103', null, 'Imran Sheikh', 'SparkLine Electricals (Demo)', '9849012303', 'imran.demo@coopconnect.local', 'electrician',
   array['Geyser Socket','Fan Repair','Switchboard Upgrade'], 6, 'Road No. 3, Ameerpet', 'Ameerpet', 'Hyderabad', 'Telangana', '500016',
   17.4381, 78.4492, 179, true, 'verified', '/images/services/electrician.jpg',
   'Fictional demonstration listing: affordable electrical maintenance.', 4.6, 5, true),

  -- 3 DEMO PLUMBERS
  ('11111111-1111-4111-8111-111111111201', null, 'Suresh Babu', 'Lakshmi Plumbing Services (Demo)', '9876543211', 'suresh.demo@coopconnect.local', 'plumber',
   array['Tap Repair','Pipe Leakage','Bathroom Fitting'], 12, 'Opp. Bus Stop, Miyapur', 'Miyapur', 'Hyderabad', 'Telangana', '500049',
   17.4974, 78.3562, 199, true, 'verified', '/images/services/plumber.jpg',
   'Fictional demonstration listing: pipe leakage and bathroom sanitary fittings.', 4.8, 10, true),
  ('11111111-1111-4111-8111-111111111202', null, 'Venkat Reddy', 'AquaCare Co-op Plumbing (Demo)', '9849022302', 'venkat.demo@coopconnect.local', 'plumber',
   array['Drain Unblocking','Kitchen Sink','Motor Fitting'], 9, 'Phase 2, KPHB', 'KPHB', 'Hyderabad', 'Telangana', '500085',
   17.4926, 78.4018, 249, true, 'verified', '/images/services/plumber.jpg',
   'Fictional demonstration listing: transparent fixed-rate plumbing.', 4.7, 7, true),
  ('11111111-1111-4111-8111-111111111203', null, 'Prakash Goud', 'Deccan Pipe Works (Demo)', '9849022303', 'prakash.demo@coopconnect.local', 'plumber',
   array['Pipe Replacement','Flush Tank Repair','Shower Fitting'], 7, 'Indira Nagar, Gachibowli', 'Gachibowli', 'Hyderabad', 'Telangana', '500032',
   17.4415, 78.3512, 299, true, 'verified', '/images/services/plumber.jpg',
   'Fictional demonstration listing: concealed plumbing repairs.', 4.5, 4, true),

  -- 3 DEMO CARPENTERS
  ('11111111-1111-4111-8111-111111111301', null, 'Ravi Teja', 'WoodCraft Services (Demo)', '9876543212', 'ravi.demo@coopconnect.local', 'carpenter',
   array['Door Repair','Furniture Repair','Shelf Installation'], 14, 'Road 4, KPHB Colony', 'KPHB', 'Hyderabad', 'Telangana', '500085',
   17.4945, 78.3976, 299, true, 'verified', '/images/services/carpenter.jpg',
   'Fictional demonstration listing: teak doors, hinges, and furniture repairs.', 4.9, 11, true),
  ('11111111-1111-4111-8111-111111111302', null, 'Mahesh Achari', 'Heritage Timber Works (Demo)', '9849033302', 'mahesh.demo@coopconnect.local', 'carpenter',
   array['Wardrobe Hinges','Bed Assembly','Wood Polish'], 10, 'Kondapur Main Road', 'Kondapur', 'Hyderabad', 'Telangana', '500084',
   17.4682, 78.3595, 349, true, 'verified', '/images/services/carpenter.jpg',
   'Fictional demonstration listing: modular furniture assembly and tuning.', 4.7, 6, true),
  ('11111111-1111-4111-8111-111111111303', null, 'Salim Khan', 'Precision Wood Co-op (Demo)', '9849033303', 'salim.demo@coopconnect.local', 'carpenter',
   array['Window Mesh','TV Wall Mount','Cabinet Repair'], 7, 'Clock Tower, Secunderabad', 'Secunderabad', 'Hyderabad', 'Telangana', '500003',
   17.4412, 78.4978, 279, true, 'verified', '/images/services/carpenter.jpg',
   'Fictional demonstration listing: window mesh and cabinet repair.', 4.6, 3, true),

  -- CAREGIVER, PAINTER, APPLIANCE REPAIR
  ('11111111-1111-4111-8111-111111111401', null, 'Padma Devi', 'Seva Home Care Co-op (Demo)', '9849044301', 'padma.demo@coopconnect.local', 'caregiver',
   array['Elder Care','Post-Surgery Care','Daily Assistance'], 9, 'Begumpet Colony', 'Begumpet', 'Hyderabad', 'Telangana', '500016',
   17.4452, 78.4658, 499, true, 'verified', '/images/services/caregiver.jpg',
   'Fictional demonstration listing: compassionate elder care support.', 5.0, 9, true),
  ('11111111-1111-4111-8111-111111111501', null, 'Naresh Verma', 'ColorCraft Painters (Demo)', '9849055301', 'naresh.demo@coopconnect.local', 'painter',
   array['Interior Painting','Wall Putty','Waterproofing'], 8, 'Uppal Ring Road', 'Uppal', 'Hyderabad', 'Telangana', '500039',
   17.4064, 78.5572, 399, true, 'verified', '/images/services/painter.jpg',
   'Fictional demonstration listing: interior wall painting & damp sealing.', 4.8, 7, true),
  ('11111111-1111-4111-8111-111111111601', null, 'Kiran Kumar', 'CoolTech Appliance Care (Demo)', '9849066301', 'kiran.demo@coopconnect.local', 'appliance_repair',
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
  'Worker Health & Accident Coverage Renewal (Demo)',
  'All verified cooperative vendors automatically accrue welfare and insurance contributions on completed jobs.',
  'all'
where not exists (
  select 1 from public.announcements where title = 'Worker Health & Accident Coverage Renewal (Demo)'
);
