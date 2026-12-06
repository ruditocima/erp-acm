import { store } from '../core/state.js';
import { formatRupiah, terbilang } from '../core/utils.js';

export function openPrintSpk(projectId, subcontId) {
  const data = store.get();
  const project = data.projects.find(p => p.id === projectId);
  const subcont = data.subconts.find(s => s.id === subcontId);
  if (!project || !subcont) return;

  const items = project.boqSubcont.filter(i => i.subcontId === subcontId);
  const totalSpk = items.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
  const today = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const spkNo = `SPK/${project.code}/${subcont.id.slice(-4)}/${new Date().getFullYear()}`;

  const html = `
    <div class="text-slate-900 text-xs leading-relaxed font-sans">
      <!-- KOP SURAT EXECUTIVE -->
      <div class="border-b-4 border-slate-900 pb-4 mb-5 flex items-center justify-between">
        <div class="flex items-center gap-4">
          <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo h-12 object-contain">
          <div>
            <h1 class="text-lg font-extrabold tracking-wider text-slate-900">PT ACERO CETHA METALINDO</h1>
            <p class="text-[11px] text-slate-600 font-medium">Telecommunications Infrastructure • Outside Plant (OSP) & FTTH Construction</p>
            <p class="text-[10px] text-amber-700 font-semibold uppercase tracking-widest mt-0.5">Sumatera Regional Operations • Pekanbaru • Padang • Palembang • Lampung</p>
          </div>
        </div>
        <div class="text-right">
          <span class="inline-block px-3 py-1 bg-slate-900 text-amber-400 text-[10px] font-bold tracking-widest uppercase rounded">DOKUMEN KONTRAK KERJA</span>
          <p class="text-[11px] font-mono font-bold text-slate-700 mt-1">${spkNo}</p>
        </div>
      </div>

      <!-- JUDUL DOKUMEN -->
      <div class="text-center mb-5 bg-slate-50 py-3 px-4 rounded-lg border border-slate-200">
        <h2 class="text-base font-extrabold tracking-wide text-slate-900 uppercase">SURAT PERINTAH KERJA (SPK) SUBKONTRAKTOR</h2>
        <p class="text-[11px] text-slate-600 mt-0.5">
          Project: <b class="text-slate-900">${project.code} — ${project.name}</b> | Tanggal Terbit: <b>${today}</b>
        </p>
      </div>

      <!-- IDENTITAS PARA PIHAK -->
      <div class="grid grid-cols-2 gap-4 mb-5">
        <div class="p-3 rounded-lg border border-slate-300 bg-white">
          <p class="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-1">Pihak Pertama (Pemberi Tugas)</p>
          <p class="font-bold text-slate-900 text-sm">PT ACERO CETHA METALINDO</p>
          <p class="text-[11px] text-slate-600 mt-0.5">Divisi Project Management & OSP Deployment</p>
          <p class="text-[11px] text-slate-600">Wilayah Operasional Sumatera</p>
        </div>
        <div class="p-3 rounded-lg border border-slate-300 bg-white">
          <p class="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-1">Pihak Kedua (Pelaksana / Subcont)</p>
          <p class="font-bold text-slate-900 text-sm">${subcont.name}</p>
          <p class="text-[11px] text-slate-600 mt-0.5">PIC / Mandor: <b>${subcont.pic || '-'}</b> (${subcont.phone || '-'})</p>
          <p class="text-[11px] text-slate-600">Rekening: <b>${subcont.bank || '-'} • ${subcont.accountNo || '-'}</b></p>
        </div>
      </div>

      <p class="mb-3 text-slate-700">
        Pihak Pertama dengan ini memberikan perintah kerja kepada Pihak Kedua untuk melaksanakan pekerjaan konstruksi jaringan Fiber Optic (FTTH/OSP) sesuai spesifikasi teknis, standar K3, dan volume target berikut:
      </p>

      <!-- TABEL RINCIAN PEKERJAAN -->
      <table class="w-full border-collapse border border-slate-300 mb-4">
        <thead>
          <tr class="bg-slate-900 text-white">
            <th class="border border-slate-700 p-2 text-center w-10">No</th>
            <th class="border border-slate-700 p-2 text-left">Designator</th>
            <th class="border border-slate-700 p-2 text-left">Uraian Pekerjaan</th>
            <th class="border border-slate-700 p-2 text-center">Satuan</th>
            <th class="border border-slate-700 p-2 text-right">Vol Target</th>
            <th class="border border-slate-700 p-2 text-right">Harga Satuan</th>
            <th class="border border-slate-700 p-2 text-right">Total Nilai SPK</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((i, idx) => `
            <tr class="${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}">
              <td class="border border-slate-300 p-2 text-center text-slate-600">${idx + 1}</td>
              <td class="border border-slate-300 p-2 font-mono font-bold text-slate-900">${i.designator}</td>
              <td class="border border-slate-300 p-2 text-slate-800">${i.name}</td>
              <td class="border border-slate-300 p-2 text-center text-slate-700">${i.unit}</td>
              <td class="border border-slate-300 p-2 text-right font-semibold tabular-nums">${i.volTarget}</td>
              <td class="border border-slate-300 p-2 text-right tabular-nums">${formatRupiah(i.subcontPrice)}</td>
              <td class="border border-slate-300 p-2 text-right font-bold text-slate-900 tabular-nums">${formatRupiah(i.volTarget * i.subcontPrice)}</td>
            </tr>
          `).join('')}
          <tr class="bg-slate-900 text-white font-extrabold">
            <td colspan="6" class="border border-slate-800 p-2.5 text-right tracking-wide uppercase">TOTAL NILAI KONTRAK SPK</td>
            <td class="border border-slate-800 p-2.5 text-right text-amber-400 text-sm tabular-nums">${formatRupiah(totalSpk)}</td>
          </tr>
        </tbody>
      </table>

      <!-- TERBILANG -->
      <div class="mb-4 bg-amber-50/70 p-2.5 border-l-4 border-amber-500 rounded-r">
        <span class="text-[11px] font-bold uppercase text-amber-900">Terbilang Nilai SPK:</span>
        <p class="italic font-semibold text-slate-800 mt-0.5"># ${terbilang(totalSpk)} #</p>
      </div>

      <!-- KETENTUAN UMUM -->
      <div class="mb-6 bg-slate-50 p-3 rounded-lg border border-slate-200 text-[11px] text-slate-700">
        <p class="font-bold text-slate-900 uppercase mb-1">Syarat & Ketentuan Pelaksanaan:</p>
        <ol class="list-decimal pl-4 space-y-0.5">
          <li>Volume final yang dibayarkan mengacu pada hasil opname bersama (Berita Acara Rekonsiliasi / BA Rekon) yang disahkan oleh Waspang dan Project Manager.</li>
          <li>Seluruh material yang diambil dari gudang PT Acero Cetha Metalindo wajib dipertanggungjawabkan; selisih kehilangan atau kerusakan akibat kelalaian akan dipotong langsung dari tagihan subcont.</li>
          <li>Pihak Kedua wajib mematuhi standar keselamatan kerja (K3) dan kualitas instalasi sesuai standar operator/klien.</li>
        </ol>
      </div>

      <!-- TANDA TANGAN -->
      <div class="grid grid-cols-3 text-center mt-8 pt-2">
        <div>
          <p class="text-slate-600">Diverifikasi Oleh,</p>
          <p class="font-bold text-slate-900">Site Supervisor / Waspang</p>
          <div class="h-16"></div>
          <p class="font-semibold underline text-slate-800">( .................................... )</p>
        </div>
        <div>
          <p class="text-slate-600">Pihak Pertama,</p>
          <p class="font-bold text-slate-900">PT ACERO CETHA METALINDO</p>
          <div class="h-16"></div>
          <p class="font-bold underline text-slate-900">Project Manager</p>
        </div>
        <div>
          <p class="text-slate-600">Pihak Kedua (Menyetujui),</p>
          <p class="font-bold text-slate-900">${subcont.name}</p>
          <div class="h-16"></div>
          <p class="font-bold underline text-slate-900">${subcont.pic || '( .................................... )'}</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
