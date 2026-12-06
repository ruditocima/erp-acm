/**
 * Modul Cetak Berita Acara Rekonsiliasi (BA Rekon) Lapangan
 * File: js/modules/print-rekon.js
 */

function printBARekon(projectId) {
    const state = getState();
    const project = state.projects.find(p => p.id === projectId);
    if (!project) {
        alert('Data project tidak ditemukan.');
        return;
    }

    const subcont = state.subconts.find(s => s.id === project.subcontId) || {
        name: 'Mitra Subcont',
        pic: '-'
    };

    const boqItems = project.boq || [];
    let totalContractSubcont = 0;
    let totalActualSubcont = 0;

    const rowsHtml = boqItems.length > 0
        ? boqItems.map((item, idx) => {
            const khs = state.khs.find(k => k.id === item.khsId) || { code: '-', name: item.name || 'Item Pekerjaan', unit: 'Ls', subcontPrice: 0 };
            const qtyContract = Number(item.qtyContract || item.qty || 0);
            const qtyActual = item.qtyActual !== undefined && item.qtyActual !== null ? Number(item.qtyActual) : qtyContract;
            const diff = qtyActual - qtyContract;
            const price = Number(item.subcontPrice || khs.subcontPrice || 0);
            const subtotalActual = qtyActual * price;

            totalContractSubcont += qtyContract * price;
            totalActualSubcont += subtotalActual;

            return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td>${khs.code}</td>
                    <td>${khs.name}</td>
                    <td style="text-align:center;">${khs.unit}</td>
                    <td style="text-align:right;">${qtyContract.toLocaleString('id-ID')}</td>
                    <td style="text-align:right; font-weight:bold;">${qtyActual.toLocaleString('id-ID')}</td>
                    <td style="text-align:right;">${diff > 0 ? '+' + diff.toLocaleString('id-ID') : diff.toLocaleString('id-ID')}</td>
                    <td style="text-align:right;">${formatRupiah(price)}</td>
                    <td style="text-align:right;">${formatRupiah(subtotalActual)}</td>
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="9" style="text-align:center; padding:12px;">Belum ada data volume rekonsiliasi.</td></tr>`;

    const company = window.COMPANY_CONFIG || {
        name: 'PT. ANUGERAH CIPTA MANDIRI',
        subtitle: 'TELECOMMUNICATION & INFRASTRUCTURE SERVICES',
        address: 'Jl. Soekarno Hatta No. 88, Pekanbaru - Riau',
        phone: '(0761) 123456 | Email: admin@acm-infra.co.id',
        waspangName: 'Andi Wijaya',
        waspangTitle: 'Koordinator Pengawas Lapangan (Waspang)'
    };

    const printContainer = document.getElementById('print-area');
    if (!printContainer) {
        alert('Kontainer cetak (#print-area) tidak ditemukan di index.html.');
        return;
    }

    const todayStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    const baNumber = `BA-REKON/${project.poNumber || project.id}/${new Date().getFullYear()}`;
    const rekonStatus = project.rekonStatus || 'Draft / Proses Opname';

    printContainer.innerHTML = `
        <div class="print-sheet">
            <div class="print-header" style="border-bottom: 3px double #1e293b; padding-bottom: 12px; margin-bottom: 18px;">
                <h2 style="margin:0; font-size:18px;">${company.name}</h2>
                <p style="margin:2px 0; font-size:11px; font-weight:bold; color:#475569;">${company.subtitle}</p>
                <p style="margin:2px 0; font-size:11px;">${company.address} | Telp: ${company.phone}</p>
            </div>

            <div style="text-align:center; margin-bottom:18px;">
                <h3 style="margin:0; text-decoration:underline; font-size:15px;">BERITA ACARA REKONSILIASI (BA REKON)</h3>
                <p style="margin:4px 0 0; font-size:12px;">Nomor: <strong>${baNumber}</strong></p>
            </div>

            <p style="font-size:12px; margin-bottom:12px;">
                Pada hari ini, tanggal <strong>${todayStr}</strong>, telah dilakukan pemeriksaan dan perhitungan bersama (opname lapangan) atas hasil pekerjaan berikut:
            </p>

            <table style="width:100%; border-collapse:collapse; margin-bottom:14px; font-size:12px;">
                <tr>
                    <td style="width:165px; padding:3px 0;">Nama Project</td>
                    <td style="width:10px;">:</td>
                    <td><strong>${project.name}</strong></td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Nomor PO Owner</td>
                    <td>:</td>
                    <td>${project.poNumber || '-'} (${project.owner || '-'})</td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Lokasi Pekerjaan</td>
                    <td>:</td>
                    <td>${project.location || '-'}</td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Pelaksana (Subcont)</td>
                    <td>:</td>
                    <td><strong>${subcont.name}</strong></td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Status Rekonsiliasi</td>
                    <td>:</td>
                    <td><strong>${rekonStatus}</strong></td>
                </tr>
            </table>

            <table class="print-table" style="width:100%; border-collapse:collapse; font-size:10.5px; margin-bottom:14px;" border="1">
                <thead>
                    <tr style="background:#f1f5f9;">
                        <th style="padding:5px; width:28px;">No</th>
                        <th style="padding:5px; width:80px;">Kode</th>
                        <th style="padding:5px;">Item Pekerjaan</th>
                        <th style="padding:5px; width:40px;">Sat</th>
                        <th style="padding:5px; width:55px;">Vol SPK</th>
                        <th style="padding:5px; width:55px;">Vol Rekon</th>
                        <th style="padding:5px; width:50px;">Selisih</th>
                        <th style="padding:5px; width:90px;">Harga Satuan</th>
                        <th style="padding:5px; width:100px;">Nilai Rekon</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
                <tfoot>
                    <tr style="background:#f8fafc;">
                        <td colspan="8" style="padding:5px; text-align:right;">Total Nilai Kontrak Awal (SPK)</td>
                        <td style="padding:5px; text-align:right;">${formatRupiah(totalContractSubcont)}</td>
                    </tr>
                    <tr style="background:#f1f5f9; font-weight:bold;">
                        <td colspan="8" style="padding:6px; text-align:right;">TOTAL NILAI REALISASI REKONSILIASI</td>
                        <td style="padding:6px; text-align:right;">${formatRupiah(totalActualSubcont)}</td>
                    </tr>
                </tfoot>
            </table>

            <p style="font-size:11px; font-style:italic; margin-bottom:24px;">Terbilang: # ${terbilang(totalActualSubcont)} Rupiah #</p>

            <p style="font-size:11.5px; margin-bottom:24px;">
                Demikian Berita Acara Rekonsiliasi ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagai dasar penagihan termin pembayaran Subkontraktor.
            </p>

            <table style="width:100%; font-size:12px; text-align:center;">
                <tr>
                    <td style="width:50%;">
                        Diperiksa & Disahkan Oleh,<br>
                        <strong>${company.name}</strong>
                        <div style="height:65px;"></div>
                        <u><strong>${company.waspangName}</strong></u><br>
                        ${company.waspangTitle}
                    </td>
                    <td style="width:50%;">
                        Disetujui Oleh Pelaksana,<br>
                        <strong>${subcont.name}</strong>
                        <div style="height:65px;"></div>
                        <u><strong>${subcont.pic || 'PIC Lapangan'}</strong></u><br>
                        Perwakilan Mitra Subcont
                    </td>
                </tr>
            </table>
        </div>
    `;

    window.print();
}
