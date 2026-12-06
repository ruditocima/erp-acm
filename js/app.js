import { loadState, saveState, state } from './core/state.js';
import { initAuth, applyRolePermissions } from './core/auth.js';
import { initSupabase, syncToCloud } from './core/supabase.js';
import { formatCurrency } from './core/utils.js';

// Import Modul Fitur (akan diaktifkan bertahap saat file fitur dibuat)
// import { initMasterKhs, renderMasterKhs } from './features/master-khs.js';
// import { initMasterSubcont, renderMasterSubcont } from './features/master-subcont.js';
// import { initProjects, renderProjects } from './features/project.js';
// import { initBoqFinance, renderBoqFinance } from './features/boq-finance.js';
// import { initRekon, renderRekon } from './features/rekon.js';
// import { initWaspang, renderWaspang } from './features/waspang.js';
// import { initAccounting, renderAccounting } from './features/accounting.js';
// import { initDocControl, renderDocControl } from './features/doc-control.js';

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initAuth(onLoginSuccess);
  initSupabase(renderAll);
  initNavigation();
  initModalControls();
  renderAll();
});

function onLoginSuccess(session) {
  applyRolePermissions(session.role);
  renderAll();
}

function initNavigation() {
  const navButtons = document.querySelectorAll('.nav-item');
  const sections = document.querySelectorAll('.view-section');
  const pageTitle = document.getElementById('page-title');

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      if (!targetId) return;

      navButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      sections.forEach((sec) => {
        sec.classList.toggle('active', sec.id === targetId);
      });

      if (pageTitle) {
        pageTitle.textContent = btn.childNodes[0].textContent.trim();
      }
      renderAll();
    });
  });

  const btnQuickSync = document.getElementById('btn-quick-sync');
  if (btnQuickSync) {
    btnQuickSync.addEventListener('click', async () => {
      await syncToCloud(true);
    });
  }
}

function initModalControls() {
  const backdrop = document.getElementById('modal-backdrop');
  const closeBtn = document.getElementById('btn-close-modal');

  if (closeBtn && backdrop) {
    closeBtn.addEventListener('click', () => {
      backdrop.classList.add('hidden');
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        backdrop.classList.add('hidden');
      }
    });
  }
}

export function openModal(title, htmlContent) {
  const backdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');

  if (modalTitle) modalTitle.textContent = title;
  if (modalBody) modalBody.innerHTML = htmlContent;
  if (backdrop) backdrop.classList.remove('hidden');
}

export function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

export function renderDashboardKPI() {
  let totalKontrak = 0;
  let realisasiCB = 0;
  let nettTerima = 0;
  let subcontPending = 0;
  let subcontPaid = 0;

  (state.projects || []).forEach((proj) => {
    const boqItems = proj.boqKlien || [];
    boqItems.forEach((item) => {
      const vol = Number(item.volAkhir ?? item.volAwal ?? 0);
      const harga = Number(item.hargaMaterial || 0) + Number(item.hargaJasa || 0);
      totalKontrak += vol * harga;
    });
  });

  (state.clientInvoices || []).forEach((inv) => {
    const dpp = Number(inv.dpp || 0);
    const nett = Number(inv.nett || 0);
    if (inv.status === 'LUNAS') {
      realisasiCB += dpp;
      nettTerima += nett;
    }
  });

  (state.subcontInvoices || []).forEach((sinv) => {
    const nom = Number(sinv.nominal || 0);
    if (sinv.status === 'LUNAS') {
      subcontPaid += nom;
    } else {
      subcontPending += nom;
    }
  });

  const elKontrak = document.getElementById('kpi-total-kontrak');
  const elRealisasi = document.getElementById('kpi-realisasi-cb');
  const elNett = document.getElementById('kpi-nett-terima');
  const elPending = document.getElementById('kpi-subcont-pending');
  const elPaid = document.getElementById('kpi-subcont-paid');

  if (elKontrak) elKontrak.textContent = formatCurrency(totalKontrak);
  if (elRealisasi) elRealisasi.textContent = formatCurrency(realisasiCB);
  if (elNett) elNett.textContent = formatCurrency(nettTerima);
  if (elPending) elPending.textContent = formatCurrency(subcontPending);
  if (elPaid) elPaid.textContent = formatCurrency(subcontPaid);

  const unreadNotifs = (state.notifications || []).filter((n) => !n.read).length;
  const badge = document.getElementById('notif-badge');
  if (badge) badge.textContent = String(unreadNotifs);
}

export function renderAll() {
  saveState();
  renderDashboardKPI();
}
