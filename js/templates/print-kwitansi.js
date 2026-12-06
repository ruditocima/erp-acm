import { store } from '../core/state.js';
import { formatRupiah, terbilang } from '../core/utils.js';

export function openPrintKwitansi(invoiceId) {
  const data = store.get();
  const inv = data.subcontInvoices.find(i => i.id === invoiceId);
  if (!inv) return;

  const html = `
    <div class="border-2 border-slate-800 p-6 text-slate-900 text-xs">
      <div class="flex justify-between items-start border-b-2 border-slate-800 pb-3 mb-5">
        <div class="flex items-center gap-3">
          <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo">
          <div>
            <h1 class="text-lg font-extrabold">PT ACERO CETHA METALINDO</h1>
            <p class="text-[11px] text-slate-600">Divisi Finance & Accounting • Sumatera Region</p>
          </div>
        </div>
        <div class="text-right">
          <span class="px-3 py-1 bg-emerald-600 text-white font-bold rounded text-xs">KWITANSI PEMBAYARAN • LUNAS</span>
          <p class="text-[11px] text-slate-500 mt-1">Ref: ${inv.id}</p>
        </div>
      </div>

      <table class="w-full mb-5 leading-loose">
        <tr>
          <td class="w-48 font-semibold text-slate-600">Sudah Dibayarkan Kepada</td>
          <td class="font-bold text-sm">: ${inv.subcontName}</td>
        </tr>
        <tr>
          <td class="font-semibold text-slate-600">Uang Sejumlah (Terbilang)</td>
          <td class="italic font-semibold bg-slate-100 px-2 py-1 border">: # ${terbilang(inv.amount)} #</td>
        </tr>
        <tr>
          <td class="font-semibold text-slate-600">Untuk Pembayaran</td>
          <td>: ${inv.term} — Project ${inv.projectName} (${inv.projectCode})</td>
        </tr>
        <tr>
          <td class="font-semibold text-slate-600">Referensi Invoice Subcont</td>
          <td>: ${inv.invoiceNo} (Diajukan: ${inv.submittedDate})</td>
        </tr>
        <tr>
          <td class="font-semibold text-slate-600">Tanggal Pencairan / Lunas</td>
          <td class="font-bold">: ${inv.paidDate}</td>
        </tr>
      </table>

      <div class="flex justify-between items-center border-t-2 border-slate-800 pt-4 mt-6">
        <div class="bg-slate-900 text-white px-5 py-3 rounded-lg">
          <p class="text-[10px] uppercase text-slate-300">Jumlah Pembayaran Bersih</p>
          <p class="text-lg font-extrabold">${formatRupiah(inv.amount)}</p>
        </div>

        <div class="text-center">
          <p class="font-bold">PT ACERO CETHA METALINDO</p>
          <div class="my-2 px-4 py-1 border-2 border-emerald-600 text-emerald-700 font-extrabold rounded inline-block">
            VERIFIED & PAID
          </div>
          <p class="text-[11px] font-semibold">Divisi Finance & Accounting</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
