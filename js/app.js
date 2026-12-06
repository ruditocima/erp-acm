(function () {
  "use strict";

  const TAB_META = {
    "dashboard": {
      title: "Dashboard Utama",
      subtitle: "Ringkasan kontrak PO Owner, pagu Subcont, progres lapangan, dan arus kas termin."
    },
    "master-khs": {
      title: "Master Harga Satuan KHS",
      subtitle: "Database tarif kontrak Owner vs pagu Subcont dan kalkulasi margin standar."
    },
    "master-subcont": {
      title: "Master Mitra Subcont",
      subtitle: "Database vendor pelaksana lapangan, legalitas NPWP, dan rekening pembayaran."
    },
    "project": {
      title: "Project & Penerbitan SPK",
      subtitle: "Manajemen PO masuk dari Owner, penunjukan mitra Subcont, dan cetak SPK."
    },
    "boq-finance": {
      title: "BoQ & Log Adendum",
      subtitle: "Penyusunan rincian Bill of Quantity, analisis gross margin, dan audit perubahan."
    },
    "rekon-waspang": {
      title: "Rekonsiliasi & Opname Waspang",
      subtitle: "Validasi volume terpasang di lapangan dan penerbitan Berita Acara Rekonsiliasi."
    },
    "invoice-subcont": {
      title: "Invoice & Termin Subcont",
      subtitle: "Pengelolaan penagihan termin mitra, pelunasan, dan cetak Kwitansi Lunas."
    },
    "doc-control": {
      title: "Document Control & BAST",
      subtitle: "Checklist kelengkapan dokumen closing project sebelum penagihan akhir."
    }
  };

  let activeTab = "dashboard";

  function fmtRp(val) {
    if (window.Utils && typeof window.Utils.formatCurrency === "function") {
      return window.Utils.formatCurrency(val);
    }
    const num = Number(val) || 0;
    return "Rp " + num.toLocaleString("id-ID");
  }

  function esc(str) {
    if (window.Utils && typeof window.Utils.escapeHtml === "function") {
      return window.Utils.escapeHtml(str);
    }
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getState() {
    if (window.AppState && typeof window.AppState.get === "function") {
      return window.AppState.get();
    }
    if (window.SeedData && typeof window.SeedData.getInitialState === "function") {
      return window.SeedData.getInitialState();
    }
    return { khs: [], subconts: [], projects: [], boqItems: [], addendums: [], recons: [], invoices: [], docControls: [] };
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, htmlContent) {
    const modal = document.getElementById("global-modal");
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    if (!modal || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    modal.classList.remove("hidden");
  }

  function closeModal() {
    const modal = document.getElementById("global-modal");
    if (modal) modal.classList.add("hidden");
  }

  function renderQuickLogins() {
    const box = document.getElementById("quick-login-buttons");
    if (!box) return;
    const demos = [
      { username: "admin", label: "Super Admin" },
      { username: "project", label: "Div. Project" },
      { username: "waspang", label: "Div. Waspang" },
      { username: "finance", label: "Div. Accounting" },
      { username: "doc", label: "Doc Control" }
    ];
    box.innerHTML = demos.map(d => `
      <button type="button" class="btn btn-secondary btn-sm" data-quick-user="${d.username}">
        ${esc(d.label)}
      </button>
    `).join("");

    box.querySelectorAll("[data-quick-user]").forEach(btn => {
      btn.addEventListener("click", () => {
        const u = btn.getAttribute("data-quick-user");
        handleLogin(u, "123");
      });
    });
  }

  function handleLogin(username, password) {
    const errEl = document.getElementById("login-error");
    let user = null;

    if (window.Auth && typeof window.Auth.login === "function") {
      user = window.Auth.login(username, password);
    } else if (username && password === "123") {
      user = { username, name: username.toUpperCase(), role: "SUPER_ADMIN" };
      sessionStorage.setItem("acm_fallback_user", JSON.stringify(user));
    }

    if (!user) {
      if (errEl) errEl.classList.remove("hidden");
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    enterWorkspace(user);
  }

  function applyRolePermissions(user) {
    const role = user.role || "SUPER_ADMIN";
    document.querySelectorAll("#sidebar-nav .nav-item").forEach(btn => {
      const allowed = (btn.getAttribute("data-roles") || "ALL").split(",");
      if (role === "SUPER_ADMIN" || allowed.includes("ALL") || allowed.includes(role)) {
        btn.classList.remove("hidden");
      } else {
        btn.classList.add("hidden");
      }
    });
  }

  function enterWorkspace(user) {
    const loginScreen = document.getElementById("login-screen");
    const workspace = document.getElementById("app-workspace");
    if (loginScreen) loginScreen.classList.add("hidden");
    if (workspace) workspace.classList.remove("hidden");

    const nameEl = document.getElementById("current-user-name");
    const roleEl = document.getElementById("current-user-role");
    const avatarEl = document.getElementById("user-avatar");

    const displayName = user.name || user.username || "User ACM";
    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = user.role || "SUPER_ADMIN";
    if (avatarEl) avatarEl.textContent = displayName.slice(0, 2).toUpperCase();

    applyRolePermissions(user);
    switchTab("dashboard");
  }

  function switchTab(tabId) {
    activeTab = tabId;

    document.querySelectorAll("#sidebar-nav .nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId);
    });

    document.querySelectorAll(".tab-section").forEach(sec => {
      sec.classList.toggle("active", sec.id === "tab-" + tabId);
    });

    const meta = TAB_META[tabId] || TAB_META["dashboard"];
    const titleEl = document.getElementById("page-title");
    const subEl = document.getElementById("page-subtitle");
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    renderActiveTab(tabId);
  }

  function calcProjectTotals(projectId, state) {
    const items = (state.boqItems || []).filter(b => b.projectId === projectId);
    let ownerTotal = 0;
    let subcontTotal = 0;
    items.forEach(item => {
      const khs = (state.khs || []).find(k => k.id === item.khsId || k.code === item.khsCode);
      const qty = Number(item.qtyContract || item.volume || 0);
      const pOwner = Number(item.ownerPrice ?? (khs ? khs.ownerPrice : 0));
      const pSub = Number(item.subcontPrice ?? (khs ? khs.subcontPrice : 0));
      ownerTotal += qty * pOwner;
      subcontTotal += qty * pSub;
    });
    return { ownerTotal, subcontTotal, margin: ownerTotal - subcontTotal };
  }

  function renderDashboardFallback(state) {
    const kpiGrid = document.getElementById("kpi-grid");
    const tbody = document.getElementById("recent-projects-tbody");
    const projects = state.projects || [];
    const invoices = state.invoices || [];

    let totalOwner = 0;
    let totalSubcont = 0;
    projects.forEach(p => {
      const totals = calcProjectTotals(p.id, state);
      totalOwner += totals.ownerTotal || Number(p.poValue || 0);
      totalSubcont += totals.subcontTotal || Number(p.spkValue || 0);
    });

    const totalMargin = totalOwner - totalSubcont;
    const paidInvoices = invoices
      .filter(i => i.status === "PAID" || i.status === "LUNAS")
      .reduce((acc, i) => acc + Number(i.amount || 0), 0);

    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Total Nilai Kontrak (PO Owner)</div>
          <div class="kpi-value">${fmtRp(totalOwner)}</div>
          <div class="kpi-sub">${projects.length} Project terdaftar</div>
        </div>
        <div class="kpi-card amber">
          <div class="kpi-label">Total Pagu SPK Subcont</div>
          <div class="kpi-value">${fmtRp(totalSubcont)}</div>
          <div class="kpi-sub">Komitmen biaya mitra lapangan</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-label">Estimasi Gross Margin</div>
          <div class="kpi-value">${fmtRp(totalMargin)}</div>
          <div class="kpi-sub">${totalOwner > 0 ? ((totalMargin / totalOwner) * 100).toFixed(1) : 0}% dari nilai PO</div>
        </div>
        <div class="kpi-card purple">
          <div class="kpi-label">Termin Subcont Terbayar</div>
          <div class="kpi-value">${fmtRp(paidInvoices)}</div>
          <div class="kpi-sub">${invoices.length} Total pengajuan termin</div>
        </div>
      `;
    }

    if (tbody) {
      if (projects.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center">Belum ada data project. Klik "+ Kelola Project & SPK" untuk menambahkan.</td></tr>`;
        return;
      }
      tbody.innerHTML = projects.map(p => {
        const sub = (state.subconts || []).find(s => s.id === p.subcontId);
        const totals = calcProjectTotals(p.id, state);
        const vOwner = totals.ownerTotal || Number(p.poValue || 0);
        const vSub = totals.subcontTotal || Number(p.spkValue || 0);
        const margin = vOwner - vSub;
        return `
          <tr>
            <td><strong>${esc(p.poNumber || "-")}</strong><br><small>${esc(p.spkNumber || "-")}</small></td>
            <td><strong>${esc(p.name)}</strong><br><small>${esc(p.location || "")}</small></td>
            <td>${esc(sub ? sub.name : "-")}</td>
            <td class="text-right">${fmtRp(vOwner)}</td>
            <td class="text-right">${fmtRp(vSub)}</td>
            <td class="text-right"><strong>${fmtRp(margin)}</strong></td>
            <td><span class="badge badge-info">${esc(p.status || "ON_PROGRESS")}</span></td>
            <td class="text-center">
              <button type="button" class="btn btn-secondary btn-xs" onclick="window.PrintSPK && window.PrintSPK.generate('${esc(p.id)}')">🖨️ SPK</button>
            </td>
          </tr>
        `;
      }).join("");
    }
  }

  function renderFallbackTables(tabId, state) {
    if (tabId === "master-khs") {
      const tbody = document.getElementById("khs-tbody");
      if (!tbody) return;
      const list = state.khs || [];
      tbody.innerHTML = list.length ? list.map(k => {
        const marginPct = k.ownerPrice > 0 ? (((k.ownerPrice - k.subcontPrice) / k.ownerPrice) * 100).toFixed(1) : 0;
        return `<tr>
          <td><strong>${esc(k.code)}</strong></td>
          <td>${esc(k.name)}</td>
          <td>${esc(k.unit)}</td>
          <td class="text-right">${fmtRp(k.ownerPrice)}</td>
          <td class="text-right">${fmtRp(k.subcontPrice)}</td>
          <td class="text-right"><span class="badge badge-success">${marginPct}%</span></td>
          <td class="text-center">-</td>
        </tr>`;
      }).join("") : `<tr><td colspan="7" class="text-center">Belum ada data KHS.</td></tr>`;
    }

    if (tabId === "master-subcont") {
      const tbody = document.getElementById("subcont-tbody");
      if (!tbody) return;
      const list = state.subconts || [];
      tbody.innerHTML = list.length ? list.map(s => `<tr>
        <td>${esc(s.id)}</td>
        <td><strong>${esc(s.name)}</strong></td>
        <td>${esc(s.pic)} (${esc(s.phone || "-")})</td>
        <td>${esc(s.npwp || "-")}</td>
        <td>${esc(s.bankAccount || "-")}</td>
        <td><span class="badge badge-success">${esc(s.status || "AKTIF")}</span></td>
        <td class="text-center">-</td>
      </tr>`).join("") : `<tr><td colspan="7" class="text-center">Belum ada mitra subcont.</td></tr>`;
    }

    if (tabId === "project") {
      const tbody = document.getElementById("project-tbody");
      if (!tbody) return;
      const list = state.projects || [];
      tbody.innerHTML = list.length ? list.map(p => {
        const sub = (state.subconts || []).find(s => s.id === p.subcontId);
        const totals = calcProjectTotals(p.id, state);
        return `<tr>
          <td>${esc(p.poNumber)}</td>
          <td>${esc(p.spkNumber)}</td>
          <td><strong>${esc(p.name)}</strong></td>
          <td>${esc(sub ? sub.name : "-")}</td>
          <td class="text-right">${fmtRp(totals.ownerTotal || p.poValue)}</td>
          <td class="text-right">${fmtRp(totals.subcontTotal || p.spkValue)}</td>
          <td><span class="badge badge-info">${esc(p.status || "ON_PROGRESS")}</span></td>
          <td class="text-center">
            <button type="button" class="btn btn-secondary btn-xs" onclick="window.PrintSPK && window.PrintSPK.generate('${esc(p.id)}')">🖨️ Cetak SPK</button>
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="8" class="text-center">Belum ada project.</td></tr>`;
    }

    if (tabId === "rekon-waspang") {
      const tbody = document.getElementById("rekon-tbody");
      if (!tbody) return;
      const list = state.recons || [];
      tbody.innerHTML = list.length ? list.map(r => {
        const proj = (state.projects || []).find(p => p.id === r.projectId);
        const sub = proj ? (state.subconts || []).find(s => s.id === proj.subcontId) : null;
        return `<tr>
          <td><strong>${esc(r.baNumber || r.id)}</strong></td>
          <td>${esc(proj ? proj.name : r.projectId)}</td>
          <td>${esc(sub ? sub.name : "-")}</td>
          <td>${esc(r.date || "-")}</td>
          <td class="text-right">${fmtRp(r.spkTotal || 0)}</td>
          <td class="text-right"><strong>${fmtRp(r.actualTotal || 0)}</strong></td>
          <td><span class="badge badge-success">${esc(r.status || "VERIFIED")}</span></td>
          <td class="text-center">
            <button type="button" class="btn btn-secondary btn-xs" onclick="window.PrintRekon && window.PrintRekon.generate('${esc(r.id)}')">🖨️ BA Rekon</button>
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="8" class="text-center">Belum ada data rekonsiliasi.</td></tr>`;
    }

    if (tabId === "invoice-subcont") {
      const tbody = document.getElementById("invoice-tbody");
      if (!tbody) return;
      const list = state.invoices || [];
      tbody.innerHTML = list.length ? list.map(inv => {
        const proj = (state.projects || []).find(p => p.id === inv.projectId);
        const sub = (state.subconts || []).find(s => s.id === inv.subcontId);
        const isPaid = inv.status === "PAID" || inv.status === "LUNAS";
        return `<tr>
          <td><strong>${esc(inv.invoiceNumber || inv.id)}</strong></td>
          <td>${esc(proj ? proj.name : "-")}</td>
          <td>${esc(sub ? sub.name : "-")}</td>
          <td>${esc(inv.term || "Termin 1")}</td>
          <td class="text-right"><strong>${fmtRp(inv.amount)}</strong></td>
          <td><span class="badge ${isPaid ? "badge-success" : "badge-warning"}">${esc(inv.status)}</span></td>
          <td class="text-center">
            <button type="button" class="btn btn-secondary btn-xs" onclick="window.PrintKwitansi && window.PrintKwitansi.generate('${esc(inv.id)}')">🖨️ Kwitansi</button>
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="7" class="text-center">Belum ada tagihan termin.</td></tr>`;
    }

    if (tabId === "doc-control") {
      const tbody = document.getElementById("doc-control-tbody");
      if (!tbody) return;
      const list = state.docControls || [];
      tbody.innerHTML = list.length ? list.map(d => {
        const proj = (state.projects || []).find(p => p.id === d.projectId);
        const checks = [d.hasSpk, d.hasBoq, d.hasRekon, d.hasAtp, d.hasBast];
        const pct = Math.round((checks.filter(Boolean).length / 5) * 100);
        const mark = v => (v ? "✅" : "⏳");
        return `<tr>
          <td><strong>${esc(proj ? proj.name : d.projectId)}</strong></td>
          <td class="text-center">${mark(d.hasSpk)}</td>
          <td class="text-center">${mark(d.hasBoq)}</td>
          <td class="text-center">${mark(d.hasRekon)}</td>
          <td class="text-center">${mark(d.hasAtp)}</td>
          <td class="text-center">${mark(d.hasBast)}</td>
          <td class="text-center"><span class="badge ${pct === 100 ? "badge-success" : "badge-info"}">${pct}%</span></td>
          <td class="text-center">-</td>
        </tr>`;
      }).join("") : `<tr><td colspan="8" class="text-center">Belum ada data checklist dokumen.</td></tr>`;
    }
  }

  function renderActiveTab(tabId) {
    const state = getState();
    try {
      if (tabId === "dashboard") {
        renderDashboardFallback(state);
        return;
      }

      const moduleMap = {
        "master-khs": window.MasterKHSModule,
        "master-subcont": window.MasterSubcontModule,
        "project": window.ProjectModule,
        "boq-finance": window.BoqFinanceModule,
        "rekon-waspang": window.RekonWaspangModule,
        "invoice-subcont": window.InvoiceSubcontModule,
        "doc-control": window.DocControlModule
      };

      const mod = moduleMap[tabId];
      if (mod && typeof mod.render === "function") {
        mod.render();
      } else {
        renderFallbackTables(tabId, state);
      }
    } catch (err) {
      console.error("Render error on tab:", tabId, err);
      renderFallbackTables(tabId, state);
    }
  }

  function init() {
    renderQuickLogins();

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", e => {
        e.preventDefault();
        const u = document.getElementById("login-username").value.trim();
        const p = document.getElementById("login-password").value;
        handleLogin(u, p);
      });
    }

    document.querySelectorAll("#sidebar-nav .nav-item").forEach(btn => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        if (tab) switchTab(tab);
      });
    });

    const closeBtn = document.getElementById("modal-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        if (window.Auth && typeof window.Auth.logout === "function") window.Auth.logout();
        sessionStorage.removeItem("acm_fallback_user");
        document.getElementById("app-workspace").classList.add("hidden");
        document.getElementById("login-screen").classList.remove("hidden");
      });
    }

    const cloudBtn = document.getElementById("btn-cloud-sync");
    if (cloudBtn) {
      cloudBtn.addEventListener("click", () => {
        if (window.CloudSync && typeof window.CloudSync.openConfigModal === "function") {
          window.CloudSync.openConfigModal();
        } else {
          showToast("Modul Supabase belum dimuat.");
        }
      });
    }

    const resetBtn = document.getElementById("btn-reset-demo");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (confirm("Kembalikan seluruh data ke data demo awal?")) {
          if (window.AppState && typeof window.AppState.reset === "function") {
            window.AppState.reset();
          } else {
            localStorage.clear();
          }
          renderActiveTab(activeTab);
          showToast("Data demo berhasil dipulihkan.");
        }
      });
    }

    // Inisialisasi seluruh modul fitur bila tersedia
    [
      window.MasterKHSModule,
      window.MasterSubcontModule,
      window.ProjectModule,
      window.BoqFinanceModule,
      window.RekonWaspangModule,
      window.InvoiceSubcontModule,
      window.DocControlModule
    ].forEach(mod => {
      if (mod && typeof mod.init === "function") {
        try { mod.init(); } catch (e) { console.warn("Module init skipped:", e); }
      }
    });

    // Subscribe perubahan state global
    if (window.AppState && typeof window.AppState.subscribe === "function") {
      window.AppState.subscribe(() => renderActiveTab(activeTab));
    }

    // Cek sesi login aktif
    let currentUser = null;
    if (window.Auth && typeof window.Auth.getCurrentUser === "function") {
      currentUser = window.Auth.getCurrentUser();
    } else {
      try {
        currentUser = JSON.parse(sessionStorage.getItem("acm_fallback_user"));
      } catch (e) {}
    }

    if (currentUser) {
      enterWorkspace(currentUser);
    }
  }

  window.App = {
    switchTab,
    openModal,
    closeModal,
    showToast,
    refresh: () => renderActiveTab(activeTab)
  };

  document.addEventListener("DOMContentLoaded", init);
})();
