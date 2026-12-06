import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { generateId } from '../core/utils.js';

export function renderWaspangModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Waspang';

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <h3 class="font-bold text-sm text-slate-800 mb-4">Input Progress Harian Lapangan</h3>
        <form id="form-waspang-daily" class="space-y-3 text-xs">
          <div>
            <label class="font-semibold block mb-1">Tanggal Laporan</label>
            <input type="date" id="wsp-date" value="${new Date().toISOString().slice(0, 10)}" required class="w-full px-2.5 py-1.5 border rounded">
          </div>
          <div>
            <label class="font-semibold block mb-1">1. Pilih Project</label>
            <select id="wsp-project" required class="w-full px-2.5 py-1.5 border rounded bg-white">
              <option value="">-- Pilih Project --</option>
              ${data.projects.map(p => `<option value="${p.id}">${p.code} - ${p.name}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="font-semibold block mb-1">2. Pilih Item Pekerjaan Subcont</label>
            <select id="wsp-spk-item" required class="w-full px-2.5 py-1.5 border rounded bg-white">
              <option value="">-- Pilih Project Dahulu --</option>
            </select>
          </div>
          <div>
            <label class="font-semibold block mb-1">3. Volume Harian Terpasang</label>
            <input type="number" id="wsp-vol" step="any" min="0.01" required placeholder="Contoh: 250" class="w-full px-2.5 py-1.5 border rounded">
          </div>
          <div>
            <label class="font-semibold block mb-1">4. Link Bukti Foto / Google Drive</label>
            <input type="url" id="wsp-photo" placeholder="https://drive.google.com/..." class="w-full px-2.5 py-1.5 border rounded">
          </div>
          <button type="submit" class="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg">
            Simpan Progress & Validasi
          </button>
        </form>
      </div>

      <div class="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
        <h3 class="font-bold text-sm text-slate-800 mb-4">Riwayat Laporan Harian Waspang</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">Tanggal</th>
                <th class="p-2">Project & Subcont</th>
                <th class="p-2">Designator</th>
                <th class="p-2 text-right">Vol Harian</th>
                <th class="p-2">Bukti</th>
                <th class="p-2">Input Oleh</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.waspangLogs.length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada laporan harian lapangan.</td></tr>` :
                data.waspangLogs.slice().reverse().map(log => `
                  <tr>
                    <td class="p-2">${log.date}</td>
                    <td class="p-2">
                      <div class="font-semibold">${log.projectCode}</div>
                      <div class="text-slate-500">${log.subcontName}</div>
                    </td>
                    <td class="p-2 font-mono font-bold">${log.designator}</td>
                    <td class="p-2 text-right font-bold text-emerald-600">+${log.volume} ${log.unit}</td>
                    <td class="p-2">${log.photoUrl ? `<a href="${log.photoUrl}" target="_blank" class="text-blue-600 underline">Lihat Foto</a>` : '-'}</td>
                    <td class="p-2 text-slate-500">${log.inputBy}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const prjSelect = document.getElementById('wsp-project');
  const itemSelect = document.getElementById('wsp-spk-item');

  prjSelect.addEventListener('change', () => {
    const prj = data.projects.find(p => p.id === prjSelect.value);
    if (!prj || prj.boqSubcont.length === 0) {
      itemSelect.innerHTML = `<option value="">-- Tidak ada item SPK Subcont --</option>`;
      return;
    }
    itemSelect.innerHTML = prj.boqSubcont.map(item => {
      const subName = data.subconts.find(s => s.id === item.subcontId)?.name || item.subcontId;
      const sisa = item.volTarget - (item.volRealisasi || 0);
      return `<option value="${item.id}">[${subName}] ${item.designator} - Sisa Target: ${sisa} ${item.unit}</option>`;
    }).join('');
  });

  document.getElementById('form-waspang-daily').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prjId = prjSelect.value;
    const spkItemId = itemSelect.value;
    const volInput = Number(document.getElementById('wsp-vol').value) || 0;

    const prj = data.projects.find(p => p.id === prjId);
    const spkItem = prj?.boqSubcont.find(i => i.id === spkItemId);
    if (!prj || !spkItem) return;

    const newTotal = (spkItem.volRealisasi || 0) + volInput;
    if (newTotal > spkItem.volTarget) {
      alert(`Validasi Ditolak: Total realisasi (${newTotal}) melebihi target SPK (${spkItem.volTarget} ${spkItem.unit})!`);
      return;
    }

    const subName = data.subconts.find(s => s.id === spkItem.subcontId)?.name || spkItem.subcontId;

    await store.commit(state => {
      const targetPrj = state.projects.find(p => p.id === prjId);
      const targetItem = targetPrj.boqSubcont.find(i => i.id === spkItemId);
      targetItem.volRealisasi = newTotal;

      state.waspangLogs.push({
        id: generateId('WSP'),
        date: document.getElementById('wsp-date').value,
        projectId: prj.id,
        projectCode: prj.code,
        subcontName: subName,
        designator: spkItem.designator,
        unit: spkItem.unit,
        volume: volInput,
        photoUrl: document.getElementById('wsp-photo').value.trim(),
        inputBy: actor
      });
    }, actor);
  });
}
