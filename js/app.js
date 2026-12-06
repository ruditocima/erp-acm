/**
 * ACM ERP - Main Application Controller (Global Script Mode - Syntax Safe)
 * Mengatur inisialisasi sistem, navigasi sidebar, modal dinamis, dan rendering dashboard/tab.
 */
(function () {
  'use strict';

  var currentTab = 'dashboard';

  function init() {
    try {
      if (window.AppState && typeof window.AppState.init === 'function') {
        window.AppState.init();
      }
      if (window.Auth && typeof window.Auth.init === 'function') {
        window.Auth.init();
      }
      if (window.CloudSync && typeof window.CloudSync.init === 'function') {
        window.CloudSync.init();
      }

      bindGlobalEvents();
      checkAuthAndRender();
    } catch (err) {
      console.error('ACM ERP Init Error:', err);
      showToast('Terjadi kesalahan saat memuat sistem: ' + err.message, 'error');
    }
  }

  function bindGlobalEvents() {
    // Login form submit
    var loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var userEl = document.getElementById('login-username');
        var passEl = document.getElementById('login-password');
        var username = userEl ? userEl.value.trim() : '';
        var password = passEl ? passEl.value.trim() : '';

        if (window.Auth && typeof window.Auth.login === 'function') {
          var ok = window.Auth.login(username, password);
          if (ok) {
            checkAuthAndRender();
            showToast('Berhasil masuk ke sistem ACM ERP.', 'success');
          } else {
            showToast('Username atau password salah.', 'error');
          }
        }
      });
    }

    // Delegasi klik untuk tombol login cepat, navigasi sidebar, dan aksi tabel
    document.addEventListener('click', function (e) {
      var quickBtn = e.target.closest('[data-quick-role]');
      if (quickBtn) {
        var role = quickBtn.getAttribute('data-quick-role');
        handleQuickLogin(role);
        return;
      }

      var navBtn = e.target.closest('[data-tab]');
      if (navBtn) {
        e.preventDefault();
        var targetTab = navBtn.getAttribute('data-tab');
        switchTab(targetTab);
        return;
      }

      var logoutBtn = e.target.closest('#btn-logout');
      if (logoutBtn) {
        if (window.Auth && typeof window.Auth.logout === 'function') {
          window.Auth.logout();
        }
        checkAuthAndRender();
        showToast('Anda telah keluar dari sesi.', 'info');
        return;
      }

      var closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeModal();
        return;
      }

      var printBtn = e.target.closest('[data-print-type]');
      if (printBtn) {
        var pType = printBtn.getAttribute('data-print-type');
        var pId = printBtn.getAttribute('data-print-id');
        handlePrintAction(pType, pId);
        return;
      }
    });

    // Subscribe ke perubahan state global
    if (window.AppState && typeof window.AppState.subscribe === 'function') {
      window.AppState.subscribe(function () {
        var workspace = document.getElementById('app-workspace');
        if (workspace && !workspace.classList.contains('hidden')) {
          renderActiveSection();
        }
      });
    }
  }

  function handleQuickLogin(role) {
    if (window.Auth && typeof window.Auth.quickLogin === 'function') {
      window.Auth.quickLogin(role);
      checkAuthAndRender();
      showToast('Masuk sebagai divisi ' + role.toUpperCase(), 'success');
      return;
    }

    // Fallback jika Auth.quickLogin belum tersedia
    var state = getState();
    var users = state.users || [];
    var matched = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].role === role) {
        matched = users[i];
        break;
      }
    }
    if (matched && window.Auth && typeof window.Auth.login === 'function') {
      window.Auth.login(matched.username, matched.password || '123');
      checkAuthAndRender();
    }
  }

  function checkAuthAndRender() {
    var loginScreen = document.getElementById('login-screen');
    var workspace = document.getElementById('app-workspace');
    var user = window.Auth && typeof window.Auth.getCurrentUser === 'function'
      ? window.Auth.getCurrentUser()
      : null;

    if (!user) {
      if (loginScreen) loginScreen.classList.remove('hidden');
      if (workspace) workspace.classList.add('hidden');
      renderQuickLoginButtons();
      return;
    }

    if (loginScreen) loginScreen.classList.add('hidden');
    if (workspace) workspace.classList.remove('hidden');

    updateUserProfileUI(user);
    applyRolePermissions(user);
    switchTab(currentTab);
  }

  function renderQuickLoginButtons() {
    var container = document.getElementById('quick-login-grid');
    if (!container) return;

    var roles = [
      { id: 'admin', label: 'Super Admin', desc: 'Akses Penuh Semua Divisi' },
      { id: 'project', label: 'Divisi Project', desc: 'PO Owner, SPK & BoQ' },
      { id: 'waspang', label: 'Divisi Waspang', desc: 'Opname & BA Rekonsiliasi' },
      { id: 'accounting', label: 'Divisi Accounting', desc: 'Invoice Subcont & Kwitansi' },
      { id: 'doc_control', label: 'Document Control', desc: 'Checklist ATP & BAST' }
    ];

    var html = '';
    for (var i = 0; i < roles.length; i++) {
      var r = roles[i];
      html += '<button type="button" class="quick-role-btn" data-quick-role="' + r.id + '">' +
        '<strong>' + escapeHtml(r.label) + '</strong>' +
        '<span>' + escapeHtml(r.desc) + '</span>' +
        '</button>';
    }
    container.innerHTML = html;
  }

  function updateUserProfileUI(user) {
    var nameEl = document.getElementById('current-user-name');
    var roleEl = document.getElementById('current-user-role');
    var avatarEl = document.getElementById('current-user-avatar');

    if (nameEl) nameEl.textContent = user.name || user.username || 'Pengguna';
    if (roleEl) roleEl.textContent = (user.division || user.role || 'Staff').toUpperCase();
    if (avatarEl) {
      var initials = (user.name || user.username || 'U').substring(0, 2).toUpperCase();
      avatarEl.textContent = initials;
    }
  }

  function applyRolePermissions(user) {
    var navItems = document.querySelectorAll('[data-tab]');
    var role = user.role || 'admin';

    var roleAccess = {
      admin: ['dashboard', 'master-khs', 'master-subcont', 'projects', 'boq-finance', 'rekon-waspang', 'invoice-subcont', 'doc-control'],
      project: ['dashboard', 'master-khs', 'master-subcont', 'projects', 'boq-finance'],
      waspang: ['dashboard', 'projects', 'rekon-waspang'],
      accounting: ['dashboard', 'master-khs', 'boq-finance', 'invoice-subcont'],
      doc_control: ['dashboard', 'projects', 'rekon-waspang', 'doc-control']
    };

    var allowed = roleAccess[role] || roleAccess.admin;

    for (var i = 0; i < navItems.length; i++) {
      var item = navItems[i];
      var tab = item.getAttribute('data-tab');
      if (allowed.indexOf(tab) !== -1) {
        item.classList.remove('hidden');
      } else {
        item.classList.add('hidden');
      }
    }

    if (allowed.indexOf(currentTab) === -1) {
      currentTab = allowed[0] || 'dashboard';
    }
  }

  function switchTab(tabId) {
    currentTab = tabId || 'dashboard';

    // Update menu aktif di sidebar
    var navItems = document.querySelectorAll('[data-tab]');
    for (var i = 0; i < navItems.length; i++) {
      var btn = navItems[i];
      if (btn.getAttribute('data-tab') === currentTab) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }

    // Tampilkan section aktif di panel kanan
    var sections = document.querySelectorAll('.tab-section');
    for (var j = 0; j < sections.length; j++) {
      var sec = sections[j];
      if (sec.id === 'section-' + currentTab) {
        sec.classList.add('active');
        sec.classList.remove('hidden');
      } else {
        sec.classList.remove('active');
        sec.classList.add('hidden');
      }
    }

    // Update judul topbar
    var titles = {
      'dashboard': 'Dashboard Eksekutif & Ringkasan Proyek',
      'master-khs': 'Master Harga Satuan KHS (Owner vs Subcont)',
      'master-subcont': 'Database Mitra & Vendor Subcont',
      'projects': 'Manajemen PO Owner & Penerbitan SPK',
      'boq-finance': 'Rincian BoQ, Gross Margin & Log Adendum',
      'rekon-waspang': 'Validasi Opname Lapangan & BA Rekonsiliasi',
      'invoice-subcont': 'Penagihan Termin Subcont & Kwitansi Lunas',
      'doc-control': 'Document Control (Checklist ATP & BAST Owner)'
    };
    var headerTitle = document.getElementById('topbar-title');
    if (headerTitle) {
      headerTitle.textContent = titles[currentTab] || 'ACM ERP Workspace';
    }

    renderActiveSection();
  }

  function renderActiveSection() {
    try {
      switch (currentTab) {
        case 'dashboard':
          renderDashboard();
          break;
        case 'master-khs':
          if (window.MasterKHSModule && typeof window.MasterKHSModule.render === 'function') {
            window.MasterKHSModule.render();
          } else {
            renderFallbackKHS();
          }
          break;
        case 'master-subcont':
          if (window.MasterSubcontModule && typeof window.MasterSubcontModule.render === 'function') {
            window.MasterSubcontModule.render();
          } else {
            renderFallbackSubcont();
          }
          break;
        case 'projects':
          if (window.ProjectModule && typeof window.ProjectModule.render === 'function') {
            window.ProjectModule.render();
          } else {
            renderFallbackProjects();
          }
          break;
        case 'boq-finance':
          if (window.BoqFinanceModule && typeof window.BoqFinanceModule.render === 'function') {
            window.BoqFinanceModule.render();
          } else {
            renderFallbackBoq();
          }
          break;
        case 'rekon-waspang':
          if (window.RekonWaspangModule && typeof window.RekonWaspangModule.render === 'function') {
            window.RekonWaspangModule.render();
          } else {
            renderFallbackRekon();
          }
          break;
        case 'invoice-subcont':
          if (window.InvoiceSubcontModule && typeof window.InvoiceSubcontModule.render === 'function') {
            window.InvoiceSubcontModule.render();
          } else {
            renderFallbackInvoices();
          }
          break;
        case 'doc-control':
          if (window.DocControlModule && typeof window.DocControlModule.render === 'function') {
            window.DocControlModule.render();
          } else {
            renderFallbackDocControl();
          }
          break;
        default:
          renderDashboard();
      }
    } catch (err) {
      console.error('Render section error (' + currentTab + '):', err);
    }
  }

  function renderDashboard() {
    var state = getState();
    var projects = state.projects || [];
    var boqItems = state.boqItems || [];
    var invoices = state.invoices || [];
    var subconts = state.subconts || [];

    var totalPoOwner = 0;
    var totalSpkSubcont = 0;
    for (var i = 0; i < boqItems.length; i++) {
      var item = boqItems[i];
      var vol = Number(item.volume) || 0;
      totalPoOwner += vol * (Number(item.ownerPrice) || 0);
      totalSpkSubcont += vol * (Number(item.subcontPrice) || 0);
    }

    var grossMargin = totalPoOwner - totalSpkSubcont;
    var marginPct = totalPoOwner > 0 ? ((grossMargin / totalPoOwner) * 100).toFixed(1) : '0.0';

    var totalPaid = 0;
    var totalUnpaid = 0;
    for (var j = 0; j < invoices.length; j++) {
      var inv = invoices[j];
      var amt = Number(inv.amount) || 0;
      if (inv.status === 'paid') {
        totalPaid += amt;
      } else {
        totalUnpaid += amt;
      }
    }

    var kpiGrid = document.getElementById('kpi-grid');
    if (kpiGrid) {
      kpiGrid.innerHTML =
        '<div class="kpi-card kpi-blue">' +
          '<div class="kpi-label">Total Nilai PO Owner</div>' +
          '<div class="kpi-value">' + formatRp(totalPoOwner) + '</div>' +
          '<div class="kpi-sub">' + projects.length + ' Project Terdaftar</div>' +
        '</div>' +
        '<div class="kpi-card kpi-amber">' +
          '<div class="kpi-label">Total Komitmen SPK Subcont</div>' +
          '<div class="kpi-value">' + formatRp(totalSpkSubcont) + '</div>' +
          '<div class="kpi-sub">' + subconts.length + ' Mitra Vendor Aktif</div>' +
        '</div>' +
        '<div class="kpi-card kpi-green">' +
          '<div class="kpi-label">Estimasi Gross Margin</div>' +
          '<div class="kpi-value">' + formatRp(grossMargin) + '</div>' +
          '<div class="kpi-sub">Rasio Margin: ' + marginPct + '%</div>' +
        '</div>' +
        '<div class="kpi-card kpi-purple">' +
          '<div class="kpi-label">Realisasi Bayar Subcont</div>' +
          '<div class="kpi-value">' + formatRp(totalPaid) + '</div>' +
          '<div class="kpi-sub">Outstanding: ' + formatRp(totalUnpaid) + '</div>' +
        '</div>';
    }

    var tbody = document.getElementById('recent-projects-tbody');
    if (tbody) {
      if (projects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada data project.</td></tr>';
        return;
      }

      var rowsHtml = '';
      for (var k = 0; k < projects.length; k++) {
        var p = projects[k];
        var subName = findSubcontName(subconts, p.subcontId);
        var pVal = calcProjectOwnerValue(boqItems, p.id);
        var badgeClass = p.status === 'completed' ? 'badge-success' : 'badge-info';
        var statusText = p.status === 'completed' ? 'Selesai / Closing' : 'Berjalan';

        rowsHtml += '<tr>' +
          '<td><strong>' + escapeHtml(p.poNumber || '-') + '</strong><br><small>' + escapeHtml(p.spkNumber || '-') + '</small></td>' +
          '<td>' + escapeHtml(p.name || '-') + '<br><small>' + escapeHtml(p.location || '') + '</small></td>' +
          '<td>' + escapeHtml(subName) + '</td>' +
          '<td>' + formatRp(pVal) + '</td>' +
          '<td><span class="badge ' + badgeClass + '">' + statusText + '</span></td>' +
          '<td><button type="button" class="btn btn-sm btn-outline" data-print-type="spk" data-print-id="' + escapeHtml(p.id) + '">Cetak SPK</button></td>' +
        '</tr>';
      }
      tbody.innerHTML = rowsHtml;
    }
  }

  // Fallback renderers jika modul spesifik tidak ditemukan
  function renderFallbackKHS() {
    var tbody = document.getElementById('khs-tbody');
    if (!tbody) return;
    var items = getState().khsItems || [];
    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada data Master KHS.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var margin = (Number(it.ownerPrice) || 0) - (Number(it.subcontPrice) || 0);
      html += '<tr>' +
        '<td><strong>' + escapeHtml(it.code) + '</strong></td>' +
        '<td>' + escapeHtml(it.description) + '</td>' +
        '<td>' + escapeHtml(it.unit) + '</td>' +
        '<td>' + formatRp(it.ownerPrice) + '</td>' +
        '<td>' + formatRp(it.subcontPrice) + '</td>' +
        '<td><span class="badge badge-success">' + formatRp(margin) + '</span></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackSubcont() {
    var tbody = document.getElementById('subcont-tbody');
    if (!tbody) return;
    var list = getState().subconts || [];
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center">Belum ada data Mitra Subcont.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      html += '<tr>' +
        '<td><strong>' + escapeHtml(s.name) + '</strong></td>' +
        '<td>' + escapeHtml(s.pic || '-') + '</td>' +
        '<td>' + escapeHtml(s.phone || '-') + '</td>' +
        '<td>' + escapeHtml(s.bankAccount || '-') + '</td>' +
        '<td><span class="badge badge-success">' + escapeHtml(s.status || 'Aktif') + '</span></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackProjects() {
    var tbody = document.getElementById('projects-tbody');
    if (!tbody) return;
    var state = getState();
    var projects = state.projects || [];
    var subconts = state.subconts || [];
    var boqItems = state.boqItems || [];
    if (projects.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada data Project.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < projects.length; i++) {
      var p = projects[i];
      html += '<tr>' +
        '<td><strong>' + escapeHtml(p.poNumber) + '</strong><br><small>' + escapeHtml(p.spkNumber) + '</small></td>' +
        '<td>' + escapeHtml(p.name) + '</td>' +
        '<td>' + escapeHtml(findSubcontName(subconts, p.subcontId)) + '</td>' +
        '<td>' + formatRp(calcProjectOwnerValue(boqItems, p.id)) + '</td>' +
        '<td><span class="badge badge-info">' + escapeHtml(p.status || 'active') + '</span></td>' +
        '<td><button type="button" class="btn btn-sm btn-primary" data-print-type="spk" data-print-id="' + escapeHtml(p.id) + '">Cetak SPK</button></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackBoq() {
    var tbody = document.getElementById('boq-tbody');
    if (!tbody) return;
    var boqItems = getState().boqItems || [];
    if (boqItems.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada rincian BoQ.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < boqItems.length; i++) {
      var b = boqItems[i];
      var totOwner = (Number(b.volume) || 0) * (Number(b.ownerPrice) || 0);
      var totSub = (Number(b.volume) || 0) * (Number(b.subcontPrice) || 0);
      html += '<tr>' +
        '<td>' + escapeHtml(b.description || b.code) + '</td>' +
        '<td>' + (Number(b.volume) || 0) + ' ' + escapeHtml(b.unit || '') + '</td>' +
        '<td>' + formatRp(b.ownerPrice) + '</td>' +
        '<td>' + formatRp(totOwner) + '</td>' +
        '<td>' + formatRp(totSub) + '</td>' +
        '<td><span class="badge badge-success">' + formatRp(totOwner - totSub) + '</span></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackRekon() {
    var tbody = document.getElementById('rekon-tbody');
    if (!tbody) return;
    var recons = getState().reconciliations || [];
    if (recons.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center">Belum ada data Rekonsiliasi Waspang.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < recons.length; i++) {
      var r = recons[i];
      html += '<tr>' +
        '<td><strong>' + escapeHtml(r.baNumber || r.id) + '</strong></td>' +
        '<td>' + escapeHtml(r.projectId) + '</td>' +
        '<td>' + escapeHtml(r.date || '-') + '</td>' +
        '<td><span class="badge badge-success">' + escapeHtml(r.status || 'approved') + '</span></td>' +
        '<td><button type="button" class="btn btn-sm btn-primary" data-print-type="rekon" data-print-id="' + escapeHtml(r.id) + '">Cetak BA Rekon</button></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackInvoices() {
    var tbody = document.getElementById('invoice-tbody');
    if (!tbody) return;
    var invoices = getState().invoices || [];
    if (invoices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center">Belum ada data Invoice Subcont.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      var isPaid = inv.status === 'paid';
      html += '<tr>' +
        '<td><strong>' + escapeHtml(inv.invoiceNumber || inv.id) + '</strong></td>' +
        '<td>' + escapeHtml(inv.termin || 'Termin 1') + '</td>' +
        '<td>' + formatRp(inv.amount) + '</td>' +
        '<td><span class="badge ' + (isPaid ? 'badge-success' : 'badge-warning') + '">' + (isPaid ? 'LUNAS' : 'PENDING') + '</span></td>' +
        '<td><button type="button" class="btn btn-sm btn-primary" data-print-type="kwitansi" data-print-id="' + escapeHtml(inv.id) + '">Cetak Kwitansi</button></td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function renderFallbackDocControl() {
    var tbody = document.getElementById('doc-control-tbody');
    if (!tbody) return;
    var docs = getState().docControls || [];
    if (docs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center">Belum ada data Document Control.</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < docs.length; i++) {
      var d = docs[i];
      html += '<tr>' +
        '<td><strong>' + escapeHtml(d.projectId) + '</strong></td>' +
        '<td>' + (d.spkSigned ? 'Lengkap' : 'Belum') + '</td>' +
        '<td>' + (d.baRekonSigned ? 'Lengkap' : 'Belum') + '</td>' +
        '<td>' + (d.atpApproved ? 'Lengkap' : 'Belum') + '</td>' +
        '<td>' + (d.bastOwner ? 'Lengkap' : 'Belum') + '</td>' +
      '</tr>';
    }
    tbody.innerHTML = html;
  }

  function handlePrintAction(type, id) {
    if (type === 'spk' && window.PrintSPK && typeof window.PrintSPK.generate === 'function') {
      window.PrintSPK.generate(id);
    } else if (type === 'rekon' && window.PrintRekon && typeof window.PrintRekon.generate === 'function') {
      window.PrintRekon.generate(id);
    } else if (type === 'kwitansi' && window.PrintKwitansi && typeof window.PrintKwitansi.generate === 'function') {
      window.PrintKwitansi.generate(id);
    } else {
      window.print();
    }
  }

  // Modal Helpers Global
  function openModal(title, bodyHtml) {
    var backdrop = document.getElementById('global-modal-backdrop');
    var titleEl = document.getElementById('global-modal-title');
    var bodyEl = document.getElementById('global-modal-body');

    if (titleEl) titleEl.textContent = title || 'Formulir';
    if (bodyEl) bodyEl.innerHTML = bodyHtml || '';
    if (backdrop) {
      backdrop.classList.remove('hidden');
      backdrop.classList.add('active');
    }
  }

  function closeModal() {
    var backdrop = document.getElementById('global-modal-backdrop');
    if (backdrop) {
      backdrop.classList.add('hidden');
      backdrop.classList.remove('active');
    }
  }

  function showToast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:8px;';
      document.body.appendChild(container);
    }

    var toast = document.createElement('div');
    var bg = type === 'error' ? '#dc2626' : (type === 'success' ? '#059669' : '#1e293b');
    toast.style.cssText = 'background:' + bg + ';color:#fff;padding:12px 18px;border-radius:8px;font-size:13px;box-shadow:0 10px 25px rgba(0,0,0,0.18);max-width:340px;';
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 3500);
  }

  // Internal Helpers
  function getState() {
    if (window.AppState && typeof window.AppState.getState === 'function') {
      return window.AppState.getState() || {};
    }
    return {};
  }

  function formatRp(val) {
    if (window.Utils && typeof window.Utils.formatCurrency === 'function') {
      return window.Utils.formatCurrency(val);
    }
    var num = Number(val) || 0;
    return 'Rp ' + num.toLocaleString('id-ID');
  }

  function escapeHtml(str) {
    if (window.Utils && typeof window.Utils.escapeHtml === 'function') {
      return window.Utils.escapeHtml(str);
    }
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function findSubcontName(subconts, id) {
    for (var i = 0; i < subconts.length; i++) {
      if (subconts[i].id === id) return subconts[i].name;
    }
    return id || '-';
  }

  function calcProjectOwnerValue(boqItems, projectId) {
    var total = 0;
    for (var i = 0; i < boqItems.length; i++) {
      if (boqItems[i].projectId === projectId) {
        total += (Number(boqItems[i].volume) || 0) * (Number(boqItems[i].ownerPrice) || 0);
      }
    }
    return total;
  }

  // Expose Public API
  window.App = {
    init: init,
    switchTab: switchTab,
    renderActiveSection: renderActiveSection,
    openModal: openModal,
    closeModal: closeModal,
    showToast: showToast,
    checkAuthAndRender: checkAuthAndRender
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
