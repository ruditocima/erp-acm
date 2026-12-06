(function () {
  'use strict';

  const TAB_META = {
    'dashboard': {
      title: 'Dashboard Utama',
      subtitle: 'Ringkasan kontrak PO Owner, pagu Subcont, estimasi margin, dan status proyek'
    },
    'master-khs': {
      title: 'Master Harga Satuan KHS',
      subtitle: 'Kelola standar harga kontrak Owner dan pagu satuan mitra Subcont'
    },
    'master-subcont': {
      title: 'Master Mitra Subcont',
      subtitle: 'Database vendor pelaksana lapangan, NPWP, dan rekening pencairan'
    },
    'projects': {
      title: 'Manajemen Project & SPK',
      subtitle: 'Registrasi PO dari Owner, penunjukan Subcont, dan cetak dokumen SPK'
    },
    'boq-finance': {
      title: 'BoQ Project & Log Adendum',
      subtitle: 'Penyusunan volume BoQ, kalkulasi Gross Margin, dan histori adendum'
    },
    'rekon-waspang': {
      title: 'Opname Lapangan & BA Rekonsiliasi',
      subtitle: 'Validasi volume realisasi Waspang dan penerbitan Berita Acara Rekon'
    },
    'invoice-subcont': {
      title: 'Invoice Subcont & Kwitansi',
      subtitle: 'Penagihan termin mitra pelaksana, pelunasan, dan cetak kwitansi'
    },
    'doc-control': {
      title: 'Document Control & Closing',
      subtitle: 'Checklist kelengkapan ATP, OTDR, BA Rekon, dan BAST Owner'
    }
  };

  let activeTab = 'dashboard';

  function formatMoney(val) {
    if (window.Utils && typeof window.Utils.formatCurrency === 'function') {
      return window.Utils.formatCurrency(val);
    }
    if (window.Utils && typeof window.Utils.formatRp === 'function') {
      return window.Utils.formatRp(val);
    }
    return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
  }

  function safeEscape(str) {
    if (window.Utils && typeof window.Utils.escapeHtml === 'function') {
      return window.Utils.escapeHtml(str);
    }
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => {
      item.remove();
    }, 3200);
  }

  function openModal(title, bodyHtml) {
    const modal = document.getElementById('global-modal');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    if (!modal || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    modal.classList.remove('hidden');
  }

  function closeModal() {
    const modal = document.getElementById('global-modal');
    if (modal) modal.classList.add('hidden');
  }

  function getStateSafe() {
    if (window.AppState && typeof window.AppState.get === 'function') {
      return window.AppState.get();
    }
    if (window.SeedData) {
      return window.SeedData;
    }
    return {
      khs: [],
      subconts: [],
      projects: [],
      boqItems: [],
      addendumLogs: [],
      reconciliations: [],
      invoices: [],
      docControls: []
    };
  }

  function calculateProjectTotals(projectId, state) {
    const items = (state.boqItems || []).filter(b => b.projectId === projectId);
    let totalOwner = 0;
    let totalSubcont = 0;
    items.forEach(item => {
      const vol = Number(item.volume || 0);
      totalOwner += vol * Number(item.ownerPrice || 0);
      totalSubcont += vol * Number(item.subcontPrice || 0);
    });
    return { totalOwner, totalSubcont, margin: totalOwner - totalSubcont };
  }

  function renderDashboard() {
    const state = getStateSafe();
    const kpiGrid = document.getElementById('kpi-grid');
    const tbody = document.getElementById('recent-projects-tbody');

    let grandOwner = 0;
    let grandSubcont = 0;
    const projects = state.projects || [];

    projects.forEach(p => {
      const totals = calculateProjectTotals(p.id, state);
      grandOwner += totals.totalOwner || Number(p.poValue || 0);
      grandSubcont += totals.totalSubcont || Number(p.spkValue || 0);
    });

    const grandMargin = grandOwner - grandSubcont;
    const marginPct = grandOwner > 0 ? ((grandMargin / grandOwner) * 100).toFixed(1) : '0.0';
    const paidInvoices = (state.invoices || []).filter(i => i.status === 'PAID')
      .reduce((acc, cur) => acc + Number(cur.amount || 0), 0);

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-card" style="border-left-color:#2563eb;">
          <div class="kpi-label">Total Nilai Kontrak (PO Owner)</div>
          <div class="kpi-value">${formatMoney(grandOwner)}</div>
          <div class="kpi-sub">${projects.length} Project Terdaftar</div>
        </div>
        <div class="kpi-card" style="border-left-color:#f59e0b;">
          <div class="kpi-label">Total Pagu Subcont (SPK)</div>
          <div class="kpi-value">${formatMoney(grandSubcont)}</div>
          <div class="kpi-sub">${(state.subconts || []).length} Mitra Aktif</div>
        </div>
        <div class="kpi-card" style="border-left-color:#16a34a;">
          <div class="kpi-label">Estimasi Gross Margin</div>
          <div class="kpi-value">${formatMoney(grandMargin)}</div>
          <div class="kpi-sub">Rasio Margin: ${marginPct}%</div>
        </div>
        <div class="kpi-card" style="border-left-color:#7c3aed;">
          <div class="kpi-label">Termin Subcont Terbayar</div>
          <div class="kpi-value">${formatMoney(paidInvoices)}</div>
          <div class="kpi-sub">${(state.invoices || []).length} Total Tagihan</div>
        </div>
      `;
    }

    if (tbody) {
      if (projects.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#64748b;">Belum ada data project. Klik "+ Kelola Project" untuk menambahkan.</td></tr>`;
      } else {
        tbody.innerHTML = projects.map(p => {
          const sub = (state.subconts || []).find(s => s.id === p.subcontId);
          const totals = calculateProjectTotals(p.id, state);
          const ownerVal = totals.totalOwner || Number(p.poValue || 0);
          const subVal = totals.totalSubcont || Number(p.spkValue || 0);
          const marginVal = ownerVal - subVal;
          const badgeClass = p.status === 'COMPLETED' ? 'badge-success' : (p.status === 'RECON' ? 'badge-warning' : 'badge-info');

          return `
            <tr>
              <td><strong>${safeEscape(p.poNumber || '-')}</strong><br><small style="color:#64748b;">${safeEscape(p.spkNumber || '-')}</small></td>
              <td><strong>${safeEscape(p.name)}</strong><br><small style="color:#64748b;">${safeEscape(p.location || '-')}</small></td>
              <td>${safeEscape(sub ? sub.name : 'Belum Ditunjuk')}</td>
              <td>${formatMoney(ownerVal)}</td>
              <td>${formatMoney(subVal)}</td>
              <td style="color:#16a34a;font-weight:600;">${formatMoney(marginVal)}</td>
              <td><span class="badge-pill ${badgeClass}">${safeEscape(p.status || 'ONGOING')}</span></td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  function renderActiveSection() {
    try {
      if (activeTab === 'dashboard') {
        renderDashboard();
      } else if (activeTab === 'master-khs' && window.MasterKHSModule && window.MasterKHSModule.render) {
        window.MasterKHSModule.render('master-khs-container');
      } else if (activeTab === 'master-subcont' && window.MasterSubcontModule && window.MasterSubcontModule.render) {
        window.MasterSubcontModule.render('master-subcont-container');
      } else if (activeTab === 'projects' && window.ProjectModule && window.ProjectModule.render) {
        window.ProjectModule.render('projects-container');
      } else if (activeTab === 'boq-finance' && window.BoqFinanceModule && window.BoqFinanceModule.render) {
        window.BoqFinanceModule.render('boq-finance-container');
      } else if (activeTab === 'rekon-waspang' && window.RekonWaspangModule && window.RekonWaspangModule.render) {
        window.RekonWaspangModule.render('rekon-waspang-container');
      } else if (activeTab === 'invoice-subcont' && window.InvoiceSubcontModule && window.InvoiceSubcontModule.render) {
        window.InvoiceSubcontModule.render('invoice-subcont-container');
      } else if (activeTab === 'doc-control' && window.DocControlModule && window.DocControlModule.render) {
        window.DocControlModule.render('doc-control-container');
      }
    } catch (err) {
      console.error('Error rendering tab:', activeTab, err);
      showToast('Terjadi kendala saat memuat modul: ' + err.message);
    }
  }

  function switchTab(tabName) {
    activeTab = tabName;

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });

    document.querySelectorAll('.tab-section').forEach(sec => {
      sec.classList.toggle('hidden', sec.id !== 'tab-' + tabName);
    });

    const meta = TAB_META[tabName] || { title: 'ACM ERP', subtitle: '' };
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    renderActiveSection();
  }

  function applyRolePermissions(user) {
    const role = (user && user.role) ? user.role : 'SUPER_ADMIN';
    document.querySelectorAll('.nav-item[data-roles]').forEach(btn => {
      const allowed = btn.getAttribute('data-roles').split(',');
      if (role === 'SUPER_ADMIN' || allowed.includes(role)) {
        btn.classList.remove('hidden');
      } else {
        btn.classList.add('hidden');
      }
    });
  }

  function enterWorkspace(user) {
    const loginScreen = document.getElementById('login-screen');
    const workspace = document.getElementById('app-workspace');
    const userBadge = document.getElementById('active-user-badge');

    if (loginScreen) loginScreen.classList.add('hidden');
    if (workspace) workspace.classList.remove('hidden');
    if (userBadge && user) {
      userBadge.textContent = `${user.name || user.username} (${user.role || 'ADMIN'})`;
    }

    applyRolePermissions(user);
    switchTab('dashboard');
  }

  function showLoginScreen() {
    const loginScreen = document.getElementById('login-screen');
    const workspace = document.getElementById('app-workspace');
    if (workspace) workspace.classList.add('hidden');
    if (loginScreen) loginScreen.classList.remove('hidden');
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const username = (document.getElementById('login-username').value || '').trim();
    const password = (document.getElementById('login-password').value || '').trim();

    if (window.Auth && typeof window.Auth.login === 'function') {
      const res = window.Auth.login(username, password);
      if (res && res.success) {
        enterWorkspace(res.user);
        showToast('Selamat datang, ' + (res.user.name || username));
      } else {
        showToast((res && res.message) || 'Username atau password salah');
      }
      return;
    }

    // Fallback login jika auth.js belum termuat
    if (username) {
      const fallbackUser = { username, name: username.toUpperCase(), role: 'SUPER_ADMIN' };
      sessionStorage.setItem('acm_fallback_user', JSON.stringify(fallbackUser));
      enterWorkspace(fallbackUser);
    }
  }

  function handleQuickLogin(username) {
    if (window.Auth && typeof window.Auth.quickLogin === 'function') {
      const res = window.Auth.quickLogin(username);
      if (res && res.success) {
        enterWorkspace(res.user);
        showToast('Login cepat sebagai ' + res.user.name);
        return;
      }
    }
    const roleMap = {
      admin: 'SUPER_ADMIN',
      project: 'PROJECT',
      waspang: 'WASPANG',
      finance: 'FINANCE',
      doc: 'DOC_CONTROL'
    };
    const fallbackUser = {
      username,
      name: username.toUpperCase(),
      role: roleMap[username] || 'SUPER_ADMIN'
    };
    sessionStorage.setItem('acm_fallback_user', JSON.stringify(fallbackUser));
    enterWorkspace(fallbackUser);
  }

  function bindEvents() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) loginForm.addEventListener('submit', handleLoginSubmit);

    document.querySelectorAll('[data-quick-user]').forEach(btn => {
      btn.addEventListener('click', () => {
        handleQuickLogin(btn.getAttribute('data-quick-user'));
      });
    });

    document.querySelectorAll('.nav-item[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (window.Auth && typeof window.Auth.logout === 'function') {
          window.Auth.logout();
        }
        sessionStorage.removeItem('acm_fallback_user');
        showLoginScreen();
        showToast('Anda telah keluar dari sesi');
      });
    }

    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    const modalBackdrop = document.getElementById('global-modal');
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', (e) => {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    const cloudBtn = document.getElementById('btn-cloud-sync');
    if (cloudBtn) {
      cloudBtn.addEventListener('click', () => {
        if (window.CloudSync && typeof window.CloudSync.openConfigModal === 'function') {
          window.CloudSync.openConfigModal();
        } else {
          showToast('Modul Cloud Sync belum dikonfigurasi.');
        }
      });
    }

    if (window.AppState && typeof window.AppState.subscribe === 'function') {
      window.AppState.subscribe(() => {
        renderActiveSection();
      });
    }
  }

  function init() {
    try {
      if (window.AppState && typeof window.AppState.init === 'function') {
        window.AppState.init();
      }
      bindEvents();

      let currentUser = null;
      if (window.Auth && typeof window.Auth.getCurrentUser === 'function') {
        currentUser = window.Auth.getCurrentUser();
      } else {
        const saved = sessionStorage.getItem('acm_fallback_user');
        if (saved) currentUser = JSON.parse(saved);
      }

      if (currentUser) {
        enterWorkspace(currentUser);
      } else {
        showLoginScreen();
      }

      if (window.CloudSync && typeof window.CloudSync.init === 'function') {
        window.CloudSync.init();
      }
    } catch (err) {
      console.error('Fatal init error:', err);
      showLoginScreen();
    }
  }

  window.App = {
    switchTab,
    renderActiveSection,
    openModal,
    closeModal,
    showToast
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
