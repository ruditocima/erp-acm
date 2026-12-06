import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId, exportToCSV } from '../core/utils.js';

export function renderProjectModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Project';

  container.innerHTML = `
    <div class="space-y-6">
      <div class="bg-white rounded-xl border border-slate-200 p-6">
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-800">Master Project & Tim Subcont Pelaksana</h2>
            <p class="text-xs text-slate-500">Daftar proyek FTTH aktif beserta penugasan subcont</p>
          </div>
          <div class="flex gap-2">
            <button id="btn-export-projects" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg">Export CSV</button>
            <button id="btn-toggle-new-project" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">+ Input Project Baru</button>
          </div>
        </div>

        <form id="form-new-project" class="hidden bg-slate-50 p-4 rounded-lg border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label class="font-semibold block mb-1">Kode Project / No PO</label>
            <input type="text" id="prj-code" placeholder="PO-YOFC-2026-001" required class="w-full px-2.5 py-1.5 border rounded bg-white">
          </div>
          <div>
            <label class="font-semibold block mb-1">Nama Project / Cluster</label>
            <input type="text" id="prj-name" placeholder="FTTH Cluster Pekanbaru Kota" required class="w-full px-2.5 py-1.5 border rounded bg-white">
          </div>
          <div>
            <label class="font-semibold block mb-1">Area / Region</label>
            <select id="prj-region" class="w-full px-2.5 py-1.5 border rounded bg-white">
              <option value="Pekanbaru - Riau">Pekanbaru - Riau</option>
              <option value="Padang - Sumbar">Padang - Sumbar</option>
              <option value="Palembang - Sumsel">Palembang - Sumsel</option>
              <option value="Lampung">Lampung</option>
              <option value="Aceh">Aceh</option>
            </select>
          </div>
          <div>
            <label class="font-semibold block mb-1">Versi KHS Acuan</label>
            <select id="prj-khs" class="w-full px-2.5 py-1.5 border rounded bg-white">
              ${data.khsVersions.map(k => `<option value="${k.id}">${k.name}</option>`).join('')}
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="font-semibold block mb-1">Pilih Tim Subcont Pelaksana (Bisa > 1)</label>
            <div class="flex flex-wrap gap-3 pt-1">
              ${data.subconts.map(s => `
                <label class="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 border rounded cursor-pointer">
                  <input type="checkbox" name="prj-subconts" value="${s.id}">
                  <span>${s.name} (${s.area})</span>
                </label>
              `).join('')}
            </div>
          </div>
          <div class="md:col-span-3 flex justify-end gap-2 pt-2">
            <button type="submit" class="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded">Simpan Project</button>
          </div>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 text-slate-600 border-b">
                <th class="p-2.5">Kode / No PO</th>
                <th class="p-2.5">Nama Project & Region</th>
                <th class="p-2.5">Tim Subcont</th>
                <th class="p-2.5">Status Doc</th>
                <th class="p-2.5 text-right">Nilai BoQ Klien</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.projects.length === 0 ? `
                <tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data project. Klik "+ Input Project Baru".</td></tr>
              ` : data.projects.map(p => {
                const subNames = (p.assignedSubconts || [])
                  .map(sid => data.subconts.find(s => s.id === sid)?.name || sid)
                  .join(', ') || 'Belum ada subcont';
                const totalBoq = (p.boqClient || []).reduce((s, i) => s + (i.volAkhir * (i.matPrice + i.jasaPrice)), 0);
                return `
                  <tr class="hover:bg-slate-50">
                    <td class="p-2.5 font-bold text-blue-700">${p.code}</td>
                    <td class="p-2.5">
                      <div class="font-semibold text-slate-800">${p.name}</div>
                      <div class="text-slate-500">${p.region}</div>
                    </td>
                    <td class="p-2.5 text-slate-700">${subNames}</td>
                    <td class="p-2.5"><span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">${p.docStatus || 'Ongoing'}</span></td>
                    <td class="p-2.5 text-right font-bold">${formatRupiah(totalBoq)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 p-6">
        <div class="flex justify-between items-center mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-800">Master KHS (Kontrak Harga Satuan)</h2>
            <p class="text-xs text-slate-500">Daftar designator standar untuk penyusunan BoQ Klien</p>
          </div>
          <button id="btn-toggle-khs-item" class="px-3 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg">+ Item KHS Baru</button>
        </div>

        <form id="form-new-khs-item" class="hidden bg-slate-50 p-4 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <input type="text" id="khs-des" placeholder="Designator (cth: ODP-16)" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="text" id="khs-name" placeholder="Nama Pekerjaan" required class="px-2.5 py-1.5 border rounded bg-white md:col-span-2">
          <input type="text" id="khs-unit" placeholder="Satuan (Unit/Meter)" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="number" id="khs-jasa" placeholder="Harga Jasa (Rp)" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="number" id="khs-mat" placeholder="Harga Material (0 jika Free-Issue)" value="0" class="px-2.5 py-1.5 border rounded bg-white">
          <button type="submit" class="px-3 py-1.5 bg-blue-600 text-white font-semibold rounded md:col-span-2">Simpan Item KHS</button>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 text-slate-600 border-b">
                <th class="p-2">Designator</th>
                <th class="p-2">Nama Pekerjaan</th>
                <th class="p-2">Satuan</th>
                <th class="p-2 text-right">Harga Material</th>
                <th class="p-2 text-right">Harga Jasa</th>
                <th class="p-2 text-right">Total Satuan</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.khsItems.map(item => `
                <tr>
                  <td class="p-2 font-mono font-bold">${item.designator}</td>
                  <td class="p-2">${item.name}</td>
                  <td class="p-2">${item.unit}</td>
                  <td class="p-2 text-right">${item.matPrice === 0 ? '<span class="text-emerald-600 font-semibold">Rp 0 (Free-Issue)</span>' : formatRupiah(item.matPrice)}</td>
                  <td class="p-2 text-right">${formatRupiah(item.jasaPrice)}</td>
                  <td class="p-2 text-right font-bold">${formatRupiah(item.matPrice + item.jasaPrice)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-toggle-new-project').addEventListener('click', () => {
    document.getElementById('form-new-project').classList.toggle('hidden');
  });

  document.getElementById('btn-toggle-khs-item').addEventListener('click', () => {
    document.getElementById('form-new-khs-item').classList.toggle('hidden');
  });

  document.getElementById('form-new-project').addEventListener('submit', async (e) => {
    e.preventDefault();
    const checkedSubs = Array.from(document.querySelectorAll('input[name="prj-subconts"]:checked')).map(cb => cb.value);
    await store.commit(state => {
      state.projects.push({
        id: generateId('PRJ'),
        code: document.getElementById('prj-code').value.trim(),
        name: document.getElementById('prj-name').value.trim(),
        region: document.getElementById('prj-region').value,
        khsId: document.getElementById('prj-khs').value,
        assignedSubconts: checkedSubs,
        docStatus: 'Belum Lengkap',
        boqClient: [],
        boqSubcont: [],
        rekonMaterial: []
      });
    }, actor);
  });

  document.getElementById('form-new-khs-item').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matPrice = Number(document.getElementById('khs-mat').value) || 0;
    const jasaPrice = Number(document.getElementById('khs-jasa').value) || 0;
    await store.commit(state => {
      state.khsItems.push({
        id: generateId('ITM'),
        khsId: state.khsVersions[0]?.id || 'KHS-2026-A',
        designator: document.getElementById('khs-des').value.trim(),
        name: document.getElementById('khs-name').value.trim(),
        unit: document.getElementById('khs-unit').value.trim(),
        freeIssue: matPrice === 0,
        matPrice,
        jasaPrice
      });
    }, actor);
  });

  document.getElementById('btn-export-projects').addEventListener('click', () => {
    exportToCSV(
      'ACM_Master_Project.csv',
      ['Kode Project', 'Nama Project', 'Region', 'Status Dokumen'],
      data.projects.map(p => [p.code, p.name, p.region, p.docStatus])
    );
  });
}
