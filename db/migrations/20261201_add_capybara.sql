-- Add the fifth illustrated companion to an existing Turismo Satipo database.
-- Inspected before authoring: profiles_pet_id_check and the service-only RPC.
-- No user records or Premium flags are modified by this migration.
begin;

alter table public.profiles drop constraint if exists profiles_pet_id_check;
alter table public.profiles add constraint profiles_pet_id_check
 check (pet_id in ('squirrel','gallito','toucan','coati','capybara'));

-- Keep the same atomic first-choice lock and Premium authorization rules.
create or replace function public.update_tourism_profile(p_user_id uuid,p_changes jsonb)
returns public.profiles language plpgsql security invoker set search_path='' as $$
declare profile public.profiles; new_pet text; new_name text; new_theme text; new_voice text;
begin
 if p_user_id is null or p_changes is null or jsonb_typeof(p_changes)<>'object' then raise exception 'Invalid profile request' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(p_changes) as keys(key) where key not in ('petId','petName','theme','voice')) then raise exception 'Unsupported option' using errcode='22023'; end if;
 select * into profile from public.profiles where id=p_user_id for update;
 if not found then raise exception 'Profile unavailable' using errcode='22023'; end if;
 new_pet=case when p_changes ? 'petId' then p_changes->>'petId' else profile.pet_id end;
 new_name=case when p_changes ? 'petName' then btrim(p_changes->>'petName') else profile.pet_name end;
 new_theme=case when p_changes ? 'theme' then p_changes->>'theme' else profile.theme end;
 new_voice=case when p_changes ? 'voice' then p_changes->>'voice' else profile.voice end;
 if new_pet is null or new_pet not in ('squirrel','gallito','toucan','coati','capybara') then raise exception 'Choose a listed pet' using errcode='22023'; end if;
 if new_name is null or char_length(new_name) not between 1 and 40 or new_theme is null or new_theme not in ('selva','lavanda','rosa','oceano','atardecer') or new_voice is null or char_length(new_voice)>200 then raise exception 'Invalid preference' using errcode='22023'; end if;
 if not profile.is_premium then
  if profile.pet_id is not null and new_pet<>profile.pet_id then raise exception 'Premium required to change pet' using errcode='42501'; end if;
  if new_name<>profile.pet_name or new_theme<>profile.theme or new_voice<>profile.voice then raise exception 'Premium required to customize' using errcode='42501'; end if;
 end if;
 if profile.pet_id is null and not (p_changes ? 'petName') then
  new_name=case new_pet when 'squirrel' then 'Kiri' when 'gallito' then 'Piki' when 'toucan' then 'Tuki' when 'coati' then 'Mishki' when 'capybara' then 'Rumi' end;
 end if;
 update public.profiles set pet_id=new_pet,pet_name=new_name,theme=new_theme,voice=new_voice,updated_at=now() where id=p_user_id returning * into profile;
 return profile;
end $$;
revoke all on function public.update_tourism_profile(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.update_tourism_profile(uuid,jsonb) to service_role;

commit;
