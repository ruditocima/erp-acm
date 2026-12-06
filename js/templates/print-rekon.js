import { store } from '../core/state.js';
import { formatRupiah, terbilang } from '../core/utils.js';

export function openPrintRekon(projectId, subcontId) {
  const data = store.get();
  const project = data.projects.find(p => p.id === projectId);
  const subcont = data.subconts.find(s => s.id === subcontId);
  if (!project || !subcont) return;

  const items = project.boqSubcont.filter(i => i.subcontId === subcontId);
  const matItems = (project.rekonMaterial || []).filter(m => m.subcontId === subcontId);

  const totalSpkAwal = items.reduce((s, i) => s + (i.volTarget * i.subcontPrice), 0);
  const totalHasilRekon = items.reduce((s, i) => s + ((i.volRealisasi || 0) * i.subcontPrice), 0);
  const selisihNett = totalHasilRekon - totalSpkAwal;

  const totalPotonganMaterial = matItems.reduce((s, m) => {
    const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
    return s + (selisih * Number(m.hargaSatuan || 0));
  }, 0);

  const sudahDibayar = data.subcontInvoices
    .filter(inv => inv.projectId === projectId && inv.subcontId === subcontId && inv.status === 'LUNAS')
    .reduce((s, inv) => s + Number(inv.amount || 0), 0);

  const sisaHakTagihan = Math.max(0, totalHasilRekon - totalPotonganMaterial - sudahDibayar);
  const today = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const baNo = `BA-REKON/${project.code}/${subcont.id}/${new Date().getFullYear()}`;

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
          <span class="inline-block px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-wider bg-amber-500 text-slate-950 rounded">OPNAME & REKON</span>
          <p class="text-[9px] text-slate-300 mt-0.5 font-mono">${baNo}</p>
        </div>
      </div>

      <!-- JUDUL DOKUMEN -->
      <div class="text-center py-2 border-b border-slate-200 mb-2">
        <h2 class="text-xs font-extrabold tracking-wider text-slate-900 uppercase">BERITA ACARA REKONSILIASI (OPNAME AKHIR)</h2>
        <p class="text-[9.5px] text-slate-600">Project: <b class="text-slate-900">${project.code} — ${project.name}</b> | Subcont: <b class="text-slate-900">${subcont.name}</b> | Tgl: ${today}</p>
      </div>

      <p class="mb-2 text-[9.5px] text-slate-700 leading-snug">
        Pada hari ini tanggal <b>${today}</b>, telah dilaksanakan pemeriksaan bersama (Opname Lapangan & Rekonsiliasi Material Gudang)
        antara <b>PT Acero Cetha Metalindo</b> (Pihak Pertama) dan <b>${subcont.name}</b> (Pihak Kedua) dengan rincian:
      </p>

      <!-- TABEL A: OPNAME JASA COMPACT -->
      <h3 class="text-[9.5px] font-extrabold uppercase tracking-wide text-slate-800 mb-1">A. Rekapitulasi Opname Jasa & Pekerjaan Tambah / Kurang</h3>
      <table class="w-full border-collapse border border-slate-300 mb-2.5 text-[9.5px]">
        <thead>
          <tr class="bg-slate-900 text-white">
            <th class="border border-slate-700 py-1 px-1.5 text-left">Designator & Uraian Pekerjaan</th>
            <th class="border border-slate-700 py-1 px-1.5 text-center w-11">Sat</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-14">Vol SPK</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-16">Vol Rekon</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-24">Harga Satuan</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-28">Nilai Hasil Rekon</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((i, idx) => `
            <tr class="${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}">
              <td class="border border-slate-300 py-1 px-1.5 leading-tight"><b class="font-mono">${i.designator}</b> - ${i.name}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-center">${i.unit}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right tabular-nums">${i.volTarget}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right font-bold tabular-nums">${i.volRealisasi || 0}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right tabular-nums">${formatRupiah(i.subcontPrice)}</td>
              <td class="border border-slate-300 py-1 px-1.5 text-right font-semibold tabular-nums">${formatRupiah((i.volRealisasi || 0) * i.subcontPrice)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <!-- TABEL B: REKON MATERIAL GUDANG COMPACT -->
      <h3 class="text-[9.5px] font-extrabold uppercase tracking-wide text-slate-800 mb-1">B. Rekonsiliasi Pemakaian Material Gudang (BAST vs Terpasang)</h3>
      <table class="w-full border-collapse border border-slate-300 mb-2.5 text-[9.5px]">
        <thead>
          <tr class="bg-slate-900 text-white">
            <th class="border border-slate-700 py-1 px-1.5 text-left">Nama Material</th>
            <th class="border border-slate-700 py-1 px-1.5 text-center w-11">Sat</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-16">Keluar Gdg</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-20">Terpasang/Kmb</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-16">Selisih</th>
            <th class="border border-slate-700 py-1 px-1.5 text-right w-28">Potongan Klaim</th>
          </tr>
        </thead>
        <tbody>
          ${matItems.length === 0 ? `
            <tr><td colspan="6" class="border border-slate-300 py-1.5 px-2 text-center text-slate-500">Nihil (Tidak ada selisih kehilangan/kerusakan material gudang)</td></tr>
          ` : matItems.map((m, idx) => {
            const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
            return `
              <tr class="${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}">
                <td class="border border-slate-300 py-1 px-1.5 leading-tight">${m.materialName}</td>
                <td class="border border-slate-300 py-1 px-1.5 text-center">${m.unit}</td>
                <td class="border border-slate-300 py-1 px-1.5 text-right tabular-nums">${m.volKeluar}</td>
                <td class="border border-slate-300 py-1 px-1.5 text-right tabular-nums">${m.volTerpasang}</td>
                <td class="border border-slate-300 py-1 px-1.5 text-right font-bold tabular-nums">${selisih}</td>
                <td class="border border-slate-300 py-1 px-1.5 text-right font-semibold text-rose-700 tabular-nums">${formatRupiah(selisih * Number(m.hargaSatuan || 0))}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <!-- TABEL C: RINGKASAN NILAI AKHIR COMPACT -->
      <h3 class="text-[9.5px] font-extrabold uppercase tracking-wide text-slate-800 mb-1">C. Ringkasan Nilai Akhir & Sisa Hak Tagihan Subcont</h3>
      <table class="w-full border-collapse border border-slate-300 mb-2 text-[9.5px]">
        <tr><td class="border border-slate-300 py-1 px-2">1. Nilai Kontrak SPK Awal</td><td class="border border-slate-300 py-1 px-2 text-right tabular-nums w-32">${formatRupiah(totalSpkAwal)}</td></tr>
        <tr><td class="border border-slate-300 py-1 px-2">2. Nett Pekerjaan Tambah / Kurang</td><td class="border border-slate-300 py-1 px-2 text-right tabular-nums">${formatRupiah(selisihNett)}</td></tr>
        <tr class="font-bold bg-slate-100"><td class="border border-slate-300 py-1 px-2">3. Total Nilai Jasa Hasil Rekon</td><td class="border border-slate-300 py-1 px-2 text-right tabular-nums">${formatRupiah(totalHasilRekon)}</td></tr>
        <tr><td class="border border-slate-300 py-1 px-2">4. Dikurangi: Potongan Selisih Material Gudang</td><td class="border border-slate-300 py-1 px-2 text-right text-rose-700 tabular-nums">-${formatRupiah(totalPotonganMaterial)}</td></tr>
        <tr><td class="border border-slate-300 py-1 px-2">5. Dikurangi: Termin Subcont yang Sudah Dibayar (Lunas)</td><td class="border border-slate-300 py-1 px-2 text-right tabular-nums">-${formatRupiah(sudahDibayar)}</td></tr>
        <tr class="font-extrabold bg-slate-900 text-white">
          <td class="border border-slate-700 py-1.5 px-2 uppercase tracking-wide text-[9px]">6. SISA HAK TAGIHAN BERSIH SUBCONT</td>
          <td class="border border-slate-700 py-1.5 px-2 text-right text-amber-400 tabular-nums">${formatRupiah(sisaHakTagihan)}</td>
        </tr>
      </table>

      <!-- KOTAK TERBILANG -->
      <div class="mb-3 bg-amber-50 border-l-4 border-amber-500 py-1.5 px-2.5 rounded-r">
        <p class="text-[9.5px] italic text-slate-800 leading-tight"><b>Terbilang Sisa Tagihan:</b> # ${terbilang(sisaHakTagihan)} #</p>
      </div>

      <!-- KOLOM TANDA TANGAN COMPACT -->
      <div class="grid grid-cols-3 text-center mt-3 pt-1 text-[9.5px] leading-tight">
        <div>
          <p class="text-slate-500">Diperiksa Oleh,</p>
          <p class="font-bold text-slate-900">Waspang / Logistik ACM</p>
          <div class="h-10"></div>
          <p class="font-semibold underline text-slate-700">( ............................ )</p>
        </div>
        <div>
          <p class="text-slate-500">Menyetujui (Pihak Pertama),</p>
          <p class="font-bold text-slate-900">PT ACERO CETHA METALINDO</p>
          <div class="h-10"></div>
          <p class="font-bold underline text-slate-900">Project Manager</p>
        </div>
        <div>
          <p class="text-slate-500">Menyetujui (Pihak Kedua),</p>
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
