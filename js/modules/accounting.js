import { store } from '../core/state.js';
import { getSession } from '../core/auth.js';
import { formatRupiah, generateId } from '../core/utils.js';
import { openPrintKwitansi } from '../templates/print-kwitansi.js';

export function renderAccountingModule(container) {
  const data = store.get();
  const actor = getSession()?.user || 'Accounting';
  if (!data.subcontInvoices) data.subcontInvoices = [];
  if (!data.clientInvoices) data.clientInvoices = [];

  const pendingSub = data.subcontInvoices.filter(i => i.status !== 'LUNAS');
  const paidSub = data.subcontInvoices.filter(i => i.status === 'LUNAS');

  const totalPendingSub = pendingSub.reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalPaidSub = paidSub.reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalClientInvoiced = data.clientInvoices.reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalClientPaid = data.clientInvoices.filter(i => i.status === 'LUNAS').reduce((s, i) => s + Number(i.amount || 0), 0);

  container.innerHTML = `
    <div class="space-y-6">
      <!-- EXECUTIVE ACCOUNTING BANNER -->
      <div class="acm-exec-banner rounded-2xl p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
            FINANCE & TREASURY CONTROL
          </span>
          <h2 class="text-xl font-bold tracking-tight">Accounting, Pencairan Subcont & Penagihan Klien</h2>
          <p class="text-xs text-slate-300 mt-0.5">Verifikasi antrean tagihan mitra subcont dan arus kas termin proyek</p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-right">
          <div class="bg-slate-900/60 border border-amber-400/40 rounded-xl px-4 py-2.5">
            <p class="text-[11px] text-amber-300 uppercase font-semibold">Antrean Bayar Subcont</p>
            <p class="text-base font-extrabold text-amber-300">${formatRupiah(totalPendingSub)}</p>
          </div>
          <div class="bg-slate-900/60 border border-slate-700/70 rounded-xl px-4 py-2.5">
            <p class="text-[11px] text-slate-400 uppercase font-semibold">Total Subcont Terbayar</p>
            <p class="text-base font-extrabold text-white">${formatRupiah(totalPaidSub)}</p>
          </div>
          <div class="bg-slate-900/60 border border-emerald-400/30 rounded-xl px-4 py-2.5 col-span-2 sm:col-span-1">
            <p class="text-[11px] text-emerald-300 uppercase font-semibold">Termin Klien Cair</p>
            <p class="text-base font-extrabold text-emerald-300">${formatRupiah(totalClientPaid)}</p>
          </div>
        </div>
      </div>

      <!-- BAGIAN 01: ANTREAN PENCAIRAN TAGIHAN SUBCONT -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">01</span>
            <div>
              <h3 class="font-bold text-sm text-slate-800">Antrean Tagihan Subcont Masuk (Dari Project / Ops)</h3>
              <p class="text-xs text-slate-500">Klik <b>Verifikasi & Cairkan</b> untuk melunasi tagihan dan menerbitkan Kwitansi PDF</p>
            </div>
          </div>
          ${pendingSub.length > 0 ? `<span class="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">${pendingSub.length} Menunggu Pencairan</span>` : ''}
        </div>

        <div class="overflow-x-auto">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-2.5">No Invoice & Tgl</th>
                <th class="p-2.5">Project</th>
                <th class="p-2.5">Mitra Subcont</th>
                <th class="p-2.5">Termin</th>
                <th class="p-2.5 text-right">Nominal Bersih</th>
                <th class="p-2.5">Status</th>
                <th class="p-2.5 text-center">Aksi Accounting</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.subcontInvoices.length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada pengajuan tagihan subcont dari divisi Project.</td></tr>` :
                [...data.subcontInvoices].reverse().map(inv => `
                  <tr>
                    <td class="p-2.5">
                      <span class="font-bold text-slate-900">${inv.invoiceNo}</span>
                      <div class="text-[11px] text-slate-500">${inv.submittedDate}</div>
                    </td>
                    <td class="p-2.5 font-mono font-semibold text-slate-700">${inv.projectCode || '-'}</td>
                    <td class="p-2.5 font-bold text-slate-800">${inv.subcontName}</td>
                    <td class="p-2.5">${inv.term}</td>
                    <td class="p-2.5 text-right font-extrabold text-slate-900">${formatRupiah(inv.amount)}</td>
                    <td class="p-2.5">
                      ${inv.status === 'LUNAS'
                        ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">LUNAS (${inv.paidDate})</span>`
                        : `<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold text-[11px]">Antrean Bayar</span>`}
                    </td>
                    <td class="p-2.5 text-center">
                      ${inv.status === 'LUNAS'
                        ? `<button data-kwitansi="${inv.id}" class="btn-acc-kwitansi acm-btn-navy px-3 py-1 rounded text-[11px] font-semibold">Cetak Kwitansi</button>`
                        : `<button data-pay-sub="${inv.id}" class="btn-pay-sub acm-btn-gold px-3 py-1 rounded text-[11px] font-bold">Verifikasi & Cairkan</button>`}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- BAGIAN 02: INVOICE PENAGIHAN KE KLIEN (BOUWHIER) -->
      <div class="acm-card p-6">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div class="flex items-center gap-2.5">
            <span class="acm-section-badge">02</span>
            <div>
              <h3 class="font-bold text-sm text-slate-800">Penagihan Invoice ke Klien / Operator (AR)</h3>
              <p class="text-xs text-slate-500">Total Tertagih: <b>${formatRupiah(totalClientInvoiced)}</b> • Sudah Cair: <b class="text-emerald-700">${formatRupiah(totalClientPaid)}</b></p>
            </div>
          </div>
          <button id="btn-toggle-client-inv" class="acm-btn-navy px-3.5 py-2 text-xs font-semibold rounded-lg">+ Buat Invoice Klien</button>
        </div>

        <form id="form-client-inv" class="hidden bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4 grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
          <select id="cinv-project" required class="px-3 py-2 border rounded-lg bg-white">
            <option value="">-- Pilih Project --</option>
            ${(data.projects || []).map(p => `<option value="${p.id}">${p.code} - ${p.name}</option>`).join('')}
          </select>
          <input type="text" id="cinv-no" placeholder="No Invoice Klien" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="text" id="cinv-term" placeholder="Keterangan Termin (cth: Termin 100%)" required class="px-3 py-2 border rounded-lg bg-white">
          <input type="number" id="cinv-amount" placeholder="Nilai Tagihan (Rp)" required class="px-3 py-2 border rounded-lg bg-white">
          <button type="submit" class="acm-btn-gold py-2 px-4 rounded-lg font-bold">Simpan Invoice</button>
        </form>

        <div class="overflow-x-auto">
          <table class="acm-table w-full text-left border-collapse text-xs">
            <thead>
              <tr>
                <th class="p-2.5">No Invoice</th>
                <th class="p-2.5">Project</th>
                <th class="p-2.5">Termin</th>
                <th class="p-2.5 text-right">Nilai Invoice</th>
                <th class="p-2.5">Status</th>
                <th class="p-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.clientInvoices.length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada catatan invoice penagihan ke klien.</td></tr>` :
                [...data.clientInvoices].reverse().map(c => `
                  <tr>
                    <td class="p-2.5 font-bold text-slate-900">${c.invoiceNo}</td>
                    <td class="p-2.5">${c.projectCode} — ${c.projectName}</td>
                    <td class="p-2.5">${c.term}</td>
                    <td class="p-2.5 text-right font-bold">${formatRupiah(c.amount)}</td>
                    <td class="p-2.5">
                      ${c.status === 'LUNAS'
                        ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">CAIR (${c.paidDate})</span>`
                        : `<span class="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold text-[11px]">Menunggu Pembayaran</span>`}
                    </td>
                    <td class="p-2.5 text-center">
                      ${c.status === 'LUNAS'
                        ? `<span class="text-emerald-700 font-semibold">Selesai</span>`
                        : `<button data-pay-client="${c.id}" class="btn-pay-client text-emerald-700 hover:underline font-bold">Tandai Cair</button>`}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-toggle-client-inv').addEventListener('click', () => {
    document.getElementById('form-client-inv').classList.toggle('hidden');
  });

  // Cairkan Tagihan Subcont
  container.querySelectorAll('.btn-pay-sub').forEach(btn => {
    btn.addEventListener('click', async () => {
      const invId = btn.dataset.paySub;
      await store.commit(state => {
        const inv = state.subcontInvoices.find(i => i.id === invId);
        if (inv) {
          inv.status = 'LUNAS';
          inv.paidDate = new Date().toISOString().slice(0, 10);
          inv.approvedBy = actor;
        }
      }, actor);
    });
  });

  // Cetak Kwitansi
  container.querySelectorAll('.btn-acc-kwitansi').forEach(btn => {
    btn.addEventListener('click', () => openPrintKwitansi(btn.dataset.kwitansi));
  });

  // Simpan Invoice Klien
  document.getElementById('form-client-inv').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prjId = document.getElementById('cinv-project').value;
    const prj = (data.projects || []).find(p => p.id === prjId);
    if (!prj) return;

    await store.commit(state => {
      if (!state.clientInvoices) state.clientInvoices = [];
      state.clientInvoices.push({
        id: generateId('INVC'),
        projectId: prj.id,
        projectCode: prj.code,
        projectName: prj.name,
        invoiceNo: document.getElementById('cinv-no').value.trim(),
        term: document.getElementById('cinv-term').value.trim(),
        amount: Number(document.getElementById('cinv-amount').value) || 0,
        status: 'PENDING',
        paidDate: ''
      });
    }, actor);
  });

  // Tandai Invoice Klien Cair
  container.querySelectorAll('.btn-pay-client').forEach(btn => {
    btn.addEventListener('click', async () => {
      const cId = btn.dataset.payClient;
      await store.commit(state => {
        const inv = state.clientInvoices.find(c => c.id === cId);
        if (inv) {
          inv.status = 'LUNAS';
          inv.paidDate = new Date().toISOString().slice(0, 10);
        }
      }, actor);
    });
  });
}
