import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';

export function renderDocControlModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'DocControl';

  const countBelum = data.projects.filter(p => (p.docStatus || 'Belum Lengkap') === 'Belum Lengkap').length;
  const countProses = data.projects.filter(p => p.docStatus === 'Ongoing / Proses').length;
  const countLengkap = data.projects.filter(p => p.docStatus === 'Lengkap + Terkirim').length;

  container.innerHTML = `
    <div class="space-y-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="bg-white p-4 rounded-xl border border-slate-200">
          <p class="text-xs text-slate-500 font-semibold uppercase">Belum Lengkap</p>
          <p class="text-2xl font-extrabold text-rose-600 mt-1">${countBelum}</p>
        </div>
        <div class="bg-white p-4 rounded-xl border border-slate-200">
          <p class="text-xs text-slate-500 font-semibold uppercase">Ongoing / Proses</p>
          <p class="text-2xl font-extrabold text-amber-600 mt-1">${countProses}</p>
        </div>
        <div class="bg-white p-4 rounded-xl border border-slate-200">
          <p class="text-xs text-slate-500 font-semibold uppercase">Lengkap + Terkirim</p>
          <p class="text-2xl font-extrabold text-emerald-600 mt-1">${countLengkap}</p>
        </div>
      </div>

      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <h3 class="font-bold text-sm text-slate-800 mb-4">Monitoring & Update Status Dokumen (ATP / BAST / As-Built)</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2.5">Kode Project / PO</th>
                <th class="p-2.5">Nama Project & Region</th>
                <th class="p-2.5">Status Dokumen Saat Ini</th>
                <th class="p-2.5">Ubah Status</th>
                <th class="p-2.5">Update Terakhir</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.projects.length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada project terdaftar.</td></tr>` :
                data.projects.map(p => `
                  <tr>
                    <td class="p-2.5 font-bold text-blue-700">${p.code}</td>
                    <td class="p-2.5">
                      <div class="font-semibold">${p.name}</div>
                      <div class="text-slate-500">${p.region}</div>
                    </td>
                    <td class="p-2.5 font-semibold">${p.docStatus || 'Belum Lengkap'}</td>
                    <td class="p-2.5">
                      <select data-doc-prj="${p.id}" class="select-doc-status px-2.5 py-1 border rounded bg-white">
                        <option value="Belum Lengkap" ${(p.docStatus || 'Belum Lengkap') === 'Belum Lengkap' ? 'selected' : ''}>Belum Lengkap</option>
                        <option value="Ongoing / Proses" ${p.docStatus === 'Ongoing / Proses' ? 'selected' : ''}>Ongoing / Proses</option>
                        <option value="Lengkap + Terkirim" ${p.docStatus === 'Lengkap + Terkirim' ? 'selected' : ''}>Lengkap + Terkirim</option>
                      </select>
                    </td>
                    <td class="p-2.5 text-slate-500">${p.docUpdatedBy || '-'}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.select-doc-status').forEach(sel => {
    sel.addEventListener('change', async (e) => {
      const prjId = sel.dataset.docPrj;
      const newStatus = e.target.value;
      await store.commit(state => {
        const prj = state.projects.find(p => p.id === prjId);
        if (prj) {
          prj.docStatus = newStatus;
          prj.docUpdatedBy = `${actor} (${new Date().toLocaleDateString('id-ID')})`;
        }
      }, actor);
    });
  });
}
