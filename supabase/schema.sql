-- ============================================================================
-- PARAG ENTERPRISES — General Store Management System
-- Production PostgreSQL Schema & Atomic FIFO RPCs for Supabase
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Shop Settings (single-row configuration)
create table if not exists public.shop_settings (
  id uuid primary key default gen_random_uuid(),
  shop_name text not null default 'PARAG ENTERPRISES',
  subtitle text not null default 'General Store Management System',
  address text not null default '',
  contact text not null default '',
  email text not null default '',
  gstin text not null default '',
  trade_license text not null default '',
  invoice_prefix text not null default 'PE-INV-',
  invoice_footer text not null default 'Thank you for shopping with PARAG ENTERPRISES!',
  default_gst_percent numeric(5,2) not null default 5,
  enable_gst_inclusive boolean not null default true,
  default_billing_mode text not null default 'GST' check (default_billing_mode in ('GST', 'Normal')),
  low_stock_threshold integer not null default 15,
  receipt_width text not null default '80mm' check (receipt_width in ('58mm', '80mm', 'A4')),
  printer_name text not null default 'Thermal Receipt Printer',
  auto_print_receipt boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 2. Staff Profiles (linked to Supabase Auth users)
create table if not exists public.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete cascade,
  name text not null,
  username text not null unique,
  role text not null default 'Billing Staff' check (role in ('Admin', 'Store Manager', 'Billing Staff')),
  status text not null default 'Active' check (status in ('Active', 'Inactive')),
  last_activity timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 3. Suppliers
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company_name text not null,
  contact text not null,
  email text not null default '',
  address text not null default '',
  gstin text not null default '',
  opening_balance numeric(12,2) not null default 0,
  outstanding_balance numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null default '',
  email text not null default '',
  address text not null default '',
  total_purchases numeric(12,2) not null default 0,
  outstanding_balance numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image text not null default '📦',
  brand text not null default '',
  category text not null default 'Groceries',
  sku text not null default '',
  barcode text not null unique,
  is_internal_barcode boolean not null default false,
  hsn_code text not null default '',
  unit text not null default 'pcs',
  purchase_price numeric(12,2) not null default 0,
  selling_price numeric(12,2) not null default 0,
  mrp numeric(12,2) not null default 0,
  gst numeric(5,2) not null default 5,
  quantity integer not null default 0,
  min_stock integer not null default 15,
  preferred_supplier_id uuid references public.suppliers(id) on delete set null,
  batch_number text not null default '',
  expiry_date date,
  created_at timestamptz not null default now()
);

create index if not exists idx_products_barcode on public.products (barcode);
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_supplier on public.products (preferred_supplier_id);

-- 6. Purchases
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  purchase_date date not null default current_date,
  supplier_id uuid references public.suppliers(id) on delete set null,
  supplier_name text not null,
  source text not null default 'Manual Entry',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  gst_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  bill_image_path text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_purchases_supplier on public.purchases (supplier_id);
create index if not exists idx_purchases_date on public.purchases (purchase_date desc);

-- 7. Supplier-Wise Purchase Lots (FIFO Inventory Tracking)
create table if not exists public.purchase_lots (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  product_name text not null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  supplier_name text not null,
  purchase_id uuid references public.purchases(id) on delete cascade,
  invoice_number text not null,
  purchase_date date not null default current_date,
  purchased_qty integer not null check (purchased_qty >= 0),
  sold_qty integer not null default 0 check (sold_qty >= 0),
  remaining_qty integer not null check (remaining_qty >= 0),
  purchase_rate numeric(12,2) not null default 0,
  mrp numeric(12,2) not null default 0,
  gst numeric(5,2) not null default 5,
  created_at timestamptz not null default now()
);

create index if not exists idx_lots_fifo on public.purchase_lots (product_id, purchase_date asc, created_at asc)
  where remaining_qty > 0;
create index if not exists idx_lots_supplier on public.purchase_lots (supplier_id);

-- 8. Sales & Sale Items
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  sale_date timestamptz not null default now(),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default 'Walk-in Customer',
  customer_mobile text not null default '',
  billing_mode text not null default 'GST' check (billing_mode in ('GST', 'Normal')),
  subtotal numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  gst_amount numeric(12,2) not null default 0,
  grand_total numeric(12,2) not null default 0,
  payment_method text not null default 'Cash' check (payment_method in ('Cash', 'UPI', 'Card')),
  payment_status text not null default 'Paid',
  billed_by text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_sales_date on public.sales (sale_date desc);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  barcode text not null default '',
  hsn_code text not null default '',
  unit text not null default 'pcs',
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null default 0,
  purchase_price numeric(12,2) not null default 0,
  mrp numeric(12,2) not null default 0,
  gst numeric(5,2) not null default 0,
  total numeric(12,2) not null default 0,
  lot_allocations jsonb not null default '[]'::jsonb
);

create index if not exists idx_sale_items_sale on public.sale_items (sale_id);

-- 9. Stock Adjustments & Returns Audit Log
create table if not exists public.stock_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  product_name text not null,
  type text not null,
  quantity_delta integer not null,
  new_quantity integer not null,
  reason text not null default '',
  performed_by text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row-Level Security (RLS)
-- Only authenticated active staff can access store data
-- ============================================================================

create or replace function public.is_active_staff()
returns boolean
language sql
stable
security invoker
as $$
  select exists (
    select 1 from public.staff_profiles
    where user_id = (select auth.uid()) and status = 'Active'
  );
$$;

alter table public.shop_settings enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.suppliers enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_lots enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_transactions enable row level security;

-- Authenticated staff policies
create policy "staff_all_shop_settings" on public.shop_settings
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_read_profiles" on public.staff_profiles
  for select to authenticated using ((select auth.uid()) = user_id or public.is_active_staff());

create policy "staff_insert_self_profile" on public.staff_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "staff_all_suppliers" on public.suppliers
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_customers" on public.customers
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_products" on public.products
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_purchases" on public.purchases
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_purchase_lots" on public.purchase_lots
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_sales" on public.sales
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_sale_items" on public.sale_items
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_stock_txns" on public.stock_transactions
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- ============================================================================
-- Atomic FIFO Sale RPC (prevents race conditions & negative stock)
-- ============================================================================
create or replace function public.create_sale_with_fifo(
  p_invoice_number text,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_mobile text,
  p_billing_mode text,
  p_subtotal numeric,
  p_discount_amount numeric,
  p_gst_amount numeric,
  p_grand_total numeric,
  p_payment_method text,
  p_billed_by text,
  p_allow_negative boolean,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_sale_id uuid;
  v_item jsonb;
  v_prod record;
  v_lot record;
  v_qty integer;
  v_rem integer;
  v_take integer;
  v_allocs jsonb;
begin
  insert into public.sales (
    invoice_number, customer_id, customer_name, customer_mobile,
    billing_mode, subtotal, discount_amount, gst_amount, grand_total,
    payment_method, payment_status, billed_by, created_by
  ) values (
    p_invoice_number, p_customer_id, coalesce(nullif(trim(p_customer_name), ''), 'Walk-in Customer'),
    coalesce(trim(p_customer_mobile), ''), p_billing_mode, p_subtotal, p_discount_amount,
    p_gst_amount, p_grand_total, p_payment_method, 'Paid', p_billed_by, (select auth.uid())
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_prod from public.products where id = (v_item->>'productId')::uuid for update;
    if not found then
      raise exception 'Product not found: %', v_item->>'name';
    end if;
    if not p_allow_negative and v_prod.quantity < v_qty then
      raise exception 'Insufficient stock for % (available: %)', v_prod.name, v_prod.quantity;
    end if;

    v_rem := v_qty;
    v_allocs := '[]'::jsonb;
    for v_lot in
      select * from public.purchase_lots
      where product_id = v_prod.id and remaining_qty > 0
      order by purchase_date asc, created_at asc
      for update
    loop
      exit when v_rem <= 0;
      v_take := least(v_lot.remaining_qty, v_rem);
      update public.purchase_lots
      set sold_qty = sold_qty + v_take,
          remaining_qty = remaining_qty - v_take
      where id = v_lot.id;

      v_allocs := v_allocs || jsonb_build_object(
        'lotId', v_lot.id,
        'supplierId', v_lot.supplier_id,
        'supplierName', v_lot.supplier_name,
        'qty', v_take
      );
      v_rem := v_rem - v_take;
    end loop;

    update public.products
    set quantity = case when p_allow_negative then quantity - v_qty else greatest(0, quantity - v_qty) end
    where id = v_prod.id;

    insert into public.sale_items (
      sale_id, product_id, name, barcode, hsn_code, unit,
      quantity, unit_price, purchase_price, mrp, gst, total, lot_allocations
    ) values (
      v_sale_id, v_prod.id, v_item->>'name', coalesce(v_item->>'barcode', ''),
      coalesce(v_item->>'hsnCode', ''), coalesce(v_item->>'unit', 'pcs'),
      v_qty, (v_item->>'unitPrice')::numeric, coalesce((v_item->>'purchasePrice')::numeric, 0),
      coalesce((v_item->>'mrp')::numeric, 0), coalesce((v_item->>'gst')::numeric, 0),
      (v_item->>'total')::numeric, v_allocs
    );
  end loop;

  if p_customer_id is not null then
    update public.customers
    set total_purchases = total_purchases + p_grand_total
    where id = p_customer_id;
  end if;

  return v_sale_id;
end;
$$;

-- Seed initial shop settings row if empty
insert into public.shop_settings (shop_name, subtitle)
select 'PARAG ENTERPRISES', 'General Store Management System'
where not exists (select 1 from public.shop_settings);

-- ============================================================================
-- 10. Legacy & Multi-Barcode Mapping Table (Midvision, Manufacturer, Internal)
-- ============================================================================
create table if not exists public.product_barcodes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  barcode text not null unique,
  barcode_type text not null default 'midvision' check (barcode_type in ('midvision', 'manufacturer', 'internal')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_barcodes_code on public.product_barcodes (barcode);
create index if not exists idx_product_barcodes_product on public.product_barcodes (product_id);

-- ============================================================================
-- 11. Product Import History & Audit Logs
-- ============================================================================
create table if not exists public.import_history (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  total_rows integer not null default 0,
  inserted_count integer not null default 0,
  updated_count integer not null default 0,
  skipped_count integer not null default 0,
  overwrite_mode boolean not null default false,
  performed_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  performed_by text not null default '',
  created_at timestamptz not null default now()
);

alter table public.product_barcodes enable row level security;
alter table public.import_history enable row level security;
alter table public.audit_logs enable row level security;

create policy "staff_all_product_barcodes" on public.product_barcodes
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_import_history" on public.import_history
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

create policy "staff_all_audit_logs" on public.audit_logs
  for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

