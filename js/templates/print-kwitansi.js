import { store } from '../core/state.js';
import { formatRupiah, terbilang } from '../core/utils.js';

export function openPrintKwitansi(invoiceId) {
  const data = store.get();
  const inv = data.subcontInvoices.find(i => i.id === invoiceId);
  if (!inv) return;

  const subcont = data.subconts.find(s => s.id === inv.subcontId);
  const kwitansiNo = `KW/${inv.projectCode}/${inv.id.slice(-5)}`;
  const tglCair = inv.paidDate || new Date().toISOString().slice(0, 10);

  const html = `
    <div class="text-slate-900 text-xs leading-relaxed font-sans">
      <!-- BINGKAI KWITANSI EXECUTIVE LUXURY -->
      <div class="border-2 border-slate-900 rounded-xl overflow-hidden bg-white shadow-sm">
        <!-- HEADER GELAP BERAKSEN EMAS -->
        <div class="bg-slate-900 text-white px-6 py-4 border-b-4 border-amber-500 flex items-center justify-between">
          <div class="flex items-center gap-4">
            <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo h-11 object-contain bg-white p-1 rounded">
            <div>
              <h1 class="text-base font-extrabold tracking-wider text-white">PT ACERO CETHA METALINDO</h1>
              <p class="text-[11px] text-amber-400 font-medium">Divisi Keuangan & Accounting • Bukti Pencairan Pembayaran Subkontraktor</p>
            </div>
          </div>
          <div class="text-right">
            <span class="px-3 py-1 bg-amber-500 text-slate-950 font-extrabold text-[11px] tracking-widest uppercase rounded">KWITANSI RESMI</span>
            <p class="font-mono text-xs text-slate-300 mt-1">No: <b class="text-white">${kwitansiNo}</b></p>
          </div>
        </div>

        <!-- ISI KWITANSI -->
        <div class="p-6 space-y-4">
          <table class="w-full text-xs border-collapse">
            <tr>
              <td class="py-2 w-48 font-semibold text-slate-600 align-top">Sudah Terima Dari</td>
              <td class="py-2 w-4 font-bold text-slate-900 align-top">:</td>
              <td class="py-2 font-extrabold text-slate-900 text-sm">PT ACERO CETHA METALINDO</td>
            </tr>
            <tr class="border-t border-slate-100">
              <td class="py-2 font-semibold text-slate-600 align-top">Dibayarkan Kepada</td>
              <td class="py-2 font-bold text-slate-900 align-top">:</td>
              <td class="py-2">
                <span class="font-extrabold text-slate-900 text-sm">${inv.subcontName}</span>
                ${subcont ? `<span class="block text-[11px] text-slate-600 mt-0.5">PIC: ${subcont.pic || '-'} • Rekening Transfer: <b>${subcont.bank || '-'} (${subcont.accountNo || '-'})</b></span>` : ''}
              </td>
            </tr>
            <tr class="border-t border-slate-100">
              <td class="py-2 font-semibold text-slate-600 align-top">Uang Sejumlah</td>
              <td class="py-2 font-bold text-slate-900 align-top">:</td>
              <td class="py-2">
                <div class="bg-amber-50 border-l-4 border-amber-500 px-3 py-2 italic font-bold text-slate-900">
                  # ${terbilang(inv.amount)} #
                </div>
              </td>
            </tr>
            <tr class="border-t border-slate-100">
              <td class="py-2 font-semibold text-slate-600 align-top">Untuk Pembayaran</td>
              <td class="py-2 font-bold text-slate-900 align-top">:</td>
              <td class="py-2 text-slate-800">
                <p class="font-bold text-slate-900">Pekerjaan Konstruksi OSP / FTTH — Project ${inv.projectCode} (${inv.projectName})</p>
                <p class="text-[11px] text-slate-600 mt-0.5">Keterangan Termin: <b>${inv.term}</b> | Ref. Tagihan Subcont: <b>${inv.invoiceNo}</b></p>
              </td>
            </tr>
            <tr class="border-t border-slate-100">
              <td class="py-2 font-semibold text-slate-600 align-top">Status & Tanggal Cair</td>
              <td class="py-2 font-bold text-slate-900 align-top">:</td>
              <td class="py-2">
                <span class="inline-block px-2.5 py-0.5 bg-emerald-100 text-emerald-900 font-extrabold rounded text-[11px] uppercase">LUNAS / PAID</span>
                <span class="ml-2 text-slate-700 font-semibold">Tanggal: ${tglCair}</span>
              </td>
            </tr>
          </table>

          <!-- KOTAK NOMINAL UTAMA & TANDA TANGAN -->
          <div class="pt-4 border-t-2 border-slate-200 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Total Nominal Dibayarkan (Nett)</p>
              <div class="bg-slate-900 text-amber-400 px-5 py-3 rounded-lg border-2 border-amber-500 inline-block">
                <span class="text-lg font-extrabold tracking-wide tabular-nums">${formatRupiah(inv.amount)}</span>
              </div>
              <p class="text-[10px] text-slate-500 mt-2">* Dokumen ini sah sebagai bukti pencairan dana pada sistem ERP PT Acero Cetha Metalindo.</p>
            </div>

            <div class="grid grid-cols-2 gap-10 text-center">
              <div>
                <p class="text-[11px] text-slate-600">Disetujui / Dibayarkan Oleh,</p>
                <p class="font-bold text-slate-900">Finance & Accounting ACM</p>
                <div class="h-14"></div>
                <p class="font-bold underline text-slate-900">( .................................. )</p>
              </div>
              <div>
                <p class="text-[11px] text-slate-600">Penerima Dana,</p>
                <p class="font-bold text-slate-900">${inv.subcontName}</p>
                <div class="h-14"></div>
                <p class="font-bold underline text-slate-900">${subcont?.pic || '( .................................. )'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
