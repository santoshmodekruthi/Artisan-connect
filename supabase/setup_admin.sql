-- ============================================================================
-- COOPERATIVE CONNECT (CH-08) — ADMIN ACCOUNT SETUP
-- Admin Email: santoshmodekruthi4@gmail.com
-- Execute in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. If santoshmodekruthi4@gmail.com has ALREADY registered via the website,
--    promote that account to 'admin' immediately:
update public.profiles
set role = 'admin', updated_at = now()
where lower(email) = 'santoshmodekruthi4@gmail.com';

-- 2. Update the signup trigger so if santoshmodekruthi4@gmail.com registers
--    later, Postgres automatically assigns role = 'admin' (strictly server-side).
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
    when lower(new.email) = 'santoshmodekruthi4@gmail.com' then 'admin'
    when coalesce(new.raw_user_meta_data->>'role', 'user') = 'vendor' then 'vendor'
    else 'user'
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
  on conflict (id) do update
    set role = case when lower(excluded.email) = 'santoshmodekruthi4@gmail.com' then 'admin' else public.profiles.role end;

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

-- 3. Verify result (will show the admin row if the user already signed up):
select id, email, role, full_name, created_at
from public.profiles
where lower(email) = 'santoshmodekruthi4@gmail.com';
