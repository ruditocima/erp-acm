import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId, exportToCSV } from '../core/utils.js';
import { openPrintKwitansi } from '../templates/print-kwitansi.js';

export function renderAccountingModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Accounting';

  const totalDpp = data.clientInvoices.reduce((s, i) => s + Number(i.dpp || 0), 0);
  const totalNettCair = data.clientInvoices
    .filter(i => i.status === 'LUNAS')
    .reduce((s, i) => s + Number(i.nettAmount || 0), 0);

  const pendingSubcontList = data.subcontInvoices.filter(i => i.status !== 'LUNAS');
  const totalPendingNominal = pendingSubcontList.reduce((s, i) => s + Number(i.amount || 0), 0);

  container.innerHTML = `
    <div class="space-y-6">
      <!-- BANNER NOTIFIKASI ANTRIAN TAGIHAN BARU -->
      ${pendingSubcontList.length > 0 ? `
        <div class="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 bg-amber-600 text-white text-[10px] font-extrabold rounded">ANTRIAN BARU</span>
              <h4 class="font-bold text-sm text-amber-900">${pendingSubcontList.length} Pengajuan Tagihan Subcont Menunggu Verifikasi & Pencairan</h4>
            </div>
            <p class="text-xs text-amber-800 mt-1">Total nominal antrian: <b>${formatRupiah(totalPendingNominal)}</b> • Diajukan oleh Divisi Project PM / Ops.</p>
          </div>
          <a href="#section-antrian-subcont" class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg">
            Lihat Antrian ↓
          </a>
        </div>
      ` : ''}

      <!-- RINGKASAN CASH & BANK -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="bg-white p-5 rounded-xl border border-slate-200">
          <p class="text-xs font-semibold text-slate-500 uppercase">Total DPP Tertagih (Klien)</p>
          <p class="text-xl font-extrabold text-slate-900 mt-1">${formatRupiah(totalDpp)}</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200">
          <p class="text-xs font-semibold text-slate-500 uppercase">Total Realisasi Nett CB (LUNAS)</p>
          <p class="text-xl font-extrabold text-emerald-600 mt-1">${formatRupiah(totalNettCair)}</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200">
          <p class="text-xs font-semibold text-slate-500 uppercase">Antrian Tagihan Subcont</p>
          <p class="text-xl font-extrabold text-rose-600 mt-1">${pendingSubcontList.length} Invoice (${formatRupiah(totalPendingNominal)})</p>
        </div>
      </div>

      <!-- BAGIAN 1: ANTRIAN VERIFIKASI & PENCAIRAN TAGIHAN SUBCONT (DARI PROJECT) -->
      <div id="section-antrian-subcont" class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div>
            <h3 class="font-bold text-sm text-slate-800">1. Antrian Verifikasi & Pencairan Tagihan Subcont</h3>
            <p class="text-xs text-slate-500">Daftar pengajuan tagihan yang diinput oleh Divisi Project PM / Ops</p>
          </div>
          <span class="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded-full">
            Input pengajuan dilakukan di Menu Project PM / Ops
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">No Tagihan & Tgl Ajuan</th>
                <th class="p-2">Project & Subcont</th>
                <th class="p-2">Termin</th>
                <th class="p-2">Dokumen BAP</th>
                <th class="p-2 text-right">Nominal</th>
                <th class="p-2">Status & Tgl Cair</th>
                <th class="p-2 text-center">Aksi Accounting</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.subcontInvoices.length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada pengajuan tagihan subcont dari Divisi Project.</td></tr>` :
                data.subcontInvoices.slice().reverse().map(inv => `
                  <tr class="${inv.status !== 'LUNAS' ? 'bg-amber-50/40' : ''}">
                    <td class="p-2">
                      <div class="font-bold text-slate-800">${inv.invoiceNo}</div>
                      <div class="text-[11px] text-slate-500">${inv.submittedDate} • Oleh: ${inv.submittedBy || 'Project'}</div>
                    </td>
                    <td class="p-2">
                      <div class="font-semibold">${inv.subcontName}</div>
                      <div class="text-slate-500">${inv.projectCode}</div>
                    </td>
                    <td class="p-2">${inv.term}</td>
                    <td class="p-2">${inv.bapUrl ? `<a href="${inv.bapUrl}" target="_blank" class="text-blue-600 underline font-semibold">Cek BAP</a>` : '<span class="text-slate-400">-</span>'}</td>
                    <td class="p-2 text-right font-bold">${formatRupiah(inv.amount)}</td>
                    <td class="p-2">
                      ${inv.status === 'LUNAS'
                        ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">LUNAS (${inv.paidDate})</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">ANTREAN BARU</span>`}
                    </td>
                    <td class="p-2 text-center space-x-2">
                      ${inv.status !== 'LUNAS'
                        ? `<button data-pay-sub="${inv.id}" class="btn-pay-sub px-3 py-1 bg-emerald-600 text-white font-semibold rounded hover:bg-emerald-700">Verifikasi & Cairkan</button>`
                        : `<button data-kwitansi="${inv.id}" class="btn-print-kwitansi px-2.5 py-1 bg-blue-600 text-white rounded hover:bg-blue-700">Kwitansi PDF</button>`}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN 2: INVOICE KLIEN & REKAP CASH BANK -->
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div>
            <h3 class="font-bold text-sm text-slate-800">2. Invoice Klien & Rekap Cash Bank</h3>
            <p class="text-xs text-slate-500">Perhitungan otomatis PPh Final 1.75% & PPN 11%</p>
          </div>
          <div class="flex gap-2">
            <button id="btn-export-cb" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg">Export CB CSV</button>
            <button id="btn-toggle-inv-client" class="px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg">+ Input Invoice Klien</button>
          </div>
        </div>

        <form id="form-inv-client" class="hidden bg-slate-50 p-4 rounded-lg border mb-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <select id="invc-project" required class="px-2.5 py-1.5 border rounded bg-white">
            <option value="">-- Pilih Project --</option>
            ${data.projects.map(p => `<option value="${p.id}">${p.code} - ${p.name}</option>`).join('')}
          </select>
          <select id="invc-term" class="px-2.5 py-1.5 border rounded bg-white">
            <option value="Term I (40%)">Term I (40%)</option>
            <option value="Term II (30%)">Term II (30%)</option>
            <option value="Term III (25%)">Term III (25%)</option>
            <option value="Term IV (5%)">Term IV (5%)</option>
            <option value="Term (100%)">Term (100%)</option>
          </select>
          <input type="text" id="invc-no" placeholder="Nomor Invoice Klien" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="date" id="invc-date" value="${new Date().toISOString().slice(0, 10)}" required class="px-2.5 py-1.5 border rounded bg-white">
          <input type="number" id="invc-dpp" placeholder="Nilai DPP (Rp)" required class="px-2.5 py-1.5 border rounded bg-white">
          <select id="invc-status" class="px-2.5 py-1.5 border rounded bg-white">
            <option value="OUTSTANDING">OUTSTANDING (Terbit Inv)</option>
            <option value="LUNAS">LUNAS (Masuk Cash & Bank)</option>
          </select>
          <button type="submit" class="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded md:col-span-2">Simpan Invoice Klien</button>
        </form>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b text-slate-600">
                <th class="p-2">No Invoice & Term</th>
                <th class="p-2">Project</th>
                <th class="p-2 text-right">Nilai DPP</th>
                <th class="p-2 text-right">PPh (1.75%)</th>
                <th class="p-2 text-right">PPN (11%)</th>
                <th class="p-2 text-right">Nett Cash & Bank</th>
                <th class="p-2">Status</th>
                <th class="p-2 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              ${data.clientInvoices.length === 0 ? `<tr><td colspan="8" class="p-4 text-center text-slate-400">Belum ada invoice klien.</td></tr>` :
                data.clientInvoices.map(inv => `
                  <tr>
                    <td class="p-2">
                      <div class="font-bold text-slate-800">${inv.invoiceNo}</div>
                      <div class="text-slate-500">${inv.term} • ${inv.date}</div>
                    </td>
                    <td class="p-2 font-semibold">${inv.projectCode}</td>
                    <td class="p-2 text-right">${formatRupiah(inv.dpp)}</td>
                    <td class="p-2 text-right text-rose-600">-${formatRupiah(inv.pph)}</td>
                    <td class="p-2 text-right text-blue-600">+${formatRupiah(inv.ppn)}</td>
                    <td class="p-2 text-right font-bold text-emerald-700">${formatRupiah(inv.nettAmount)}</td>
                    <td class="p-2">
                      <span class="px-2 py-0.5 rounded-full font-semibold ${inv.status === 'LUNAS' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                        ${inv.status}
                      </span>
                    </td>
                    <td class="p-2 text-center">
                      ${inv.status !== 'LUNAS' ? `<button data-lunas-client="${inv.id}" class="btn-lunas-client px-2.5 py-1 bg-emerald-600 text-white rounded hover:bg-emerald-700">Set Cair</button>` : '✓'}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-toggle-inv-client').addEventListener('click', () => {
    document.getElementById('form-inv-client').classList.toggle('hidden');
  });

  document.getElementById('form-inv-client').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prj = data.projects.find(p => p.id === document.getElementById('invc-project').value);
    const dpp = Number(document.getElementById('invc-dpp').value) || 0;
    const pph = Math.round(dpp * 0.0175);
    const ppn = Math.round(dpp * 0.11);
    const nettAmount = dpp - pph + ppn;

    await store.commit(state => {
      state.clientInvoices.push({
        id: generateId('INVC'),
        projectId: prj.id,
        projectCode: prj.code,
        term: document.getElementById('invc-term').value,
        invoiceNo: document.getElementById('invc-no').value.trim(),
        date: document.getElementById('invc-date').value,
        dpp,
        pph,
        ppn,
        nettAmount,
        status: document.getElementById('invc-status').value
      });
    }, actor);
  });

  container.querySelectorAll('.btn-lunas-client').forEach(btn => {
    btn.addEventListener('click', async () => {
      await store.commit(state => {
        const target = state.clientInvoices.find(i => i.id === btn.dataset.lunasClient);
        if (target) target.status = 'LUNAS';
      }, actor);
    });
  });

  container.querySelectorAll('.btn-pay-sub').forEach(btn => {
    btn.addEventListener('click', async () => {
      await store.commit(state => {
        const target = state.subcontInvoices.find(i => i.id === btn.dataset.paySub);
        if (target) {
          target.status = 'LUNAS';
          target.paidDate = new Date().toISOString().slice(0, 10);
          target.verifiedBy = actor;
        }
      }, actor);
    });
  });

  container.querySelectorAll('.btn-print-kwitansi').forEach(btn => {
    btn.addEventListener('click', () => openPrintKwitansi(btn.dataset.kwitansi));
  });

  document.getElementById('btn-export-cb').addEventListener('click', () => {
    exportToCSV(
      'ACM_Rekap_CashBank.csv',
      ['No Invoice', 'Project', 'Term', 'DPP', 'PPh 1.75%', 'PPN 11%', 'Nett CB', 'Status'],
      data.clientInvoices.map(i => [i.invoiceNo, i.projectCode, i.term, i.dpp, i.pph, i.ppn, i.nettAmount, i.status])
    );
  });
}
