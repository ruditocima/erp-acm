import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId } from '../core/utils.js';

export function renderMasterModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Admin';

  container.innerHTML = `
    <div class="space-y-6">
      <!-- EXECUTIVE BANNER -->
      <div class="acm-exec-banner p-6 flex flex-wrap items-center justify-between gap-6">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-widest text-amber-400">Enterprise Master Data</span>
          <h2 class="text-lg font-bold text-white mt-0.5">Master Project, Katalog KHS & Mitra Subcont</h2>
          <p class="text-xs text-slate-400 mt-1">Pusat kendali kontrak OSP FTTH, harga satuan KHS klien, dan registrasi vendor pelaksana</p>
        </div>

        <div class="grid grid-cols-3 gap-6 text-right">
          <div>
            <p class="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Project Aktif</p>
            <p class="text-lg font-extrabold text-white mt-0.5">${data.projects.length}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Item KHS</p>
            <p class="text-lg font-extrabold text-amber-400 mt-0.5">${data.khsItems.length}</p>
          </div>
          <div>
            <p class="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Mitra Subcont</p>
            <p class="text-lg font-extrabold text-emerald-400 mt-0.5">${data.subconts.length}</p>
          </div>
        </div>
      </div>

      <!-- 01. MASTER PROJECT -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">01</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900">Daftar Kontrak & Project FTTH</h3>
              <p class="text-xs text-slate-500">Registrasi kode project, wilayah operasional, dan klien pemberi kerja</p>
            </div>
          </div>
          <button id="btn-toggle-project" class="acm-btn-navy px-3.5 py-2 text-xs font-semibold rounded-lg">+ Tambah Project Baru</button>
        </div>

        <form id="form-add-project" class="hidden bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input type="text" id="prj-code" placeholder="Kode Project (cth: EMR-PKU-01)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="prj-name" placeholder="Nama Cluster / Project" required class="px-3 py-2 border rounded-lg bg-white md:col-span-2">
          <input type="text" id="prj-client" placeholder="Klien (cth: PT YOFC / MyRepublic)" required class="px-3 py-2 border rounded-lg bg-white">
          <button type="submit" class="acm-btn-gold px-4 py-2 font-bold rounded-lg md:col-span-4">Simpan Data Project</button>
        </form>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-3">Kode Project</th>
                <th class="p-3">Nama Project / Cluster</th>
                <th class="p-3">Klien / Main Contractor</th>
                <th class="p-3 text-right">Nilai BoQ Klien</th>
                <th class="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.projects.length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data project.</td></tr>` :
                data.projects.map(p => {
                  const val = (p.boqClient || []).reduce((s, i) => s + (Number(i.volAkhir || 0) * (Number(i.matPrice || 0) + Number(i.jasaPrice || 0))), 0);
                  return `
                    <tr>
                      <td class="p-3 font-mono font-bold text-slate-900">${p.code}</td>
                      <td class="p-3 font-semibold text-slate-800">${p.name}</td>
                      <td class="p-3 text-slate-600">${p.client || '-'}</td>
                      <td class="p-3 text-right font-bold text-slate-900">${formatRupiah(val)}</td>
                      <td class="p-3 text-center"><span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">${p.status || 'AKTIF'}</span></td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 02. KATALOG HARGA SATUAN (KHS) -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">02</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900">Katalog Designator & Harga Satuan (KHS)</h3>
              <p class="text-xs text-slate-500">Standar harga material dan jasa OSP sebagai acuan penyusunan BoQ Klien</p>
            </div>
          </div>
          <button id="btn-toggle-khs" class="acm-btn-navy px-3.5 py-2 text-xs font-semibold rounded-lg">+ Tambah Designator KHS</button>
        </div>

        <form id="form-add-khs" class="hidden bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
          <input type="text" id="khs-designator" placeholder="Designator (cth: FO-24C)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="khs-name" placeholder="Uraian Pekerjaan" required class="px-3 py-2 border rounded-lg bg-white md:col-span-2">
          <input type="text" id="khs-unit" placeholder="Satuan (Meter/Pole)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="number" id="khs-mat" placeholder="Harga Material (Rp)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="number" id="khs-jasa" placeholder="Harga Jasa (Rp)" required class="px-3 py-2 border rounded-lg bg-white">
          <button type="submit" class="acm-btn-gold px-4 py-2 font-bold rounded-lg md:col-span-6">Simpan Item KHS</button>
        </form>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-3">Designator</th>
                <th class="p-3">Uraian Pekerjaan</th>
                <th class="p-3 text-center">Satuan</th>
                <th class="p-3 text-right">Harga Material</th>
                <th class="p-3 text-right">Harga Jasa</th>
                <th class="p-3 text-right">Total KHS</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.khsItems.length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada katalog KHS.</td></tr>` :
                data.khsItems.map(k => `
                  <tr>
                    <td class="p-3 font-mono font-bold text-slate-900">${k.designator}</td>
                    <td class="p-3 text-slate-800">${k.name}</td>
                    <td class="p-3 text-center text-slate-600">${k.unit}</td>
                    <td class="p-3 text-right">${formatRupiah(k.matPrice)}</td>
                    <td class="p-3 text-right">${formatRupiah(k.jasaPrice)}</td>
                    <td class="p-3 text-right font-bold text-slate-900">${formatRupiah(Number(k.matPrice || 0) + Number(k.jasaPrice || 0))}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 03. MITRA SUBCONTRACTOR / MANDOR -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">03</span>
            <div>
              <h3 class="font-bold text-sm text-slate-900">Database Mitra Subcontractor & Mandor</h3>
              <p class="text-xs text-slate-500">Daftar rekanan pelaksana lapangan beserta rekening pencairan untuk dokumen SPK & Kwitansi</p>
            </div>
          </div>
          <button id="btn-toggle-subcont" class="acm-btn-navy px-3.5 py-2 text-xs font-semibold rounded-lg">+ Registrasi Subcont</button>
        </div>

        <form id="form-add-subcont" class="hidden bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input type="text" id="sub-name" placeholder="Nama CV / Mandor Tim" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="sub-pic" placeholder="Nama Penanggung Jawab (PIC)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="sub-phone" placeholder="No. HP / WhatsApp" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="sub-bank" placeholder="Rekening Bank (cth: Mandiri 10800xxxx)" required class="px-3 py-2 border rounded-lg bg-white">
          <button type="submit" class="acm-btn-gold px-4 py-2 font-bold rounded-lg md:col-span-4">Simpan Mitra Subcont</button>
        </form>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-3">Nama Mitra / Tim</th>
                <th class="p-3">PIC Lapangan</th>
                <th class="p-3">Kontak</th>
                <th class="p-3">Info Rekening Pencairan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.subconts.length === 0 ? `<tr><td colspan="4" class="p-4 text-center text-slate-400">Belum ada mitra subcont terdaftar.</td></tr>` :
                data.subconts.map(s => `
                  <tr>
                    <td class="p-3 font-bold text-slate-900">${s.name}</td>
                    <td class="p-3 text-slate-700">${s.pic || '-'}</td>
                    <td class="p-3 text-slate-600">${s.phone || '-'}</td>
                    <td class="p-3 font-mono text-slate-700">${s.bankAccount || '-'}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-toggle-project').addEventListener('click', () => {
    document.getElementById('form-add-project').classList.toggle('hidden');
  });

  document.getElementById('btn-toggle-khs').addEventListener('click', () => {
    document.getElementById('form-add-khs').classList.toggle('hidden');
  });

  document.getElementById('btn-toggle-subcont').addEventListener('click', () => {
    document.getElementById('form-add-subcont').classList.toggle('hidden');
  });

  document.getElementById('form-add-project').addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.commit(state => {
      state.projects.push({
        id: generateId('PRJ'),
        code: document.getElementById('prj-code').value.trim(),
        name: document.getElementById('prj-name').value.trim(),
        client: document.getElementById('prj-client').value.trim(),
        status: 'AKTIF',
        boqClient: [],
        boqSubcont: [],
        rekonMaterial: []
      });
    }, actor);
  });

  document.getElementById('form-add-khs').addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.commit(state => {
      state.khsItems.push({
        id: generateId('KHS'),
        designator: document.getElementById('khs-designator').value.trim(),
        name: document.getElementById('khs-name').value.trim(),
        unit: document.getElementById('khs-unit').value.trim(),
        matPrice: Number(document.getElementById('khs-mat').value) || 0,
        jasaPrice: Number(document.getElementById('khs-jasa').value) || 0
      });
    }, actor);
  });

  document.getElementById('form-add-subcont').addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.commit(state => {
      state.subconts.push({
        id: generateId('SUB'),
        name: document.getElementById('sub-name').value.trim(),
        pic: document.getElementById('sub-pic').value.trim(),
        phone: document.getElementById('sub-phone').value.trim(),
        bankAccount: document.getElementById('sub-bank').value.trim()
      });
    }, actor);
  });
}
