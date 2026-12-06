import { store } from './core/state.js';
import { login, logout, getSession, canAccessModule, getDefaultModule } from './core/auth.js';
import { renderDashboardModule } from './modules/dashboard.js';
import { renderMasterModule } from './modules/master.js';
import { renderSubcontModule } from './modules/subcont.js';
import { renderWaspangModule } from './modules/waspang.js';
import { renderWarehouseModule } from './modules/warehouse.js';
import { renderAccountingModule } from './modules/accounting.js';

let currentModule = 'dashboard';

const MODULE_META = {
  dashboard: {
    title: 'Executive Dashboard',
    subtitle: 'Ringkasan margin proyek FTTH, komitmen SPK & status arus kas',
    render: renderDashboardModule
  },
  master: {
    title: 'Master KHS & Project',
    subtitle: 'Pengelolaan data proyek, katalog designator KHS & mitra subkontraktor',
    render: renderMasterModule
  },
  project: {
    title: 'Master KHS & Project',
    subtitle: 'Pengelolaan data proyek, katalog designator KHS & mitra subkontraktor',
    render: renderMasterModule
  },
  subcont: {
    title: 'Project, SPK & Rekon Material',
    subtitle: 'Alokasi SPK subcont, rekon selisih material gudang & pengajuan tagihan',
    render: renderSubcontModule
  },
  waspang: {
    title: 'Opname & Realisasi Waspang',
    subtitle: 'Verifikasi volume pekerjaan terpasang di lapangan untuk dasar BA Rekon',
    render: renderWaspangModule
  },
  warehouse: {
    title: 'Logistik & Gudang Material',
    subtitle: 'Kontrol stok material FTTH, transaksi BAST & log mutasi gudang',
    render: renderWarehouseModule
  },
  accounting: {
    title: 'Accounting & Pencairan Dana',
    subtitle: 'Verifikasi pembayaran tagihan subcont & penagihan invoice klien',
    render: renderAccountingModule
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  if (store && typeof store.init === 'function') {
    await store.init();
  }
  bindGlobalEvents();

  const session = getSession();
  if (session) {
    showWorkspace(session);
  } else {
    showLogin();
  }
});

function showLogin() {
  const loginScreen = document.getElementById('login-screen') || document.getElementById('login-view');
  const appWrapper = document.getElementById('app-wrapper') || document.getElementById('app-view');

  if (loginScreen) loginScreen.classList.remove('hidden');
  if (appWrapper) appWrapper.classList.add('hidden');
}

function applyRolePermissions(role) {
  document.querySelectorAll('[data-nav]').forEach(btn => {
    const navKey = btn.dataset.nav;
    const isAllowed = canAccessModule(role, navKey);
    btn.classList.toggle('hidden', !isAllowed);
  });

  // Sembunyikan header grup menu di sidebar jika semua tombol di bawahnya tersembunyi
  document.querySelectorAll('[data-nav-group]').forEach(group => {
    const visibleBtns = group.querySelectorAll('[data-nav]:not(.hidden)');
    group.classList.toggle('hidden', visibleBtns.length === 0);
  });
}

function showWorkspace(session) {
  const loginScreen = document.getElementById('login-screen') || document.getElementById('login-view');
  const appWrapper = document.getElementById('app-wrapper') || document.getElementById('app-view');

  if (loginScreen) loginScreen.classList.add('hidden');
  if (appWrapper) appWrapper.classList.remove('hidden');

  const userNameEl = document.getElementById('current-user-name') || document.getElementById('user-display-name');
  const userRoleEl = document.getElementById('current-user-role') || document.getElementById('user-display-role');

  if (userNameEl) userNameEl.textContent = session.user || 'Administrator';
  if (userRoleEl) userRoleEl.textContent = (session.role || 'Management').toUpperCase();

  applyRolePermissions(session.role);

  const initialModule = canAccessModule(session.role, currentModule)
    ? currentModule
    : getDefaultModule(session.role);

  navigateTo(initialModule);
}

function navigateTo(moduleKey) {
  const session = getSession();
  if (session && !canAccessModule(session.role, moduleKey)) {
    moduleKey = getDefaultModule(session.role);
  }

  if (!MODULE_META[moduleKey]) moduleKey = 'dashboard';
  currentModule = moduleKey;

  document.querySelectorAll('[data-nav]').forEach(btn => {
    const isActive = btn.dataset.nav === moduleKey;
    btn.classList.toggle('active', isActive);
    btn.classList.toggle('bg-white/10', isActive);
    btn.classList.toggle('text-amber-400', isActive);
    btn.classList.toggle('font-bold', isActive);
  });

  const meta = MODULE_META[moduleKey];
  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;

  const container = document.getElementById('main-content') || document.getElementById('module-container');
  if (container) {
    meta.render(container);
  }
}

function bindGlobalEvents() {
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const userEl = document.getElementById('login-username') || document.getElementById('login-user');
      const passEl = document.getElementById('login-password') || document.getElementById('login-pass');
      const username = (userEl?.value || '').trim();
      const password = (passEl?.value || '').trim();
      const errBox = document.getElementById('login-error');

      const session = login(username, password);
      if (session) {
        if (errBox) errBox.classList.add('hidden');
        currentModule = getDefaultModule(session.role);
        showWorkspace(session);
      } else if (errBox) {
        errBox.textContent = 'Username atau password tidak sesuai.';
        errBox.classList.remove('hidden');
      }
    });
  }

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      logout();
      showLogin();
    });
  }

  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.nav);
      const sidebar = document.getElementById('sidebar');
      if (sidebar && window.innerWidth < 1024) {
        sidebar.classList.add('-translate-x-full');
      }
    });
  });

  const btnMobileMenu = document.getElementById('btn-mobile-menu') || document.getElementById('btn-toggle-sidebar');
  if (btnMobileMenu) {
    btnMobileMenu.addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      if (sidebar) sidebar.classList.toggle('-translate-x-full');
    });
  }

  const btnDoPrint = document.getElementById('btn-do-print');
  if (btnDoPrint) {
    btnDoPrint.addEventListener('click', () => window.print());
  }

  const btnClosePrint = document.getElementById('btn-close-print');
  if (btnClosePrint) {
    btnClosePrint.addEventListener('click', () => {
      const modal = document.getElementById('print-modal');
      if (modal) modal.classList.add('hidden');
    });
  }

  if (store && typeof store.subscribe === 'function') {
    store.subscribe(() => {
      if (getSession()) {
        navigateTo(currentModule);
      }
    });
  }
}
