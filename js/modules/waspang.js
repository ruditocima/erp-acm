import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah } from '../core/utils.js';

let selectedProjectId = '';

export function renderWaspangModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Waspang';

  if (!selectedProjectId && data.projects.length > 0) {
    selectedProjectId = data.projects[0].id;
  }

  const project = data.projects.find(p => p.id === selectedProjectId);

  if (!project) {
    container.innerHTML = `<div class="acm-card p-6 text-sm text-slate-500">Belum ada project aktif. Silakan buat project terlebih dahulu di menu <b>Master KHS & Project</b>.</div>`;
    return;
  }

  const totalItems = project.boqSubcont.length;
  const totalNilaiTarget = project.boqSubcont.reduce((s, i) => s + (Number(i.volTarget || 0) * Number(i.subcontPrice || 0)), 0);
  const totalNilaiRealisasi = project.boqSubcont.reduce((s, i) => s + (Number(i.volRealisasi || 0) * Number(i.subcontPrice || 0)), 0);
  const progressPct = totalNilaiTarget > 0 ? ((totalNilaiRealisasi / totalNilaiTarget) * 100).toFixed(1) : '0.0';

  container.innerHTML = `
    <div class="space-y-6">
      <!-- EXECUTIVE BANNER -->
      <div class="acm-exec-banner p-6 flex flex-wrap items-center justify-between gap-6">
        <div class="min-w-[260px]">
          <span class="text-[11px] font-bold uppercase tracking-widest text-amber-400">Field Supervision & Opname</span>
          <h2 class="text-lg font-bold text-white mt-0.5 mb-2">Waspang & Validasi Progress Lapangan</h2>
          <select id="select-waspang-project" class="w-full px-3.5 py-2 rounded-lg text-sm font-semibold bg-slate-900/90 text-white border border-slate-700 focus:border-amber-400 focus:outline-none">
            ${data.projects.map(p => `<option value="${p.id}" ${p.id === project.id ? 'selected' : ''}>${p.code} — ${p.name}</option>`).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-6 text-right">
          <div>
            <p class="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Nilai SPK Terpasang</p>
            <p class="text-base font-bold text-emerald-400 mt-0.5">${formatRupiah(totalNilaiRealisasi)}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Total Kontrak SPK</p>
            <p class="text-base font-bold text-white mt-0.5">${formatRupiah(totalNilaiTarget)}</p>
          </div>
          <div class="col-span-2 sm:col-span-1 border-t sm:border-t-0 sm:border-l border-slate-700 pt-2 sm:pt-0 sm:pl-6">
            <p class="text-[11px] text-amber-400 uppercase font-semibold tracking-wider">Progress Opname</p>
            <p class="text-lg font-extrabold text-white mt-0.5">${progressPct}% <span class="text-xs font-normal text-slate-400">(${totalItems} Item)</span></p>
          </div>
        </div>
      </div>

      <!-- TABEL OPNAME REALISASI SUBCONT -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">01</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900">Input Volume Realisasi Lapangan (Opname Waspang)</h3>
              <p class="text-xs text-slate-500">Perbarui volume terpasang hasil verifikasi lapangan; angka otomatis terhubung ke Berita Acara Rekonsiliasi</p>
            </div>
          </div>
          <button id="btn-save-all-opname" class="acm-btn-gold px-4 py-2 text-xs font-bold rounded-lg shadow-sm">Simpan Semua Realisasi</button>
        </div>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-3">Mitra Subcont</th>
                <th class="p-3">Designator & Uraian</th>
                <th class="p-3 text-right">Vol Target SPK</th>
                <th class="p-3 text-right w-40">Vol Realisasi Opname</th>
                <th class="p-3 text-right">Deviasi</th>
                <th class="p-3 text-right">Progress</th>
                <th class="p-3 text-right">Nilai Terpasang</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${project.boqSubcont.length === 0 ? `<tr><td colspan="7" class="p-5 text-center text-slate-400">Belum ada item SPK subcont pada project ini.</td></tr>` :
                project.boqSubcont.map(item => {
                  const subName = data.subconts.find(x => x.id === item.subcontId)?.name || item.subcontId;
                  const target = Number(item.volTarget || 0);
                  const real = Number(item.volRealisasi || 0);
                  const diff = real - target;
                  const pct = target > 0 ? Math.min(100, Math.round((real / target) * 100)) : 0;
                  return `
                    <tr>
                      <td class="p-3 font-semibold text-slate-800">${subName}</td>
                      <td class="p-3"><span class="font-mono font-bold text-slate-900">${item.designator}</span> — ${item.name}</td>
                      <td class="p-3 text-right font-medium text-slate-600">${target} ${item.unit}</td>
                      <td class="p-3 text-right">
                        <div class="flex items-center justify-end gap-1.5">
                          <input type="number" step="any" data-opname-id="${item.id}" value="${real}" class="input-opname-vol w-24 px-2.5 py-1.5 border border-slate-300 rounded-md text-right font-bold text-slate-900 focus:border-amber-500 focus:outline-none">
                          <span class="text-slate-500 text-[11px]">${item.unit}</span>
                        </div>
                      </td>
                      <td class="p-3 text-right font-semibold ${diff > 0 ? 'text-amber-600' : (diff < 0 ? 'text-slate-500' : 'text-emerald-600')}">
                        ${diff > 0 ? '+' + diff : diff} ${item.unit}
                      </td>
                      <td class="p-3 text-right">
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${pct >= 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${pct}%</span>
                      </td>
                      <td class="p-3 text-right font-bold text-slate-900">${formatRupiah(real * Number(item.subcontPrice || 0))}</td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('select-waspang-project').addEventListener('change', (e) => {
    selectedProjectId = e.target.value;
    renderWaspangModule(container);
  });

  document.getElementById('btn-save-all-opname').addEventListener('click', async () => {
    const inputs = container.querySelectorAll('.input-opname-vol');
    const updates = {};
    inputs.forEach(inp => {
      updates[inp.dataset.opnameId] = Number(inp.value) || 0;
    });

    await store.commit(state => {
      const prj = state.projects.find(p => p.id === project.id);
      if (!prj) return;
      prj.boqSubcont.forEach(item => {
        if (updates[item.id] !== undefined) {
          item.volRealisasi = updates[item.id];
        }
      });
    }, actor);
  });
}
