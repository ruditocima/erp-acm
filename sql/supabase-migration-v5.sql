-- 1. TABEL TRANSAKSI WAREHOUSE
create table if not exists public.warehouse_transactions (
  id text primary key,
  tanggal date,
  jenis_tx text not null,
  kode_barang text not null,
  nama_barang text,
  satuan text,
  qty numeric not null default 0,
  kode_project text,
  subcont_id text,
  no_dokumen text,
  keterangan text,
  created_by text,
  created_at text
);

-- 2. TABEL DOKUMEN SPK SUBCONT (ANTI-DUPLIKASI NOMOR)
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
  tanggal text,
  durasi_kerja text,
  items_json jsonb not null default '[]'::jsonb,
  total_nilai numeric not null default 0,
  status text not null default 'Draft',
  created_by text,
  created_by_id text,
  created_by_role text,
  created_at text,
  approved_by text,
  approved_by_id text,
  approved_by_role text,
  approved_at text,
  rejected_by text,
  rejected_reason text,
  notes text
);

-- 3. TABEL DOKUMEN BERITA ACARA REKONSILIASI (2-TIER APPROVAL)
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
  tanggal text,
  waspang_name text,
  jasa_rows_json jsonb not null default '[]'::jsonb,
  material_rows_json jsonb not null default '[]'::jsonb,
  summary_json jsonb not null default '{}'::jsonb,
  status text not null default 'Draft',
  created_by text,
  created_by_id text,
  created_by_role text,
  created_at text,
  approved_l1_by text,
  approved_l1_id text,
  approved_l1_role text,
  approved_l1_at text,
  approved_l2_by text,
  approved_l2_id text,
  approved_l2_role text,
  approved_l2_at text,
  rejected_by text,
  rejected_reason text
);

-- 4. KOLOM TAMBAHAN NOTIFIKASI KHUSUS ROLE & BACA PER-USER
alter table public.notifications
  add column if not exists target_roles jsonb not null default '[]'::jsonb,
  add column if not exists created_by_id text default '',
  add column if not exists read_by jsonb not null default '[]'::jsonb;

-- 5. INDEKS PERFORMA QUERY
create index if not exists idx_project_boq_kode on public.project_boq_lines (kode_project);
create index if not exists idx_subcont_boq_kode on public.subcont_boq_lines (kode_project, subcont_id);
create index if not exists idx_warehouse_tx_kode on public.warehouse_transactions (kode_project, subcont_id, kode_barang);
create index if not exists idx_waspang_kode on public.waspang_logs (kode_project);
create index if not exists idx_subcont_inv_kode on public.subcont_invoices (kode_project, subcont_id);
create index if not exists idx_spk_kode on public.spk_documents (kode_project, subcont_id);
create index if not exists idx_barekon_kode on public.ba_rekon_documents (kode_project, subcont_id);

-- 6. ROW LEVEL SECURITY (HANYA USER TERAUTENTIKASI - LAYAK PUBLIKASI)
alter table public.warehouse_transactions enable row level security;
alter table public.spk_documents enable row level security;
alter table public.ba_rekon_documents enable row level security;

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

-- 7. FUNGSI RPC AMAN UNTUK LOGIN VIA NAMA/USERNAME TANPA MEMBUKA TABEL USER_PROFILES KE ANON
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