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
    container.innerHTML = `<div class="bg-white p-6 rounded-xl border text-sm text-slate-500">Silakan buat project terlebih dahulu di menu <b>Master KHS & Project</b>.</div>`;
    return;
  }

  if (!project.rekonMaterial) project.rekonMaterial = [];

  const totalBoqKlien = project.boqClient.reduce((s, i) => s + (i.volAkhir * (i.matPrice + i.jasaPrice)), 0);
  const totalSpkSubcont = project.boqSubcont.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
  const totalPotonganMat = project.rekonMaterial.reduce((s, m) => {
    const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
    return s + (selisih * Number(m.hargaSatuan || 0));
  }, 0);

  const projectSubInvoices = data.subcontInvoices.filter(inv => inv.projectId === project.id);

  container.innerHTML = `
    <div class="space-y-6">
      <!-- HEADER PILIH PROJECT & RINGKASAN MARGIN -->
      <div class="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Pilih Project Aktif</label>
          <select id="select-boq-project" class="px-3 py-2 border rounded-lg text-sm font-semibold bg-slate-50">
            ${data.projects.map(p => `<option value="${p.id}" ${p.id === project.id ? 'selected' : ''}>${p.code} — ${p.name}</option>`).join('')}
          </select>
        </div>

        <div class="flex flex-wrap gap-6 text-right">
          <div>
            <p class="text-[11px] text-slate-500 uppercase font-semibold">BoQ Klien</p>
            <p class="text-base font-bold text-slate-800">${formatRupiah(totalBoqKlien)}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 uppercase font-semibold">Total SPK Subcont</p>
            <p class="text-base font-bold text-amber-600">${formatRupiah(totalSpkSubcont)}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 uppercase font-semibold">Potongan Mat. Gudang</p>
            <p class="text-base font-bold text-rose-600">${formatRupiah(totalPotonganMat)}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 uppercase font-semibold">Est. Gross Margin</p>
            <p class="text-base font-bold text-emerald-600">${formatRupiah(totalBoqKlien - totalSpkSubcont + totalPotonganMat)}</p>
          </div>
        </div>
      </div>

      <!-- BAGIAN A: BOQ UTAMA KLIEN -->
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex justify-between items-center mb-3">
          <h3 class="font-bold text-sm text-slate-800">Bagian A • BoQ Utama Klien</h3>
          <button id="btn-show-add-boq" class="px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg">+ Item BoQ Klien (KHS)</button>
        </div>

        <form id="form-add-boq-client" class="hidden bg-slate-50 p-3 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <select id="boq-khs-item" class="px-2 py-1.5 border rounded bg-white md:col-span-2">
            ${data.khsItems.map(i => `<option value="${i.id}">${i.designator} - ${i.name} (${formatRupiah(i.matPrice + i.jasaPrice)})</option>`).join('')}
          </select>
          <input type="number" id="boq-vol-awal" placeholder="Volume Kontrak" required class="px-2 py-1.5 border rounded bg-white">
          <button type="submit" class="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded">Tambahkan</button>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">Designator</th>
                <th class="p-2">Uraian Pekerjaan</th>
                <th class="p-2 text-right">Vol Kontrak</th>
                <th class="p-2 text-right">Harga Satuan</th>
                <th class="p-2 text-right">Total Nilai Klien</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${project.boqClient.length === 0 ? `<tr><td colspan="5" class="p-3 text-center text-slate-400">Belum ada item BoQ Klien.</td></tr>` :
                project.boqClient.map(b => `
                  <tr>
                    <td class="p-2 font-mono font-bold">${b.designator}</td>
                    <td class="p-2">${b.name}</td>
                    <td class="p-2 text-right">${b.volAkhir} ${b.unit}</td>
                    <td class="p-2 text-right">${formatRupiah(b.matPrice + b.jasaPrice)}</td>
                    <td class="p-2 text-right font-bold">${formatRupiah(b.volAkhir * (b.matPrice + b.jasaPrice))}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN B: ALOKASI SPK SUBCONT & CETAK DOKUMEN -->
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
          <h3 class="font-bold text-sm text-slate-800">Bagian B • Alokasi SPK Subcont & Cetak Dokumen Resmi</h3>
          <button id="btn-show-alloc-sub" class="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg">+ Alokasi Item ke Subcont</button>
        </div>

        <form id="form-alloc-subcont" class="hidden bg-slate-50 p-3 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
          <select id="alloc-sub-id" class="px-2 py-1.5 border rounded bg-white">
            ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
          <select id="alloc-boq-id" class="px-2 py-1.5 border rounded bg-white md:col-span-2">
            ${project.boqClient.map(b => `<option value="${b.id}">${b.designator} - ${b.name} (Max: ${b.volAkhir})</option>`).join('')}
          </select>
          <input type="number" id="alloc-vol" placeholder="Vol Target Subcont" required class="px-2 py-1.5 border rounded bg-white">
          <input type="number" id="alloc-price" placeholder="Harga Satuan Subcont (Rp)" required class="px-2 py-1.5 border rounded bg-white">
          <button type="submit" class="px-3 py-1.5 bg-blue-600 text-white font-semibold rounded md:col-span-5">Simpan Alokasi SPK</button>
        </form>

        <!-- Tombol Cetak Per Subcont -->
        <div class="flex flex-wrap gap-2 mb-4">
          ${data.subconts.map(sub => {
            const hasItems = project.boqSubcont.some(i => i.subcontId === sub.id);
            if (!hasItems) return '';
            return `
              <div class="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-lg border text-xs">
                <span class="font-bold text-slate-700">${sub.name}:</span>
                <button data-spk-sub="${sub.id}" class="btn-print-spk text-blue-600 hover:underline font-semibold">Cetak SPK PDF</button>
                <span>|</span>
                <button data-rekon-sub="${sub.id}" class="btn-print-rekon text-emerald-600 hover:underline font-semibold">Cetak BA Rekon</button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">Tim Subcont</th>
                <th class="p-2">Designator & Item</th>
                <th class="p-2 text-right">Vol Target</th>
                <th class="p-2 text-right">Realisasi Waspang</th>
                <th class="p-2 text-right">Harga Subcont</th>
                <th class="p-2 text-right">Total SPK</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${project.boqSubcont.length === 0 ? `<tr><td colspan="6" class="p-3 text-center text-slate-400">Belum ada alokasi pekerjaan subcont.</td></tr>` :
                project.boqSubcont.map(s => {
                  const subName = data.subconts.find(x => x.id === s.subcontId)?.name || s.subcontId;
                  return `
                    <tr>
                      <td class="p-2 font-semibold">${subName}</td>
                      <td class="p-2"><span class="font-mono font-bold">${s.designator}</span> - ${s.name}</td>
                      <td class="p-2 text-right">${s.volTarget} ${s.unit}</td>
                      <td class="p-2 text-right font-bold text-blue-600">${s.volRealisasi || 0} ${s.unit}</td>
                      <td class="p-2 text-right">${formatRupiah(s.subcontPrice)}</td>
                      <td class="p-2 text-right font-bold">${formatRupiah(s.volTarget * s.subcontPrice)}</td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN C: REKON SELISIH MATERIAL GUDANG -->
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
          <div>
            <h3 class="font-bold text-sm text-slate-800">Bagian C • Rekon Selisih Material Gudang (BAST vs Terpasang)</h3>
            <p class="text-xs text-slate-500">Hitung otomatis potongan klaim material jika pemakaian subcont melebihi volume terpasang</p>
          </div>
          <button id="btn-show-rekon-mat" class="px-3 py-1.5 bg-rose-600 text-white text-xs font-semibold rounded-lg">+ Input Rekon Material</button>
        </div>

        <form id="form-rekon-mat" class="hidden bg-slate-50 p-3 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
          <select id="rmat-subcont" class="px-2 py-1.5 border rounded bg-white">
            ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
          <input type="text" id="rmat-name" placeholder="Nama Material (cth: Kabel FO 24C)" required class="px-2 py-1.5 border rounded bg-white md:col-span-2">
          <input type="text" id="rmat-unit" placeholder="Satuan (Meter/Unit)" required class="px-2 py-1.5 border rounded bg-white">
          <input type="number" id="rmat-keluar" step="any" placeholder="Vol Keluar Gudang" required class="px-2 py-1.5 border rounded bg-white">
          <input type="number" id="rmat-pasang" step="any" placeholder="Vol Terpasang/Kembali" required class="px-2 py-1.5 border rounded bg-white">
          <input type="number" id="rmat-price" placeholder="Harga Klaim Satuan (Rp)" required class="px-2 py-1.5 border rounded bg-white md:col-span-2">
          <button type="submit" class="px-3 py-1.5 bg-rose-600 text-white font-semibold rounded md:col-span-4">Simpan Data Rekon Material</button>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">Subcont</th>
                <th class="p-2">Nama Material</th>
                <th class="p-2 text-right">Keluar Gudang</th>
                <th class="p-2 text-right">Terpasang / Kembali</th>
                <th class="p-2 text-right">Selisih Hilang/Rusak</th>
                <th class="p-2 text-right">Harga Klaim</th>
                <th class="p-2 text-right">Total Potongan</th>
                <th class="p-2 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${project.rekonMaterial.length === 0 ? `<tr><td colspan="8" class="p-3 text-center text-slate-400">Belum ada catatan rekon selisih material gudang.</td></tr>` :
                project.rekonMaterial.map(m => {
                  const subName = data.subconts.find(x => x.id === m.subcontId)?.name || m.subcontId;
                  const selisih = Math.max(0, Number(m.volKeluar) - Number(m.volTerpasang));
                  const potongan = selisih * Number(m.hargaSatuan);
                  return `
                    <tr>
                      <td class="p-2 font-semibold">${subName}</td>
                      <td class="p-2">${m.materialName}</td>
                      <td class="p-2 text-right">${m.volKeluar} ${m.unit}</td>
                      <td class="p-2 text-right">${m.volTerpasang} ${m.unit}</td>
                      <td class="p-2 text-right font-bold text-rose-600">${selisih} ${m.unit}</td>
                      <td class="p-2 text-right">${formatRupiah(m.hargaSatuan)}</td>
                      <td class="p-2 text-right font-bold text-rose-700">${formatRupiah(potongan)}</td>
                      <td class="p-2 text-center">
                        <button data-del-rmat="${m.id}" class="btn-del-rmat text-rose-600 hover:underline">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN D: PENGAJUAN TAGIHAN SUBCONT KE ACCOUNTING -->
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
          <div>
            <h3 class="font-bold text-sm text-slate-800">Bagian D • Pengajuan Tagihan Subcont ke Accounting</h3>
            <p class="text-xs text-slate-500">Ajukan invoice subcont berdasarkan BAP & hasil rekon agar masuk antrean pencairan Accounting</p>
          </div>
          <button id="btn-show-sub-inv" class="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg">+ Ajukan Tagihan Subcont</button>
        </div>

        <form id="form-sub-inv-project" class="hidden bg-slate-50 p-3 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <select id="pinvs-subcont" required class="px-2.5 py-1.5 border rounded bg-white">
            <option value="">-- Pilih Subcont --</option>
            ${data.subconts.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
          </select>
          <input type="text" id="pinvs-no" placeholder="No Invoice / Tagihan Subcont" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="text" id="pinvs-term" placeholder="Keterangan Termin (cth: Termin 1)" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="number" id="pinvs-amount" placeholder="Nominal Bersih Tagihan (Rp)" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="url" id="pinvs-bap" placeholder="Link Scan BAP / BA Rekon (Opsional)" class="px-2.5 py-1.5 border rounded bg-white md:col-span-3">
          <button type="submit" class="px-4 py-1.5 bg-blue-600 text-white font-semibold rounded">Kirim ke Accounting</button>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">No Tagihan</th>
                <th class="p-2">Subcont</th>
                <th class="p-2">Termin & Tgl Ajuan</th>
                <th class="p-2 text-right">Nominal Diajukan</th>
                <th class="p-2">Status Accounting</th>
                <th class="p-2 text-center">Dokumen</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${projectSubInvoices.length === 0 ? `<tr><td colspan="6" class="p-3 text-center text-slate-400">Belum ada pengajuan tagihan subcont pada project ini.</td></tr>` :
                projectSubInvoices.map(inv => `
                  <tr>
                    <td class="p-2 font-bold">${inv.invoiceNo}</td>
                    <td class="p-2 font-semibold">${inv.subcontName}</td>
                    <td class="p-2">${inv.term} • <span class="text-slate-500">${inv.submittedDate}</span></td>
                    <td class="p-2 text-right font-bold">${formatRupiah(inv.amount)}</td>
                    <td class="p-2">
                      ${inv.status === 'LUNAS'
                        ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">LUNAS (${inv.paidDate})</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">Antrean Accounting</span>`}
                    </td>
                    <td class="p-2 text-center">
                      ${inv.status === 'LUNAS'
                        ? `<button data-kwitansi="${inv.id}" class="btn-print-kwitansi text-blue-600 hover:underline font-semibold">Kwitansi PDF</button>`
                        : (inv.bapUrl ? `<a href="${inv.bapUrl}" target="_blank" class="text-slate-600 underline">Lihat BAP</a>` : '-')}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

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
