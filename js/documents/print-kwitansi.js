/**
 * Modul Cetak Kwitansi Pembayaran Subcont
 * File: js/modules/print-kwitansi.js
 */

function printKwitansi(invoiceId) {
    const state = getState();
    const invoice = state.invoices.find(inv => inv.id === invoiceId);
    if (!invoice) {
        alert('Data invoice tidak ditemukan.');
        return;
    }

    const project = state.projects.find(p => p.id === invoice.projectId) || {
        name: '-',
        poNumber: '-',
        location: '-'
    };

    const subcont = state.subconts.find(s => s.id === (invoice.subcontId || project.subcontId)) || {
        name: 'Mitra Subcont',
        pic: '-',
        bankName: '-',
        bankAccount: '-'
    };

    const company = window.COMPANY_CONFIG || {
        name: 'PT. ANUGERAH CIPTA MANDIRI',
        subtitle: 'TELECOMMUNICATION & INFRASTRUCTURE SERVICES',
        address: 'Jl. Soekarno Hatta No. 88, Pekanbaru - Riau',
        phone: '(0761) 123456 | Email: admin@acm-infra.co.id',
        financeName: 'Rina Marlina',
        financeTitle: 'Finance & Accounting Manager'
    };

    const printContainer = document.getElementById('print-area');
    if (!printContainer) {
        alert('Kontainer cetak (#print-area) tidak ditemukan di index.html.');
        return;
    }

    const amount = Number(invoice.amount || 0);
    const payDate = invoice.paidDate || invoice.date || new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    const receiptNo = `KWT/${invoice.invoiceNumber || invoice.id}/${new Date().getFullYear()}`;
    const isPaid = invoice.status === 'Paid' || invoice.status === 'Lunas';

    printContainer.innerHTML = `
        <div class="print-sheet" style="border: 2px solid #1e293b; padding: 24px;">
            <div class="print-header" style="border-bottom: 2px solid #1e293b; padding-bottom: 10px; margin-bottom: 18px; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <h2 style="margin:0; font-size:17px;">${company.name}</h2>
                    <p style="margin:2px 0; font-size:10.5px; color:#475569;">${company.subtitle}</p>
                    <p style="margin:2px 0; font-size:10.5px;">${company.address}</p>
                </div>
                <div style="text-align:right;">
                    <span style="display:inline-block; padding:4px 12px; border:2px solid ${isPaid ? '#16a34a' : '#d97706'}; color:${isPaid ? '#16a34a' : '#d97706'}; font-weight:bold; font-size:13px; border-radius:4px;">
                        ${isPaid ? 'LUNAS / PAID' : 'BELUM LUNAS'}
                    </span>
                </div>
            </div>

            <div style="text-align:center; margin-bottom:18px;">
                <h3 style="margin:0; text-decoration:underline; font-size:16px; letter-spacing:1px;">KWITANSI PEMBAYARAN</h3>
                <p style="margin:4px 0 0; font-size:12px;">No. Bukti: <strong>${receiptNo}</strong></p>
            </div>

            <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:18px;">
                <tr>
                    <td style="width:185px; padding:7px 0; vertical-align:top;">Sudah Terima Dari</td>
                    <td style="width:15px; padding:7px 0; vertical-align:top;">:</td>
                    <td style="padding:7px 0;"><strong>${company.name}</strong></td>
                </tr>
                <tr>
                    <td style="padding:7px 0; vertical-align:top;">Uang Sejumlah</td>
                    <td style="padding:7px 0; vertical-align:top;">:</td>
                    <td style="padding:7px 8px; background:#f1f5f9; font-style:italic; font-weight:bold; border-left:3px solid #334155;">
                        # ${terbilang(amount)} Rupiah #
                    </td>
                </tr>
                <tr>
                    <td style="padding:7px 0; vertical-align:top;">Untuk Pembayaran</td>
                    <td style="padding:7px 0; vertical-align:top;">:</td>
                    <td style="padding:7px 0;">
                        Tagihan Invoice <strong>${invoice.invoiceNumber || invoice.id}</strong> (${invoice.term || 'Termin Pekerjaan'})<br>
                        Project: <strong>${project.name}</strong> (PO: ${project.poNumber || '-'})<br>
                        Penerima / Mitra: <strong>${subcont.name}</strong>
                    </td>
                </tr>
                <tr>
                    <td style="padding:7px 0; vertical-align:top;">Rekening Tujuan</td>
                    <td style="padding:7px 0; vertical-align:top;">:</td>
                    <td style="padding:7px 0;">${subcont.bankName || '-'} - No. Rek: <strong>${subcont.bankAccount || '-'}</strong></td>
                </tr>
            </table>

            <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:24px;">
                <div style="border:2px solid #1e293b; background:#f8fafc; padding:12px 20px; font-size:16px; font-weight:bold;">
                    Jumlah: ${formatRupiah(amount)}
                </div>

                <div style="text-align:center; font-size:12px; width:240px;">
                    Pekanbaru, ${payDate}<br>
                    Dibayarkan / Disahkan Oleh,
                    <div style="height:60px;"></div>
                    <u><strong>${company.financeName}</strong></u><br>
                    ${company.financeTitle}
                </div>
            </div>
        </div>
    `;

    window.print();
}
