(function () {
  const TAB_META = {
    "dashboard": {
      title: "Dashboard Utama",
      subtitle: "Ringkasan kinerja proyek, realisasi opname, dan arus kas subkontraktor"
    },
    "master-khs": {
      title: "Master Harga Satuan KHS",
      subtitle: "Database standar harga kontrak Owner dan pagu pelaksana Subcont"
    },
    "master-subcont": {
      title: "Master Mitra Subkontraktor",
      subtitle: "Pengelolaan data legalitas mitra, PIC lapangan, dan rekening termin"
    },
    "projects": {
      title: "Manajemen Project & SPK",
      subtitle: "Registrasi PO Owner, penunjukan subcont, dan penerbitan SPK"
    },
    "boq-finance": {
      title: "BoQ & Log Adendum",
      subtitle: "Rincian volume pekerjaan kontrak, kalkulasi gross margin, dan riwayat adendum"
    },
    "rekon-waspang": {
      title: "Rekonsiliasi Opname Waspang",
      subtitle: "Validasi volume terpasang aktual lapangan dan cetak Berita Acara Rekon"
    },
    "invoice-subcont": {
      title: "Invoice Termin & Kwitansi",
      subtitle: "Penagihan termin mitra subcont, pelunasan, dan cetak kwitansi resmi"
    },
    "doc-control": {
      title: "Document Control & Closing",
      subtitle: "Checklist kelengkapan dokumen SPK, BA Rekon, ATP/OTDR, dan BAST Owner"
    }
  };

  function init() {
    bindAuthEvents();
    bindNavigationEvents();
    bindModalEvents();

    const user = window.Auth && window.Auth.getCurrentUser ? window.Auth.getCurrentUser() : null;
    if (user) {
      enterWorkspace(user);
    } else {
      showLogin();
    }

    if (window.AppState && typeof window.AppState.subscribe === "function") {
      window.AppState.subscribe(function () {
        const activeBtn = document.querySelector(".nav-item.active");
        const activeTab = activeBtn ? activeBtn.getAttribute("data-tab") : "dashboard";
        renderTab(activeTab);
      });
    }
  }

  function showLogin() {
    const loginEl = document.getElementById("login-screen");
    const appEl = document.getElementById("app-workspace");
    if (loginEl) loginEl.classList.remove("hidden");
    if (appEl) appEl.classList.add("hidden");
  }

  function enterWorkspace(user) {
    const loginEl = document.getElementById("login-screen");
    const appEl = document.getElementById("app-workspace");
    if (loginEl) loginEl.classList.add("hidden");
    if (appEl) appEl.classList.remove("hidden");

    const fullNameEl = document.getElementById("user-fullname");
    const roleEl = document.getElementById("user-role-badge");
    const avatarEl = document.getElementById("user-avatar");

    const name = user.name || user.username || "User";
    const role = (user.role || "ADMIN").toUpperCase();

    if (fullNameEl) fullNameEl.textContent = name;
    if (roleEl) roleEl.textContent = role;
    if (avatarEl) avatarEl.textContent = name.substring(0, 2).toUpperCase();

    applyRolePermissions(role);
    switchTab("dashboard");
  }

  function applyRolePermissions(role) {
    const navItems = document.querySelectorAll(".nav-item");
    navItems.forEach(function (btn) {
      const tab = btn.getAttribute("data-tab");
      if (window.Auth && typeof window.Auth.canAccessTab === "function") {
        btn.style.display = window.Auth.canAccessTab(role, tab) ? "flex" : "none";
      } else {
        btn.style.display = "flex";
      }
    });
  }

  function bindAuthEvents() {
    const form = document.getElementById("login-form");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const username = document.getElementById("login-username").value.trim();
        const password = document.getElementById("login-password").value.trim();

        if (window.Auth && typeof window.Auth.login === "function") {
          const res = window.Auth.login(username, password);
          if (res && res.success) {
            enterWorkspace(res.user);
            showToast("Selamat datang, " + res.user.name);
          } else {
            alert(res && res.message ? res.message : "Username atau password salah!");
          }
        } else {
          enterWorkspace({ name: username || "Administrator", role: "SUPER_ADMIN" });
        }
      });
    }

    document.querySelectorAll(".btn-quick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const u = btn.getAttribute("data-user");
        if (window.Auth && typeof window.Auth.login === "function") {
          const res = window.Auth.login(u, "123");
          if (res && res.success) {
            enterWorkspace(res.user);
            showToast("Login sebagai " + res.user.name);
            return;
          }
        }
        enterWorkspace({ name: btn.textContent, role: u.toUpperCase() });
      });
    });

    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.Auth && typeof window.Auth.logout === "function") {
          window.Auth.logout();
        }
        showLogin();
      });
    }

    const syncBtn = document.getElementById("btn-cloud-sync");
    if (syncBtn) {
      syncBtn.addEventListener("click", function () {
        if (window.CloudSync && typeof window.CloudSync.openSettingsModal === "function") {
          window.CloudSync.openSettingsModal();
        } else {
          showToast("Mode penyimpanan lokal aktif.");
        }
      });
    }
  }

  function bindNavigationEvents() {
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const tab = btn.getAttribute("data-tab");
        if (tab) switchTab(tab);
      });
    });
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });

    document.querySelectorAll(".tab-section").forEach(function (sec) {
      sec.classList.toggle("active", sec.id === "tab-" + tabName);
    });

    const meta = TAB_META[tabName] || { title: "ACM ERP", subtitle: "" };
    const titleEl = document.getElementById("page-title");
    const subEl = document.getElementById("page-subtitle");
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    renderTab(tabName);
  }

  function renderTab(tabName) {
    try {
      if (tabName === "dashboard") {
        renderDashboard();
      } else if (tabName === "master-khs") {
        if (window.MasterKHSModule && window.MasterKHSModule.render) window.MasterKHSModule.render();
        else renderFallbackKHS();
      } else if (tabName === "master-subcont") {
        if (window.MasterSubcontModule && window.MasterSubcontModule.render) window.MasterSubcontModule.render();
        else renderFallbackSubcont();
      } else if (tabName === "projects") {
        if (window.ProjectModule && window.ProjectModule.render) window.ProjectModule.render();
        else renderFallbackProjects();
      } else if (tabName === "boq-finance") {
        if (window.BoqFinanceModule && window.BoqFinanceModule.render) window.BoqFinanceModule.render();
        else renderFallbackBoq();
      } else if (tabName === "rekon-waspang") {
        if (window.RekonWaspangModule && window.RekonWaspangModule.render) window.RekonWaspangModule.render();
        else renderFallbackRekon();
      } else if (tabName === "invoice-subcont") {
        if (window.InvoiceSubcontModule && window.InvoiceSubcontModule.render) window.InvoiceSubcontModule.render();
        else renderFallbackInvoices();
      } else if (tabName === "doc-control") {
        if (window.DocControlModule && window.DocControlModule.render) window.DocControlModule.render();
        else renderFallbackDocControl();
      }
    } catch (err) {
      console.error("Render error on tab " + tabName + ":", err);
    }
  }

  function getStateData() {
    if (window.AppState && typeof window.AppState.getState === "function") {
      return window.AppState.getState();
    }
    return window.SeedData || { projects: [], khs: [], subconts: [], boqItems: [], recons: [], invoices: [], docControls: [] };
  }

  function fmtRp(val) {
    if (window.Utils && typeof window.Utils.formatCurrency === "function") {
      return window.Utils.formatCurrency(val);
    }
    return "Rp " + Number(val || 0).toLocaleString("id-ID");
  }

  function renderDashboard() {
    const state = getStateData();
    const projects = state.projects || [];
    const boqItems = state.boqItems || [];
    const invoices = state.invoices || [];
    const subconts = state.subconts || [];

    let totalOwner = 0;
    let totalSubcont = 0;

    projects.forEach(function (p) {
      const items = boqItems.filter(function (b) { return b.projectId === p.id; });
      if (items.length > 0) {
        items.forEach(function (it) {
          totalOwner += (Number(it.volume) || 0) * (Number(it.ownerPrice) || 0);
          totalSubcont += (Number(it.volume) || 0) * (Number(it.subcontPrice) || 0);
        });
      } else {
        totalOwner += Number(p.ownerValue || 0);
        totalSubcont += Number(p.subcontValue || 0);
      }
    });

    const estMargin = totalOwner - totalSubcont;
    const paidInvoices = invoices.filter(function (i) { return i.status === "PAID"; })
      .reduce(function (acc, i) { return acc + Number(i.amount || 0); }, 0);

    const kpiGrid = document.getElementById("kpi-grid");
    if (kpiGrid) {
      kpiGrid.innerHTML = [
        '<div class="kpi-card">',
        '  <div class="kpi-label">Total Nilai Kontrak (PO Owner)</div>',
        '  <div class="kpi-value">' + fmtRp(totalOwner) + '</div>',
        '  <div class="kpi-sub">' + projects.length + ' Project Terdaftar</div>',
        '</div>',
        '<div class="kpi-card amber">',
        '  <div class="kpi-label">Total Pagu SPK Subcont</div>',
        '  <div class="kpi-value">' + fmtRp(totalSubcont) + '</div>',
        '  <div class="kpi-sub">' + subconts.length + ' Mitra Aktif</div>',
        '</div>',
        '<div class="kpi-card green">',
        '  <div class="kpi-label">Estimasi Gross Margin</div>',
        '  <div class="kpi-value">' + fmtRp(estMargin) + '</div>',
        '  <div class="kpi-sub">Selisih PO Owner vs SPK Subcont</div>',
        '</div>',
        '<div class="kpi-card purple">',
        '  <div class="kpi-label">Termin Subcont Terbayar</div>',
        '  <div class="kpi-value">' + fmtRp(paidInvoices) + '</div>',
        '  <div class="kpi-sub">' + invoices.length + ' Total Pengajuan Invoice</div>',
        '</div>'
      ].join("");
    }

    const tbody = document.getElementById("recent-projects-tbody");
    if (tbody) {
      if (projects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">Belum ada data project.</td></tr>';
        return;
      }
      tbody.innerHTML = projects.map(function (p) {
        const sub = subconts.find(function (s) { return s.id === p.subcontId; });
        const items = boqItems.filter(function (b) { return b.projectId === p.id; });
        let vOwner = Number(p.ownerValue || 0);
        let vSub = Number(p.subcontValue || 0);
        if (items.length > 0) {
          vOwner = items.reduce(function (s, it) { return s + (Number(it.volume) * Number(it.ownerPrice)); }, 0);
          vSub = items.reduce(function (s, it) { return s + (Number(it.volume) * Number(it.subcontPrice)); }, 0);
        }
        const margin = vOwner - vSub;
        return [
          "<tr>",
          "  <td><strong>" + (p.poNumber || p.id) + "</strong><br><small>" + (p.spkNumber || "-") + "</small></td>",
          "  <td>" + (p.name || "-") + "<br><small>" + (p.location || "") + "</small></td>",
          "  <td>" + (sub ? sub.name : "-") + "</td>",
          '  <td class="text-right">' + fmtRp(vOwner) + "</td>",
          '  <td class="text-right">' + fmtRp(vSub) + "</td>",
          '  <td class="text-right"><strong>' + fmtRp(margin) + "</strong></td>",
          '  <td><span class="badge badge-blue">' + (p.status || "ON_PROGRESS") + "</span></td>",
          "</tr>"
        ].join("");
      }).join("");
    }
  }

  function renderFallbackKHS() {
    const tbody = document.getElementById("khs-tbody");
    if (!tbody) return;
    const list = getStateData().khs || [];
    tbody.innerHTML = list.map(function (k) {
      const marginPct = k.ownerPrice > 0 ? (((k.ownerPrice - k.subcontPrice) / k.ownerPrice) * 100).toFixed(1) : 0;
      return "<tr><td><strong>" + k.code + "</strong></td><td>" + k.description + "</td><td>" + k.unit +
        '</td><td class="text-right">' + fmtRp(k.ownerPrice) + '</td><td class="text-right">' + fmtRp(k.subcontPrice) +
        '</td><td class="text-right">' + marginPct + '%</td><td class="text-center">-</td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Data KHS kosong.</td></tr>';
  }

  function renderFallbackSubcont() {
    const tbody = document.getElementById("subcont-tbody");
    if (!tbody) return;
    const list = getStateData().subconts || [];
    tbody.innerHTML = list.map(function (s) {
      return "<tr><td>" + s.id + "</td><td><strong>" + s.name + "</strong></td><td>" + (s.pic || "-") + " (" + (s.phone || "-") + ")</td><td>" +
        (s.npwp || "-") + "</td><td>" + (s.bankAccount || "-") + '</td><td><span class="badge badge-green">' + (s.status || "AKTIF") + '</span></td><td class="text-center">-</td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Data Subcont kosong.</td></tr>';
  }

  function renderFallbackProjects() {
    const tbody = document.getElementById("projects-tbody");
    if (!tbody) return;
    const state = getStateData();
    const list = state.projects || [];
    tbody.innerHTML = list.map(function (p) {
      const sub = (state.subconts || []).find(function (s) { return s.id === p.subcontId; });
      return "<tr><td><strong>" + (p.poNumber || p.id) + "</strong><br><small>" + (p.spkNumber || "-") + "</small></td><td>" + p.name +
        "</td><td>" + (sub ? sub.name : "-") + '</td><td class="text-right">' + fmtRp(p.ownerValue) + '</td><td class="text-right">' + fmtRp(p.subcontValue) +
        '</td><td><span class="badge badge-blue">' + p.status + '</span></td><td class="text-center"><button class="btn btn-xs btn-outline" onclick="window.PrintSPK && window.PrintSPK.generate('' + p.id + '')">Cetak SPK</button></td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Data Project kosong.</td></tr>';
  }

  function renderFallbackBoq() {
    const tbody = document.getElementById("boq-tbody");
    if (!tbody) return;
    const list = getStateData().boqItems || [];
    tbody.innerHTML = list.map(function (b) {
      return "<tr><td>" + b.khsCode + "</td><td>" + b.description + "</td><td>" + b.unit + '</td><td class="text-right">' + b.volume +
        '</td><td class="text-right">' + fmtRp(b.volume * b.ownerPrice) + '</td><td class="text-right">' + fmtRp(b.volume * b.subcontPrice) + '</td><td class="text-center">-</td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Item BoQ kosong.</td></tr>';
  }

  function renderFallbackRekon() {
    const tbody = document.getElementById("rekon-tbody");
    if (!tbody) return;
    const state = getStateData();
    const list = state.recons || [];
    tbody.innerHTML = list.map(function (r) {
      return "<tr><td><strong>" + (r.baNumber || r.id) + "</strong></td><td>" + r.projectId + "</td><td>-</td>" +
        '<td class="text-right">' + fmtRp(r.contractValue) + '</td><td class="text-right">' + fmtRp(r.actualValue) +
        '</td><td><span class="badge badge-amber">' + r.status + '</span></td><td class="text-center"><button class="btn btn-xs btn-outline" onclick="window.PrintRekon && window.PrintRekon.generate('' + r.id + '')">Cetak BA</button></td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Data Rekon kosong.</td></tr>';
  }

  function renderFallbackInvoices() {
    const tbody = document.getElementById("invoice-tbody");
    if (!tbody) return;
    const list = getStateData().invoices || [];
    tbody.innerHTML = list.map(function (inv) {
      return "<tr><td><strong>" + (inv.invoiceNumber || inv.id) + "</strong></td><td>" + inv.projectId + "</td><td>" + inv.subcontId +
        "</td><td>" + (inv.term || "Termin 1") + '</td><td class="text-right">' + fmtRp(inv.amount) +
        '</td><td><span class="badge badge-green">' + inv.status + '</span></td><td class="text-center"><button class="btn btn-xs btn-outline" onclick="window.PrintKwitansi && window.PrintKwitansi.generate('' + inv.id + '')">Kwitansi</button></td></tr>';
    }).join("") || '<tr><td colspan="7" class="text-center">Data Invoice kosong.</td></tr>';
  }

  function renderFallbackDocControl() {
    const tbody = document.getElementById("doc-control-tbody");
    if (!tbody) return;
    const state = getStateData();
    const projects = state.projects || [];
    tbody.innerHTML = projects.map(function (p) {
      return "<tr><td>" + (p.poNumber || p.id) + "</td><td>" + p.name +
        '</td><td class="text-center">✅</td><td class="text-center">✅</td><td class="text-center">⏳</td><td class="text-center">⏳</td><td class="text-center">⏳</td><td><span class="badge badge-amber">40%</span></td></tr>';
    }).join("") || '<tr><td colspan="8" class="text-center">Belum ada data project.</td></tr>';
  }

  function bindModalEvents() {
    const closeBtn = document.getElementById("modal-close");
    const backdrop = document.getElementById("app-modal");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target === backdrop) closeModal();
      });
    }
  }

  function openModal(title, htmlContent) {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    const modalEl = document.getElementById("app-modal");
    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.innerHTML = htmlContent;
    if (modalEl) modalEl.classList.remove("hidden");
  }

  function closeModal() {
    const modalEl = document.getElementById("app-modal");
    if (modalEl) modalEl.classList.add("hidden");
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3200);
  }

  window.App = {
    init: init,
    switchTab: switchTab,
    openModal: openModal,
    closeModal: closeModal,
    showToast: showToast,
    renderDashboard: renderDashboard
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
