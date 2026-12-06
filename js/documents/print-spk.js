/**
 * Modul Cetak Surat Perintah Kerja (SPK)
 * File: js/modules/print-spk.js
 */

function printSPK(projectId) {
    const state = getState();
    const project = state.projects.find(p => p.id === projectId);
    if (!project) {
        alert('Data project tidak ditemukan.');
        return;
    }

    const subcont = state.subconts.find(s => s.id === project.subcontId) || {
        name: 'Belum Ditunjuk',
        pic: '-',
        phone: '-',
        address: '-'
    };

    const boqItems = project.boq || [];
    let totalSubcont = 0;

    const rowsHtml = boqItems.length > 0
        ? boqItems.map((item, idx) => {
            const khs = state.khs.find(k => k.id === item.khsId) || { code: '-', name: item.name || 'Item Pekerjaan', unit: 'Ls', subcontPrice: 0 };
            const qty = Number(item.qtyContract || item.qty || 0);
            const price = Number(item.subcontPrice || khs.subcontPrice || 0);
            const subtotal = qty * price;
            totalSubcont += subtotal;

            return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td>${khs.code}</td>
                    <td>${khs.name}</td>
                    <td style="text-align:center;">${khs.unit}</td>
                    <td style="text-align:right;">${qty.toLocaleString('id-ID')}</td>
                    <td style="text-align:right;">${formatRupiah(price)}</td>
                    <td style="text-align:right;">${formatRupiah(subtotal)}</td>
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="7" style="text-align:center; padding:12px;">Belum ada rincian volume BoQ pada project ini.</td></tr>`;

    const company = window.COMPANY_CONFIG || {
        name: 'PT. ANUGERAH CIPTA MANDIRI',
        subtitle: 'TELECOMMUNICATION & INFRASTRUCTURE SERVICES',
        address: 'Jl. Soekarno Hatta No. 88, Pekanbaru - Riau',
        phone: '(0761) 123456 | Email: admin@acm-infra.co.id',
        directorName: 'Budi Santoso',
        directorTitle: 'Direktur Operasional'
    };

    const printContainer = document.getElementById('print-area');
    if (!printContainer) {
        alert('Kontainer cetak (#print-area) tidak ditemukan di index.html.');
        return;
    }

    const todayStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    const spkNumber = `SPK/${project.poNumber || project.id}/${new Date().getFullYear()}`;

    printContainer.innerHTML = `
        <div class="print-sheet">
            <div class="print-header" style="border-bottom: 3px double #1e293b; padding-bottom: 12px; margin-bottom: 18px;">
                <h2 style="margin:0; font-size:18px; letter-spacing:0.5px;">${company.name}</h2>
                <p style="margin:2px 0; font-size:11px; font-weight:bold; color:#475569;">${company.subtitle}</p>
                <p style="margin:2px 0; font-size:11px;">${company.address} | Telp: ${company.phone}</p>
            </div>

            <div style="text-align:center; margin-bottom:18px;">
                <h3 style="margin:0; text-decoration:underline; font-size:15px;">SURAT PERINTAH KERJA (SPK)</h3>
                <p style="margin:4px 0 0; font-size:12px;">Nomor: <strong>${spkNumber}</strong></p>
            </div>

            <table style="width:100%; border-collapse:collapse; margin-bottom:14px; font-size:12px;">
                <tr>
                    <td style="width:160px; padding:3px 0;">Nama Pekerjaan</td>
                    <td style="width:10px;">:</td>
                    <td><strong>${project.name}</strong></td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Nomor PO / Kontrak Owner</td>
                    <td>:</td>
                    <td>${project.poNumber || '-'} (${project.owner || '-'})</td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Lokasi / Area Kerja</td>
                    <td>:</td>
                    <td>${project.location || '-'}</td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Mitra Pelaksana (Subcont)</td>
                    <td>:</td>
                    <td><strong>${subcont.name}</strong> (PIC: ${subcont.pic || '-'} / ${subcont.phone || '-'})</td>
                </tr>
                <tr>
                    <td style="padding:3px 0;">Target Penyelesaian</td>
                    <td>:</td>
                    <td>${project.deadline || '-'}</td>
                </tr>
            </table>

            <p style="font-size:12px; margin-bottom:10px;">Dengan ini memberikan perintah kerja kepada Mitra Subkontraktor tersebut di atas untuk melaksanakan pekerjaan dengan rincian volume dan harga satuan pagu sebagai berikut:</p>

            <table class="print-table" style="width:100%; border-collapse:collapse; font-size:11px; margin-bottom:14px;" border="1">
                <thead>
                    <tr style="background:#f1f5f9;">
                        <th style="padding:6px; width:30px;">No</th>
                        <th style="padding:6px; width:90px;">Kode KHS</th>
                        <th style="padding:6px;">Uraian Pekerjaan</th>
                        <th style="padding:6px; width:50px;">Sat</th>
                        <th style="padding:6px; width:65px;">Vol</th>
                        <th style="padding:6px; width:100px;">Harga Satuan</th>
                        <th style="padding:6px; width:110px;">Jumlah Harga</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
                <tfoot>
                    <tr style="background:#f8fafc; font-weight:bold;">
                        <td colspan="6" style="padding:6px; text-align:right;">TOTAL NILAI KONTRAK SPK</td>
                        <td style="padding:6px; text-align:right;">${formatRupiah(totalSubcont)}</td>
                    </tr>
                </tfoot>
            </table>

            <p style="font-size:11px; font-style:italic; margin-bottom:24px;">Terbilang: # ${terbilang(totalSubcont)} Rupiah #</p>

            <div style="font-size:11px; margin-bottom:28px;">
                <strong>Ketentuan Pelaksanaan:</strong>
                <ol style="margin:4px 0 0 18px; padding:0;">
                    <li>Mitra Subkontraktor wajib mematuhi standar K3 dan spesifikasi teknis dari Pemberi Kerja.</li>
                    <li>Pembayaran termin dilakukan berdasarkan hasil Berita Acara Rekonsiliasi (BA Rekon) lapangan yang disahkan Waspang.</li>
                </ol>
            </div>

            <table style="width:100%; font-size:12px; text-align:center; margin-top:20px;">
                <tr>
                    <td style="width:50%;">
                        Pemberi Tugas,<br>
                        <strong>${company.name}</strong>
                        <div style="height:65px;"></div>
                        <u><strong>${company.directorName}</strong></u><br>
                        ${company.directorTitle}
                    </td>
                    <td style="width:50%;">
                        Pekanbaru, ${todayStr}<br>
                        Penerima Tugas,<br>
                        <strong>${subcont.name}</strong>
                        <div style="height:65px;"></div>
                        <u><strong>${subcont.pic || 'Pimpinan Mitra'}</strong></u><br>
                        Penanggung Jawab Lapangan
                    </td>
                </tr>
            </table>
        </div>
    `;

    window.print();
}
