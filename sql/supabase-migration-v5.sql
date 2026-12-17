-- =========================================================================
-- ACM-ERP V5.6 MIGRATION SCRIPT (IDEMPOTENT & AMAN DIJALANKAN ULANG)
-- =========================================================================

-- 1. TABEL MASTER GUDANG REGIONAL
create table if not exists public.warehouses (
  id text primary key,
  kode_gudang text not null,
  nama_gudang text not null,
  region text not null default '',
  alamat text not null default '',
  pic text not null default ''
);

-- 2. KOLOM HARGA SATUAN PADA MASTER BARANG
alter table public.master_barang
  add column if not exists harga_satuan numeric not null default 0;

-- 3. TABEL TRANSAKSI WAREHOUSE (MULTI-GUDANG, DRUM ADSS & APPROVAL BAST PM)
create table if not exists public.warehouse_transactions (
  id text primary key,
  tanggal date,
  jenis_tx text not null,
  gudang_id text default '',
  target_gudang_id text default '',
  kode_barang text not null,
  nama_barang text,
  satuan text,
  drum_id text default '',
  qty numeric not null default 0,
  kode_project text,
  subcont_id text,
  segmen text not null default '',
  no_dokumen text,
  keterangan text,
  created_by text,
  created_at text,
  status text not null default 'Approved',
  approved_by text default '',
  approved_by_id text default '',
  approved_by_role text default '',
  approved_by_jabatan text default '',
  approved_at text default '',
  rejected_by text default '',
  rejected_reason text default ''
);

alter table public.warehouse_transactions
  add column if not exists gudang_id text default '',
  add column if not exists target_gudang_id text default '',
  add column if not exists drum_id text default '',
  add column if not exists segmen text not null default '',
  add column if not exists status text not null default 'Approved',
  add column if not exists approved_by text default '',
  add column if not exists approved_by_id text default '',
  add column if not exists approved_by_role text default '',
  add column if not exists approved_by_jabatan text default '',
  add column if not exists approved_at text default '',
  add column if not exists rejected_by text default '',
  add column if not exists rejected_reason text default '';

alter table public.warehouse_transactions
  drop constraint if exists warehouse_transactions_no_dokumen_key;

-- 4. TABEL DOKUMEN SPK SUBCONT (TERPISAH PER SEGMEN & ANTI-DUPLIKASI NOMOR)
create table if not exists public.spk_documents (
  id text primary key,
  no_spk text not null unique,
  seq_period text not null,
  seq_number integer not null default 1,
  kode_project text not null,
  project_name text,
  no_po text,
  region text,
  subcont_id text not null,
  subcont_name text,
  subcont_area text,
  segmen text not null default '',
  tanggal text,
  durasi_kerja text,
  items_json jsonb not null default '[]'::jsonb,
  total_nilai numeric not null default 0,
  status text not null default 'Draft',
  created_by text,
  created_by_id text,
  created_by_role text,
  created_by_jabatan text default '',
  created_at text,
  approved_by text,
  approved_by_id text,
  approved_by_role text,
  approved_by_jabatan text default '',
  approved_at text,
  rejected_by text,
  rejected_reason text,
  notes text
);

alter table public.spk_documents
  add column if not exists segmen text not null default '',
  add column if not exists created_by_jabatan text default '',
  add column if not exists approved_by_jabatan text default '';

-- 5. TABEL DOKUMEN BERITA ACARA REKONSILIASI (2-TIER APPROVAL)
create table if not exists public.ba_rekon_documents (
  id text primary key,
  no_ba_rekon text not null unique,
  seq_period text not null,
  seq_number integer not null default 1,
  spk_id text,
  no_spk text,
  kode_project text not null,
  project_name text,
  no_po text,
  region text,
  subcont_id text not null,
  subcont_name text,
  subcont_area text,
  segmen text not null default '',
  tanggal text,
  waspang_name text,
  jasa_rows_json jsonb not null default '[]'::jsonb,
  material_rows_json jsonb not null default '[]'::jsonb,
  summary_json jsonb not null default '{}'::jsonb,
  status text not null default 'Draft',
  created_by text,
  created_by_id text,
  created_by_role text,
  created_by_jabatan text default '',
  created_at text,
  approved_l1_by text,
  approved_l1_id text,
  approved_l1_role text,
  approved_l1_jabatan text default '',
  approved_l1_at text,
  approved_l2_by text,
  approved_l2_id text,
  approved_l2_role text,
  approved_l2_jabatan text default '',
  approved_l2_at text,
  rejected_by text,
  rejected_reason text
);

alter table public.ba_rekon_documents
  add column if not exists segmen text not null default '',
  add column if not exists created_by_jabatan text default '',
  add column if not exists approved_l1_jabatan text default '',
  add column if not exists approved_l2_jabatan text default '';

-- 6. KOLOM TAMBAHAN SEGMEN, KETERANGAN & KWITANSI PADA TABEL TERKAIT
alter table public.master_projects
  add column if not exists segments jsonb not null default '[]'::jsonb;

alter table public.subcont_boq_lines
  add column if not exists segmen text not null default '';

alter table public.waspang_logs
  add column if not exists segmen text not null default '',
  add column if not exists keterangan text not null default '';

alter table public.rekon_materials
  add column if not exists segmen text not null default '';

alter table public.subcont_invoices
  add column if not exists segmen text not null default '',
  add column if not exists tanggal_bayar text default '',
  add column if not exists no_kwitansi text default '',
  add column if not exists paid_by text default '',
  add column if not exists catatan_bayar text default '';

alter table public.notifications
  add column if not exists target_roles jsonb not null default '[]'::jsonb,
  add column if not exists created_by_id text default '',
  add column if not exists read_by jsonb not null default '[]'::jsonb;

-- 7. INDEKS PERFORMA QUERY
create index if not exists idx_project_boq_kode on public.project_boq_lines (kode_project);
create index if not exists idx_subcont_boq_kode on public.subcont_boq_lines (kode_project, subcont_id);
create index if not exists idx_warehouse_tx_kode on public.warehouse_transactions (kode_project, subcont_id, kode_barang);
create index if not exists idx_warehouse_tx_doc on public.warehouse_transactions (no_dokumen, status);
create index if not exists idx_waspang_kode on public.waspang_logs (kode_project);
create index if not exists idx_subcont_inv_kode on public.subcont_invoices (kode_project, subcont_id);
create index if not exists idx_spk_kode on public.spk_documents (kode_project, subcont_id);
create index if not exists idx_barekon_kode on public.ba_rekon_documents (kode_project, subcont_id);

-- 8. ROW LEVEL SECURITY (HANYA USER TERAUTENTIKASI)
alter table public.warehouses enable row level security;
alter table public.warehouse_transactions enable row level security;
alter table public.spk_documents enable row level security;
alter table public.ba_rekon_documents enable row level security;

drop policy if exists "Allow all authenticated warehouses" on public.warehouses;
create policy "Allow all authenticated warehouses" on public.warehouses
  for all to authenticated using (true) with check (true);

drop policy if exists "allow_all_warehouse_transactions" on public.warehouse_transactions;
drop policy if exists "auth_all_warehouse_transactions" on public.warehouse_transactions;
create policy "auth_all_warehouse_transactions" on public.warehouse_transactions
  for all to authenticated using (true) with check (true);

drop policy if exists "allow_all_spk_documents" on public.spk_documents;
drop policy if exists "auth_all_spk_documents" on public.spk_documents;
create policy "auth_all_spk_documents" on public.spk_documents
  for all to authenticated using (true) with check (true);

drop policy if exists "allow_all_ba_rekon_documents" on public.ba_rekon_documents;
drop policy if exists "auth_all_ba_rekon_documents" on public.ba_rekon_documents;
create policy "auth_all_ba_rekon_documents" on public.ba_rekon_documents
  for all to authenticated using (true) with check (true);

-- 9. FUNGSI RPC AMAN UNTUK LOGIN VIA NAMA/USERNAME TANPA MEMBUKA TABEL USER_PROFILES KE ANON
create or replace function public.lookup_email_by_nama(p_nama text)
returns text
language sql
security definer
set search_path = public
as $$
  select email
  from public.user_profiles
  where lower(trim(nama)) = lower(trim(p_nama))
    and coalesce(is_active, true) = true
  limit 1;
$$;

revoke all on function public.lookup_email_by_nama(text) from public;
grant execute on function public.lookup_email_by_nama(text) to anon, authenticated;