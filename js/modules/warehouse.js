import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId } from '../core/utils.js';

export function renderWarehouseModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Logistik';
  if (!data.warehouse) data.warehouse = [];
  if (!data.bastLogs) data.bastLogs = [];

  const totalAssetValue = data.warehouse.reduce((s, item) => s + (Number(item.stock || 0) * Number(item.unitPrice || 0)), 0);
  const lowStockCount = data.warehouse.filter(item => Number(item.stock || 0) <= Number(item.minStock || 10)).length;

  container.innerHTML = `
    <div class="space-y-6">
      <!-- EXECUTIVE WAREHOUSE HEADER -->
      <div class="acm-exec-banner rounded-2xl p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
            WAREHOUSE & LOGISTICS CONTROL
          </span>
          <h2 class="text-xl font-bold tracking-tight">Manajemen Stok Gudang & BAST Material</h2>
          <p class="text-xs text-slate-300 mt-0.5">Kontrol keluar-masuk kabel FO, ODP, ODC, tiang, dan aksesoris lapangan</p>
        </div>
        <div class="flex flex-wrap gap-5 text-right">
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl px-4 py-2.5">
            <p class="text-[11px] text-slate-400 uppercase font-semibold">Total SKU Material</p>
            <p class="text-base font-extrabold text-white">${data.warehouse.length} Item</p>
          </div>
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl px-4 py-2.5">
            <p class="text-[11px] text-slate-400 uppercase font-semibold">Stok Menipis</p>
            <p class="text-base font-extrabold ${lowStockCount > 0 ? 'text-rose-400' : 'text-emerald-400'}">${lowStockCount} Item</p>
          </div>
          <div class="bg-slate-900/60 border border-amber-400/40 rounded-xl px-4 py-2.5">
            <p class="text-[11px] text-amber-300 uppercase font-semibold">Estimasi Nilai Stok</p>
            <p class="text-base font-extrabold text-amber-300">${formatRupiah(totalAssetValue)}</p>
          </div>
        </div>
      </div>

      <!-- BAGIAN 01: INVENTARIS STOK GUDANG -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">01</span>
            <div>
              <h3 class="font-bold text-sm text-slate-800">Master Inventaris & Saldo Stok Gudang</h3>
              <p class="text-xs text-slate-500">Daftar material utama beserta harga satuan referensi klaim rekon</p>
            </div>
          </div>
          <div class="flex gap-2">
            <button id="btn-toggle-add-mat" class="acm-btn-navy px-3.5 py-2 text-xs font-semibold rounded-lg">+ Tambah Master Material</button>
            <button id="btn-toggle-bast-out" class="acm-btn-gold px-3.5 py-2 text-xs font-semibold rounded-lg">Catat BAST Keluar / Masuk</button>
          </div>
        </div>

        <!-- FORM TAMBAH MASTER MATERIAL -->
        <form id="form-add-material" class="hidden bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs">
          <input type="text" id="mat-code" placeholder="Kode SKU (cth: FO-24C)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="mat-name" placeholder="Nama Material Lengkap" required class="px-3 py-2 border rounded-lg bg-white md:col-span-2">
          <input type="text" id="mat-unit" placeholder="Satuan (Meter/Unit/Roll)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="number" id="mat-stock" step="any" placeholder="Stok Awal" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="number" id="mat-price" placeholder="Harga Satuan (Rp)" required class="px-3 py-2 border rounded-lg bg-white">
          <button type="submit" class="acm-btn-navy py-2 px-4 rounded-lg font-semibold md:col-span-6">Simpan Master Material</button>
        </form>

        <!-- FORM TRANSAKSI BAST MASUK / KELUAR -->
        <form id="form-bast-tx" class="hidden bg-amber-50/50 p-4 rounded-xl border border-amber-200 mb-4 grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs">
          <select id="bast-type" class="px-3 py-2 border rounded-lg bg-white font-semibold">
            <option value="OUT">KELUAR KE SUBCONT (BAST)</option>
            <option value="IN">MASUK GUDANG / RETUR</option>
          </select>
          <select id="bast-mat-id" required class="px-3 py-2 border rounded-lg bg-white md:col-span-2">
            <option value="">-- Pilih Material --</option>
            ${data.warehouse.map(m => `<option value="${m.id}">${m.code} - ${m.name} (Sisa: ${m.stock} ${m.unit})</option>`).join('')}
          </select>
          <select id="bast-project-id" class="px-3 py-2 border rounded-lg bg-white">
            <option value="">-- Pilih Project --</option>
            ${(data.projects || []).map(p => `<option value="${p.id}">${p.code}</option>`).join('')}
          </select>
          <select id="bast-subcont-id" class="px-3 py-2 border rounded-lg bg-white">
            <option value="">-- Pilih Subcont / PIC --</option>
            ${(data.subconts || []).map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
          <input type="number" id="bast-qty" step="any" placeholder="Volume" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="bast-note" placeholder="No Surat Jalan / BAST / Keterangan" required class="px-3 py-2 border rounded-lg bg-white md:col-span-4">
          <button type="submit" class="acm-btn-gold py-2 px-4 rounded-lg font-semibold md:col-span-2">Proses Transaksi Gudang</button>
        </form>

        <div class="overflow-x-auto">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-2.5">Kode SKU</th>
                <th class="p-2.5">Uraian Material</th>
                <th class="p-2.5 text-center">Satuan</th>
                <th class="p-2.5 text-right">Saldo Stok</th>
                <th class="p-2.5 text-right">Harga Satuan</th>
                <th class="p-2.5 text-right">Total Nilai</th>
                <th class="p-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.warehouse.length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada data master material di gudang.</td></tr>` :
                data.warehouse.map(m => {
                  const isLow = Number(m.stock || 0) <= Number(m.minStock || 10);
                  return `
                    <tr>
                      <td class="p-2.5 font-mono font-bold text-slate-800">${m.code}</td>
                      <td class="p-2.5 font-medium text-slate-800">${m.name}</td>
                      <td class="p-2.5 text-center">${m.unit}</td>
                      <td class="p-2.5 text-right font-bold ${isLow ? 'text-rose-600' : 'text-slate-900'}">${m.stock}</td>
                      <td class="p-2.5 text-right">${formatRupiah(m.unitPrice)}</td>
                      <td class="p-2.5 text-right font-semibold">${formatRupiah(Number(m.stock || 0) * Number(m.unitPrice || 0))}</td>
                      <td class="p-2.5 text-center">
                        ${isLow
                          ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold text-[11px]">Stok Menipis</span>`
                          : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold text-[11px]">Tersedia</span>`}
                      </td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN 02: RIWAYAT LOG MUTASI & BAST -->
      <div class="acm-card p-6">
        <div class="flex items-center gap-2.5 mb-4">
          <span class="acm-section-badge">02</span>
          <div>
            <h3 class="font-bold text-sm text-slate-800">Log Mutasi Material & BAST Subcont</h3>
            <p class="text-xs text-slate-500">Jejak audit pengambilan material oleh subcont dan penerimaan gudang</p>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-2.5">Tanggal</th>
                <th class="p-2.5">Jenis</th>
                <th class="p-2.5">Material</th>
                <th class="p-2.5">Project / Subcont</th>
                <th class="p-2.5 text-right">Volume</th>
                <th class="p-2.5">No BAST / Keterangan</th>
                <th class="p-2.5">Admin</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.bastLogs.length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada riwayat transaksi BAST gudang.</td></tr>` :
                [...data.bastLogs].reverse().map(log => `
                  <tr>
                    <td class="p-2.5 text-slate-600">${log.date}</td>
                    <td class="p-2.5">
                      ${log.type === 'OUT'
                        ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[11px]">KELUAR (BAST)</span>`
                        : `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[11px]">MASUK / RETUR</span>`}
                    </td>
                    <td class="p-2.5 font-semibold text-slate-800">${log.materialName}</td>
                    <td class="p-2.5">${log.projectCode || '-'} • <b>${log.subcontName || '-'}</b></td>
                    <td class="p-2.5 text-right font-bold">${log.type === 'OUT' ? '-' : '+'}${log.qty} ${log.unit}</td>
                    <td class="p-2.5 text-slate-600">${log.note}</td>
                    <td class="p-2.5 text-slate-500">${log.actor}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-toggle-add-mat').addEventListener('click', () => {
    document.getElementById('form-add-material').classList.toggle('hidden');
  });

  document.getElementById('btn-toggle-bast-out').addEventListener('click', () => {
    document.getElementById('form-bast-tx').classList.toggle('hidden');
  });

  document.getElementById('form-add-material').addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.commit(state => {
      if (!state.warehouse) state.warehouse = [];
      state.warehouse.push({
        id: generateId('MAT'),
        code: document.getElementById('mat-code').value.trim().toUpperCase(),
        name: document.getElementById('mat-name').value.trim(),
        unit: document.getElementById('mat-unit').value.trim(),
        stock: Number(document.getElementById('mat-stock').value) || 0,
        minStock: 10,
        unitPrice: Number(document.getElementById('mat-price').value) || 0
      });
    }, actor);
  });

  document.getElementById('form-bast-tx').addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = document.getElementById('bast-type').value;
    const matId = document.getElementById('bast-mat-id').value;
    const prjId = document.getElementById('bast-project-id').value;
    const subId = document.getElementById('bast-subcont-id').value;
    const qty = Number(document.getElementById('bast-qty').value) || 0;
    const note = document.getElementById('bast-note').value.trim();

    const mat = data.warehouse.find(m => m.id === matId);
    if (!mat || qty <= 0) return;

    const prj = (data.projects || []).find(p => p.id === prjId);
    const sub = (data.subconts || []).find(s => s.id === subId);

    await store.commit(state => {
      const targetMat = state.warehouse.find(m => m.id === matId);
      if (type === 'OUT') {
        targetMat.stock = Math.max(0, Number(targetMat.stock || 0) - qty);
      } else {
        targetMat.stock = Number(targetMat.stock || 0) + qty;
      }

      if (!state.bastLogs) state.bastLogs = [];
      state.bastLogs.push({
        id: generateId('BAST'),
        date: new Date().toISOString().slice(0, 10),
        type,
        materialId: mat.id,
        materialName: mat.name,
        unit: mat.unit,
        qty,
        projectCode: prj?.code || '-',
        subcontName: sub?.name || '-',
        note,
        actor
      });
    }, actor);
  });
}
