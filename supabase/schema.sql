-- AturKata Katalog — Supabase Schema (PostgreSQL + Auth + Storage + RLS)
-- 100% IDEMPOTEN: Aman disalin & dijalankan ulang kapan saja di SQL Editor Supabase
-- (baik pada database kosong/baru maupun database yang tabelnya sudah ada).
-- Tidak akan menghapus data yang sudah tersimpan; hanya menambah tabel/kolom/fungsi/
-- policy/trigger yang belum ada atau memperbarui definisi policy & fungsi terbaru.

create extension if not exists "pgcrypto";

-- ============================================================
-- 1. TABLES (Create if not exists)
-- ============================================================

-- Profiles (terhubung ke auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Items (Katalog Barang & Jasa)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null,
  item_type text not null check (item_type in ('goods', 'service')),
  base_price numeric(12, 2) not null check (base_price >= 0),
  sale_price numeric(12, 2) not null check (sale_price >= 0),
  stock integer, -- null = unlimited (biasanya untuk jasa)
  track_stock boolean not null default false,
  is_active boolean not null default true,
  summary text not null default '',
  description text not null default '',
  estimated_duration text, -- khusus jasa, misal "3-5 hari kerja"
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vouchers (Promo & Diskon Bertarget)
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12, 2) not null check (discount_value > 0),
  voucher_scope text not null default 'all' check (voucher_scope in ('all', 'goods', 'service', 'specific_items')),
  applicable_item_ids jsonb not null default '[]'::jsonb,
  min_order_amount numeric(12, 2) not null default 0,
  usage_limit integer,
  used_count integer not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Orders (Pesanan & Tagihan)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  access_token text not null,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_whatsapp text not null,
  customer_email text,
  customer_notes text,
  payment_method text not null check (payment_method in ('manual', 'duitku')),
  payment_gateway_url text,
  payment_gateway_ref text,
  payment_proof_path text,
  payment_proof_url text,
  payment_proof_uploaded_at timestamptz,
  payment_proof_uploaded_by text check (payment_proof_uploaded_by in ('customer', 'admin')),
  voucher_code text,
  subtotal_amount numeric(12, 2) not null default 0,
  item_discount_amount numeric(12, 2) not null default 0,
  voucher_discount_amount numeric(12, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  invoice_status text not null default 'unpaid' check (invoice_status in ('unpaid', 'paid', 'cancelled', 'expired')),
  fulfillment_status text not null default 'waiting_payment' check (fulfillment_status in ('waiting_payment', 'in_progress', 'completed')),
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Order Items (Snapshot item saat checkout)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  item_type text not null check (item_type in ('goods', 'service')),
  item_name text not null,
  qty integer not null check (qty > 0),
  base_unit_price numeric(12, 2) not null,
  unit_price numeric(12, 2) not null,
  line_total numeric(12, 2) not null
);

-- Payment Logs (Audit Trail & Idempotency)
create table if not exists public.payment_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  idempotency_key text unique,
  event_type text not null,
  actor text not null,
  note text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Store Settings (Profil Toko, WA Konfirmasi, Pagination & Payment Toggle)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Katalog Aturkata',
  store_tagline text not null default 'Katalog Barang, Template Digital & Jasa Freelancer',
  wa_primary_number text not null default '6281234567890',
  wa_confirmation_number text not null default '',
  wa_confirmation_template text not null default E'Halo Admin, saya ingin konfirmasi pembayaran:\n\n• No. Invoice: {{invoice_number}}\n• Nama: {{customer_name}}\n• Item: {{items_summary}}\n• Total: {{total_amount}}\n• Status Bukti: {{proof_status}}\n\nMohon dicek ya, terima kasih!',
  invoice_expiry_hours integer not null default 24,
  catalog_page_size integer not null default 5,
  support_email text not null default 'admin@aturkata.my.id',
  manual_payment_accounts jsonb not null default '[]'::jsonb,
  duitku_enabled boolean not null default false,
  theme_colors jsonb not null default '{"accent":"#14532d","accent_hover":"#166534","canvas":"#fafaf8","surface":"#f3f2ee","border":"#e4e2dc","ink":"#18181b","ink_muted":"#52525b"}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Password Reset Requests (Pengajuan Reset Password oleh Pengguna)
create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text not null,
  user_name text not null,
  user_whatsapp text not null default '',
  note text,
  status text not null default 'pending' check (status in ('pending', 'resolved', 'dismissed')),
  requested_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ============================================================
-- 2. SAFE COLUMN & CONSTRAINT MIGRATIONS (Existing Databases)
-- ============================================================

alter table public.store_settings
  add column if not exists support_email text not null default 'admin@aturkata.my.id';

alter table public.store_settings
  add column if not exists catalog_page_size integer not null default 5;

alter table public.store_settings
  add column if not exists theme_colors jsonb not null default '{"accent":"#14532d","accent_hover":"#166534","canvas":"#fafaf8","surface":"#f3f2ee","border":"#e4e2dc","ink":"#18181b","ink_muted":"#52525b"}'::jsonb;

alter table public.vouchers
  add column if not exists updated_at timestamptz not null default now();

alter table public.vouchers
  add column if not exists is_public boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'store_settings_catalog_page_size_check'
      and conrelid = 'public.store_settings'::regclass
  ) then
    alter table public.store_settings
      add constraint store_settings_catalog_page_size_check
      check (catalog_page_size >= 1 and catalog_page_size <= 50);
  end if;
end $$;

-- ============================================================
-- 3. FUNCTIONS & RPCs (Always safely replaced)
-- ============================================================

-- Helper: Is Admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Atomic Stock Decrement Function (Anti-Race Condition)
create or replace function public.decrement_item_stock(p_item_id uuid, p_qty integer)
returns boolean
language plpgsql
security definer
as $$
declare
  v_updated integer;
begin
  update public.items
  set stock = stock - p_qty,
      updated_at = now()
  where id = p_item_id
    and track_stock = true
    and stock >= p_qty;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

-- Atomic Stock Restore Function (Cancel / Expire)
create or replace function public.restore_item_stock(p_item_id uuid, p_qty integer)
returns void
language plpgsql
security definer
as $$
begin
  update public.items
  set stock = coalesce(stock, 0) + p_qty,
      updated_at = now()
  where id = p_item_id
    and track_stock = true;
end;
$$;

-- Atomic Voucher Quota Increment Function (Anti-Race Condition)
create or replace function public.increment_voucher_usage(p_voucher_id uuid)
returns boolean
language plpgsql
security definer
as $$
declare
  v_updated integer;
begin
  update public.vouchers
  set used_count = used_count + 1,
      updated_at = now()
  where id = p_voucher_id
    and is_active = true
    and (usage_limit is null or used_count < usage_limit)
    and (expires_at is null or expires_at >= now());

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

-- Atomic Voucher Quota Rollback Function
create or replace function public.decrement_voucher_usage(p_voucher_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  update public.vouchers
  set used_count = greatest(0, used_count - 1),
      updated_at = now()
  where id = p_voucher_id;
end;
$$;

-- Trigger otomatis: buat baris public.profiles setiap kali user baru mendaftar via Email/Google Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    'user'
  )
  on conflict (id) do update
  set
    full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
    phone = coalesce(nullif(public.profiles.phone, ''), excluded.phone),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- 4. ROW LEVEL SECURITY (RLS) — Safe DROP + CREATE
-- ============================================================

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.vouchers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_logs enable row level security;
alter table public.store_settings enable row level security;
alter table public.password_reset_requests enable row level security;

-- Items
drop policy if exists "Public can view active items" on public.items;
create policy "Public can view active items" on public.items
  for select using (is_active = true or public.is_admin());

drop policy if exists "Admins manage items" on public.items;
create policy "Admins manage items" on public.items
  for all using (public.is_admin());

-- Store Settings
drop policy if exists "Public can view store settings" on public.store_settings;
create policy "Public can view store settings" on public.store_settings
  for select using (true);

drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings" on public.store_settings
  for all using (public.is_admin());

-- Profiles
drop policy if exists "Users view own profile" on public.profiles;
create policy "Users view own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- Orders
drop policy if exists "Users view own orders" on public.orders;
create policy "Users view own orders" on public.orders
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins manage orders" on public.orders;
create policy "Admins manage orders" on public.orders
  for all using (public.is_admin());

-- Order Items
drop policy if exists "Users view own order items" on public.order_items;
create policy "Users view own order items" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- Vouchers
drop policy if exists "Admins manage vouchers" on public.vouchers;
create policy "Admins manage vouchers" on public.vouchers
  for all using (public.is_admin());

-- Payment Logs
drop policy if exists "Admins view payment logs" on public.payment_logs;
create policy "Admins view payment logs" on public.payment_logs
  for select using (public.is_admin());

-- Password Reset Requests
drop policy if exists "Users insert own reset requests" on public.password_reset_requests;
create policy "Users insert own reset requests" on public.password_reset_requests
  for insert with check (auth.uid() = user_id or user_id is null);

drop policy if exists "Users view own reset requests" on public.password_reset_requests;
create policy "Users view own reset requests" on public.password_reset_requests
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins manage reset requests" on public.password_reset_requests;
create policy "Admins manage reset requests" on public.password_reset_requests
  for all using (public.is_admin());

-- ============================================================
-- 5. STORAGE BUCKETS & DEFAULT SEED (Skip if already exists)
-- ============================================================

insert into storage.buckets (id, name, public)
values ('catalog-assets', 'catalog-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

insert into public.store_settings (id, store_name)
values (1, 'Katalog Aturkata')
on conflict (id) do nothing;
