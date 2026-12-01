-- Turismo Satipo: run on the application's dedicated Supabase project.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '' check (char_length(display_name)<=80),
 pet_id text check (pet_id in ('squirrel','gallito','toucan','coati','capybara')),
 pet_name text not null default 'Mi guía' check (char_length(pet_name) between 1 and 40),
 theme text not null default 'selva' check (theme in ('selva','lavanda','rosa','oceano','atardecer')),
 voice text not null default '' check (char_length(voice)<=200),
 is_premium boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid())=id);

create or replace function private.create_tourism_profile()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name)
 values(new.id,left(coalesce(new.raw_user_meta_data->>'display_name',''),80))
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function private.create_tourism_profile() from public, anon, authenticated;
drop trigger if exists create_tourism_profile on auth.users;
create trigger create_tourism_profile after insert on auth.users for each row execute function private.create_tourism_profile();

-- Access only from the server's service_role after validating Supabase Auth.
-- FOR UPDATE makes first-pet selection atomic even if two requests race.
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

create table if not exists public.memories (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 object_path text not null unique,
 lat double precision not null check (lat between -90 and 90),
 lng double precision not null check (lng between -180 and 180),
 accuracy double precision not null check (accuracy>0 and accuracy<=200),
 district text not null check (char_length(district) between 1 and 100),
 place_id text check (char_length(place_id)<=100),
 caption text not null default '' check (char_length(caption)<=500),
 created_at timestamptz not null default now()
);
create index if not exists memories_user_created_idx on public.memories(user_id,created_at desc);
alter table public.memories enable row level security;
revoke all on public.memories from anon, authenticated;
grant select on public.memories to authenticated;
grant all on public.memories to service_role;
drop policy if exists memories_select_own on public.memories;
create policy memories_select_own on public.memories for select to authenticated using ((select auth.uid())=user_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('recuerdos','recuerdos',false,2097152,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg'];
-- No public object policies: server service_role uploads/removes/signs private files.
