/* =========================================================
   ACM ERP - Main Application Controller
   Simpan di: acm-erp/js/app.js
   Mode: Global Script (window.App)
   ========================================================= */
window.App = (function () {
  let _activeTab = "dashboard";

  function init() {
    window.AppState.init();
    _bindAuthEvents();
    _bindNavigationEvents();
    _bindGlobalActions();

    window.AppState.subscribe(function () {
      renderActiveSection();
      renderDashboard();
    });

    const user = window.Auth.getCurrentUser();
    if (user) {
      _enterWorkspace(user);
    } else {
      _showLoginScreen();
    }
  }

  function _showLoginScreen() {
    const loginView = document.getElementById("login-screen");
    const appShell = document.getElementById("app-shell");
    if (loginView) loginView.style.display = "flex";
    if (appShell) appShell.style.display = "none";
  }

  function _enterWorkspace(user) {
    const loginView = document.getElementById("login-screen");
    const appShell = document.getElementById("app-shell");
    if (loginView) loginView.style.display = "none";
    if (appShell) appShell.style.display = "flex";

    const nameEl = document.getElementById("current-user-name");
    const divEl = document.getElementById("current-user-division");
    if (nameEl) nameEl.textContent = user.name;
    if (divEl) divEl.textContent = user.division;

    window.Auth.applyRolePermissions();
    if (window.CloudSync) window.CloudSync.connect();

    switchTab("dashboard");
    renderDashboard();
  }

  function _bindAuthEvents() {
    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.onsubmit = function (e) {
        e.preventDefault();
        const u = document.getElementById("login-username").value;
        const p = document.getElementById("login-password").value;
        const res = window.Auth.login(u, p);
        if (res.ok) {
          _enterWorkspace(res.user);
        } else {
          showToast(res.message, "error");
        }
      };
    }

    document.querySelectorAll("[data-quick-role]").forEach(function (btn) {
      btn.onclick = function () {
        const role = btn.getAttribute("data-quick-role");
        if (window.Auth.quickLogin(role)) {
          _enterWorkspace(window.Auth.getCurrentUser());
        }
      };
    });

    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.onclick = function () {
        window.Auth.logout();
        _showLoginScreen();
      };
    }
  }

  function _bindNavigationEvents() {
    document.querySelectorAll("[data-nav-target]").forEach(function (btn) {
      btn.onclick = function (e) {
        e.preventDefault();
        const target = btn.getAttribute("data-nav-target");
        switchTab(target);
      };
    });

    const mobileToggle = document.getElementById("btn-toggle-sidebar");
    if (mobileToggle) {
      mobileToggle.onclick = function () {
        const sidebar = document.querySelector(".sidebar");
        if (sidebar) sidebar.classList.toggle("open");
      };
    }
  }

  function _bindGlobalActions() {
    const btnCloud = document.getElementById("btn-cloud-settings");
    if (btnCloud) {
      btnCloud.onclick = function () {
        if (window.CloudSync) window.CloudSync.openSettingsModal();
      };
    }

    const btnReset = document.getElementById("btn-reset-demo");
    if (btnReset) {
      btnReset.onclick = function () {
        if (confirm("Kembalikan seluruh data ke contoh awal (Seed Data)?")) {
          window.AppState.resetToSeed();
          showToast("Data demo berhasil direset.");
        }
      };
    }

    const modalClose = document.getElementById("modal-close-btn");
    const modalBackdrop = document.getElementById("global-modal");
    if (modalClose) modalClose.onclick = closeModal;
    if (modalBackdrop) {
      modalBackdrop.onclick = function (e) {
        if (e.target === modalBackdrop) closeModal();
      };
    }
  }

  function switchTab(tabName) {
    if (!window.Auth.canAccess(tabName)) {
      tabName = "dashboard";
    }
    _activeTab = tabName;

    document.querySelectorAll("[data-nav-target]").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-nav-target") === tabName);
    });

    document.querySelectorAll(".tab-section").forEach(function (sec) {
      sec.style.display = sec.id === "section-" + tabName ? "block" : "none";
    });

    const sidebar = document.querySelector(".sidebar");
    if (sidebar) sidebar.classList.remove("open");

    renderActiveSection();
  }

  function renderActiveSection() {
    if (_activeTab === "dashboard") renderDashboard();
    if (_activeTab === "master-khs" && window.MasterKHSModule) window.MasterKHSModule.render();
    if (_activeTab === "master-subcont" && window.MasterSubcontModule) window.MasterSubcontModule.render();
    if (_activeTab === "projects" && window.ProjectModule) window.ProjectModule.render();
    if (_activeTab === "boq-finance" && window.BoqFinanceModule) window.BoqFinanceModule.render();
    if (_activeTab === "rekon-waspang" && window.RekonWaspangModule) window.RekonWaspangModule.render();
    if (_activeTab === "invoice-subcont" && window.InvoiceSubcontModule) window.InvoiceSubcontModule.render();
    if (_activeTab === "doc-control" && window.DocControlModule) window.DocControlModule.render();
  }

  function renderDashboard() {
    const state = window.AppState.get();
    const khsMap = {};
    (state.khs || []).forEach(function (k) { khsMap[k.id] = k; });

    let totalOwner = 0;
    let totalSubcont = 0;
    (state.boqItems || []).forEach(function (b) {
      const k = khsMap[b.khsId];
      if (k) {
        totalOwner += Number(b.volume || 0) * Number(k.ownerPrice || 0);
        totalSubcont += Number(b.volume || 0) * Number(k.subcontPrice || 0);
      }
    });

    const grossMargin = totalOwner - totalSubcont;
    const marginPct = totalOwner > 0 ? ((grossMargin / totalOwner) * 100).toFixed(1) : "0.0";

    const paidTotal = (state.invoices || [])
      .filter(function (i) { return i.status === "Lunas"; })
      .reduce(function (acc, i) { return acc + Number(i.amount || 0); }, 0);

    const unpaidTotal = (state.invoices || [])
      .filter(function (i) { return i.status !== "Lunas"; })
      .reduce(function (acc, i) { return acc + Number(i.amount || 0); }, 0);

    _setText("kpi-total-projects", (state.projects || []).length + " Project");
    _setText("kpi-owner-value", window.Utils.formatCurrency(totalOwner));
    _setText("kpi-subcont-value", window.Utils.formatCurrency(totalSubcont));
    _setText("kpi-gross-margin", window.Utils.formatCurrency(grossMargin) + " (" + marginPct + "%)");
    _setText("kpi-paid-invoice", window.Utils.formatCurrency(paidTotal));
    _setText("kpi-unpaid-invoice", window.Utils.formatCurrency(unpaidTotal));

    const tbody = document.getElementById("dashboard-project-tbody");
    if (tbody) {
      const subMap = {};
      (state.subconts || []).forEach(function (s) { subMap[s.id] = s.name; });

      tbody.innerHTML = (state.projects || []).map(function (p) {
        let pOwner = 0;
        let pSub = 0;
        (state.boqItems || []).filter(function (b) { return b.projectId === p.id; }).forEach(function (b) {
          const k = khsMap[b.khsId];
          if (k) {
            pOwner += Number(b.volume || 0) * Number(k.ownerPrice || 0);
            pSub += Number(b.volume || 0) * Number(k.subcontPrice || 0);
          }
        });
        return (
          "<tr>" +
          "<td><strong>" + window.Utils.escapeHtml(p.poNumber) + "</strong><br><small class='text-muted'>" + window.Utils.escapeHtml(p.spkNumber) + "</small></td>" +
          "<td>" + window.Utils.escapeHtml(p.name) + "<br><small class='text-muted'>" + window.Utils.escapeHtml(p.owner) + " • " + window.Utils.escapeHtml(p.area) + "</small></td>" +
          "<td>" + window.Utils.escapeHtml(subMap[p.subcontId] || "-") + "</td>" +
          "<td class='text-right'>" + window.Utils.formatCurrency(pOwner) + "</td>" +
          "<td class='text-right'>" + window.Utils.formatCurrency(pSub) + "</td>" +
          "<td><span class='badge badge-info'>" + window.Utils.escapeHtml(p.status) + " (" + (p.progress || 0) + "%)</span></td>" +
          "</tr>"
        );
      }).join("");
    }
  }

  function _setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function openModal(title, bodyHtml) {
    const modal = document.getElementById("global-modal");
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    if (!modal || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    modal.style.display = "flex";
  }

  function closeModal() {
    const modal = document.getElementById("global-modal");
    if (modal) modal.style.display = "none";
  }

  function showToast(msg, type) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = "toast-item " + (type || "success");
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(function () {
      toast.remove();
    }, 3200);
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    init: init,
    switchTab: switchTab,
    renderDashboard: renderDashboard,
    openModal: openModal,
    closeModal: closeModal,
    showToast: showToast
  };
})();
