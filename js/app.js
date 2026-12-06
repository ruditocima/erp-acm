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
  if (session) showWorkspace(session);

  document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-user').value.trim();
    const role = document.getElementById('login-role').value;
    showWorkspace(setSession(user, role));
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
    if (getSession()) navigate(activeRoute);
  });
});

function updateSyncIndicator(isConnected) {
  const dot = document.getElementById('sync-indicator');
  if (dot) dot.classList.toggle('connected', isConnected);
}

function showWorkspace(session) {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('active-role-badge').textContent = `Divisi: ${session.role.toUpperCase()}`;
  document.getElementById('current-user-label').textContent = session.user;

  renderSidebar(session.role);
  navigate(ROLE_MENUS[session.role][0].id);
}

function renderSidebar(role) {
  const nav = document.getElementById('sidebar-nav');
  const menus = ROLE_MENUS[role] || [];
  let currentSection = '';

  nav.innerHTML = menus.map(m => {
    let sectionHeader = '';
    if (m.section !== currentSection) {
      currentSection = m.section;
      sectionHeader = `<div class="nav-section">${currentSection}</div>`;
    }
    return `${sectionHeader}<button data-route="${m.id}" class="nav-btn">${m.label}</button>`;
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
    b.classList.toggle('active', b.dataset.route === routeId);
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
      titleEl.textContent = 'BoQ Klien, SPK Subcont & Rekonsiliasi';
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
  const totalKontrakKlien = data.projects.reduce((sum, p) => {
    return sum + (p.boqClient || []).reduce((s, item) => s + (item.volAkhir * (item.matPrice + item.jasaPrice)), 0);
  }, 0);
  const totalSpkSubcont = data.projects.reduce((sum, p) => {
    return sum + (p.boqSubcont || []).reduce((s, item) => s + (item.volTarget * item.subcontPrice), 0);
  }, 0);
  const subcontPaid = data.subcontInvoices.filter(i => i.status === 'LUNAS').reduce((s, i) => s + Number(i.amount || 0), 0);
  const subcontPending = data.subcontInvoices.filter(i => i.status !== 'LUNAS').reduce((s, i) => s + Number(i.amount || 0), 0);
  const nettCashIn = data.clientInvoices.filter(i => i.status === 'LUNAS').reduce((s, i) => s + Number(i.nettAmount || 0), 0);

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="card">
        <p class="kpi-label">Total Nilai Kontrak Klien</p>
        <p class="kpi-value">${formatRupiah(totalKontrakKlien)}</p>
        <p class="kpi-sub">${data.projects.length} Project Aktif</p>
      </div>
      <div class="card">
        <p class="kpi-label">Komitmen SPK Subcont</p>
        <p class="kpi-value text-amber">${formatRupiah(totalSpkSubcont)}</p>
        <p class="kpi-sub">Est. Gross Margin: ${formatRupiah(totalKontrakKlien - totalSpkSubcont)}</p>
      </div>
      <div class="card">
        <p class="kpi-label">Nett Cash & Bank (Klien)</p>
        <p class="kpi-value text-emerald">${formatRupiah(nettCashIn)}</p>
        <p class="kpi-sub">Setelah PPh 1.75% & PPN 11%</p>
      </div>
      <div class="card">
        <p class="kpi-label">Tagihan Subcont Pending</p>
        <p class="kpi-value text-rose">${formatRupiah(subcontPending)}</p>
        <p class="kpi-sub">Sudah Cair: ${formatRupiah(subcontPaid)}</p>
      </div>
    </div>
  `;
}

function openSupabaseModal() {
  const cfg = getSupabaseConfig();
  const container = document.getElementById('module-container');
  container.innerHTML = `
    <div class="card" style="max-width: 540px; margin: 0 auto;">
      <h2 class="font-bold mb-2">Konfigurasi Cloud Sync (Supabase)</h2>
      <form id="form-supabase-cfg" class="space-y-4">
        <div>
          <label class="form-label">Supabase Project URL</label>
          <input type="url" id="sb-url" value="${cfg.url}" placeholder="https://xyz.supabase.co" class="form-input">
        </div>
        <div>
          <label class="form-label">Supabase Anon Key</label>
          <input type="text" id="sb-key" value="${cfg.anonKey}" placeholder="eyJhbGciOi..." class="form-input">
        </div>
        <div>
          <label class="form-label">Workspace ID</label>
          <input type="text" id="sb-ws" value="${cfg.workspaceId}" class="form-input">
        </div>
        <div class="space-x-2">
          <button type="submit" class="btn-primary">Simpan & Hubungkan</button>
          <button type="button" id="btn-pull-first" class="btn-secondary">Tarik Data dari Cloud</button>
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
    alert(ok ? 'Data berhasil ditarik dari Supabase!' : 'Gagal menarik data.');
  });
}
