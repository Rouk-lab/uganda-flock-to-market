
create type public.app_role as enum ('farmer','vet','field_officer','buyer','admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone_number text,
  national_id text,
  district text,
  village text,
  gps_lat numeric,
  gps_lng numeric,
  momo_number text,
  momo_provider text default 'MTN',
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','vet','field_officer'))
$$;

create policy "own roles or admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

create policy "profiles read self/staff" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff(auth.uid()) or public.has_role(auth.uid(),'buyer'));
create policy "profiles update self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles admin update" on public.profiles for update to authenticated
  using (public.has_role(auth.uid(),'admin'));

-- prevent non-admins from self-verifying
create or replace function public.protect_profile_verify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_verified is distinct from old.is_verified and not public.has_role(auth.uid(),'admin') then
    new.is_verified := old.is_verified;
  end if;
  return new;
end $$;
create trigger profiles_protect_verify before update on public.profiles
  for each row execute function public.protect_profile_verify();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested text := coalesce(new.raw_user_meta_data->>'requested_role','farmer');
begin
  insert into public.profiles (id, full_name, phone_number, district)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
          new.raw_user_meta_data->>'phone_number', new.raw_user_meta_data->>'district');
  if requested = 'buyer' then
    insert into public.user_roles (user_id, role) values (new.id, 'buyer');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'farmer');
  end if;
  -- first account becomes platform admin
  if (select count(*) from public.user_roles where role = 'admin') = 0 then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text unique not null default ('RK-' || upper(substr(md5(random()::text),1,6))),
  farmer_id uuid not null,
  bird_type text not null default 'BROILER' check (bird_type in ('BROILER','LAYER','KUROILER')),
  initial_chick_count int not null check (initial_chick_count > 0),
  current_bird_count int not null,
  start_date date not null default current_date,
  expected_harvest_date date not null default (current_date + 42),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','AT_RISK','READY_FOR_MARKET','HARVESTED','CLOSED')),
  ai_yield_prediction text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.batches to authenticated;
grant all on public.batches to service_role;
alter table public.batches enable row level security;

create or replace function public.can_access_batch(_batch_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.batches b where b.id = _batch_id
    and (b.farmer_id = auth.uid() or public.is_staff(auth.uid())))
$$;

create policy "batches read" on public.batches for select to authenticated
  using (farmer_id = auth.uid() or public.is_staff(auth.uid()) or public.has_role(auth.uid(),'buyer'));
create policy "batches staff write" on public.batches for insert to authenticated
  with check (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'field_officer'));
create policy "batches update" on public.batches for update to authenticated
  using (farmer_id = auth.uid() or public.is_staff(auth.uid()));
create policy "batches admin delete" on public.batches for delete to authenticated
  using (public.has_role(auth.uid(),'admin'));

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  log_date date not null default current_date,
  day_number int not null,
  mortality_count int not null default 0 check (mortality_count >= 0),
  feed_used_kg numeric not null default 0,
  water_intake_liters numeric,
  avg_weight_grams int,
  notes text,
  anomaly_flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (batch_id, day_number)
);
grant select, insert, update, delete on public.daily_logs to authenticated;
grant all on public.daily_logs to service_role;
alter table public.daily_logs enable row level security;
create policy "logs access" on public.daily_logs for all to authenticated
  using (public.can_access_batch(batch_id)) with check (public.can_access_batch(batch_id));

-- keep bird count & status in sync, detect anomalies
create or replace function public.apply_daily_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  b public.batches%rowtype;
  baseline numeric;
  flags text[] := '{}';
begin
  select * into b from public.batches where id = new.batch_id;
  if b.current_bird_count > 0 and new.mortality_count::numeric / b.current_bird_count > 0.005 then
    flags := array_append(flags, 'MORTALITY_SPIKE');
  end if;
  select avg(feed_used_kg) into baseline from (
    select feed_used_kg from public.daily_logs where batch_id = new.batch_id and day_number < new.day_number
    order by day_number desc limit 3) t;
  if baseline is not null and baseline > 0 and new.feed_used_kg < baseline * 0.85 then
    flags := array_append(flags, 'FEED_DROP');
  end if;
  new.anomaly_flags := flags;
  update public.batches set current_bird_count = greatest(0, current_bird_count - new.mortality_count),
    status = case when status in ('ACTIVE','AT_RISK') then
      case when array_length(flags,1) > 0 then 'AT_RISK'
           when new.day_number >= 42 then 'READY_FOR_MARKET' else 'ACTIVE' end
      else status end
  where id = new.batch_id;
  return new;
end $$;
create trigger daily_logs_apply before insert on public.daily_logs
  for each row execute function public.apply_daily_log();

create table public.vaccination_schedules (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  vaccine_name text not null,
  administration_method text not null,
  scheduled_date date not null,
  is_completed boolean not null default false,
  completed_at timestamptz
);
grant select, insert, update, delete on public.vaccination_schedules to authenticated;
grant all on public.vaccination_schedules to service_role;
alter table public.vaccination_schedules enable row level security;
create policy "vax access" on public.vaccination_schedules for all to authenticated
  using (public.can_access_batch(batch_id)) with check (public.can_access_batch(batch_id));

create or replace function public.seed_vaccination_schedule()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.vaccination_schedules (batch_id, vaccine_name, administration_method, scheduled_date) values
    (new.id, 'Newcastle (HB1)', 'Eye drop', new.start_date + 6),
    (new.id, 'Gumboro (IBD) 1st', 'Drinking water', new.start_date + 13),
    (new.id, 'Newcastle (Lasota) booster', 'Drinking water', new.start_date + 20),
    (new.id, 'Gumboro (IBD) 2nd', 'Drinking water', new.start_date + 27);
  if new.bird_type <> 'BROILER' then
    insert into public.vaccination_schedules (batch_id, vaccine_name, administration_method, scheduled_date)
    values (new.id, 'Fowl Pox', 'Wing web stab', new.start_date + 41);
  end if;
  return new;
end $$;
create trigger batches_seed_vax after insert on public.batches
  for each row execute function public.seed_vaccination_schedule();

create table public.problem_tickets (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  reported_by uuid not null,
  assigned_vet_id uuid,
  category text not null default 'DISEASE' check (category in ('DISEASE','FEED_SHORTAGE','EQUIPMENT_BROODING','WATER','OTHER')),
  severity text not null default 'MEDIUM' check (severity in ('LOW','MEDIUM','HIGH','CRITICAL')),
  symptoms text not null,
  media_urls jsonb not null default '[]',
  ai_diagnosis_summary text,
  ai_first_aid text,
  vet_prescription text,
  field_visit_date date,
  status text not null default 'OPEN' check (status in ('OPEN','IN_PROGRESS','RESOLVED')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
grant select, insert, update on public.problem_tickets to authenticated;
grant all on public.problem_tickets to service_role;
alter table public.problem_tickets enable row level security;
create policy "tickets read" on public.problem_tickets for select to authenticated
  using (public.can_access_batch(batch_id));
create policy "tickets insert" on public.problem_tickets for insert to authenticated
  with check (reported_by = auth.uid() and public.can_access_batch(batch_id));
create policy "tickets update" on public.problem_tickets for update to authenticated
  using (public.can_access_batch(batch_id));

create table public.financing_accounts (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null unique references public.batches(id) on delete cascade,
  farmer_id uuid not null,
  credit_limit_ugx numeric not null default 0,
  total_disbursed_ugx numeric not null default 0,
  total_repaid_ugx numeric not null default 0,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','ACTIVE','REPAID','DEFAULTED')),
  created_at timestamptz not null default now()
);
grant select, insert, update on public.financing_accounts to authenticated;
grant all on public.financing_accounts to service_role;
alter table public.financing_accounts enable row level security;
create policy "fin read" on public.financing_accounts for select to authenticated
  using (farmer_id = auth.uid() or public.is_staff(auth.uid()));
create policy "fin admin write" on public.financing_accounts for insert to authenticated
  with check (public.has_role(auth.uid(),'admin'));
create policy "fin admin update" on public.financing_accounts for update to authenticated
  using (public.has_role(auth.uid(),'admin'));

create table public.input_transactions (
  id uuid primary key default gen_random_uuid(),
  financing_id uuid not null references public.financing_accounts(id) on delete cascade,
  item_type text not null check (item_type in ('DAY_OLD_CHICKS','STARTER_FEED','GROWER_FEED','FINISHER_FEED','VACCINE_MEDS','BROODING_GEAR')),
  quantity numeric not null,
  unit_cost_ugx numeric not null,
  total_cost_ugx numeric generated always as (quantity * unit_cost_ugx) stored,
  voucher_otp text not null default lpad((floor(random()*1000000))::int::text, 6, '0'),
  farmer_otp_verified boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.input_transactions to authenticated;
grant all on public.input_transactions to service_role;
alter table public.input_transactions enable row level security;
create policy "tx read" on public.input_transactions for select to authenticated
  using (exists (select 1 from public.financing_accounts f where f.id = financing_id
    and (f.farmer_id = auth.uid() or public.is_staff(auth.uid()))));
create policy "tx admin write" on public.input_transactions for insert to authenticated
  with check (public.has_role(auth.uid(),'admin'));
create policy "tx staff update" on public.input_transactions for update to authenticated
  using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'field_officer'));

-- disbursement counted when voucher redeemed
create or replace function public.redeem_voucher(_tx_id uuid, _otp text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.input_transactions%rowtype;
begin
  if not (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'field_officer')) then
    raise exception 'Not allowed';
  end if;
  select * into t from public.input_transactions where id = _tx_id for update;
  if t.farmer_otp_verified then return true; end if;
  if t.voucher_otp <> _otp then return false; end if;
  update public.input_transactions set farmer_otp_verified = true where id = _tx_id;
  update public.financing_accounts set total_disbursed_ugx = total_disbursed_ugx + t.total_cost_ugx,
    status = case when status in ('PENDING','APPROVED') then 'ACTIVE' else status end
  where id = t.financing_id;
  return true;
end $$;

create table public.market_orders (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  buyer_id uuid not null,
  agreed_price_per_kg_ugx numeric not null check (agreed_price_per_kg_ugx > 0),
  pickup_date date not null,
  actual_birds_collected int,
  total_weight_kg numeric,
  gross_payout_ugx numeric,
  loan_deduction_ugx numeric,
  net_farmer_payout_ugx numeric,
  momo_transaction_ref text,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED','COLLECTED','PAID')),
  created_at timestamptz not null default now()
);
grant select, insert, update on public.market_orders to authenticated;
grant all on public.market_orders to service_role;
alter table public.market_orders enable row level security;
create policy "orders read" on public.market_orders for select to authenticated
  using (buyer_id = auth.uid() or public.can_access_batch(batch_id));
create policy "orders buyer insert" on public.market_orders for insert to authenticated
  with check (buyer_id = auth.uid() and public.has_role(auth.uid(),'buyer'));

-- weight verification at pickup + automatic settlement (loan deduction, MoMo payout)
create or replace function public.settle_market_order(_order_id uuid, _birds int, _weight_kg numeric)
returns public.market_orders language plpgsql security definer set search_path = public as $$
declare o public.market_orders%rowtype; f public.financing_accounts%rowtype;
  gross numeric; owed numeric; deduction numeric; result public.market_orders%rowtype;
begin
  select * into o from public.market_orders where id = _order_id for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if not (o.buyer_id = auth.uid() or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'field_officer')) then
    raise exception 'Not allowed';
  end if;
  if o.status = 'PAID' then return o; end if;
  gross := round(_weight_kg * o.agreed_price_per_kg_ugx);
  select * into f from public.financing_accounts where batch_id = o.batch_id for update;
  owed := coalesce(f.total_disbursed_ugx - f.total_repaid_ugx, 0);
  deduction := least(gross, greatest(owed, 0));
  if f.id is not null then
    update public.financing_accounts set total_repaid_ugx = total_repaid_ugx + deduction,
      status = case when total_repaid_ugx + deduction >= total_disbursed_ugx then 'REPAID' else status end
    where id = f.id;
  end if;
  update public.market_orders set actual_birds_collected = _birds, total_weight_kg = _weight_kg,
    gross_payout_ugx = gross, loan_deduction_ugx = deduction, net_farmer_payout_ugx = gross - deduction,
    momo_transaction_ref = 'MOMO-' || upper(substr(md5(random()::text || now()::text),1,10)),
    status = 'PAID'
  where id = _order_id returning * into result;
  update public.batches set status = 'HARVESTED' where id = o.batch_id;
  return result;
end $$;

grant execute on function public.redeem_voucher(uuid, text) to authenticated;
grant execute on function public.settle_market_order(uuid, int, numeric) to authenticated;
