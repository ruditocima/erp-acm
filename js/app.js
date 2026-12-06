(function () {
  "use strict";

  var TAB_META = {
    "dashboard": {
      title: "Dashboard Utama",
      subtitle: "Ringkasan kontrak PO Owner, pagu Subcont, margin, dan status penagihan"
    },
    "master-khs": {
      title: "Master Harga Satuan KHS",
      subtitle: "Database kontrak harga satuan Owner dan pagu harga Subcont"
    },
    "master-subcont": {
      title: "Master Mitra Subcont",
      subtitle: "Data vendor pelaksana lapangan, PIC, NPWP, dan rekening pencairan"
    },
    "project": {
      title: "Project & Penerbitan SPK",
      subtitle: "Registrasi PO dari Owner, penunjukan mitra, dan cetak SPK"
    },
    "boq-finance": {
      title: "BoQ & Log Adendum",
      subtitle: "Rincian volume pekerjaan, analisis Gross Margin, dan histori adendum"
    },
    "rekon-waspang": {
      title: "Rekon Waspang (BA Opname)",
      subtitle: "Validasi volume terpasang di lapangan dan Berita Acara Rekonsiliasi"
    },
    "invoice-subcont": {
      title: "Invoice & Kwitansi Pembayaran",
      subtitle: "Penagihan termin mitra Subcont dan penerbitan kwitansi lunas"
    },
    "doc-control": {
      title: "Document Control & BAST",
      subtitle: "Checklist kelengkapan berkas ATP, OTDR, BA Rekon, dan BAST Owner"
    }
  };

  function getStateData() {
    if (window.AppState && typeof window.AppState.getState === "function") {
      return window.AppState.getState();
    }
    if (window.SeedData && typeof window.SeedData.getInitialState === "function") {
      return window.SeedData.getInitialState();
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

  function fmtRp(val) {
    if (window.Utils && typeof window.Utils.formatCurrency === "function") {
      return window.Utils.formatCurrency(val);
    }
    var num = Number(val) || 0;
    return "Rp " + num.toLocaleString("id-ID");
  }

  function esc(str) {
    if (window.Utils && typeof window.Utils.escapeHtml === "function") {
      return window.Utils.escapeHtml(str);
    }
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    var container = document.getElementById("toast-container");
    if (!container) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function openModal(title, htmlContent) {
    var modal = document.getElementById("global-modal");
    var titleEl = document.getElementById("modal-title");
    var bodyEl = document.getElementById("modal-body");
    if (!modal || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    modal.classList.remove("hidden");
  }

  function closeModal() {
    var modal = document.getElementById("global-modal");
    if (modal) modal.classList.add("hidden");
  }

  function getCurrentUser() {
    if (window.Auth && typeof window.Auth.getCurrentUser === "function") {
      return window.Auth.getCurrentUser();
    }
    try {
      var raw = localStorage.getItem("acm_erp_session");
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function applyRolePermissions(user) {
    var allowed = (user && Array.isArray(user.allowedTabs)) ? user.allowedTabs : null;
    var buttons = document.querySelectorAll("#sidebar-menu .nav-item");
    buttons.forEach(function (btn) {
      var tab = btn.getAttribute("data-tab");
      if (!allowed || allowed.indexOf("*") !== -1 || allowed.indexOf(tab) !== -1) {
        btn.classList.remove("hidden");
      } else {
        btn.classList.add("hidden");
      }
    });
  }

  function enterWorkspace(user) {
    var loginScreen = document.getElementById("login-screen");
    var workspace = document.getElementById("app-workspace");
    if (loginScreen) loginScreen.classList.add("hidden");
    if (workspace) {
      workspace.classList.remove("hidden");
      workspace.style.display = "flex";
    }

    var nameEl = document.getElementById("current-user-name");
    var roleEl = document.getElementById("current-user-role");
    var avatarEl = document.getElementById("user-avatar-initial");

    var displayName = (user && (user.name || user.fullName || user.username)) || "Administrator";
    var displayRole = (user && user.role) || "SUPER_ADMIN";

    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = displayRole.replace(/_/g, " ");
    if (avatarEl) avatarEl.textContent = displayName.substring(0, 2).toUpperCase();

    applyRolePermissions(user);
    switchTab("dashboard");
  }

  function showLoginScreen() {
    var loginScreen = document.getElementById("login-screen");
    var workspace = document.getElementById("app-workspace");
    if (workspace) {
      workspace.classList.add("hidden");
      workspace.style.display = "none";
    }
    if (loginScreen) {
      loginScreen.classList.remove("hidden");
      loginScreen.style.display = "flex";
    }
  }

  function renderDashboardFallback() {
    var state = getStateData();
    var projects = state.projects || [];
    var subconts = state.subconts || [];
    var boqItems = state.boqItems || [];
    var invoices = state.invoices || [];

    var totalOwner = 0;
    var totalSubcont = 0;

    projects.forEach(function (p) {
      var pItems = boqItems.filter(function (b) { return b.projectId === p.id; });
      if (pItems.length > 0) {
        pItems.forEach(function (item) {
          var qty = Number(item.volume || item.qty || 0);
          totalOwner += qty * Number(item.ownerPrice || 0);
          totalSubcont += qty * Number(item.subcontPrice || 0);
        });
      } else {
        totalOwner += Number(p.ownerValue || p.nilaiPo || 0);
        totalSubcont += Number(p.subcontValue || p.nilaiSpk || 0);
      }
    });

    var grossMargin = totalOwner - totalSubcont;
    var marginPct = totalOwner > 0 ? ((grossMargin / totalOwner) * 100).toFixed(1) : "0.0";
    var pendingInv = invoices.filter(function (inv) { return inv.status !== "PAID" && inv.status !== "LUNAS"; }).length;

    var kpiGrid = document.getElementById("kpi-grid");
    if (kpiGrid) {
      kpiGrid.innerHTML =
        '<div class="kpi-card">' +
          '<div class="kpi-label">Total Kontrak PO Owner</div>' +
          '<div class="kpi-value">' + fmtRp(totalOwner) + '</div>' +
          '<div class="kpi-sub">' + projects.length + ' Project Terdaftar</div>' +
        '</div>' +
        '<div class="kpi-card amber">' +
          '<div class="kpi-label">Total Pagu SPK Subcont</div>' +
          '<div class="kpi-value">' + fmtRp(totalSubcont) + '</div>' +
          '<div class="kpi-sub">' + subconts.length + ' Mitra Aktif</div>' +
        '</div>' +
        '<div class="kpi-card green">' +
          '<div class="kpi-label">Estimasi Gross Margin</div>' +
          '<div class="kpi-value">' + fmtRp(grossMargin) + '</div>' +
          '<div class="kpi-sub">Rasio Margin: ' + marginPct + '%</div>' +
        '</div>' +
        '<div class="kpi-card purple">' +
          '<div class="kpi-label">Tagihan Menunggu Bayar</div>' +
          '<div class="kpi-value">' + pendingInv + ' Invoice</div>' +
          '<div class="kpi-sub">Total ' + invoices.length + ' Termin Tercatat</div>' +
        '</div>';
    }

    var tbody = document.getElementById("dashboard-projects-tbody");
    if (tbody) {
      if (projects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Belum ada data project.</td></tr>';
        return;
      }
      tbody.innerHTML = projects.map(function (p) {
        var sub = subconts.find(function (s) { return s.id === p.subcontId; });
        var pItems = boqItems.filter(function (b) { return b.projectId === p.id; });
        var ownVal = 0;
        var subVal = 0;
        if (pItems.length > 0) {
          pItems.forEach(function (it) {
            var q = Number(it.volume || it.qty || 0);
            ownVal += q * Number(it.ownerPrice || 0);
            subVal += q * Number(it.subcontPrice || 0);
          });
        } else {
          ownVal = Number(p.ownerValue || p.nilaiPo || 0);
          subVal = Number(p.subcontValue || p.nilaiSpk || 0);
        }
        var mrg = ownVal - subVal;
        return (
          "<tr>" +
            "<td><strong>" + esc(p.poNumber || "-") + "</strong><br><small class='text-muted'>" + esc(p.spkNumber || "-") + "</small></td>" +
            "<td><strong>" + esc(p.name || p.projectName) + "</strong><br><small class='text-muted'>" + esc(p.location || p.witel || "-") + "</small></td>" +
            "<td>" + esc(sub ? sub.name : (p.subcontName || "-")) + "</td>" +
            "<td class='text-right'>" + fmtRp(ownVal) + "</td>" +
            "<td class='text-right'>" + fmtRp(subVal) + "</td>" +
            "<td class='text-right'><strong>" + fmtRp(mrg) + "</strong></td>" +
            "<td><span class='badge badge-info'>" + esc(p.status || "ON_PROGRESS") + "</span></td>" +
          "</tr>"
        );
      }).join("");
    }
  }

  function renderAllModulesSafe() {
    renderDashboardFallback();

    var state = getStateData();

    if (window.MasterKHSModule && typeof window.MasterKHSModule.render === "function") {
      try { window.MasterKHSModule.render(); } catch (e) { console.error(e); }
    } else {
      var khsBody = document.getElementById("khs-tbody");
      if (khsBody) {
        khsBody.innerHTML = (state.khs || []).map(function (k) {
          var own = Number(k.ownerPrice || 0);
          var sub = Number(k.subcontPrice || 0);
          var pct = own > 0 ? (((own - sub) / own) * 100).toFixed(1) : "0.0";
          return "<tr>" +
            "<td><strong>" + esc(k.code) + "</strong></td>" +
            "<td>" + esc(k.description || k.name) + "</td>" +
            "<td>" + esc(k.unit) + "</td>" +
            "<td class='text-right'>" + fmtRp(own) + "</td>" +
            "<td class='text-right'>" + fmtRp(sub) + "</td>" +
            "<td class='text-right'><span class='badge badge-success'>" + pct + "%</span></td>" +
            "<td class='text-center'>-</td>" +
          "</tr>";
        }).join("");
      }
    }

    if (window.MasterSubcontModule && typeof window.MasterSubcontModule.render === "function") {
      try { window.MasterSubcontModule.render(); } catch (e) { console.error(e); }
    } else {
      var subBody = document.getElementById("subcont-tbody");
      if (subBody) {
        subBody.innerHTML = (state.subconts || []).map(function (s) {
          return "<tr>" +
            "<td><strong>" + esc(s.code || s.id) + "</strong></td>" +
            "<td>" + esc(s.name) + "</td>" +
            "<td>" + esc(s.pic || "-") + "<br><small class='text-muted'>" + esc(s.phone || "-") + "</small></td>" +
            "<td>" + esc(s.npwp || "-") + "</td>" +
            "<td>" + esc(s.bankAccount || s.rekening || "-") + "</td>" +
            "<td><span class='badge badge-success'>" + esc(s.status || "AKTIF") + "</span></td>" +
            "<td class='text-center'>-</td>" +
          "</tr>";
        }).join("");
      }
    }

    if (window.ProjectModule && typeof window.ProjectModule.render === "function") {
      try { window.ProjectModule.render(); } catch (e) { console.error(e); }
    } else {
      var prjBody = document.getElementById("project-tbody");
      if (prjBody) {
        prjBody.innerHTML = (state.projects || []).map(function (p) {
          var sub = (state.subconts || []).find(function (s) { return s.id === p.subcontId; });
          return "<tr>" +
            "<td><strong>" + esc(p.poNumber || "-") + "</strong></td>" +
            "<td>" + esc(p.spkNumber || "-") + "</td>" +
            "<td>" + esc(p.name || p.projectName) + "</td>" +
            "<td>" + esc(sub ? sub.name : "-") + "</td>" +
            "<td class='text-right'>" + fmtRp(p.ownerValue || 0) + "</td>" +
            "<td class='text-right'>" + fmtRp(p.subcontValue || 0) + "</td>" +
            "<td><span class='badge badge-info'>" + esc(p.status || "ON_PROGRESS") + "</span></td>" +
            "<td class='text-center'><button type='button' class='btn btn-primary btn-xs' data-print-spk='" + esc(p.id) + "'>Cetak SPK</button></td>" +
          "</tr>";
        }).join("");
      }
    }

    if (window.BoqFinanceModule && typeof window.BoqFinanceModule.render === "function") {
      try { window.BoqFinanceModule.render(); } catch (e) { console.error(e); }
    }

    if (window.RekonWaspangModule && typeof window.RekonWaspangModule.render === "function") {
      try { window.RekonWaspangModule.render(); } catch (e) { console.error(e); }
    } else {
      var rekBody = document.getElementById("rekon-tbody");
      if (rekBody) {
        rekBody.innerHTML = (state.reconciliations || []).map(function (r) {
          return "<tr>" +
            "<td><strong>" + esc(r.baNumber || r.id) + "</strong></td>" +
            "<td>" + esc(r.projectName || r.projectId) + "</td>" +
            "<td>" + esc(r.date || "-") + "</td>" +
            "<td class='text-right'>" + fmtRp(r.spkValue || 0) + "</td>" +
            "<td class='text-right'>" + fmtRp(r.actualValue || r.rekonValue || 0) + "</td>" +
            "<td><span class='badge badge-success'>" + esc(r.status || "VERIFIED") + "</span></td>" +
            "<td class='text-center'><button type='button' class='btn btn-primary btn-xs' data-print-rekon='" + esc(r.id) + "'>Cetak BA</button></td>" +
          "</tr>";
        }).join("");
      }
    }

    if (window.InvoiceSubcontModule && typeof window.InvoiceSubcontModule.render === "function") {
      try { window.InvoiceSubcontModule.render(); } catch (e) { console.error(e); }
    } else {
      var invBody = document.getElementById("invoice-tbody");
      if (invBody) {
        invBody.innerHTML = (state.invoices || []).map(function (inv) {
          return "<tr>" +
            "<td><strong>" + esc(inv.invoiceNumber || inv.id) + "</strong></td>" +
            "<td>" + esc(inv.projectName || inv.projectId) + " (" + esc(inv.term || "Termin 1") + ")</td>" +
            "<td>" + esc(inv.subcontName || "-") + "</td>" +
            "<td class='text-right'>" + fmtRp(inv.amount || 0) + "</td>" +
            "<td>" + esc(inv.dueDate || "-") + "</td>" +
            "<td><span class='badge badge-warning'>" + esc(inv.status || "UNPAID") + "</span></td>" +
            "<td class='text-center'><button type='button' class='btn btn-primary btn-xs' data-print-kwitansi='" + esc(inv.id) + "'>Kwitansi</button></td>" +
          "</tr>";
        }).join("");
      }
    }

    if (window.DocControlModule && typeof window.DocControlModule.render === "function") {
      try { window.DocControlModule.render(); } catch (e) { console.error(e); }
    }
  }

  function switchTab(tabId) {
    if (!tabId) tabId = "dashboard";

    var allSections = document.querySelectorAll(".tab-section");
    allSections.forEach(function (sec) {
      sec.classList.remove("active");
      sec.style.display = "none";
    });

    var target = document.getElementById("tab-" + tabId);
    if (target) {
      target.classList.add("active");
      target.style.display = "block";
    }

    var navBtns = document.querySelectorAll("#sidebar-menu .nav-item");
    navBtns.forEach(function (btn) {
      if (btn.getAttribute("data-tab") === tabId) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    var meta = TAB_META[tabId] || { title: "ACM ERP", subtitle: "" };
    var titleEl = document.getElementById("page-title");
    var subEl = document.getElementById("page-subtitle");
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    renderAllModulesSafe();
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    var userInput = document.getElementById("login-username");
    var passInput = document.getElementById("login-password");
    var username = userInput ? userInput.value.trim() : "";
    var password = passInput ? passInput.value.trim() : "";

    if (window.Auth && typeof window.Auth.login === "function") {
      var res = window.Auth.login(username, password);
      if (res && res.success) {
        enterWorkspace(res.user);
        showToast("Selamat datang, " + res.user.name);
        return;
      }
      showToast((res && res.message) || "Username atau password salah");
      return;
    }

    var fallbackUser = {
      username: username || "admin",
      name: "Administrator ACM",
      role: "SUPER_ADMIN",
      allowedTabs: ["*"]
    };
    localStorage.setItem("acm_erp_session", JSON.stringify(fallbackUser));
    enterWorkspace(fallbackUser);
  }

  function handleQuickLogin(role) {
    if (window.Auth && typeof window.Auth.quickLogin === "function") {
      var res = window.Auth.quickLogin(role);
      if (res && res.success) {
        enterWorkspace(res.user);
        showToast("Login simulasi sebagai " + res.user.name);
        return;
      }
    }
    var demoUser = {
      username: role.toLowerCase(),
      name: "User " + role.replace(/_/g, " "),
      role: role,
      allowedTabs: ["*"]
    };
    localStorage.setItem("acm_erp_session", JSON.stringify(demoUser));
    enterWorkspace(demoUser);
  }

  function bindGlobalEvents() {
    var loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", handleLoginSubmit);
    }

    document.addEventListener("click", function (e) {
      var quickBtn = e.target.closest("[data-quick-role]");
      if (quickBtn) {
        handleQuickLogin(quickBtn.getAttribute("data-quick-role"));
        return;
      }

      var tabBtn = e.target.closest("[data-tab]");
      if (tabBtn) {
        switchTab(tabBtn.getAttribute("data-tab"));
        return;
      }

      var gotoBtn = e.target.closest("[data-goto-tab]");
      if (gotoBtn) {
        switchTab(gotoBtn.getAttribute("data-goto-tab"));
        return;
      }

      var spkBtn = e.target.closest("[data-print-spk]");
      if (spkBtn && window.PrintSPK && typeof window.PrintSPK.generate === "function") {
        window.PrintSPK.generate(spkBtn.getAttribute("data-print-spk"));
        return;
      }

      var rekonBtn = e.target.closest("[data-print-rekon]");
      if (rekonBtn && window.PrintRekon && typeof window.PrintRekon.generate === "function") {
        window.PrintRekon.generate(rekonBtn.getAttribute("data-print-rekon"));
        return;
      }

      var kwitansiBtn = e.target.closest("[data-print-kwitansi]");
      if (kwitansiBtn && window.PrintKwitansi && typeof window.PrintKwitansi.generate === "function") {
        window.PrintKwitansi.generate(kwitansiBtn.getAttribute("data-print-kwitansi"));
        return;
      }
    });

    var logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.Auth && typeof window.Auth.logout === "function") {
          window.Auth.logout();
        } else {
          localStorage.removeItem("acm_erp_session");
        }
        showLoginScreen();
        showToast("Anda telah keluar dari sistem.");
      });
    }

    var closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", closeModal);
    }

    var modalBackdrop = document.getElementById("global-modal");
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    var cloudBtn = document.getElementById("btn-cloud-sync");
    if (cloudBtn) {
      cloudBtn.addEventListener("click", function () {
        if (window.CloudSync && typeof window.CloudSync.openConfigModal === "function") {
          window.CloudSync.openConfigModal();
        } else {
          openModal("Pengaturan Cloud Sync Supabase", "<p>Modul Supabase siap dikonfigurasi pada <code>js/core/supabase.js</code>.</p>");
        }
      });
    }

    var resetBtn = document.getElementById("btn-reset-demo");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (window.AppState && typeof window.AppState.resetToSeed === "function") {
          window.AppState.resetToSeed();
        } else {
          localStorage.removeItem("acm_erp_state_v1");
        }
        renderAllModulesSafe();
        showToast("Data demo berhasil dikembalikan ke awal.");
      });
    }
  }

  function init() {
    if (window.AppState && typeof window.AppState.init === "function") {
      try { window.AppState.init(); } catch (e) { console.error(e); }
    }

    var moduleList = [
      window.MasterKHSModule,
      window.MasterSubcontModule,
      window.ProjectModule,
      window.BoqFinanceModule,
      window.RekonWaspangModule,
      window.InvoiceSubcontModule,
      window.DocControlModule
    ];
    moduleList.forEach(function (mod) {
      if (mod && typeof mod.init === "function") {
        try { mod.init(); } catch (e) { console.error(e); }
      }
    });

    if (window.AppState && typeof window.AppState.subscribe === "function") {
      window.AppState.subscribe(function () {
        renderAllModulesSafe();
      });
    }

    bindGlobalEvents();

    var currentUser = getCurrentUser();
    if (currentUser) {
      enterWorkspace(currentUser);
    } else {
      showLoginScreen();
    }
  }

  window.App = {
    init: init,
    switchTab: switchTab,
    openModal: openModal,
    closeModal: closeModal,
    showToast: showToast,
    renderAll: renderAllModulesSafe
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
