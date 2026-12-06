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

  const html = `
    <div class="text-slate-900 text-xs leading-relaxed font-sans">
      <!-- KOP SURAT EXECUTIVE -->
      <div class="border-b-2 border-slate-900 pb-4 mb-5 flex items-center justify-between">
        <div class="flex items-center gap-4">
          <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo">
          <div>
            <h1 class="text-lg font-extrabold tracking-wider text-slate-900">PT ACERO CETHA METALINDO</h1>
            <p class="text-[11px] text-slate-600 font-medium">Divisi Operasional, Project Management & Warehouse • Sumatera Region</p>
          </div>
        </div>
        <div class="text-right">
          <span class="inline-block px-2.5 py-1 bg-slate-900 text-amber-400 text-[10px] font-bold uppercase tracking-widest rounded">Dokumen Resmi</span>
          <p class="text-[10px] text-slate-500 mt-1">Ref: BA-REKON/${project.code}</p>
        </div>
      </div>

      <div class="text-center mb-5 bg-slate-50 py-3 px-4 rounded-lg border border-slate-200">
        <h2 class="text-base font-extrabold tracking-wide uppercase text-slate-900">Berita Acara Rekonsiliasi (Opname Akhir)</h2>
        <p class="text-[11px] text-slate-600 mt-0.5">
          Project: <b>${project.code} — ${project.name}</b> &nbsp;|&nbsp; Mitra Subcont: <b>${subcont.name}</b> &nbsp;|&nbsp; Tanggal: <b>${today}</b>
        </p>
      </div>

      <p class="mb-4 text-slate-700">
        Pada hari ini tanggal <b>${today}</b>, telah dilaksanakan pemeriksaan dan perhitungan bersama (Opname Lapangan & Rekonsiliasi Pemakaian Material Gudang)
        antara <b>PT Acero Cetha Metalindo</b> (Pihak Pertama) dan <b>${subcont.name}</b> (Pihak Kedua) dengan rincian sebagai berikut:
      </p>

      <h3 class="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-1.5">A. Rekapitulasi Opname Jasa & Pekerjaan Tambah / Kurang</h3>
      <table class="w-full border-collapse border border-slate-300 mb-5 tabular-nums">
        <thead>
          <tr class="bg-slate-900 text-white text-[10px] uppercase tracking-wider">
            <th class="border border-slate-700 p-2 text-left">Designator & Uraian Pekerjaan</th>
            <th class="border border-slate-700 p-2 text-center">Sat</th>
            <th class="border border-slate-700 p-2 text-right">Vol SPK</th>
            <th class="border border-slate-700 p-2 text-right">Vol Rekon</th>
            <th class="border border-slate-700 p-2 text-right">Harga Satuan</th>
            <th class="border border-slate-700 p-2 text-right">Nilai Hasil Rekon</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(i => `
            <tr>
              <td class="border border-slate-300 p-2"><b>${i.designator}</b> — ${i.name}</td>
              <td class="border border-slate-300 p-2 text-center">${i.unit}</td>
              <td class="border border-slate-300 p-2 text-right">${i.volTarget}</td>
              <td class="border border-slate-300 p-2 text-right font-bold">${i.volRealisasi || 0}</td>
              <td class="border border-slate-300 p-2 text-right">${formatRupiah(i.subcontPrice)}</td>
              <td class="border border-slate-300 p-2 text-right font-semibold">${formatRupiah((i.volRealisasi || 0) * i.subcontPrice)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h3 class="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-1.5">B. Rekonsiliasi Pemakaian Material Gudang (BAST vs Terpasang)</h3>
      <table class="w-full border-collapse border border-slate-300 mb-5 tabular-nums">
        <thead>
          <tr class="bg-slate-900 text-white text-[10px] uppercase tracking-wider">
            <th class="border border-slate-700 p-2 text-left">Nama Material</th>
            <th class="border border-slate-700 p-2 text-center">Sat</th>
            <th class="border border-slate-700 p-2 text-right">Keluar Gudang</th>
            <th class="border border-slate-700 p-2 text-right">Terpasang / Kembali</th>
            <th class="border border-slate-700 p-2 text-right">Selisih Hilang</th>
            <th class="border border-slate-700 p-2 text-right">Potongan Klaim</th>
          </tr>
        </thead>
        <tbody>
          ${matItems.length === 0 ? `
            <tr><td colspan="6" class="border border-slate-300 p-2.5 text-center text-slate-500">Nihil (Tidak ada selisih kehilangan/kerusakan material gudang)</td></tr>
          ` : matItems.map(m => {
            const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
            return `
              <tr>
                <td class="border border-slate-300 p-2">${m.materialName}</td>
                <td class="border border-slate-300 p-2 text-center">${m.unit}</td>
                <td class="border border-slate-300 p-2 text-right">${m.volKeluar}</td>
                <td class="border border-slate-300 p-2 text-right">${m.volTerpasang}</td>
                <td class="border border-slate-300 p-2 text-right font-bold">${selisih}</td>
                <td class="border border-slate-300 p-2 text-right font-semibold text-rose-700">${formatRupiah(selisih * Number(m.hargaSatuan || 0))}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <h3 class="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-1.5">C. Ringkasan Nilai Akhir & Sisa Hak Tagihan Subcont</h3>
      <table class="w-full border-collapse border border-slate-300 mb-4 tabular-nums">
        <tr><td class="border border-slate-300 p-2">1. Nilai Kontrak SPK Awal</td><td class="border border-slate-300 p-2 text-right">${formatRupiah(totalSpkAwal)}</td></tr>
        <tr><td class="border border-slate-300 p-2">2. Nett Pekerjaan Tambah / Kurang</td><td class="border border-slate-300 p-2 text-right">${formatRupiah(selisihNett)}</td></tr>
        <tr class="font-bold bg-slate-100"><td class="border border-slate-300 p-2">3. Total Nilai Jasa Hasil Rekon</td><td class="border border-slate-300 p-2 text-right">${formatRupiah(totalHasilRekon)}</td></tr>
        <tr><td class="border border-slate-300 p-2">4. Dikurangi: Potongan Selisih Material Gudang</td><td class="border border-slate-300 p-2 text-right text-rose-700">-${formatRupiah(totalPotonganMaterial)}</td></tr>
        <tr><td class="border border-slate-300 p-2">5. Dikurangi: Termin Subcont yang Sudah Dibayar (Lunas)</td><td class="border border-slate-300 p-2 text-right">-${formatRupiah(sudahDibayar)}</td></tr>
        <tr class="font-extrabold bg-slate-900 text-white"><td class="border border-slate-900 p-2.5 text-amber-300">6. SISA HAK TAGIHAN BERSIH SUBCONT</td><td class="border border-slate-900 p-2.5 text-right text-sm">${formatRupiah(sisaHakTagihan)}</td></tr>
      </table>

      <p class="mb-7 italic bg-slate-50 p-2.5 border border-slate-200 rounded text-slate-800"><b>Terbilang Sisa Tagihan:</b> # ${terbilang(sisaHakTagihan)} #</p>

      <div class="grid grid-cols-3 text-center mt-8">
        <div>
          <p class="text-slate-600">Diperiksa Oleh,</p>
          <p class="font-bold text-slate-900">Waspang / Logistik ACM</p>
          <div class="h-16"></div>
          <p class="underline font-semibold">( .................................... )</p>
        </div>
        <div>
          <p class="text-slate-600">Menyetujui (Pihak Pertama),</p>
          <p class="font-bold text-slate-900">PT ACERO CETHA METALINDO</p>
          <div class="h-16"></div>
          <p class="font-bold underline">Project Manager</p>
        </div>
        <div>
          <p class="text-slate-600">Menyetujui (Pihak Kedua),</p>
          <p class="font-bold text-slate-900">${subcont.name}</p>
          <div class="h-16"></div>
          <p class="underline font-semibold">( .................................... )</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
