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

  const html = `
    <div class="text-slate-900 text-xs leading-relaxed">
      <div class="border-b-2 border-slate-900 pb-3 mb-4 flex items-center gap-4">
        <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo">
        <div>
          <h1 class="text-lg font-extrabold tracking-wide">PT ACERO CETHA METALINDO</h1>
          <p class="text-[11px] text-slate-600">Telecommunication Infrastructure, FTTH Rollout & Engineering Services</p>
          <p class="text-[11px] text-slate-600">Divisi Operasional & Project Management • Sumatera Region</p>
        </div>
      </div>

      <div class="text-center mb-5">
        <h2 class="text-base font-bold underline">SURAT PERINTAH KERJA (SPK)</h2>
        <p class="text-[11px] text-slate-600">No. SPK: SPK/${project.code}/${subcont.id}</p>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-4 border p-3 rounded bg-slate-50">
        <div>
          <p class="font-bold text-slate-700 mb-1">I. REFERENSI PROJECT & PEMBERI KERJA</p>
          <p>Kode Project : <b>${project.code}</b></p>
          <p>Nama Project : ${project.name}</p>
          <p>Area / Region : ${project.region}</p>
        </div>
        <div>
          <p class="font-bold text-slate-700 mb-1">II. PELAKSANA PEKERJAAN (SUBCONT)</p>
          <p>Nama Subcont : <b>${subcont.name}</b></p>
          <p>Area Kerja : ${subcont.area}</p>
          <p>Tanggal Terbit : ${today}</p>
        </div>
      </div>

      <p class="mb-3">
        Berdasarkan kebutuhan pelaksanaan konstruksi jaringan fiber optik pada proyek tersebut di atas,
        <b>PT Acero Cetha Metalindo</b> (Pihak Pertama) memberikan perintah kerja kepada <b>${subcont.name}</b> (Pihak Kedua)
        dengan rincian ruang lingkup pekerjaan sebagai berikut:
      </p>

      <table class="w-full border-collapse border border-slate-400 mb-3">
        <thead>
          <tr class="bg-slate-200">
            <th class="border border-slate-400 p-1.5 text-center">No</th>
            <th class="border border-slate-400 p-1.5">Designator</th>
            <th class="border border-slate-400 p-1.5">Uraian Pekerjaan</th>
            <th class="border border-slate-400 p-1.5 text-center">Sat</th>
            <th class="border border-slate-400 p-1.5 text-right">Vol Target</th>
            <th class="border border-slate-400 p-1.5 text-right">Harga Satuan</th>
            <th class="border border-slate-400 p-1.5 text-right">Jumlah Harga</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item, idx) => `
            <tr>
              <td class="border border-slate-400 p-1.5 text-center">${idx + 1}</td>
              <td class="border border-slate-400 p-1.5 font-mono font-bold">${item.designator}</td>
              <td class="border border-slate-400 p-1.5">${item.name}</td>
              <td class="border border-slate-400 p-1.5 text-center">${item.unit}</td>
              <td class="border border-slate-400 p-1.5 text-right">${item.volTarget}</td>
              <td class="border border-slate-400 p-1.5 text-right">${formatRupiah(item.subcontPrice)}</td>
              <td class="border border-slate-400 p-1.5 text-right font-semibold">${formatRupiah(item.volTarget * item.subcontPrice)}</td>
            </tr>
          `).join('')}
          <tr class="bg-slate-100 font-bold">
            <td colspan="6" class="border border-slate-400 p-2 text-right">TOTAL NILAI SPK (EXCL. PPN)</td>
            <td class="border border-slate-400 p-2 text-right">${formatRupiah(totalSpk)}</td>
          </tr>
        </tbody>
      </table>

      <p class="mb-4 italic bg-slate-100 p-2 border rounded"><b>Terbilang:</b> # ${terbilang(totalSpk)} #</p>

      <div class="mb-6 text-[11px] text-slate-700">
        <p class="font-bold mb-1">Ketentuan Pelaksanaan:</p>
        <ol class="list-decimal ml-4 space-y-0.5">
          <li>Pihak Kedua wajib mematuhi standar K3 serta spesifikasi teknis instalasi dari PT Acero Cetha Metalindo & Klien.</li>
          <li>Penagihan invoice subcont dilakukan berdasarkan Berita Acara Pemeriksaan Pekerjaan (BAP) / Opname volume aktual lapangan yang disetujui Waspang.</li>
          <li>Material yang disuplai oleh Pihak Pertama / Klien wajib dipertanggungjawabkan penggunaannya sesuai BAST Gudang.</li>
        </ol>
      </div>

      <div class="grid grid-cols-2 text-center mt-8">
        <div>
          <p>Pihak Pertama,</p>
          <p class="font-bold">PT ACERO CETHA METALINDO</p>
          <div class="h-16"></div>
          <p class="font-bold underline">Project Manager / Operasional</p>
        </div>
        <div>
          <p>Pihak Kedua (Menyetujui),</p>
          <p class="font-bold">${subcont.name.toUpperCase()}</p>
          <div class="h-16"></div>
          <p class="font-bold underline">( ........................................ )</p>
          <p class="text-[10px]">Direktur / Koordinator Lapangan</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
