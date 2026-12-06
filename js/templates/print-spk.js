import { store } from '../core/state.js';
import { formatRupiah, terbilang } from '../core/utils.js';

export function openPrintSpk(projectId, subcontId) {
  const data = store.get();
  const project = data.projects.find(p => p.id === projectId);
  const subcont = data.subconts.find(s => s.id === subcontId);
  if (!project || !subcont) return;

  const items = project.boqSubcont.filter(i => i.subcontId === subcontId);
  const totalNilai = items.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
  const today = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const spkNo = `SPK/${project.code}/${subcont.id}/${new Date().getFullYear()}`;

  const html = `
    <div class="text-slate-900 text-[10px] leading-snug max-w-[210mm] mx-auto">
      <!-- KOP SURAT EXECUTIVE COMPACT A4 -->
      <div class="bg-slate-950 text-white px-4 py-2.5 rounded-t-md border-b-2 border-amber-500 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded bg-slate-900 border border-amber-500/40 flex items-center justify-center shrink-0 overflow-hidden">
            <img src="assets/img/logo-acm.png" alt="Logo ACM" class="w-7 h-7 object-contain" onerror="this.style.display='none'; this.nextElementSibling.classList.remove('hidden');">
            <span class="hidden text-xs font-extrabold text-amber-400">ACM</span>
          </div>
          <div>
            <h1 class="text-xs font-extrabold tracking-wide text-white leading-tight">PT ACERO CETHA METALINDO</h1>
            <p class="text-[9px] text-amber-400 font-semibold leading-tight">Divisi Operasional, Project Management & Warehouse • Sumatera Region</p>
          </div>
        </div>
        <div class="text-right">
          <span class="inline-block px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-wider bg-amber-500 text-slate-950 rounded">DOKUMEN RESMI</span>
          <p class="text-[9px] text-slate-300 mt-0.5 font-mono">${spkNo}</p>
        </div>
      </div>

      <!-- JUDUL DOKUMEN -->
      <div class="text-center py-2 border-b border-slate-200 mb-2.5">
        <h2 class="text-xs font-extrabold tracking-wider text-slate-900 uppercase">SURAT PERINTAH KERJA (SPK) SUBKONTRAKTOR</h2>
        <p class="text-[9.5px] text-slate-500">Project: <b class="text-slate-800">${project.code} — ${project.name}</b> • Tanggal Terbit: ${today}</p>
      </div>

      <!-- KARTU IDENTITAS PIHAK PERTAMA & KEDUA -->
      <div class="grid grid-cols-2 gap-2.5 mb-2.5">
        <div class="bg-slate-50 border border-slate-200 rounded p-2">
          <p class="text-[8.5px] font-bold uppercase tracking-wider text-amber-700 mb-0.5">Pihak Pertama (Pemberi Kerja)</p>
          <p class="font-bold text-slate-900 text-[10px] leading-tight">PT ACERO CETHA METALINDO</p>
          <p class="text-[9px] text-slate-600 leading-tight mt-0.5">Divisi Project Management & Operasional FTTH</p>
          <p class="text-[9px] text-slate-600 leading-tight">Wilayah Operasional: Sumatera Region</p>
        </div>
        <div class="bg-slate-50 border border-slate-200 rounded p-2">
          <p class="text-[8.5px] font-bold uppercase tracking-wider text-amber-700 mb-0.5">Pihak Kedua (Pelaksana / Subcont)</p>
          <p class="font-bold text-slate-900 text-[10px] leading-tight">${subcont.name}</p>
          <p class="text-[9px] text-slate-600 leading-tight mt-0.5">Area / PIC: ${subcont.area || '-'} ${subcont.pic ? `(${subcont.pic})` : ''}</p>
          <p class="text-[9px] text-slate-600 leading-tight">Rekening: ${subcont.bankName || '-'} • <span class="font-mono">${subcont.bankAccount || '-'}</span></p>
        </div>
      </div>

      <p class="mb-2 text-[9.5px] text-slate-700 leading-snug">
        Pihak Pertama memberikan perintah kerja kepada Pihak Kedua untuk melaksanakan pekerjaan instalasi jaringan sesuai spesifikasi teknis dan BoQ berikut:
      </p>

      <!-- TABEL RINCIAN PEKERJAAN COMPACT -->
      <table class="w-full border-collapse border border-slate-300 mb-2.5 text-[9.5px]">
        <thead>
          <tr class="bg-slate-900 text-white">
            <th class="border border-slate-700 py-1 px-1.5 text-center w-7">No</th>
            <th class="border border-slate-700 py-1 px-1.5 text-left">Designator & Uraian Pekerjaan</th>
            <th class="border border-slate-700 py-1 px-1.5 text-center w-12">Sat</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-16">Vol Target</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-24">Harga Satuan</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-28">Total Nilai</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((i, idx) => `
            <tr class="${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}">
              <td class="border border-slate-300 py-1 px-1.5 text-center">${idx + 1}</td>
              <td class="border border-slate-300 py-1 px-1.5 leading-tight"><b class="font-mono text-slate-900">${i.designator}</b> — ${i.name}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-center">${i.unit}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right font-semibold tabular-nums">${i.volTarget}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right tabular-nums">${formatRupiah(i.subcontPrice)}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right font-bold tabular-nums">${formatRupiah(i.volTarget * i.subcontPrice)}</td>
            </tr>
          `).join('')}
          <tr class="bg-slate-900 text-white font-extrabold">
            <td colspan="5" class="border border-slate-700 py-1.5 px-2 text-right uppercase tracking-wide text-[9px]">Total Nilai Kontrak SPK</td>
            <td class="border border-slate-700 py-1.5 px-2 text-right text-amber-400 tabular-nums">${formatRupiah(totalNilai)}</td>
          </tr>
        </tbody>
      </table>

      <!-- KOTAK TERBILANG -->
      <div class="mb-2.5 bg-amber-50 border-l-4 border-amber-500 py-1.5 px-2.5 rounded-r">
        <p class="text-[9.5px] italic text-slate-800 leading-tight"><b>Terbilang:</b> # ${terbilang(totalNilai)} #</p>
      </div>

      <!-- KETENTUAN SINGKAT -->
      <div class="mb-4 text-[9px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2 leading-tight">
        <p class="font-bold text-slate-800 mb-0.5">Ketentuan Pelaksanaan & Rekonsiliasi:</p>
        <ul class="list-disc list-inside space-y-0.5">
          <li>Volume akhir pembayaran mengacu pada hasil Opname Lapangan (Waspang) dan Berita Acara Rekonsiliasi (BA Rekon).</li>
          <li>Selisih pemakaian material gudang (BAST vs terpasang) di luar toleransi akan diperhitungkan sebagai potongan klaim pada BA Rekon.</li>
        </ul>
      </div>

      <!-- KOLOM TANDA TANGAN COMPACT -->
      <div class="grid grid-cols-3 text-center mt-4 pt-1 text-[9.5px] leading-tight">
        <div>
          <p class="text-slate-500">Diverifikasi Oleh,</p>
          <p class="font-bold text-slate-900">Site Manager / Waspang</p>
          <div class="h-10"></div>
          <p class="font-semibold underline text-slate-700">( ............................ )</p>
        </div>
        <div>
          <p class="text-slate-500">Pihak Pertama,</p>
          <p class="font-bold text-slate-900">PT ACERO CETHA METALINDO</p>
          <div class="h-10"></div>
          <p class="font-bold underline text-slate-900">Project Manager</p>
        </div>
        <div>
          <p class="text-slate-500">Pihak Kedua (Menyetujui),</p>
          <p class="font-bold text-slate-900">${subcont.name}</p>
          <div class="h-10"></div>
          <p class="font-semibold underline text-slate-700">( ............................ )</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
