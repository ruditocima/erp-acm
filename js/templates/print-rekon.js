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
    <div class="text-slate-900 text-xs leading-relaxed">
      <div class="border-b-2 border-slate-900 pb-3 mb-4 flex items-center gap-4">
        <img src="assets/img/logo-acm.png" alt="Logo ACM" class="print-logo">
        <div>
          <h1 class="text-lg font-extrabold tracking-wide">PT ACERO CETHA METALINDO</h1>
          <p class="text-[11px] text-slate-600">Divisi Operasional, Project Management & Warehouse • Sumatera Region</p>
        </div>
      </div>

      <div class="text-center mb-4">
        <h2 class="text-base font-bold underline">BERITA ACARA REKONSILIASI (OPNAME AKHIR)</h2>
        <p class="text-[11px] text-slate-600">Project: ${project.code} — ${project.name} | Subcont: <b>${subcont.name}</b> | Tanggal: ${today}</p>
      </div>

      <p class="mb-3">
        Pada hari ini tanggal <b>${today}</b>, telah dilaksanakan pemeriksaan bersama (Opname Lapangan & Rekonsiliasi Material Gudang)
        antara <b>PT Acero Cetha Metalindo</b> (Pihak Pertama) dan <b>${subcont.name}</b> (Pihak Kedua) dengan rincian:
      </p>

      <h3 class="font-bold mb-1">A. Rekapitulasi Opname Jasa & Pekerjaan Tambah / Kurang</h3>
      <table class="w-full border-collapse border border-slate-400 mb-4">
        <thead>
          <tr class="bg-slate-200">
            <th class="border border-slate-400 p-1.5">Designator & Uraian Pekerjaan</th>
            <th class="border border-slate-400 p-1.5 text-center">Sat</th>
            <th class="border border-slate-400 p-1.5 text-right">Vol SPK</th>
            <th class="border border-slate-400 p-1.5 text-right">Vol Rekon</th>
            <th class="border border-slate-400 p-1.5 text-right">Harga Satuan</th>
            <th class="border border-slate-400 p-1.5 text-right">Nilai Hasil Rekon</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(i => `
            <tr>
              <td class="border border-slate-400 p-1.5"><b>${i.designator}</b> - ${i.name}</td>
              <td class="border border-slate-400 p-1.5 text-center">${i.unit}</td>
              <td class="border border-slate-400 p-1.5 text-right">${i.volTarget}</td>
              <td class="border border-slate-400 p-1.5 text-right font-bold">${i.volRealisasi || 0}</td>
              <td class="border border-slate-400 p-1.5 text-right">${formatRupiah(i.subcontPrice)}</td>
              <td class="border border-slate-400 p-1.5 text-right font-semibold">${formatRupiah((i.volRealisasi || 0) * i.subcontPrice)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h3 class="font-bold mb-1">B. Rekonsiliasi Pemakaian Material Gudang (BAST vs Terpasang)</h3>
      <table class="w-full border-collapse border border-slate-400 mb-4">
        <thead>
          <tr class="bg-slate-200">
            <th class="border border-slate-400 p-1.5">Nama Material</th>
            <th class="border border-slate-400 p-1.5 text-center">Sat</th>
            <th class="border border-slate-400 p-1.5 text-right">Keluar Gudang</th>
            <th class="border border-slate-400 p-1.5 text-right">Terpasang/Kembali</th>
            <th class="border border-slate-400 p-1.5 text-right">Selisih Hilang</th>
            <th class="border border-slate-400 p-1.5 text-right">Potongan Klaim</th>
          </tr>
        </thead>
        <tbody>
          ${matItems.length === 0 ? `
            <tr><td colspan="6" class="border border-slate-400 p-2 text-center text-slate-500">Nihil (Tidak ada selisih kehilangan/kerusakan material gudang)</td></tr>
          ` : matItems.map(m => {
            const selisih = Math.max(0, Number(m.volKeluar || 0) - Number(m.volTerpasang || 0));
            return `
              <tr>
                <td class="border border-slate-400 p-1.5">${m.materialName}</td>
                <td class="border border-slate-400 p-1.5 text-center">${m.unit}</td>
                <td class="border border-slate-400 p-1.5 text-right">${m.volKeluar}</td>
                <td class="border border-slate-400 p-1.5 text-right">${m.volTerpasang}</td>
                <td class="border border-slate-400 p-1.5 text-right font-bold">${selisih}</td>
                <td class="border border-slate-400 p-1.5 text-right font-semibold">${formatRupiah(selisih * Number(m.hargaSatuan || 0))}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <h3 class="font-bold mb-1">C. Ringkasan Nilai Akhir & Sisa Hak Tagihan Subcont</h3>
      <table class="w-full border-collapse border border-slate-400 mb-3">
        <tr><td class="border border-slate-400 p-1.5">1. Nilai Kontrak SPK Awal</td><td class="border border-slate-400 p-1.5 text-right">${formatRupiah(totalSpkAwal)}</td></tr>
        <tr><td class="border border-slate-400 p-1.5">2. Nett Pekerjaan Tambah / Kurang</td><td class="border border-slate-400 p-1.5 text-right">${formatRupiah(selisihNett)}</td></tr>
        <tr class="font-bold bg-slate-100"><td class="border border-slate-400 p-1.5">3. Total Nilai Jasa Hasil Rekon</td><td class="border border-slate-400 p-1.5 text-right">${formatRupiah(totalHasilRekon)}</td></tr>
        <tr><td class="border border-slate-400 p-1.5">4. Dikurangi: Potongan Selisih Material Gudang</td><td class="border border-slate-400 p-1.5 text-right text-rose-700">-${formatRupiah(totalPotonganMaterial)}</td></tr>
        <tr><td class="border border-slate-400 p-1.5">5. Dikurangi: Termin Subcont yang Sudah Dibayar (Lunas)</td><td class="border border-slate-400 p-1.5 text-right">-${formatRupiah(sudahDibayar)}</td></tr>
        <tr class="font-extrabold bg-emerald-50"><td class="border border-slate-400 p-2">6. SISA HAK TAGIHAN BERSIH SUBCONT</td><td class="border border-slate-400 p-2 text-right">${formatRupiah(sisaHakTagihan)}</td></tr>
      </table>

      <p class="mb-6 italic bg-slate-100 p-2 border rounded"><b>Terbilang Sisa Tagihan:</b> # ${terbilang(sisaHakTagihan)} #</p>

      <div class="grid grid-cols-3 text-center mt-8">
        <div>
          <p>Diperiksa Oleh,</p>
          <p class="font-bold">Waspang / Logistik ACM</p>
          <div class="h-14"></div>
          <p class="underline">( ............................ )</p>
        </div>
        <div>
          <p>Menyetujui (Pihak Pertama),</p>
          <p class="font-bold">PT ACERO CETHA METALINDO</p>
          <div class="h-14"></div>
          <p class="font-bold underline">Project Manager</p>
        </div>
        <div>
          <p>Menyetujui (Pihak Kedua),</p>
          <p class="font-bold">${subcont.name}</p>
          <div class="h-14"></div>
          <p class="underline">( ............................ )</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('print-content').innerHTML = html;
  document.getElementById('print-modal').classList.remove('hidden');
}
