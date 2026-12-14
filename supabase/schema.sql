-- ═══════════════════════════════════════════════════════════════════
-- TLC INFRATECH — Supabase schema, security policies, audit and realtime
-- Run this whole file once in the Supabase SQL editor (safe to re-run).
-- Then promote the owner:
--   update public.profiles set role = 'owner'
--   where email = 'tanishqlamba16@gmail.com';
-- Staff accounts are created from the owner console (server + service key).
-- Records are kept for 10 years: nothing here deletes history.
-- ═══════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ───────────────────────────── Profiles ─────────────────────────────

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null default '',
  phone text not null default '',
  role text not null default 'customer',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Widen the role check for older installs.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('customer', 'staff', 'owner'));
alter table public.profiles add column if not exists active boolean not null default true;

alter table public.profiles enable row level security;

-- Security-definer checks avoid recursive RLS lookups.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner' and active
  );
$$;

-- True for the owner and for staff: the yard team.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('staff', 'owner') and active
  );
$$;

revoke all on function public.is_owner() from public;
revoke all on function public.is_staff() from public;
grant execute on function public.is_owner() to authenticated, anon;
grant execute on function public.is_staff() to authenticated, anon;

drop policy if exists "profiles: read own" on public.profiles;
drop policy if exists "profiles: read own or team" on public.profiles;
create policy "profiles: read own or team"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_staff());

drop policy if exists "profiles: insert self" on public.profiles;
create policy "profiles: insert self"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'customer');

drop policy if exists "profiles: update self" on public.profiles;
create policy "profiles: update self"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Staff edit customer contact details. Never the owner, never a role.
drop policy if exists "profiles: staff update customers" on public.profiles;
create policy "profiles: staff update customers"
  on public.profiles for update
  to authenticated
  using (public.is_staff() and role = 'customer')
  with check (role = 'customer');

drop policy if exists "profiles: owner delete" on public.profiles;
create policy "profiles: owner delete"
  on public.profiles for delete
  to authenticated
  using (public.is_owner());

-- The role column is never writable by a client: only the service key sets it.
revoke update on public.profiles from authenticated;
revoke delete on public.profiles from authenticated;
grant update (name, phone, active) on public.profiles to authenticated;
grant select, insert on public.profiles to authenticated;

-- Create a profile row for each new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────────── Settings ─────────────────────────────

create table if not exists public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

drop policy if exists "settings: team read" on public.settings;
create policy "settings: team read"
  on public.settings for select
  to authenticated
  using (public.is_staff());

drop policy if exists "settings: owner write" on public.settings;
create policy "settings: owner write"
  on public.settings for all
  to authenticated
  using (public.is_owner())
  with check (public.is_owner());

grant select on public.settings to authenticated;
grant insert, update, delete on public.settings to authenticated;

insert into public.settings (key, value)
values
  ('payments', '{"upi_id":"7495014798@fam","payee":"TLC INFRATECH","note":"Add the order code in the UPI note."}'::jsonb),
  ('retention', '{"years":10}'::jsonb)
on conflict (key) do nothing;

-- ───────────────────────────── Materials ─────────────────────────────

create table if not exists public.materials (
  id text primary key,
  name text not null,
  brand text not null default 'TLC Yard',
  category text not null default 'core' check (category in ('core', 'bulk')),
  grade text not null default '',
  description text not null default '',
  specs jsonb not null default '[]'::jsonb,
  price numeric(12, 2) not null check (price >= 0),
  base_unit text not null default 'bag',
  units jsonb not null default '[]'::jsonb,
  stock numeric(14, 2) not null default 0 check (stock >= 0),
  image text not null default '/images/cement.jpg',
  min_qty numeric(12, 2) not null default 1 check (min_qty > 0),
  positions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.materials enable row level security;

drop policy if exists "materials: public read" on public.materials;
create policy "materials: public read"
  on public.materials for select
  to anon, authenticated
  using (true);

drop policy if exists "materials: owner write" on public.materials;
drop policy if exists "materials: team write" on public.materials;
create policy "materials: team write"
  on public.materials for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

grant select on public.materials to anon, authenticated;
grant insert, update, delete on public.materials to authenticated;

-- ───────────────────────────── Orders ─────────────────────────────

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  customer_name text not null,
  email text not null,
  phone text not null,
  address text not null,
  city text not null,
  pincode text not null,
  notes text not null default '',
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  gst numeric(12, 2) not null default 0 check (gst >= 0),
  delivery numeric(12, 2) not null default 0 check (delivery >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  status text not null default 'waiting',
  vehicle_no text not null default '',
  driver_name text not null default '',
  driver_phone text not null default '',
  payment_status text not null default 'unpaid',
  cancelled_at timestamptz,
  cancel_reason text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Older installs: add the new columns and widen the status check.
alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists cancel_reason text not null default '';
alter table public.orders add column if not exists archived_at timestamptz;
alter table public.orders add column if not exists vehicle_no text not null default '';
alter table public.orders add column if not exists driver_name text not null default '';
alter table public.orders add column if not exists driver_phone text not null default '';
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('waiting', 'loading', 'dispatching', 'dispatched', 'on_the_way', 'reached', 'cancelled'));
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'submitted', 'verified', 'rejected'));

create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_idx on public.orders (created_at desc);

alter table public.orders enable row level security;

drop policy if exists "orders: read own or owner" on public.orders;
drop policy if exists "orders: read own or team" on public.orders;
create policy "orders: read own or team"
  on public.orders for select
  to authenticated
  using (user_id = auth.uid() or public.is_staff());

drop policy if exists "orders: create own" on public.orders;
create policy "orders: create own"
  on public.orders for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'waiting'
    and payment_status = 'unpaid'
    and cancelled_at is null
    and subtotal = 0
    and gst = 0
    and delivery = 0
    and total = 0
  );

drop policy if exists "orders: owner update" on public.orders;
drop policy if exists "orders: team update" on public.orders;
create policy "orders: team update"
  on public.orders for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

grant select, insert on public.orders to authenticated;
grant update on public.orders to authenticated;

-- Zero-trust totals: a client never sets money. Staff keep customer data.
create or replace function public.orders_lock_totals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('tlc.finalize', true), '') = 'on' then
    new.updated_at := now();
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.subtotal := 0;
    new.gst := 0;
    new.delivery := 0;
    new.total := 0;
    new.payment_status := 'unpaid';
    new.cancelled_at := null;
    new.archived_at := null;
  elsif tg_op = 'UPDATE' and not public.is_owner() then
    -- Staff may move the stage and the paperwork, not the invoice or owner.
    new.subtotal := old.subtotal;
    new.gst := old.gst;
    new.delivery := old.delivery;
    new.total := old.total;
    new.code := old.code;
    new.user_id := old.user_id;
    new.email := old.email;
    new.archived_at := old.archived_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists orders_lock_totals on public.orders;
create trigger orders_lock_totals
  before insert or update on public.orders
  for each row execute function public.orders_lock_totals();

-- Dispatch gate: nothing leaves the yard before the payment is verified.
create or replace function public.orders_payment_gate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('dispatched', 'on_the_way', 'reached')
     and new.payment_status <> 'verified' then
    raise exception 'Payment must be verified before the order is dispatched.';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_payment_gate on public.orders;
create trigger orders_payment_gate
  before insert or update on public.orders
  for each row execute function public.orders_payment_gate();

-- ───────────────────────────── Order items ─────────────────────────────

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  material_id text not null,
  name text not null,
  unit text not null,
  qty numeric(12, 2) not null check (qty > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(14, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items (order_id);

alter table public.order_items enable row level security;

drop policy if exists "order items: read own or owner" on public.order_items;
drop policy if exists "order items: read own or team" on public.order_items;
create policy "order items: read own or team"
  on public.order_items for select
  to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "order items: insert with own order" on public.order_items;
create policy "order items: insert with own order"
  on public.order_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = auth.uid()
    )
  );

grant select, insert on public.order_items to authenticated;

-- Prices come from the materials table, never from the browser.
create or replace function public.validate_order_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  material public.materials;
  factor numeric;
begin
  select * into material from public.materials where id = new.material_id;
  if not found then
    raise exception 'Unknown material %', new.material_id;
  end if;

  select (u ->> 'factor')::numeric into factor
  from jsonb_array_elements(material.units) as u
  where u ->> 'key' = new.unit;

  if factor is null then
    raise exception 'Invalid unit % for material %', new.unit, material.name;
  end if;

  new.unit_price := round(material.price * factor, 2);
  new.line_total := round(new.unit_price * new.qty, 2);
  new.name := material.name;
  return new;
end;
$$;

drop trigger if exists validate_order_item on public.order_items;
create trigger validate_order_item
  before insert or update on public.order_items
  for each row execute function public.validate_order_item();

-- Recompute order totals from the validated line items.
create or replace function public.recalc_order_totals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  sub numeric;
begin
  target := coalesce(new.order_id, old.order_id);
  select coalesce(sum(line_total), 0) into sub from public.order_items where order_id = target;
  update public.orders
  set subtotal = round(sub, 2),
      gst = round(sub * 0.18, 2),
      delivery = case when sub >= 15000 or sub = 0 then 0 else 450 end,
      total = round(sub + round(sub * 0.18, 2) + (case when sub >= 15000 or sub = 0 then 0 else 450 end), 2)
  where id = target;
  return null;
end;
$$;

drop trigger if exists recalc_order_totals on public.order_items;
create trigger recalc_order_totals
  after insert or update or delete on public.order_items
  for each row execute function public.recalc_order_totals();

-- ───────────────────────────── Invoice ─────────────────────────────
-- The customer's browser writes the order and its lines, but never the money.
-- This function adds up the lines that the price trigger already validated and
-- writes the invoice once, with our own GST and delivery rules.
create or replace function public.finalize_order(p_order uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_status text;
  v_total numeric;
  v_subtotal numeric;
  v_gst numeric;
  v_delivery numeric;
begin
  select user_id, status into v_owner, v_status from public.orders where id = p_order;
  if v_owner is null then
    raise exception 'Order not found.';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'This is not your order.';
  end if;
  if v_status <> 'waiting' then
    return;
  end if;

  select coalesce(sum(line_total), 0) into v_subtotal from public.order_items where order_id = p_order;
  if v_subtotal <= 0 then
    return;
  end if;

  v_gst := round(v_subtotal * 0.18, 2);
  v_delivery := case when v_subtotal >= 15000 then 0 else 450 end;
  v_total := v_subtotal + v_gst + v_delivery;

  -- Skip the insert lock so this one update can write the invoice.
  perform set_config('tlc.finalize', 'on', true);
  update public.orders
     set subtotal = v_subtotal,
         gst = v_gst,
         delivery = v_delivery,
         total = v_total,
         updated_at = now()
   where id = p_order and total = 0;
end;
$$;

revoke all on function public.finalize_order(uuid) from public;
grant execute on function public.finalize_order(uuid) to authenticated;

-- ───────────────────────────── Payments ─────────────────────────────

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  method text not null default 'upi' check (method in ('upi', 'bank', 'cash')),
  upi_id text not null default '',
  utr text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  payer_note text not null default '',
  reviewer_note text not null default '',
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  verified_by_name text not null default ''
);

create index if not exists payments_status_idx on public.payments (status, submitted_at desc);

alter table public.payments enable row level security;

drop policy if exists "payments: read own or team" on public.payments;
create policy "payments: read own or team"
  on public.payments for select
  to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.orders o
      where o.id = payments.order_id and o.user_id = auth.uid()
    )
  );

-- A customer files one UPI reference for their own order.
drop policy if exists "payments: customer submit" on public.payments;
create policy "payments: customer submit"
  on public.payments for insert
  to authenticated
  with check (
    status = 'submitted'
    and length(btrim(utr)) >= 6
    and exists (
      select 1 from public.orders o
      where o.id = payments.order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "payments: customer resubmit" on public.payments;
create policy "payments: customer resubmit"
  on public.payments for update
  to authenticated
  using (
    status = 'rejected'
    and exists (
      select 1 from public.orders o
      where o.id = payments.order_id and o.user_id = auth.uid()
    )
  )
  with check (status = 'submitted');

drop policy if exists "payments: team review" on public.payments;
create policy "payments: team review"
  on public.payments for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

grant select, insert on public.payments to authenticated;
grant update on public.payments to authenticated;

-- The amount is copied from the order. Nothing about money comes from the browser.
create or replace function public.payments_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  order_total numeric;
  actor_name text;
begin
  if tg_op = 'INSERT' then
    select total into order_total from public.orders where id = new.order_id;
    if order_total is null then
      raise exception 'Unknown order';
    end if;
    new.amount := order_total;
    new.status := 'submitted';
    new.verified_at := null;
    new.verified_by := null;
    new.verified_by_name := '';
    new.reviewer_note := '';
    new.submitted_at := now();
  else
    new.order_id := old.order_id;
    new.amount := old.amount;
    new.submitted_at := old.submitted_at;
    if new.status = 'verified' then
      select name into actor_name from public.profiles where id = auth.uid();
      new.verified_at := now();
      new.verified_by := auth.uid();
      new.verified_by_name := coalesce(actor_name, 'Yard team');
    elsif new.status = 'rejected' then
      new.verified_at := now();
      new.verified_by := auth.uid();
    else
      new.verified_at := null;
      new.verified_by := null;
      new.verified_by_name := '';
      new.reviewer_note := '';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_guard on public.payments;
create trigger payments_guard
  before insert or update on public.payments
  for each row execute function public.payments_guard();

-- Keep orders.payment_status in step with the payment row.
create or replace function public.sync_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.orders
  set payment_status = new.status
  where id = new.order_id;
  return new;
end;
$$;

drop trigger if exists sync_payment_status on public.payments;
create trigger sync_payment_status
  after insert or update on public.payments
  for each row execute function public.sync_payment_status();

-- ───────────────────────────── Audit events ─────────────────────────────

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  actor_id uuid,
  actor_name text not null default '',
  actor_role text not null default 'system',
  kind text not null check (kind in ('created', 'status', 'payment', 'vehicle', 'cancel', 'note', 'archive')),
  from_value text not null default '',
  to_value text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
create index if not exists order_events_created_idx on public.order_events (created_at desc);

alter table public.order_events enable row level security;

drop policy if exists "events: read own or team" on public.order_events;
create policy "events: read own or team"
  on public.order_events for select
  to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.orders o
      where o.id = order_events.order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "events: write own order" on public.order_events;
create policy "events: write own order"
  on public.order_events for insert
  to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_events.order_id
        and (o.user_id = auth.uid() or public.is_staff())
    )
  );

grant select, insert on public.order_events to authenticated;

-- Append-only and tamper-proof: the actor is taken from the session, not the client.
create or replace function public.events_stamp_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor record;
begin
  select name, role into actor from public.profiles where id = auth.uid();
  new.actor_id := auth.uid();
  new.actor_name := coalesce(actor.name, '');
  new.actor_role := coalesce(actor.role, 'customer');
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists events_stamp_actor on public.order_events;
create trigger events_stamp_actor
  before insert on public.order_events
  for each row execute function public.events_stamp_actor();

create or replace function public.events_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Order history is append-only.';
end;
$$;

drop trigger if exists events_append_only on public.order_events;
create trigger events_append_only
  before update or delete on public.order_events
  for each row execute function public.events_append_only();

-- ───────────────────────────── Delivery logs ─────────────────────────────

create table if not exists public.delivery_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  stage text not null,
  note text not null default '',
  vehicle_no text not null default '',
  created_at timestamptz not null default now()
);

alter table public.delivery_logs drop constraint if exists delivery_logs_stage_check;
alter table public.delivery_logs
  add constraint delivery_logs_stage_check
  check (stage in ('waiting', 'loading', 'dispatching', 'dispatched', 'on_the_way', 'reached', 'cancelled'));

create index if not exists delivery_logs_order_idx on public.delivery_logs (order_id, created_at);

alter table public.delivery_logs enable row level security;

drop policy if exists "delivery logs: read own or owner" on public.delivery_logs;
drop policy if exists "delivery logs: read own or team" on public.delivery_logs;
create policy "delivery logs: read own or team"
  on public.delivery_logs for select
  to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.orders o
      where o.id = delivery_logs.order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "delivery logs: owner insert" on public.delivery_logs;
drop policy if exists "delivery logs: team insert" on public.delivery_logs;
create policy "delivery logs: team insert"
  on public.delivery_logs for insert
  to authenticated
  with check (public.is_staff());

-- A customer may write only the opening 'waiting' entry for their own order.
drop policy if exists "delivery logs: customer opening entry" on public.delivery_logs;
create policy "delivery logs: customer opening entry"
  on public.delivery_logs for insert
  to authenticated
  with check (
    stage = 'waiting'
    and vehicle_no = ''
    and exists (
      select 1 from public.orders o
      where o.id = delivery_logs.order_id and o.user_id = auth.uid()
    )
  );

grant select on public.delivery_logs to authenticated;
grant insert on public.delivery_logs to authenticated;

-- ───────────────────────────── Analytics view ─────────────────────────────

drop view if exists public.analytics_daily;
create view public.analytics_daily
with (security_invoker = true) as
select
  date_trunc('day', created_at)::date as day,
  count(*) as orders,
  count(*) filter (where status = 'cancelled') as cancelled,
  count(*) filter (where payment_status = 'verified') as paid,
  coalesce(sum(total) filter (where status <> 'cancelled'), 0) as revenue,
  coalesce(sum(total) filter (where payment_status = 'verified'), 0) as collected,
  count(distinct user_id) as customers
from public.orders
group by 1;

grant select on public.analytics_daily to authenticated;

-- ───────────────────────────── Realtime ─────────────────────────────

alter table public.orders replica identity full;
alter table public.delivery_logs replica identity full;
alter table public.payments replica identity full;
alter table public.order_events replica identity full;

do $$
declare
  target text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach target in array array['orders', 'delivery_logs', 'payments', 'order_events'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', target);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

-- ───────────────────────────── Catalogue seed ─────────────────────────────

insert into public.materials (id, name, brand, category, grade, description, specs, price, base_unit, units, stock, image, min_qty, positions)
values
  (
    'mat-opc53',
    'UltraTech OPC 53 Grade Cement — 50kg',
    'UltraTech',
    'core',
    'IS 12269 : 2013 · OPC 53 Grade',
    'High early-strength cement for RCC columns, slabs and beams. Palletised and rotation-controlled at the yard.',
    '[{"label":"Standard","value":"IS 12269 : 2013"},{"label":"Grade","value":"OPC 53"},{"label":"Net weight","value":"50 kg / bag"},{"label":"Strength","value":"≥ 53 MPa at 28 days"}]'::jsonb,
    410,
    'bag',
    '[{"key":"bag","label":"Bags","factor":1},{"key":"ton","label":"Metric Tons","factor":20}]'::jsonb,
    4800,
    '/images/cement.jpg',
    10,
    '[]'::jsonb
  ),
  (
    'mat-tmt12',
    'TATA Tiscon TMT Rebars — 12mm Fe 550D',
    'TATA Tiscon',
    'core',
    'IS 1786 : 2008 · Fe 550D',
    'High-ductility thermo-mechanically treated rebar. Mill test certificates travel with the dispatch.',
    '[{"label":"Standard","value":"IS 1786 : 2008"},{"label":"Grade","value":"Fe 550D"},{"label":"Diameter","value":"12 mm"},{"label":"Length","value":"12 m"}]'::jsonb,
    64,
    'kg',
    '[{"key":"kg","label":"Kilograms","factor":1},{"key":"ton","label":"Metric Tons","factor":1000}]'::jsonb,
    26000,
    '/images/tmt.jpg',
    50,
    '[]'::jsonb
  ),
  (
    'mat-sand',
    'Yamuna River Sand — Screened, Zone II',
    'TLC Yard',
    'core',
    'IS 383 : 2016 · Zone II',
    'Double-screened river sand for concrete and plaster. Silt held under 3%.',
    '[{"label":"Standard","value":"IS 383 : 2016"},{"label":"Zone","value":"Zone II"},{"label":"Silt","value":"< 3%"}]'::jsonb,
    58,
    'cft',
    '[{"key":"cft","label":"Cubic Feet","factor":1},{"key":"ton","label":"Metric Tons","factor":22}]'::jsonb,
    9000,
    '/images/sand.jpg',
    100,
    '[]'::jsonb
  ),
  (
    'mat-brick',
    'First-Class Red Clay Bricks — Modular',
    'TLC Yard',
    'core',
    'IS 1077 : 1992 · Class 10',
    'Kiln-fired modular bricks with sharp arrises and consistent colour.',
    '[{"label":"Standard","value":"IS 1077 : 1992"},{"label":"Size","value":"190 × 90 × 90 mm"},{"label":"Strength","value":"≥ 10 N/mm²"}]'::jsonb,
    9,
    'piece',
    '[{"key":"piece","label":"Pieces","factor":1},{"key":"thousand","label":"Thousands","factor":1000}]'::jsonb,
    120000,
    '/images/bricks.jpg',
    500,
    '[]'::jsonb
  )
on conflict (id) do nothing;

-- ───────────────────────────── Server access ─────────────────────────────
-- The server uses the service role key to create and delete accounts and to
-- read the price catalogue. Tables are created here with explicit grants, so
-- give the server role its own grants.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- ───────────────────────────── Retention ─────────────────────────────
-- Orders, payments and audit events are never deleted by the app.
-- The 10-year window is a policy, not a job: keep every row, and archive a
-- month from the owner console only when you want a clean working record.
