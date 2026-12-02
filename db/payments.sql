-- Run after db/setup.sql, on the dedicated Turismo Satipo project.
-- Seed private.tourism_payment_admins separately with the verified owner UUID.
-- All mutations are service-only, following server-side Supabase Auth checks.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.tourism_payment_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table private.tourism_payment_admins enable row level security;
revoke all on private.tourism_payment_admins from public, anon, authenticated;
grant select on private.tourism_payment_admins to service_role;

create table if not exists public.payment_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 method text not null check(method='yape'),
 amount_cents integer not null default 1000 check(amount_cents=1000),
 currency text not null default 'PEN' check(currency='PEN'),
 operation_number text not null check(operation_number ~ '^[0-9]{6,20}$'),
 payer_name text not null check(char_length(btrim(payer_name)) between 2 and 80),
 payment_date date not null check(payment_date>='2000-01-01'),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id),
 review_note text not null default '' check(char_length(review_note)<=240),
 check((status='pending' and reviewed_at is null and reviewed_by is null) or (status<>'pending' and reviewed_at is not null and reviewed_by is not null))
);
alter table public.payment_requests enable row level security;
revoke all on public.payment_requests from public, anon, authenticated;
grant select on public.payment_requests to authenticated;
grant select,insert,update on public.payment_requests to service_role;
drop policy if exists payments_select_own on public.payment_requests;
create policy payments_select_own on public.payment_requests for select to authenticated using((select auth.uid())=user_id);
create index if not exists payment_requests_owner_created_idx on public.payment_requests(user_id,created_at desc);
create index if not exists payment_requests_pending_created_idx on public.payment_requests(created_at) where status='pending';
-- A verified operation can activate only one account, including concurrent approvals.
create unique index if not exists payment_requests_approved_operation_idx on public.payment_requests(method,operation_number) where status='approved';

create or replace function private.tourism_payment_json(p public.payment_requests)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',(p).id,'userId',(p).user_id,'method',(p).method,'amountCents',(p).amount_cents,'currency',(p).currency,'operationNumber',(p).operation_number,'payerName',(p).payer_name,'paymentDate',(p).payment_date,'status',(p).status,'createdAt',(p).created_at,'reviewedAt',(p).reviewed_at,'reviewNote',(p).review_note);
$$;
revoke all on function private.tourism_payment_json(public.payment_requests) from public, anon, authenticated;
grant execute on function private.tourism_payment_json(public.payment_requests) to service_role;

create or replace function public.tourism_payment_status(p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare items jsonb;
begin
 if p_user_id is null then raise exception 'User required' using errcode='22023'; end if;
 select coalesce(jsonb_agg(private.tourism_payment_json(r::public.payment_requests) order by r.created_at desc),'[]'::jsonb) into items from(select * from public.payment_requests where user_id=p_user_id order by created_at desc limit 30) r;
 return jsonb_build_object('isAdmin',exists(select 1 from private.tourism_payment_admins where user_id=p_user_id),'paymentRequests',items);
end $$;
revoke all on function public.tourism_payment_status(uuid) from public, anon, authenticated;
grant execute on function public.tourism_payment_status(uuid) to service_role;

create or replace function public.create_tourism_payment(p_user_id uuid,p_method text,p_operation_number text,p_payer_name text,p_payment_date date,p_amount_cents integer default 1000,p_currency text default 'PEN')
returns jsonb language plpgsql security invoker set search_path='' as $$
declare profile public.profiles; item public.payment_requests;
begin
 if p_user_id is null or p_method is distinct from 'yape' or p_amount_cents is distinct from 1000 or p_currency is distinct from 'PEN' or p_operation_number is null or p_operation_number !~ '^[0-9]{6,20}$' or p_payer_name is null or char_length(btrim(p_payer_name)) not between 2 and 80 or p_payer_name ~ '[[:cntrl:]]' or p_payment_date is null or p_payment_date<'2000-01-01' or p_payment_date>(now() at time zone 'America/Lima')::date then raise exception 'Invalid payment request' using errcode='22023'; end if;
 select * into profile from public.profiles where id=p_user_id for update;
 if not found then raise exception 'Profile unavailable' using errcode='22023'; end if;
 if profile.is_premium then raise exception 'Premium already active' using errcode='22023'; end if;
 if exists(select 1 from public.payment_requests where method=p_method and operation_number=p_operation_number and status='approved') then raise exception 'Operation already verified' using errcode='23505'; end if;
 select * into item from public.payment_requests where user_id=p_user_id and method=p_method and operation_number=p_operation_number and status='pending' order by created_at limit 1;
 if found then return jsonb_build_object('paymentRequest',private.tourism_payment_json(item)); end if;
 if(select count(*) from public.payment_requests where user_id=p_user_id and status='pending')>=5 then raise exception 'Too many pending requests' using errcode='54000'; end if;
 insert into public.payment_requests(user_id,method,amount_cents,currency,operation_number,payer_name,payment_date) values(p_user_id,p_method,1000,'PEN',p_operation_number,btrim(p_payer_name),p_payment_date) returning * into item;
 return jsonb_build_object('paymentRequest',private.tourism_payment_json(item));
end $$;
revoke all on function public.create_tourism_payment(uuid,text,text,text,date,integer,text) from public, anon, authenticated;
grant execute on function public.create_tourism_payment(uuid,text,text,text,date,integer,text) to service_role;

create or replace function public.list_tourism_payments(p_actor_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare items jsonb;
begin
 if p_actor_id is null or not exists(select 1 from private.tourism_payment_admins where user_id=p_actor_id) then raise exception 'Payment administrator required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(private.tourism_payment_json(r::public.payment_requests) order by (r.status='pending') desc,r.created_at desc),'[]'::jsonb) into items from(select * from public.payment_requests order by (status='pending') desc,created_at desc limit 100) r;
 return jsonb_build_object('paymentRequests',items);
end $$;
revoke all on function public.list_tourism_payments(uuid) from public, anon, authenticated;
grant execute on function public.list_tourism_payments(uuid) to service_role;

create or replace function public.review_tourism_payment(p_actor_id uuid,p_request_id uuid,p_decision text,p_note text default '')
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.payment_requests; target_status text;
begin
 if p_actor_id is null or not exists(select 1 from private.tourism_payment_admins where user_id=p_actor_id) then raise exception 'Payment administrator required' using errcode='42501'; end if;
 if p_request_id is null or p_decision is null or p_decision not in ('approve','reject') or p_note is null or char_length(p_note)>240 or p_note ~ '[[:cntrl:]]' then raise exception 'Invalid review' using errcode='22023'; end if;
 target_status=case p_decision when 'approve' then 'approved' else 'rejected' end;
 select * into item from public.payment_requests where id=p_request_id for update;
 if not found then raise exception 'Payment request not found' using errcode='P0002'; end if;
 if item.status<>'pending' then
  if item.status=target_status then return jsonb_build_object('paymentRequest',private.tourism_payment_json(item),'premiumActivated',item.status='approved'); end if;
  raise exception 'Payment already reviewed' using errcode='22023';
 end if;
 -- The unique approved-operation index serializes attempts to reuse a receipt.
 update public.payment_requests set status=target_status,reviewed_at=now(),reviewed_by=p_actor_id,review_note=btrim(p_note) where id=item.id returning * into item;
 if target_status='approved' then
  update public.profiles set is_premium=true,updated_at=now() where id=item.user_id;
  if not found then raise exception 'Profile unavailable' using errcode='22023'; end if;
 end if;
 return jsonb_build_object('paymentRequest',private.tourism_payment_json(item),'premiumActivated',target_status='approved');
end $$;
revoke all on function public.review_tourism_payment(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.review_tourism_payment(uuid,uuid,text,text) to service_role;
commit;
