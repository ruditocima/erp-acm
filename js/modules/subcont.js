import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId } from '../core/utils.js';
import { openPrintSpk } from '../templates/print-spk.js';
import { openPrintRekon } from '../templates/print-rekon.js';
import { openPrintKwitansi } from '../templates/print-kwitansi.js';

let selectedProjectId = '';

export function renderSubcontModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Project';

  if (!selectedProjectId && data.projects.length > 0) {
    selectedProjectId = data.projects[0].id;
  }

  const project = data.projects.find(p => p.id === selectedProjectId);

  if (!project) {
    container.innerHTML = `
      <div class="acm-card p-8 text-center">
        <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3 text-lg font-bold">!</div>
        <h3 class="text-sm font-bold text-slate-800">Belum Ada Project Aktif</h3>
        <p class="text-xs text-slate-500 mt-1">Silakan buat project terlebih dahulu pada menu <b>Master KHS & Project</b>.</p>
      </div>`;
    return;
  }

  if (!project.rekonMaterial) project.rekonMaterial = [];

  const totalBoqKlien = project.boqClient.reduce((s, i) => s + (i.volAkhir * (i.matPrice + i.jasaPrice)), 0);
  const totalSpkSubcont = project.boqSubcont.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
  const totalPotonganMat = project.rekonMaterial.reduce((s, m) => {
    const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
    return s + (selisih * Number(m.hargaSatuan || 0));
  }, 0);
  const estGrossMargin = totalBoqKlien - totalSpkSubcont + totalPotonganMat;
  const marginPercent = totalBoqKlien > 0 ? ((estGrossMargin / totalBoqKlien) * 100).toFixed(1) : '0.0';

  const projectSubInvoices = data.subcontInvoices.filter(inv => inv.projectId === project.id);

  container.innerHTML = `
    <div class="space-y-7 pb-8">
      <!-- EXECUTIVE DARK HEADER & FINANCIAL KPI SUMMARY -->
      <div class="acm-exec-banner p-6">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 relative z-10">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
              <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              Project Control & Subcont Reconciliation
            </div>
            <label class="block text-[11px] font-medium text-slate-400 uppercase tracking-wider pt-1">Project Aktif Terpilih</label>
            <select id="select-boq-project" class="w-full md:w-96 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/15 backdrop-blur-sm focus:outline-none focus:border-amber-400 transition">
              ${data.projects.map(p => `<option value="${p.id}" class="text-slate-900" ${p.id === project.id ? 'selected' : ''}>${p.code} — ${p.name}</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5 flex-1 lg:max-w-3xl">
            <div class="bg-white/5 border border-white/10 rounded-xl p-3.5 backdrop-blur-sm">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Nilai BoQ Klien</p>
              <p class="text-sm sm:text-base font-bold text-white mt-1 tabular-nums">${formatRupiah(totalBoqKlien)}</p>
              <p class="text-[10px] text-slate-400 mt-0.5">${project.boqClient.length} Item Kontrak</p>
            </div>

            <div class="bg-white/5 border border-white/10 rounded-xl p-3.5 backdrop-blur-sm">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Alokasi SPK Subcont</p>
              <p class="text-sm sm:text-base font-bold text-amber-300 mt-1 tabular-nums">${formatRupiah(totalSpkSubcont)}</p>
              <p class="text-[10px] text-slate-400 mt-0.5">${project.boqSubcont.length} Item SPK</p>
            </div>

            <div class="bg-white/5 border border-white/10 rounded-xl p-3.5 backdrop-blur-sm">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Potongan Mat. Gudang</p>
              <p class="text-sm sm:text-base font-bold text-rose-300 mt-1 tabular-nums">${formatRupiah(totalPotonganMat)}</p>
              <p class="text-[10px] text-slate-400 mt-0.5">${project.rekonMaterial.length} Catatan Selisih</p>
            </div>

            <div class="bg-emerald-500/15 border border-emerald-400/30 rounded-xl p-3.5 backdrop-blur-sm">
              <div class="flex items-center justify-between">
                <p class="text-[10px] text-emerald-300 uppercase tracking-wider font-semibold">Est. Gross Margin</p>
                <span class="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-400/20 text-emerald-200">${marginPercent}%</span>
              </div>
              <p class="text-sm sm:text-base font-extrabold text-emerald-300 mt-1 tabular-nums">${formatRupiah(estGrossMargin)}</p>
              <p class="text-[10px] text-emerald-200/70 mt-0.5">Nett Proyeksi Laba</p>
            </div>
          </div>
        </div>
      </div>

      <!-- BAGIAN A: BOQ UTAMA KLIEN -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 pb-4 mb-4 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center text-xs font-extrabold shadow-sm">01</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900 tracking-tight">BoQ Utama Klien (Kontrak Induk)</h3>
              <p class="text-[11px] text-slate-500">Daftar item pekerjaan dan volume kontrak berdasarkan standar harga KHS</p>
            </div>
          </div>
          <button id="btn-show-add-boq" class="acm-btn-primary px-4 py-2 text-xs">+ Tambah Item BoQ Klien</button>
        </div>

        <form id="form-add-boq-client" class="hidden bg-slate-50/90 p-4 rounded-xl border border-slate-200/80 mb-5 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div class="md:col-span-2">
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Pilih Item KHS</label>
            <select id="boq-khs-item" class="acm-input w-full">
              ${data.khsItems.map(i => `<option value="${i.id}">${i.designator} — ${i.name} (${formatRupiah(i.matPrice + i.jasaPrice)})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Volume Kontrak</label>
            <input type="number" step="any" id="boq-vol-awal" placeholder="0" required class="acm-input w-full">
          </div>
          <div class="flex items-end">
            <button type="submit" class="acm-btn-emerald w-full py-2 text-xs">Simpan ke BoQ</button>
          </div>
        </form>

        <div class="overflow-x-auto">
          <table class="acm-table">
            <thead>
              <tr>
                <th>Designator</th>
                <th>Uraian Pekerjaan</th>
                <th class="text-right">Vol Kontrak</th>
                <th class="text-right">Harga Satuan</th>
                <th class="text-right">Total Nilai Klien</th>
              </tr>
            </thead>
            <tbody>
              ${project.boqClient.length === 0 ? `<tr><td colspan="5" class="py-8 text-center text-slate-400 text-xs">Belum ada item BoQ Klien yang ditambahkan.</td></tr>` :
                project.boqClient.map(b => `
                  <tr>
                    <td><span class="px-2 py-1 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-bold border border-slate-200/70">${b.designator}</span></td>
                    <td class="font-medium text-slate-800">${b.name}</td>
                    <td class="text-right tabular-nums text-slate-600">${b.volAkhir} <span class="text-[11px] text-slate-400">${b.unit}</span></td>
                    <td class="text-right tabular-nums text-slate-600">${formatRupiah(b.matPrice + b.jasaPrice)}</td>
                    <td class="text-right tabular-nums font-bold text-slate-900">${formatRupiah(b.volAkhir * (b.matPrice + b.jasaPrice))}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN B: ALOKASI SPK SUBCONT & CETAK DOKUMEN -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 pb-4 mb-4 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-700 border border-amber-500/30 flex items-center justify-center text-xs font-extrabold">02</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900 tracking-tight">Alokasi SPK Subcont & Dokumen Resmi</h3>
              <p class="text-[11px] text-slate-500">Pembagian target pekerjaan mitra pelaksana serta pencetakan SPK & Berita Acara Rekon</p>
            </div>
          </div>
          <button id="btn-show-alloc-sub" class="acm-btn-gold px-4 py-2 text-xs">+ Alokasi Item Subcont</button>
        </div>

        <form id="form-alloc-subcont" class="hidden bg-slate-50/90 p-4 rounded-xl border border-slate-200/80 mb-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Mitra Subcont</label>
            <select id="alloc-sub-id" class="acm-input w-full">
              ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Item Pekerjaan BoQ</label>
            <select id="alloc-boq-id" class="acm-input w-full">
              ${project.boqClient.map(b => `<option value="${b.id}">${b.designator} — ${b.name} (Max: ${b.volAkhir})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Vol Target</label>
            <input type="number" step="any" id="alloc-vol" placeholder="0" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Harga Satuan (Rp)</label>
            <input type="number" id="alloc-price" placeholder="0" required class="acm-input w-full">
          </div>
          <div class="md:col-span-5 flex justify-end pt-1">
            <button type="submit" class="acm-btn-primary px-6 py-2 text-xs">Simpan Alokasi SPK</button>
          </div>
        </form>

        <!-- Action Cards Cetak Per Subcont -->
        ${data.subconts.some(sub => project.boqSubcont.some(i => i.subcontId === sub.id)) ? `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
            ${data.subconts.map(sub => {
              const subItems = project.boqSubcont.filter(i => i.subcontId === sub.id);
              if (subItems.length === 0) return '';
              const subTotal = subItems.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
              return `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-between gap-3">
                  <div>
                    <p class="text-xs font-bold text-slate-900">${sub.name}</p>
                    <p class="text-[11px] text-slate-500 tabular-nums">Nilai SPK: <b class="text-slate-700">${formatRupiah(subTotal)}</b></p>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button data-spk-sub="${sub.id}" class="btn-print-spk px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-900 hover:text-white text-[11px] font-semibold transition shadow-2xs">SPK PDF</button>
                    <button data-rekon-sub="${sub.id}" class="btn-print-rekon px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-semibold transition shadow-2xs">BA Rekon</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <div class="overflow-x-auto">
          <table class="acm-table">
            <thead>
              <tr>
                <th>Mitra Subcont</th>
                <th>Designator & Item</th>
                <th class="text-right">Vol Target</th>
                <th class="text-right">Realisasi Waspang</th>
                <th class="text-right">Harga Subcont</th>
                <th class="text-right">Total SPK</th>
              </tr>
            </thead>
            <tbody>
              ${project.boqSubcont.length === 0 ? `<tr><td colspan="6" class="py-8 text-center text-slate-400 text-xs">Belum ada alokasi pekerjaan subcont pada project ini.</td></tr>` :
                project.boqSubcont.map(s => {
                  const subName = data.subconts.find(x => x.id === s.subcontId)?.name || s.subcontId;
                  return `
                    <tr>
                      <td class="font-semibold text-slate-800">${subName}</td>
                      <td>
                        <span class="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-bold text-slate-700 mr-1.5">${s.designator}</span>
                        <span class="text-slate-700">${s.name}</span>
                      </td>
                      <td class="text-right tabular-nums text-slate-600">${s.volTarget} <span class="text-[11px] text-slate-400">${s.unit}</span></td>
                      <td class="text-right tabular-nums font-bold text-blue-700">${s.volRealisasi || 0} <span class="text-[11px] font-normal text-slate-400">${s.unit}</span></td>
                      <td class="text-right tabular-nums text-slate-600">${formatRupiah(s.subcontPrice)}</td>
                      <td class="text-right tabular-nums font-bold text-slate-900">${formatRupiah(s.volTarget * s.subcontPrice)}</td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN C: REKON SELISIH MATERIAL GUDANG -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 pb-4 mb-4 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-700 border border-rose-500/25 flex items-center justify-center text-xs font-extrabold">03</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900 tracking-tight">Rekon Selisih Material Gudang (BAST vs Terpasang)</h3>
              <p class="text-[11px] text-slate-500">Hitung otomatis potongan klaim material jika pengambilan gudang melebihi volume terpasang</p>
            </div>
          </div>
          <button id="btn-show-rekon-mat" class="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shadow-sm transition">+ Input Selisih Material</button>
        </div>

        <form id="form-rekon-mat" class="hidden bg-rose-50/40 p-4 rounded-xl border border-rose-200/70 mb-5 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Mitra Subcont</label>
            <select id="rmat-subcont" class="acm-input w-full">
              ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nama / Spesifikasi Material</label>
            <input type="text" id="rmat-name" placeholder="Contoh: Kabel FO 24 Core" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Satuan</label>
            <input type="text" id="rmat-unit" placeholder="Meter / Pcs" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Keluar Gudang</label>
            <input type="number" step="any" id="rmat-keluar" placeholder="0" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Terpasang / Kembali</label>
            <input type="number" step="any" id="rmat-pasang" placeholder="0" required class="acm-input w-full">
          </div>
          <div class="md:col-span-4">
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Harga Satuan Klaim Material (Rp)</label>
            <input type="number" id="rmat-price" placeholder="Masukkan harga penggantian per satuan" required class="acm-input w-full">
          </div>
          <div class="md:col-span-2 flex items-end">
            <button type="submit" class="w-full py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shadow-sm transition">Simpan Data Rekon Material</button>
          </div>
        </form>

        <div class="overflow-x-auto">
          <table class="acm-table">
            <thead>
              <tr>
                <th>Mitra Subcont</th>
                <th>Nama Material</th>
                <th class="text-right">Keluar Gudang</th>
                <th class="text-right">Terpasang / Kembali</th>
                <th class="text-right">Selisih Hilang</th>
                <th class="text-right">Harga Klaim</th>
                <th class="text-right">Total Potongan</th>
                <th class="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${project.rekonMaterial.length === 0 ? `<tr><td colspan="8" class="py-8 text-center text-slate-400 text-xs">Nihil — Belum ada catatan selisih material gudang pada project ini.</td></tr>` :
                project.rekonMaterial.map(m => {
                  const subName = data.subconts.find(x => x.id === m.subcontId)?.name || m.subcontId;
                  const selisih = Math.max(0, Number(m.volKeluar) - Number(m.volTerpasang));
                  const potongan = selisih * Number(m.hargaSatuan);
                  return `
                    <tr>
                      <td class="font-semibold text-slate-800">${subName}</td>
                      <td class="text-slate-700">${m.materialName}</td>
                      <td class="text-right tabular-nums text-slate-600">${m.volKeluar} ${m.unit}</td>
                      <td class="text-right tabular-nums text-slate-600">${m.volTerpasang} ${m.unit}</td>
                      <td class="text-right tabular-nums font-bold ${selisih > 0 ? 'text-rose-600' : 'text-emerald-600'}">${selisih} ${m.unit}</td>
                      <td class="text-right tabular-nums text-slate-600">${formatRupiah(m.hargaSatuan)}</td>
                      <td class="text-right tabular-nums font-bold text-rose-700">${formatRupiah(potongan)}</td>
                      <td class="text-center">
                        <button data-del-rmat="${m.id}" class="btn-del-rmat px-2 py-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-[11px] font-semibold transition">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN D: PENGAJUAN TAGIHAN SUBCONT KE ACCOUNTING -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 pb-4 mb-4 border-b border-slate-100">
          <div class="flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 flex items-center justify-center text-xs font-extrabold">04</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900 tracking-tight">Pengajuan Tagihan Subcont ke Accounting</h3>
              <p class="text-[11px] text-slate-500">Kirim pengajuan pencairan termin subcont berdasarkan BAP & hasil rekonsiliasi akhir</p>
            </div>
          </div>
          <button id="btn-show-sub-inv" class="acm-btn-emerald px-4 py-2 text-xs">+ Ajukan Tagihan Subcont</button>
        </div>

        <form id="form-sub-inv-project" class="hidden bg-slate-50/90 p-4 rounded-xl border border-slate-200/80 mb-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Mitra Subcont</label>
            <select id="pinvs-subcont" required class="acm-input w-full">
              <option value="">-- Pilih Subcont --</option>
              ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">No Invoice Subcont</label>
            <input type="text" id="pinvs-no" placeholder="INV-SUB/001" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Keterangan Termin</label>
            <input type="text" id="pinvs-term" placeholder="Termin 1 / Pelunasan" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nominal Tagihan (Rp)</label>
            <input type="number" id="pinvs-amount" placeholder="0" required class="acm-input w-full">
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Link Drive BAP / Rekon</label>
            <input type="url" id="pinvs-bap" placeholder="https://..." class="acm-input w-full">
          </div>
          <div class="md:col-span-5 flex justify-end pt-1">
            <button type="submit" class="acm-btn-primary px-6 py-2 text-xs">Kirim ke Antrean Accounting</button>
          </div>
        </form>

        <div class="overflow-x-auto">
          <table class="acm-table">
            <thead>
              <tr>
                <th>No Tagihan</th>
                <th>Mitra Subcont</th>
                <th>Termin & Tgl Ajuan</th>
                <th class="text-right">Nominal Diajukan</th>
                <th>Status Pencairan</th>
                <th class="text-center">Dokumen</th>
              </tr>
            </thead>
            <tbody>
              ${projectSubInvoices.length === 0 ? `<tr><td colspan="6" class="py-8 text-center text-slate-400 text-xs">Belum ada pengajuan tagihan subcont pada project ini.</td></tr>` :
                projectSubInvoices.map(inv => `
                  <tr>
                    <td class="font-mono font-bold text-slate-800">${inv.invoiceNo}</td>
                    <td class="font-semibold text-slate-800">${inv.subcontName}</td>
                    <td>
                      <span class="font-medium text-slate-700">${inv.term}</span>
                      <span class="text-[11px] text-slate-400 block">${inv.submittedDate}</span>
                    </td>
                    <td class="text-right tabular-nums font-bold text-slate-900">${formatRupiah(inv.amount)}</td>
                    <td>
                      ${inv.status === 'LUNAS'
                        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>LUNAS (${inv.paidDate})</span>`
                        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>Antrean Accounting</span>`}
                    </td>
                    <td class="text-center">
                      ${inv.status === 'LUNAS'
                        ? `<button data-kwitansi="${inv.id}" class="btn-print-kwitansi px-2.5 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-700 text-[11px] font-semibold transition">Kwitansi PDF</button>`
                        : (inv.bapUrl ? `<a href="${inv.bapUrl}" target="_blank" class="text-blue-600 hover:underline font-semibold text-xs">Lihat BAP</a>` : '<span class="text-slate-400">-</span>')}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Event Listeners
  document.getElementById('select-boq-project').addEventListener('change', (e) => {
    selectedProjectId = e.target.value;
    renderSubcontModule(container);
  });

  document.getElementById('btn-show-add-boq').addEventListener('click', () => {
    document.getElementById('form-add-boq-client').classList.toggle('hidden');
  });

  document.getElementById('btn-show-alloc-sub').addEventListener('click', () => {
    document.getElementById('form-alloc-subcont').classList.toggle('hidden');
  });

  document.getElementById('btn-show-rekon-mat').addEventListener('click', () => {
    document.getElementById('form-rekon-mat').classList.toggle('hidden');
  });

  document.getElementById('btn-show-sub-inv').addEventListener('click', () => {
    document.getElementById('form-sub-inv-project').classList.toggle('hidden');
  });

  document.getElementById('form-add-boq-client').addEventListener('submit', async (e) => {
    e.preventDefault();
    const khsItemId = document.getElementById('boq-khs-item').value;
    const vol = Number(document.getElementById('boq-vol-awal').value) || 0;
    const ref = data.khsItems.find(i => i.id === khsItemId);
    if (!ref) return;

    await store.commit(state => {
      const prj = state.projects.find(p => p.id === project.id);
      prj.boqClient.push({
        id: generateId('BOQC'),
        designator: ref.designator,
        name: ref.name,
        unit: ref.unit,
        matPrice: ref.matPrice,
        jasaPrice: ref.jasaPrice,
        volAwal: vol,
        volAkhir: vol
      });
    }, actor);
  });

  document.getElementById('form-alloc-subcont').addEventListener('submit', async (e) => {
    e.preventDefault();
    const subcontId = document.getElementById('alloc-sub-id').value;
    const boqClientId = document.getElementById('alloc-boq-id').value;
    const volTarget = Number(document.getElementById('alloc-vol').value) || 0;
    const subcontPrice = Number(document.getElementById('alloc-price').value) || 0;
    const boqRef = project.boqClient.find(b => b.id === boqClientId);
    if (!boqRef) return;

    await store.commit(state => {
      const prj = state.projects.find(p => p.id === project.id);
      prj.boqSubcont.push({
        id: generateId('SPK'),
        subcontId,
        boqClientId,
        designator: boqRef.designator,
        name: boqRef.name,
        unit: boqRef.unit,
        volTarget,
        volRealisasi: 0,
        subcontPrice
      });
    }, actor);
  });

  document.getElementById('form-rekon-mat').addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.commit(state => {
      const prj = state.projects.find(p => p.id === project.id);
      if (!prj.rekonMaterial) prj.rekonMaterial = [];
      prj.rekonMaterial.push({
        id: generateId('RMAT'),
        subcontId: document.getElementById('rmat-subcont').value,
        materialName: document.getElementById('rmat-name').value.trim(),
        unit: document.getElementById('rmat-unit').value.trim(),
        volKeluar: Number(document.getElementById('rmat-keluar').value) || 0,
        volTerpasang: Number(document.getElementById('rmat-pasang').value) || 0,
        hargaSatuan: Number(document.getElementById('rmat-price').value) || 0
      });
    }, actor);
  });

  container.querySelectorAll('.btn-del-rmat').forEach(btn => {
    btn.addEventListener('click', async () => {
      await store.commit(state => {
        const prj = state.projects.find(p => p.id === project.id);
        prj.rekonMaterial = (prj.rekonMaterial || []).filter(m => m.id !== btn.dataset.delRmat);
      }, actor);
    });
  });

  document.getElementById('form-sub-inv-project').addEventListener('submit', async (e) => {
    e.preventDefault();
    const subId = document.getElementById('pinvs-subcont').value;
    const sub = data.subconts.find(s => s.id === subId);
    if (!sub) return;

    await store.commit(state => {
      state.subcontInvoices.push({
        id: generateId('INVS'),
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        subcontId: sub.id,
        subcontName: sub.name,
        invoiceNo: document.getElementById('pinvs-no').value.trim(),
        term: document.getElementById('pinvs-term').value.trim(),
        amount: Number(document.getElementById('pinvs-amount').value) || 0,
        bapUrl: document.getElementById('pinvs-bap').value.trim(),
        submittedDate: new Date().toISOString().slice(0, 10),
        submittedBy: actor,
        status: 'PENDING',
        paidDate: ''
      });
    }, actor);
  });

  container.querySelectorAll('.btn-print-spk').forEach(btn => {
    btn.addEventListener('click', () => openPrintSpk(project.id, btn.dataset.spkSub));
  });

  container.querySelectorAll('.btn-print-rekon').forEach(btn => {
    btn.addEventListener('click', () => openPrintRekon(project.id, btn.dataset.rekonSub));
  });

  container.querySelectorAll('.btn-print-kwitansi').forEach(btn => {
    btn.addEventListener('click', () => openPrintKwitansi(btn.dataset.kwitansi));
  });
}
