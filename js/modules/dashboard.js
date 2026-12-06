import { store } from '../core/state.js';
import { formatRupiah } from '../core/utils.js';

export function renderDashboardModule(container) {
  const data = store.get();
  const projects = data.projects || [];
  const subInvoices = data.subcontInvoices || [];
  const clientInvoices = data.clientInvoices || [];
  const warehouseItems = data.warehouse || data.materials || [];

  const totalBoqKlien = projects.reduce((sum, p) => {
    return sum + (p.boqClient || []).reduce((s, i) => s + (Number(i.volAkhir || 0) * (Number(i.matPrice || 0) + Number(i.jasaPrice || 0))), 0);
  }, 0);

  const totalSpkSubcont = projects.reduce((sum, p) => {
    return sum + (p.boqSubcont || []).reduce((s, i) => s + (Number(i.volTarget || 0) * Number(i.subcontPrice || 0)), 0);
  }, 0);

  const totalPotonganMat = projects.reduce((sum, p) => {
    return sum + (p.rekonMaterial || []).reduce((s, m) => {
      const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
      return s + (selisih * Number(m.hargaSatuan || 0));
    }, 0);
  }, 0);

  const estGrossMargin = totalBoqKlien - totalSpkSubcont + totalPotonganMat;
  const marginPct = totalBoqKlien > 0 ? ((estGrossMargin / totalBoqKlien) * 100).toFixed(1) : '0.0';

  const pendingSubInv = subInvoices.filter(i => i.status !== 'LUNAS');
  const totalPendingSubAmount = pendingSubInv.reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalPaidSubAmount = subInvoices.filter(i => i.status === 'LUNAS').reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalClientPaid = clientInvoices.filter(i => i.status === 'LUNAS').reduce((s, i) => s + Number(i.amount || 0), 0);

  container.innerHTML = `
    <div class="space-y-6">
      <!-- EXECUTIVE HERO BANNER -->
      <div class="acm-exec-banner rounded-2xl p-6 text-white shadow-lg">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5 mb-5">
          <div>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
              EXECUTIVE OVERVIEW • OSP FO & FTTH
            </span>
            <h2 class="text-xl font-bold tracking-tight text-white">Ringkasan Kinerja Proyek, Logistik & Keuangan</h2>
            <p class="text-xs text-slate-300 mt-0.5">PT Acero Cetha Metalindo • Sumatera Region Operations</p>
          </div>
          <div class="text-right">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Total Proyek Aktif</p>
            <p class="text-2xl font-extrabold text-amber-400">${projects.length} <span class="text-xs font-normal text-slate-300">Project</span></p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl p-4">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Total Nilai Kontrak Klien</p>
            <p class="text-lg font-extrabold text-white mt-1">${formatRupiah(totalBoqKlien)}</p>
            <p class="text-[11px] text-emerald-400 mt-1">Termin Cair: ${formatRupiah(totalClientPaid)}</p>
          </div>
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl p-4">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Komitmen SPK Subcont</p>
            <p class="text-lg font-extrabold text-amber-300 mt-1">${formatRupiah(totalSpkSubcont)}</p>
            <p class="text-[11px] text-slate-400 mt-1">Terbayar: ${formatRupiah(totalPaidSubAmount)}</p>
          </div>
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl p-4">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Klaim Selisih Material</p>
            <p class="text-lg font-extrabold text-rose-300 mt-1">${formatRupiah(totalPotonganMat)}</p>
            <p class="text-[11px] text-slate-400 mt-1">Potongan BAST vs Terpasang</p>
          </div>
          <div class="bg-gradient-to-br from-amber-500/20 to-slate-900/80 border border-amber-400/40 rounded-xl p-4">
            <p class="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">Est. Gross Margin</p>
            <p class="text-lg font-extrabold text-emerald-300 mt-1">${formatRupiah(estGrossMargin)}</p>
            <p class="text-[11px] text-amber-200 mt-1">Margin Ratio: <b>${marginPct}%</b></p>
          </div>
        </div>
      </div>

      <!-- 2 KOLOM RINGKASAN OPERASIONAL & ANTREAN ACCOUNTING -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- PROGRES PROJECT -->
        <div class="acm-card lg:col-span-2 p-6">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2.5">
              <span class="acm-section-badge">01</span>
              <div>
                <h3 class="font-bold text-sm text-slate-800">Status & Margin per Project</h3>
                <p class="text-xs text-slate-500">Perbandingan nilai kontrak klien, alokasi SPK, dan potongan material</p>
              </div>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="acm-table w-full text-left border-collapse text-xs">
              <thead>
                <tr>
                  <th class="p-2.5">Kode & Nama Project</th>
                  <th class="p-2.5 text-right">BoQ Klien</th>
                  <th class="p-2.5 text-right">SPK Subcont</th>
                  <th class="p-2.5 text-right">Pot. Material</th>
                  <th class="p-2.5 text-right">Est. Margin</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${projects.length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data project terdaftar.</td></tr>` :
                  projects.map(p => {
                    const boq = (p.boqClient || []).reduce((s, i) => s + (Number(i.volAkhir || 0) * (Number(i.matPrice || 0) + Number(i.jasaPrice || 0))), 0);
                    const spk = (p.boqSubcont || []).reduce((s, i) => s + (Number(i.volTarget || 0) * Number(i.subcontPrice || 0)), 0);
                    const pot = (p.rekonMaterial || []).reduce((s, m) => s + (Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0)) * Number(m.hargaSatuan || 0)), 0);
                    const mrg = boq - spk + pot;
                    return `
                      <tr>
                        <td class="p-2.5">
                          <span class="font-mono font-bold text-slate-900">${p.code}</span>
                          <div class="text-slate-500 text-[11px]">${p.name}</div>
                        </td>
                        <td class="p-2.5 text-right font-medium">${formatRupiah(boq)}</td>
                        <td class="p-2.5 text-right text-amber-700 font-medium">${formatRupiah(spk)}</td>
                        <td class="p-2.5 text-right text-rose-600 font-medium">${formatRupiah(pot)}</td>
                        <td class="p-2.5 text-right font-bold ${mrg >= 0 ? 'text-emerald-700' : 'text-rose-700'}">${formatRupiah(mrg)}</td>
                      </tr>
                    `;
                  }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- ANTREAN PENCAIRAN & LOGISTIK -->
        <div class="space-y-6">
          <div class="acm-card p-6">
            <div class="flex items-center gap-2.5 mb-3">
              <span class="acm-section-badge">02</span>
              <div>
                <h3 class="font-bold text-sm text-slate-800">Antrean Tagihan Subcont</h3>
                <p class="text-xs text-slate-500">Menunggu verifikasi Accounting</p>
              </div>
            </div>

            <div class="bg-amber-50/80 border border-amber-200/80 rounded-xl p-4 mb-4">
              <p class="text-[11px] font-semibold uppercase text-amber-800">Total Tagihan Pending (${pendingSubInv.length} Berkas)</p>
              <p class="text-lg font-extrabold text-amber-900 mt-0.5">${formatRupiah(totalPendingSubAmount)}</p>
            </div>

            <div class="space-y-2.5">
              ${pendingSubInv.length === 0 ? `<p class="text-xs text-slate-400 text-center py-2">Tidak ada antrean tagihan tertunda.</p>` :
                pendingSubInv.slice(0, 4).map(inv => `
                  <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs">
                    <div>
                      <p class="font-bold text-slate-800">${inv.subcontName}</p>
                      <p class="text-[11px] text-slate-500">${inv.invoiceNo} • ${inv.projectCode || ''}</p>
                    </div>
                    <span class="font-bold text-slate-900">${formatRupiah(inv.amount)}</span>
                  </div>
                `).join('')}
            </div>
          </div>

          <div class="acm-card p-6">
            <div class="flex items-center gap-2.5 mb-2">
              <span class="acm-section-badge">03</span>
              <div>
                <h3 class="font-bold text-sm text-slate-800">Ringkasan Gudang</h3>
                <p class="text-xs text-slate-500">Monitoring stok & BAST material</p>
              </div>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span class="text-slate-600">Total Item Terdaftar</span>
              <span class="font-bold text-slate-900">${warehouseItems.length} Jenis Material</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
