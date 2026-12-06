import { initSupabase, getSupabaseConfig, saveSupabaseConfig } from './config/supabase.js';
import { store } from './core/state.js';
import { getSession, setSession, clearSession, ROLE_MENUS } from './core/auth.js';
import { formatRupiah } from './core/utils.js';

import { renderProjectModule } from './modules/project.js';
import { renderSubcontModule } from './modules/subcont.js';
import { renderWaspangModule } from './modules/waspang.js';
import { renderAccountingModule } from './modules/accounting.js';
import { renderDocControlModule } from './modules/doc-control.js';

let activeRoute = 'dashboard';

document.addEventListener('DOMContentLoaded', () => {
  const connected = initSupabase();
  updateSyncIndicator(connected);

  const session = getSession();
  if (session) {
    showWorkspace(session);
  }

  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-user').value.trim();
    const role = document.getElementById('login-role').value;
    const newSession = setSession(user, role);
    showWorkspace(newSession);
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    clearSession();
    location.reload();
  });

  document.getElementById('btn-sync-now').addEventListener('click', async () => {
    const btn = document.getElementById('btn-sync-now');
    btn.textContent = 'Menyinkronkan...';
    const ok = await store.syncFromCloud();
    btn.textContent = ok ? 'Tersinkron ✓' : 'Offline / Belum Set';
    setTimeout(() => (btn.textContent = 'Sync Sekarang'), 2000);
  });

  document.getElementById('btn-open-supabase').addEventListener('click', openSupabaseModal);

  document.getElementById('btn-close-print').addEventListener('click', () => {
    document.getElementById('print-modal').classList.add('hidden');
  });

  store.subscribe(() => {
    const currentSession = getSession();
    if (currentSession) {
      updatePendingBadges(currentSession.role);
      navigate(activeRoute);
    }
  });
});

function updateSyncIndicator(isConnected) {
  const dot = document.getElementById('sync-indicator');
  if (!dot) return;
  dot.className = isConnected
    ? 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse'
    : 'w-2.5 h-2.5 rounded-full bg-slate-500';
}

function getPendingSubcontCount() {
  const data = store.get();
  return (data.subcontInvoices || []).filter(inv => inv.status !== 'LUNAS').length;
}

function updatePendingBadges(role) {
  const pendingCount = getPendingSubcontCount();

  // 1. Update Badge di Sidebar pada menu Accounting
  const accBtn = document.querySelector('.nav-btn[data-route="accounting"]');
  if (accBtn) {
    let badge = accBtn.querySelector('.sidebar-notif-badge');
    if (pendingCount > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'sidebar-notif-badge ml-2 px-2 py-0.5 text-[10px] font-extrabold bg-rose-500 text-white rounded-full animate-pulse';
        accBtn.appendChild(badge);
      }
      badge.textContent = pendingCount;
    } else if (badge) {
      badge.remove();
    }
  }

  // 2. Update Banner/Tombol Notifikasi di Header (khusus Accounting & Superadmin)
  const headerActions = document.getElementById('current-user-label')?.parentElement;
  if (!headerActions) return;

  let headerNotif = document.getElementById('header-subcont-notif');
  const canViewNotif = role === 'accounting' || role === 'superadmin';

  if (canViewNotif && pendingCount > 0) {
    if (!headerNotif) {
      headerNotif = document.createElement('button');
      headerNotif.id = 'header-subcont-notif';
      headerNotif.className = 'px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-md text-xs font-bold flex items-center gap-1.5 transition';
      headerNotif.addEventListener('click', () => navigate('accounting'));
      headerActions.insertBefore(headerNotif, headerActions.firstChild);
    }
    headerNotif.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span> <span>${pendingCount} Antrian Tagihan Baru</span>`;
  } else if (headerNotif) {
    headerNotif.remove();
  }
}

function showWorkspace(session) {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('active-role-badge').textContent = `Divisi: ${session.role.toUpperCase()}`;
  document.getElementById('current-user-label').textContent = session.user;

  renderSidebar(session.role);
  updatePendingBadges(session.role);
  const defaultPage = ROLE_MENUS[session.role][0].id;
  navigate(defaultPage);
}

function renderSidebar(role) {
  const nav = document.getElementById('sidebar-nav');
  const menus = ROLE_MENUS[role] || [];
  let currentSection = '';

  nav.innerHTML = menus.map(m => {
    let sectionHeader = '';
    if (m.section !== currentSection) {
      currentSection = m.section;
      sectionHeader = `<div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-4 mb-1 px-2">${currentSection}</div>`;
    }
    return `
      ${sectionHeader}
      <button data-route="${m.id}" class="nav-btn w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 hover:text-white transition flex items-center justify-between">
        <span>${m.label}</span>
      </button>
    `;
  }).join('');

  nav.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });
}

export function navigate(routeId) {
  activeRoute = routeId;
  const container = document.getElementById('module-container');
  const titleEl = document.getElementById('page-title');

  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('bg-blue-600', b.dataset.route === routeId);
    b.classList.toggle('text-white', b.dataset.route === routeId);
  });

  switch (routeId) {
    case 'dashboard':
      titleEl.textContent = 'Dashboard Utama • Executive Summary';
      renderDashboard(container);
      break;
    case 'project':
      titleEl.textContent = 'Master KHS, Klien & Project';
      renderProjectModule(container);
      break;
    case 'subcont':
      titleEl.textContent = 'BoQ Klien, SPK Subcont & Tagihan';
      renderSubcontModule(container);
      break;
    case 'waspang':
      titleEl.textContent = 'Update Waspang & Bukti Foto Lapangan';
      renderWaspangModule(container);
      break;
    case 'accounting':
      titleEl.textContent = 'Accounting • Invoice Klien & Pencairan Subcont';
      renderAccountingModule(container);
      break;
    case 'doccontrol':
      titleEl.textContent = 'Document Control • Status Dokumen Project';
      renderDocControlModule(container);
      break;
  }
}

function renderDashboard(container) {
  const data = store.get();
  const session = getSession();

  const totalKontrakKlien = data.projects.reduce((sum, p) => {
    const boqSum = (p.boqClient || []).reduce((s, item) => s + (item.volAkhir * (item.matPrice + item.jasaPrice)), 0);
    return sum + boqSum;
  }, 0);

  const totalSpkSubcont = data.projects.reduce((sum, p) => {
    const spkSum = (p.boqSubcont || []).reduce((s, item) => s + (item.volTarget * item.subcontPrice), 0);
    return sum + spkSum;
  }, 0);

  const subcontPaid = data.subcontInvoices
    .filter(inv => inv.status === 'LUNAS')
    .reduce((s, inv) => s + Number(inv.amount || 0), 0);

  const pendingInvs = data.subcontInvoices.filter(inv => inv.status !== 'LUNAS');
  const subcontPending = pendingInvs.reduce((s, inv) => s + Number(inv.amount || 0), 0);

  const nettCashIn = data.clientInvoices
    .filter(inv => inv.status === 'LUNAS')
    .reduce((s, inv) => s + Number(inv.nettAmount || 0), 0);

  const canVerify = session?.role === 'accounting' || session?.role === 'superadmin';

  container.innerHTML = `
    ${canVerify && pendingInvs.length > 0 ? `
      <div class="mb-6 bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <span class="px-2.5 py-1 bg-rose-600 text-white text-xs font-extrabold rounded-lg">PERLU VERIFIKASI</span>
          <div>
            <p class="text-sm font-bold text-rose-900">Terdapat ${pendingInvs.length} pengajuan tagihan subcont baru dari Divisi Project (${formatRupiah(subcontPending)})</p>
            <p class="text-xs text-rose-700">Segera periksa BAP dan lakukan proses pencairan pembayaran.</p>
          </div>
        </div>
        <button id="btn-dash-goto-acc" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition">
          Buka Antrian Pencairan →
        </button>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <p class="text-xs font-semibold text-slate-500 uppercase">Total Nilai Kontrak Klien</p>
        <p class="text-xl font-extrabold text-slate-900 mt-1">${formatRupiah(totalKontrakKlien)}</p>
        <p class="text-xs text-blue-600 mt-2">${data.projects.length} Project Aktif</p>
      </div>
      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <p class="text-xs font-semibold text-slate-500 uppercase">Komitmen SPK Subcont</p>
        <p class="text-xl font-extrabold text-amber-600 mt-1">${formatRupiah(totalSpkSubcont)}</p>
        <p class="text-xs text-slate-500 mt-2">Est. Gross Margin: ${formatRupiah(totalKontrakKlien - totalSpkSubcont)}</p>
      </div>
      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <p class="text-xs font-semibold text-slate-500 uppercase">Nett Cash & Bank (Klien)</p>
        <p class="text-xl font-extrabold text-emerald-600 mt-1">${formatRupiah(nettCashIn)}</p>
        <p class="text-xs text-slate-500 mt-2">Setelah PPh 1.75% & PPN 11%</p>
      </div>
      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <p class="text-xs font-semibold text-slate-500 uppercase">Antrian Tagihan Subcont</p>
        <p class="text-xl font-extrabold text-rose-600 mt-1">${formatRupiah(subcontPending)}</p>
        <p class="text-xs text-emerald-600 mt-2">Sudah Cair: ${formatRupiah(subcontPaid)}</p>
      </div>
    </div>

    <div class="bg-white rounded-xl border border-slate-200 p-6">
      <h3 class="font-bold text-slate-800 mb-3">Arsitektur Alur Kerja Terpadu ACM-ERP</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div class="p-4 bg-slate-50 rounded-lg border border-slate-200">
          <span class="font-bold text-blue-700">1. Project PM / Ops</span>
          <p class="text-slate-600 mt-1 text-xs">Susun BoQ Klien, alokasi SPK multi-subcont, cetak BA Rekon, dan ajukan tagihan subcont.</p>
        </div>
        <div class="p-4 bg-slate-50 rounded-lg border border-slate-200">
          <span class="font-bold text-amber-700">2. Validasi Waspang & Foto</span>
          <p class="text-slate-600 mt-1 text-xs">Tim lapangan menginput progres harian yang otomatis memvalidasi batas target SPK beserta bukti dokumentasi.</p>
        </div>
        <div class="p-4 bg-slate-50 rounded-lg border border-slate-200">
          <span class="font-bold text-emerald-700">3. Verifikasi & Pencairan Accounting</span>
          <p class="text-slate-600 mt-1 text-xs">Terima notifikasi antrian tagihan baru dari Project, cairkan pembayaran, dan terbitkan Kwitansi Lunas.</p>
        </div>
      </div>
    </div>
  `;

  const gotoAccBtn = document.getElementById('btn-dash-goto-acc');
  if (gotoAccBtn) {
    gotoAccBtn.addEventListener('click', () => navigate('accounting'));
  }
}

function openSupabaseModal() {
  const cfg = getSupabaseConfig();
  const container = document.getElementById('module-container');
  container.innerHTML = `
    <div class="max-w-xl mx-auto bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h2 class="text-lg font-bold text-slate-800 mb-1">Konfigurasi Cloud Sync (Supabase)</h2>
      <p class="text-xs text-slate-500 mb-4">Hubungkan aplikasi ke database Supabase agar data antar divisi tersinkron real-time.</p>
      
      <form id="form-supabase-cfg" class="space-y-3 text-sm">
        <div>
          <label class="block font-semibold text-xs text-slate-600 mb-1">Supabase Project URL</label>
          <input type="url" id="sb-url" value="${cfg.url}" placeholder="https://xyz.supabase.co" class="w-full px-3 py-2 border rounded-lg">
        </div>
        <div>
          <label class="block font-semibold text-xs text-slate-600 mb-1">Supabase Anon / Publishable Key</label>
          <input type="text" id="sb-key" value="${cfg.anonKey}" placeholder="eyJhbGciOi..." class="w-full px-3 py-2 border rounded-lg">
        </div>
        <div>
          <label class="block font-semibold text-xs text-slate-600 mb-1">Workspace ID (Grup Sinkronisasi)</label>
          <input type="text" id="sb-ws" value="${cfg.workspaceId}" class="w-full px-3 py-2 border rounded-lg">
        </div>
        <div class="pt-2 flex gap-2">
          <button type="submit" class="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg text-xs">Simpan & Hubungkan</button>
          <button type="button" id="btn-pull-first" class="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg text-xs">Tarik Data dari Cloud</button>
        </div>
      </form>
    </div>
  `;

  document.getElementById('form-supabase-cfg').addEventListener('submit', (e) => {
    e.preventDefault();
    saveSupabaseConfig(
      document.getElementById('sb-url').value,
      document.getElementById('sb-key').value,
      document.getElementById('sb-ws').value
    );
    updateSyncIndicator(true);
    alert('Konfigurasi Supabase tersimpan!');
    navigate('dashboard');
  });

  document.getElementById('btn-pull-first').addEventListener('click', async () => {
    const ok = await store.syncFromCloud();
    alert(ok ? 'Data berhasil ditarik dari Supabase!' : 'Gagal menarik data. Periksa URL/Key atau tabel.');
  });
}
