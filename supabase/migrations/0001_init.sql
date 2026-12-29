-- Amar Dokan — Unified Append-Only Double-Entry Spatial Inventory Schema
-- Covers all 13 Bangladesh shop archetypes (mudir dokan, hardware, pharmacy,
-- garments, cosmetics, electronics, spare parts, restaurant, wholesale,
-- f-commerce, agri-input, optical, salon) in one clean schema.

create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- 1. Shops
create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid,
  name text not null,
  preset_type text not null default 'mudir_dokan',
  currency text not null default 'BDT',
  language text not null default 'bn',
  privacy_mode text not null default 'private_khata',
  created_at timestamptz not null default now()
);

-- 2. Actors (Owner vs Staff PIN roles)
create table if not exists actors (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  role text not null check (role in ('owner', 'staff')),
  pin_hash text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Hierarchical Spatial Locations (Zone -> Rack -> Shelf -> Jar/Drawer/Godown + Virtual)
create table if not exists locations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  parent_id uuid references locations(id) on delete set null,
  name text not null,
  informal_alias text,
  zone_type text not null default 'rack', -- zone | rack | shelf | jar | drawer | carton | godown | showcase | virtual
  anchor_photo_url text,                 -- stored ONCE as zero-cost visual anchor
  is_virtual boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_locations_shop on locations(shop_id);
create index if not exists idx_locations_name_trgm on locations using gin (name gin_trgm_ops);

-- 4. Master Items
create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  canonical_name text not null,
  category text not null default 'general',
  base_uom text not null default 'pcs', -- g | ml | pcs | ft
  reorder_point numeric not null default 5,
  sell_price numeric not null default 0,
  buy_cost numeric not null default 0,
  ref_photo_url text,
  facets_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_items_shop on items(shop_id);
create index if not exists idx_items_name_trgm on items using gin (canonical_name gin_trgm_ops);

-- 5. Self-Learning Banglish / Dialect Aliases
create table if not exists item_aliases (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  alias_text text not null,
  script text not null default 'banglish', -- bn | banglish | en | dialect
  phonetic_key text,
  learned_from_correction boolean not null default false,
  created_at timestamptz not null default now(),
  unique(shop_id, item_id, alias_text)
);

create index if not exists idx_aliases_trgm on item_aliases using gin (alias_text gin_trgm_ops);

-- 6. Locked Unit-of-Measure Conversions (carton -> dozen -> hali -> pcs, kg -> g)
create table if not exists item_uom_conversions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  from_uom text not null,
  factor_to_base numeric not null check (factor_to_base > 0),
  unique(item_id, from_uom)
);

-- 7. Optional Archetype Facets (Clothing variants, Pharmacy lots/expiry, Mobile IMEIs)
create table if not exists item_variants (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  label text not null,
  size text,
  color text,
  grade text,
  compatible_models text[],
  photo_url text
);

create table if not exists stock_lots (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  batch_no text,
  expiry_date date,
  buy_cost numeric
);

create table if not exists serial_units (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  serial_no text not null,
  warranty_until date,
  status text not null default 'in_stock'
);

-- 8. Parties (Customers & Suppliers with Baki balance)
create table if not exists parties (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  phone text,
  kind text not null check (kind in ('customer', 'supplier')),
  aliases text[] not null default '{}',
  baki_balance numeric not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_parties_trgm on parties using gin (name gin_trgm_ops);

-- 9. APPEND-ONLY IMMUTABLE INVENTORY EVENTS (Never UPDATE or DELETE!)
create table if not exists inventory_events (
  event_id uuid primary key,             -- Client-generated UUIDv7 for offline idempotency
  shop_id uuid not null references shops(id) on delete cascade,
  idempotency_key text not null unique,
  group_id uuid,                         -- Groups compound voice sales or challan imports
  event_type text not null check (
    event_type in (
      'setup_add', 'sale', 'baki_sale', 'baki_pay', 'restock',
      'transfer', 'return_in', 'damage', 'override', 'undo', 'spot_check'
    )
  ),
  item_id uuid references items(id),
  variant_id uuid references item_variants(id),
  lot_id uuid references stock_lots(id),
  serial_id uuid references serial_units(id),
  from_location_id uuid references locations(id),
  to_location_id uuid references locations(id),
  tx_qty numeric not null default 0,
  tx_uom text not null default 'pcs',
  locked_factor numeric not null default 1,
  base_qty_delta numeric not null default 0,
  unit_price numeric,
  unit_cost_snapshot numeric,
  cash_amount numeric default 0,
  baki_delta numeric default 0,
  party_id uuid references parties(id),
  actor_id uuid references actors(id),
  device_id text,
  source_channel text not null default 'voice', -- voice | image | tap
  raw_transcript text,
  confidence numeric,
  reverses_event_id uuid references inventory_events(event_id),
  created_at timestamptz not null default now()
);

create index if not exists idx_events_shop_time on inventory_events(shop_id, created_at desc);

-- 10. Materialized Stock Balances (Item x Location)
create table if not exists stock_balances (
  shop_id uuid not null references shops(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  location_id uuid not null references locations(id) on delete cascade,
  on_hand_base_qty numeric not null default 0,
  last_event_id uuid references inventory_events(event_id),
  updated_at timestamptz not null default now(),
  primary key (shop_id, item_id, location_id)
);

-- 11. Pending Drafts (Unconfirmed OCR Challans, Medium-Conf Holds, Unknown SKUs)
create table if not exists pending_drafts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  source_channel text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'discarded')),
  payload_json jsonb not null,
  raw_transcript text,
  created_at timestamptz not null default now()
);

-- Hybrid Top-K Catalog Retrieval Helper (keeps LLM prompt flat at 5-8 SKUs even for 5,000-item shops!)
create or replace function search_shop_catalog(p_shop_id uuid, p_query text, p_limit int default 8)
returns table (
  item_id uuid,
  canonical_name text,
  base_uom text,
  sell_price numeric,
  total_qty numeric,
  top_location text,
  score real
) language sql stable as $$
  with matches as (
    select
      i.id,
      greatest(
        similarity(lower(i.canonical_name), lower(p_query)),
        coalesce((
          select max(similarity(lower(a.alias_text), lower(p_query)))
          from item_aliases a
          where a.item_id = i.id
        ), 0)
      ) as score
    from items i
    where i.shop_id = p_shop_id
  )
  select
    i.id as item_id,
    i.canonical_name,
    i.base_uom,
    i.sell_price,
    coalesce(sum(sb.on_hand_base_qty), 0) as total_qty,
    coalesce(
      (select l.name from stock_balances sb2 join locations l on l.id = sb2.location_id
       where sb2.item_id = i.id and sb2.on_hand_base_qty > 0
       order by sb2.on_hand_base_qty desc limit 1),
      'Unassigned'
    ) as top_location,
    m.score
  from matches m
  join items i on i.id = m.id
  left join stock_balances sb on sb.item_id = i.id
  group by i.id, m.score
  order by m.score desc
  limit p_limit;
$$;

-- Row-Level Security baseline (enable per deployment auth strategy)
alter table shops enable row level security;
alter table locations enable row level security;
alter table items enable row level security;
alter table inventory_events enable row level security;
alter table stock_balances enable row level security;
