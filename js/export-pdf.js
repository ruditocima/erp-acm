window.ACM_ExportPdf = {
    async ensureJsPdfLoaded() {
        if (window.jspdf && window.jspdf.jsPDF) return true;
        return await new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            script.async = true;
            script.onload = () => resolve(Boolean(window.jspdf && window.jspdf.jsPDF));
            script.onerror = () => resolve(false);
            document.head.appendChild(script);
        });
    },

    async downloadKwitansiPdf(inv, isAuto = false, shouldSave = true) {
        if (!inv) return;
        const hadNoKwitansi = Boolean(inv.noKwitansi);
        if (typeof this.ensureKwitansiMetadataAsync === 'function') {
            await this.ensureKwitansiMetadataAsync(inv);
        } else {
            this.ensureKwitansiMetadata(inv);
        }

        if ((shouldSave || !hadNoKwitansi) && supabaseClient && this.canPerm('accounting_main', 'U')) {
            this.upsertRows('subcont_invoices', [this.mapSubcontInvToDb(inv)], 'id').catch(() => {});
        }

        const rawKwitansiNo = (inv.noKwitansi || inv.noInvoice || 'Subcont').trim();
        const safeBaseName = rawKwitansiNo.replace(/[\\/?%*:|"<>]/g, '-');

        const loaded = await this.ensureJsPdfLoaded();
        if (loaded && window.jspdf && window.jspdf.jsPDF) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
            const w = doc.internal.pageSize.getWidth();
            const h = doc.internal.pageSize.getHeight();

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.7);
            doc.rect(7, 7, w - 14, h - 14);
            doc.setLineWidth(0.25);
            doc.rect(8.5, 8.5, w - 17, h - 17);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(15, 23, 42);
            doc.text('PT ACERO CETHA METALINDO', 13, 16.5);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', 13, 20.5);
            doc.text('Divisi Finance & Accounting • Sumatera Region', 13, 24);

            doc.setDrawColor(4, 120, 87);
            doc.setFillColor(236, 253, 245);
            doc.setLineWidth(0.5);
            doc.roundedRect(w - 69, 11.5, 56, 8.5, 1.5, 1.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(4, 120, 87);
            doc.text('KWITANSI PEMBAYARAN', w - 41, 17, { align: 'center' });

            doc.setFont('courier', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            doc.text('No: ' + inv.noKwitansi, w - 13, 24.5, { align: 'right' });

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.5);
            doc.line(13, 27.5, w - 13, 27.5);

            const labelX = 13;
            const colonX = 63;
            const valX = 66;
            const maxValW = w - valX - 13;
            let y = 34.5;

            const drawRow = (label, value, isBold = false) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8.5);
                doc.setTextColor(71, 85, 105);
                doc.text(label, labelX, y);
                doc.text(':', colonX, y);

                doc.setFont('helvetica', isBold ? 'bold' : 'normal');
                doc.setTextColor(15, 23, 42);
                const wrapped = doc.splitTextToSize(String(value || '-'), maxValW);
                doc.text(wrapped, valX, y);
                y += Math.max(6.2, wrapped.length * 4.5 + 1.8);
            };

            drawRow('Sudah Dibayarkan Kepada', inv.subcontName, true);

            const terbilangStr = this.terbilangRupiah(inv.nominal);
            const terbilangLines = doc.splitTextToSize(terbilangStr.charAt(0).toUpperCase() + terbilangStr.slice(1), maxValW - 4);
            const boxH = Math.max(7.5, terbilangLines.length * 4.5 + 3);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Uang Sejumlah (Terbilang)', labelX, y);
            doc.text(':', colonX, y);
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.25);
            doc.rect(valX, y - 4, maxValW, boxH, 'FD');
            doc.setFont('helvetica', 'bolditalic');
            doc.setTextColor(15, 23, 42);
            doc.text(terbilangLines, valX + 2, y);
            y += boxH + 2.5;

            const segTxt = (inv.segmen || '').trim() ? (' [' + inv.segmen.trim() + ']') : '';
            drawRow('Untuk Pembayaran', (inv.termin || '-') + ' — Project ' + (inv.kodeProject || '-') + segTxt + ' (' + (inv.projectName || '-') + ')', false);
            drawRow('Ref. Invoice Subcont', (inv.noInvoice || '-') + '  |  Tgl Pengajuan: ' + (inv.tanggal || '-'), false);
            drawRow('Tanggal Pencairan / Lunas', inv.tanggalBayar || '-', true);
            drawRow('Referensi Transfer / Catatan', inv.catatanBayar || 'Transfer Bank Lunas', false);

            const footerY = Math.max(y + 3, 98);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.3);
            doc.line(13, footerY - 2, w - 13, footerY - 2);

            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.6);
            doc.rect(13, footerY + 3, 82, 19, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('JUMLAH PEMBAYARAN BERSIH', 17, footerY + 8.5);
            doc.setFont('courier', 'bold');
            doc.setFontSize(13);
            doc.setTextColor(4, 120, 87);
            doc.text(this.formatRupiah(inv.nominal), 17, footerY + 16.5);

            doc.setDrawColor(4, 120, 87);
            doc.setLineWidth(0.6);
            doc.roundedRect(13, footerY + 25, 42, 7.5, 1, 1, 'D');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(4, 120, 87);
            doc.text('STATUS: LUNAS / PAID', 34, footerY + 29.8, { align: 'center' });

            const sigCenterX = w - 45;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text('Diterbitkan tanggal: ' + (inv.tanggalBayar || '-'), sigCenterX, footerY + 5, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text('PT ACERO CETHA METALINDO', sigCenterX, footerY + 9.5, { align: 'center' });

            doc.setDrawColor(16, 185, 129);
            doc.setTextColor(4, 120, 87);
            doc.setFontSize(7);
            doc.rect(sigCenterX - 18, footerY + 13, 36, 6.5, 'D');
            doc.text('VERIFIED BY ACCOUNTING', sigCenterX, footerY + 17.2, { align: 'center' });

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            doc.text(inv.paidBy || 'Finance & Accounting', sigCenterX, footerY + 26.5, { align: 'center' });
            doc.line(sigCenterX - 24, footerY + 27.5, sigCenterX + 24, footerY + 27.5);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Divisi Finance & Accounting', sigCenterX, footerY + 31.2, { align: 'center' });

            const safeFileName = safeBaseName + '.pdf';
            doc.save(safeFileName);
            if (!isAuto) {
                this.showToast('Kwitansi PDF "' + safeFileName + '" berhasil diunduh.');
            }
        } else {
            document.title = safeBaseName;
            this.kwitansiPrintData = { ...inv };
            this.printMode = 'kwitansi';
            this.$nextTick(() => {
                setTimeout(() => {
                    window.print();
                    setTimeout(() => {
                        this.printMode = '';
                        document.title = 'ACM-ERP | Integrated System';
                    }, 500);
                }, 150);
            });
        }
    },

    downloadCSV(filename, headers, rows) {
        const escapeCell = (val) => {
            const str = (val === null || val === undefined) ? '' : String(val);
            return '"' + str.replace(/"/g, '""') + '"';
        };
        const csvContent = '\uFEFF' + [
            headers.map(escapeCell).join(','),
            ...rows.map(r => r.map(escapeCell).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        this.showToast('File "' + filename + '" berhasil diunduh.');
    },

    downloadProjectTemplateCSV() {
        const headers = ['Masa', 'Kode Project', 'No PO', 'Klien', 'Region', 'Nama Project'];
        const sampleRows = [
            ['2026-03-01', 'PRJ-PLB-001', 'PO-2026-0001', 'YOFC', 'Palembang', 'FTTH Rollout Cluster Sukarami']
        ];
        this.downloadCSV('Template_Import_Master_Project_ACM.csv', headers, sampleRows);
    },

    exportProjectsCSV() {
        const headers = ['Masa', 'Kode Project', 'No PO Klien', 'Klien', 'Region', 'Nama Project', 'Tim Subcont', 'Titik / Segmen', 'BoQ Klien Awal', 'BoQ Klien Akhir', 'Total BoQ Subcont Awal', 'Progress Fisik (%)', 'Cair Klien', 'Bayar Subcont Cair'];
        const rows = (this.masterProject || []).map(p => [
            p.masa || '-',
            p.kodeProject,
            p.noPO || '-',
            this.getClientName(p.clientId),
            p.region,
            p.projectName,
            (p.subcontIds || []).map(id => this.getSubcontName(id)).join(' | '),
            this.getProjectSegments(p.kodeProject).join(' | ') || '-',
            this.getProjectBoqTotal(p.kodeProject, 'awal'),
            this.getProjectBoqTotal(p.kodeProject, 'akhir'),
            this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'awal'),
            this.getProjectPhysicalProgress(p.kodeProject),
            this.getProjectClientPaid(p.noPO),
            this.getProjectSubcontPaid(p.kodeProject)
        ]);
        this.downloadCSV('ACM_Data_Project_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportProjectSubcontPaymentsCSV() {
        const kodeProject = this.selectedProjectPayModal.kodeProject;
        const invs = this.getProjectPayModalInvoices();
        const headers = ['Kode Project', 'Nama Project', 'No Invoice Subcont', 'Tanggal Pengajuan', 'Tim Subcont', 'Titik / Segmen', 'Termin / Progress', 'Nominal Pembayaran (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan', 'Catatan Transfer'];
        const rows = invs.map(i => [
            i.kodeProject,
            i.projectName,
            i.noInvoice,
            i.tanggal,
            i.subcontName,
            i.segmen || '-',
            i.termin,
            i.nominal,
            i.status === 'Paid' ? (i.tanggalBayar || '-') : 'Belum Cair',
            i.status === 'Paid' ? 'Lunas Dicairkan' : i.status,
            i.catatanBayar || '-'
        ]);
        this.downloadCSV('Rincian_Bayar_Subcont_' + kodeProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportSubcontInvoicesCSV() {
        const invs = this.getFilteredSubcontInvoicesList();
        const headers = ['No Invoice Subcont', 'Tanggal Pengajuan', 'Kode Project', 'Nama Project', 'Nama Tim Subcont', 'Titik / Segmen', 'Termin / Progress', 'Nominal (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan'];
        const rows = invs.map(i => [
            i.noInvoice,
            i.tanggal,
            i.kodeProject,
            i.projectName,
            i.subcontName,
            i.segmen || '-',
            i.termin,
            i.nominal,
            i.status === 'Paid' ? (i.tanggalBayar || '-') : 'Belum Cair',
            i.status === 'Paid' ? 'Lunas Dicairkan' : i.status
        ]);
        this.downloadCSV('ACM_Invoice_Pembayaran_Subcont_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportBoqCSV() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const headers = ['Tipe BoQ', 'Kode Project', 'Subcont', 'Titik / Segmen', 'Designator', 'Nama Pekerjaan', 'Satuan', 'Vol Awal', 'Vol Akhir', 'Harga Satuan Material', 'Harga Satuan Jasa/Subcont', 'Total Nilai Awal'];
        const clientRows = this.getProjectBoqLines(this.selectedBoqProject).map(l => [
            'BoQ Klien',
            l.kodeProject,
            'Klien Utama',
            '-',
            l.designator,
            l.namaPekerjaan,
            l.satuan || '',
            l.volAwal,
            l.volAkhir,
            l.isClientMaterial ? 0 : l.hargaMaterial,
            l.hargaJasa,
            this.calcBoqLineClientTotal(l, 'awal')
        ]);
        const subRows = this.getFilteredSubcontBoqLines().map(s => [
            'SPK Subcont',
            s.kodeProject,
            this.getSubcontName(s.subcontId),
            s.segmen || '-',
            s.designator,
            s.namaPekerjaan,
            s.satuan || '',
            s.volAwal,
            s.volAkhir,
            0,
            s.hargaSubcont,
            (Number(s.volAwal) || 0) * (Number(s.hargaSubcont) || 0)
        ]);
        this.downloadCSV('BoQ_' + this.selectedBoqProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...clientRows, ...subRows]);
    },

    exportRekonSubcontCSV() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const summary = this.getRekonSummary();
        const headers = ['Kategori', 'Kode Project', 'Subcont', 'Titik / Segmen', 'Kode / Designator', 'Uraian', 'Satuan', 'Vol Awal / Ambil', 'Vol Tambah / Terpasang', 'Vol Kurang / Return', 'Vol Rekon / Selisih', 'Harga Satuan', 'Total Nilai (Rp)'];
        const jasaRows = this.getRekonJasaRows().map(r => [
            'Rekon Jasa',
            r.kodeProject,
            this.getSubcontName(r.subcontId),
            r.segmen || '-',
            r.designator,
            r.namaPekerjaan,
            r.satuan,
            r.volAwal,
            r.volTambah,
            r.volKurang,
            r.volRekon,
            r.hargaSubcont,
            r.nilaiRekon
        ]);
        const matRows = this.getFilteredRekonMaterials().map(m => [
            'Potongan Material',
            m.kodeProject,
            this.getSubcontName(m.subcontId),
            m.segmen || '-',
            m.kodeBarang,
            m.namaBarang,
            m.satuan,
            m.qtyAmbil,
            m.qtyTerpasang,
            m.qtyReturn,
            this.calcMaterialSelisih(m),
            m.hargaSatuan,
            -this.calcMaterialPotongan(m)
        ]);
        const summaryRows = [
            ['RINGKASAN', this.selectedRekonProject, this.selectedRekonSubcont === 'ALL' ? 'Semua Subcont' : this.getSubcontName(this.selectedRekonSubcont), this.selectedRekonSegmen === 'ALL' ? 'Semua Segmen' : this.selectedRekonSegmen, '-', 'Total Hak Jasa Hasil Rekon', '-', '-', '-', '-', '-', '-', summary.totalJasaRekon],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Potongan Selisih Material', '-', '-', '-', '-', '-', '-', -summary.potonganMaterial],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Sudah Dicairkan Accounting (Paid)', '-', '-', '-', '-', '-', '-', -summary.totalSudahDicairkan],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Tagihan Masih Proses (Pending)', '-', '-', '-', '-', '-', '-', -summary.totalMasihProses],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'TOTAL SISA HAK TAGIHAN SUBCONT', '-', '-', '-', '-', '-', '-', summary.sisaTagihanSubcont]
        ];
        this.downloadCSV('Hasil_Rekon_Subcont_' + this.selectedRekonProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...jasaRows, ...matRows, ...summaryRows]);
    },

    exportClientInvoicesCSV() {
        const headers = ['No', 'Area', 'No PO', 'Lokasi Pekerjaan', 'Term Inv', 'No Invoice', 'Tgl Invoice', 'No Faktur Pajak', 'Nilai DPP', 'PPh 1.75%', 'PPN 11%', 'Nett Terima CB', 'Tgl CB', 'Status Pembayaran'];
        const rows = (this.clientInvoices || []).map((inv, i) => [
            i + 1,
            inv.area,
            inv.noPO,
            inv.lokasiPekerjaan,
            inv.termInv,
            inv.noInvoice || '-',
            inv.tglInvoice || '-',
            inv.noFakturPajak || '-',
            inv.nilaiDpp,
            inv.pph175,
            inv.ppn11,
            inv.nettTerima,
            inv.tglCb || '-',
            inv.statusPembayaran
        ]);
        this.downloadCSV('ACM_Rekap_Invoice_Klien_CB_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseStockCSV() {
        const scopeName = this.warehouseGudangFilter !== 'ALL'
            ? this.getWarehouseName(this.warehouseGudangFilter)
            : (this.warehouseRegionFilter !== 'ALL' ? ('Regional ' + this.warehouseRegionFilter) : 'Semua Gudang');
        const headers = ['Lingkup Gudang', 'Kode Barang', 'Nama Barang', 'Kategori', 'Kepemilikan', 'Satuan', 'Total Masuk', 'Transfer Masuk', 'Keluar Subcont', 'Transfer Keluar', 'Total Return', 'Stok Tersedia'];
        const rows = this.getFilteredWarehouseBarangWithStats().map(b => [
            scopeName,
            b.kodeBarang,
            b.namaBarang,
            b.kategori,
            b.isClientSupplied ? 'Material Klien (Free-Issue)' : 'Material ACM',
            b.sat,
            b.stats.masuk,
            b.stats.transferIn || 0,
            b.stats.keluar,
            b.stats.transferOut || 0,
            b.stats.returnQty,
            b.stats.stokTersedia
        ]);
        this.downloadCSV('ACM_Warehouse_Stok_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseMutasiCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan (Transfer)', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getFilteredWarehouseTransactions().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.qty,
            tx.satuan,
            tx.kodeProject || '-',
            tx.subcontId ? this.getSubcontName(tx.subcontId) : '-',
            tx.keterangan || '-',
            tx.createdBy || '-'
        ]);
        this.downloadCSV('ACM_Warehouse_Mutasi_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseRekapTxCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getWhRekapTxFilteredList().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.qty,
            tx.satuan,
            tx.kodeProject || '-',
            tx.subcontId ? this.getSubcontName(tx.subcontId) : '-',
            tx.keterangan || '-',
            tx.createdBy || '-'
        ]);
        this.downloadCSV('ACM_Warehouse_Rekap_Transaksi_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseRekapPrjCSV() {
        const headers = ['Kode Proyek', 'Nama Proyek', 'Area Proyek', 'Tim Subcont', 'Gudang Asal', 'Kode Barang', 'Nama Barang', 'Satuan', 'Qty Ambil (BAST)', 'Qty Return Gudang', 'Qty Terpasang (Rekon)', 'Sisa Belum Rekon', 'Potongan Klaim (Rp)'];
        const rows = this.getWhRekapPrjDetailRows().map(r => [
            r.kodeProject,
            r.projectName,
            r.projectRegion,
            r.subcontName,
            r.gudangLabel,
            r.kodeBarang,
            r.namaBarang,
            r.satuan,
            r.qtyAmbil,
            r.qtyReturn,
            r.qtyTerpasangRekon,
            r.sisaBelumRekon,
            r.potonganKlaim
        ]);
        this.downloadCSV('ACM_Warehouse_Rekap_Per_Proyek_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    showToast(msg) {
        this.toast.message = msg;
        this.toast.show = true;
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { this.toast.show = false; }, 3500);
    }
};