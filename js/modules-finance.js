window.ACM_ModulesFinance = {
                // --- ACTIONS: WASPANG HARIAN PER SUBCONT (DENGAN VALIDASI BATAS TARGET & LAMPIRAN) ---
                getSelectedWaspangBoqLine() {
                    if (!this.waspangForm.subcontBoqLineId) return null;
                    return this.subcontBoqLines.find(x => x.id === this.waspangForm.subcontBoqLineId) || null;
                },

                submitWaspangDaily() {
                    const sline = this.getSelectedWaspangBoqLine();
                    const prj = this.getProjectByCode(this.waspangForm.kodeProject);
                    if (!sline || !prj) return;

                    const addVol = Number(this.waspangForm.volume) || 0;
                    const maxRemaining = Math.max(0, (Number(sline.volAwal) || 0) - (Number(sline.volAkhir) || 0));

                    if (addVol <= 0) {
                        this.showToast('Volume harian harus lebih besar dari 0.');
                        return;
                    }
                    if (addVol > maxRemaining) {
                        this.showToast('Validasi Ditolak: Volume (' + addVol + ') melebihi sisa target SPK subcont (' + maxRemaining + ').');
                        return;
                    }

                    sline.volAkhir = (Number(sline.volAkhir) || 0) + addVol;

                    const mainBoq = this.projectBoqLines.find(b => b.kodeProject === this.waspangForm.kodeProject && b.designator === sline.designator);
                    if (mainBoq) {
                        const totalSubVol = this.subcontBoqLines
                            .filter(s => s.kodeProject === this.waspangForm.kodeProject && s.designator === sline.designator)
                            .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
                        mainBoq.volAkhir = totalSubVol;
                    }

                    const subName = this.getSubcontName(this.waspangForm.subcontId);
                    this.waspangLogs.unshift({
                        id: 'WSP-' + Date.now(),
                        tanggal: this.waspangForm.tanggal,
                        kodeProject: this.waspangForm.kodeProject,
                        projectName: prj.projectName,
                        subcontId: this.waspangForm.subcontId,
                        subcontName: subName,
                        designator: sline.designator,
                        namaPekerjaan: sline.namaPekerjaan,
                        volume: addVol,
                        waspangName: this.currentUser + ' (Waspang)',
                        attachmentUrl: this.waspangForm.attachmentUrl || '',
                        attachmentName: this.waspangForm.attachmentName || ''
                    });

                    this.waspangForm.volume = '';
                    this.waspangForm.attachmentUrl = '';
                    this.waspangForm.attachmentName = '';
                    this.saveLocalState();
                    this.showToast('Progress Waspang untuk ' + subName + ' tercatat (+' + addVol + ')!');
                    this.$nextTick(() => lucide.createIcons());
                },

                // --- ACTIONS: TAGIHAN SUBCONT & VERIFIKASI ACCOUNTING ---
                openSubcontInvoiceModal() {
                    this.modalTitle = 'Input Tagihan / Invoice Subcont ke Accounting';
                    this.formSubcontInv = { kodeProject: '', subcontId: '', noInvoice: '', termin: '', nominal: 0, attachmentUrl: '', attachmentName: '' };
                    this.activeModal = 'subcont-inv';
                },

                saveSubcontInvoice() {
                    const prj = this.getProjectByCode(this.formSubcontInv.kodeProject);
                    const subName = this.getSubcontName(this.formSubcontInv.subcontId);
                    this.subcontInvoices.unshift({
                        id: 'SINV-' + Date.now(),
                        noInvoice: this.formSubcontInv.noInvoice,
                        tanggal: new Date().toISOString().split('T')[0],
                        kodeProject: this.formSubcontInv.kodeProject,
                        projectName: prj ? prj.projectName : this.formSubcontInv.kodeProject,
                        subcontId: this.formSubcontInv.subcontId,
                        subcontName: subName,
                        termin: this.formSubcontInv.termin,
                        nominal: Number(this.formSubcontInv.nominal) || 0,
                        status: 'Pending',
                        tanggalBayar: '',
                        catatanBayar: '',
                        attachmentUrl: this.formSubcontInv.attachmentUrl || '',
                        attachmentName: this.formSubcontInv.attachmentName || ''
                    });

                    this.notifications.unshift({
                        id: 'NTF-' + Date.now(),
                        type: 'SUBCONT_INV',
                        title: 'Tagihan Baru dari ' + subName + ' (' + this.formSubcontInv.kodeProject + ')',
                        nominal: Number(this.formSubcontInv.nominal) || 0,
                        detail: this.formSubcontInv.noInvoice + ' • ' + this.formSubcontInv.termin,
                        timestamp: 'Baru saja',
                        isRead: false
                    });

                    this.saveLocalState();
                    this.activeModal = '';
                    this.showToast('Tagihan Subcont diajukan & notifikasi otomatis dikirim ke Accounting!');
                    this.$nextTick(() => lucide.createIcons());
                },

                openPaySubcontConfirmModal(inv) {
                    this.modalTitle = 'Konfirmasi Pencairan Pembayaran Subcont';
                    this.paySubcontDraft = {
                        id: inv.id,
                        noInvoice: inv.noInvoice,
                        subcontName: inv.subcontName,
                        projectName: inv.projectName,
                        termin: inv.termin,
                        nominal: inv.nominal,
                        tanggalBayar: inv.tanggalBayar || new Date().toISOString().split('T')[0],
                        catatanBayar: inv.catatanBayar || ''
                    };
                    this.activeModal = 'pay-subcont-confirm';
                },

                ensureKwitansiMetadata(inv) {
                    const year = (inv.tanggalBayar || new Date().toISOString().split('T')[0]).slice(0, 4);
                    if (!inv.noKwitansi) {
                        const maxSeq = this.subcontInvoices.reduce((max, item) => {
                            if (!item.noKwitansi) return max;
                            const parts = item.noKwitansi.split('/');
                            const num = parseInt(parts[parts.length - 1], 10);
                            return (!isNaN(num) && num > max) ? num : max;
                        }, 0);
                        inv.noKwitansi = 'KWT/ACM/' + year + '/' + String(maxSeq + 1).padStart(3, '0');
                    }
                    if (!inv.paidBy) {
                        inv.paidBy = this.currentUser || 'Finance & Accounting';
                    }
                },

                confirmPaySubcontInvoice() {
                    const inv = this.subcontInvoices.find(x => x.id === this.paySubcontDraft.id);
                    if (!inv) return;
                    inv.tanggalBayar = this.paySubcontDraft.tanggalBayar || new Date().toISOString().split('T')[0];
                    inv.catatanBayar = this.paySubcontDraft.catatanBayar || '';
                    inv.paidBy = this.currentUser || inv.paidBy || 'Finance & Accounting';
                    this.processSubcontInvoice(inv, 'Paid', inv.tanggalBayar, true);
                    this.activeModal = '';
                },

                processSubcontInvoice(inv, newStatus, customPayDate, autoDownloadPdf = false) {
                    inv.status = newStatus;
                    if (newStatus === 'Paid') {
                        inv.tanggalBayar = customPayDate || inv.tanggalBayar || new Date().toISOString().split('T')[0];
                        this.ensureKwitansiMetadata(inv);
                        this.notifications.unshift({
                            id: 'NTF-' + Date.now(),
                            type: 'SUBCONT_PAID',
                            title: 'Pencairan Subcont Lunas & Kwitansi PDF Terbit: ' + inv.subcontName + ' (' + inv.kodeProject + ')',
                            nominal: Number(inv.nominal) || 0,
                            detail: inv.noKwitansi + ' • ' + inv.noInvoice + ' • ' + inv.termin + ' • Cair Tgl: ' + inv.tanggalBayar,
                            timestamp: 'Baru saja',
                            isRead: false
                        });
                        this.saveLocalState();
                        if (autoDownloadPdf) {
                            this.downloadKwitansiPdf(inv, true);
                        }
                    } else {
                        this.saveLocalState();
                    }
                    this.showToast(newStatus === 'Paid'
                        ? ('Tagihan ' + inv.noInvoice + ' LUNAS! Kwitansi PDF (' + inv.noKwitansi + ') otomatis dibuat & tersedia di Divisi Project.')
                        : ('Status tagihan ' + inv.noInvoice + ' diperbarui menjadi ' + newStatus));
                    this.$nextTick(() => lucide.createIcons());
                },

                downloadKwitansiPdf(inv, isAuto = false) {
                    if (!inv) return;
                    this.ensureKwitansiMetadata(inv);
                    this.saveLocalState();

                    if (window.jspdf && window.jspdf.jsPDF) {
                        const { jsPDF } = window.jspdf;
                        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
                        const w = doc.internal.pageSize.getWidth(); // 210mm
                        const h = doc.internal.pageSize.getHeight(); // 148mm

                        // Outer double border
                        doc.setDrawColor(15, 23, 42);
                        doc.setLineWidth(0.7);
                        doc.rect(7, 7, w - 14, h - 14);
                        doc.setLineWidth(0.25);
                        doc.rect(8.5, 8.5, w - 17, h - 17);

                        // Header Left: Company
                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(12);
                        doc.setTextColor(15, 23, 42);
                        doc.text('PT ACERO CETHA METALINDO', 13, 16.5);

                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(7.5);
                        doc.setTextColor(71, 85, 105);
                        doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', 13, 20.5);
                        doc.text('Divisi Finance & Accounting • Sumatera Region', 13, 24);

                        // Header Right: Kwitansi Badge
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

                        // Divider line
                        doc.setDrawColor(15, 23, 42);
                        doc.setLineWidth(0.5);
                        doc.line(13, 27.5, w - 13, 27.5);

                        // Body Details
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

                        // Terbilang shaded box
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

                        drawRow('Untuk Pembayaran', (inv.termin || '-') + ' — Project ' + (inv.kodeProject || '-') + ' (' + (inv.projectName || '-') + ')', false);
                        drawRow('Ref. Invoice Subcont', (inv.noInvoice || '-') + '  |  Tgl Pengajuan: ' + (inv.tanggal || '-'), false);
                        drawRow('Tanggal Pencairan / Lunas', inv.tanggalBayar || '-', true);
                        drawRow('Referensi Transfer / Catatan', inv.catatanBayar || 'Transfer Bank Lunas', false);

                        // Footer Section: Amount Box (Left) & Signature + PAID Stamp (Right)
                        const footerY = Math.max(y + 3, 98);
                        doc.setDrawColor(203, 213, 225);
                        doc.setLineWidth(0.3);
                        doc.line(13, footerY - 2, w - 13, footerY - 2);

                        // Nominal Box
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

                        // Stamp PAID
                        doc.setDrawColor(4, 120, 87);
                        doc.setLineWidth(0.6);
                        doc.roundedRect(13, footerY + 25, 42, 7.5, 1, 1, 'D');
                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(8);
                        doc.setTextColor(4, 120, 87);
                        doc.text('STATUS: LUNAS / PAID', 34, footerY + 29.8, { align: 'center' });

                        // Signature Right
                        const sigCenterX = w - 45;
                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(8);
                        doc.setTextColor(15, 23, 42);
                        doc.text('Diterbitkan tanggal: ' + (inv.tanggalBayar || '-'), sigCenterX, footerY + 5, { align: 'center' });
                        doc.setFont('helvetica', 'bold');
                        doc.text('PT ACERO CETHA METALINDO', sigCenterX, footerY + 9.5, { align: 'center' });

                        // Digital Verified Stamp inside signature area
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

                        const safeFileName = 'Kwitansi_' + (inv.noKwitansi || inv.noInvoice || 'Subcont').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf';
                        doc.save(safeFileName);
                        if (!isAuto) {
                            this.showToast('Kwitansi PDF "' + safeFileName + '" berhasil diunduh.');
                        }
                    } else {
                        // Fallback ke window.print() bila CDN jsPDF tidak tersedia (offline)
                        this.kwitansiPrintData = { ...inv };
                        this.printMode = 'kwitansi';
                        this.$nextTick(() => {
                            setTimeout(() => {
                                window.print();
                                setTimeout(() => { this.printMode = ''; }, 500);
                            }, 150);
                        });
                    }
                },

                // --- ACTIONS: INVOICE KLIEN & REKAP CB (ACCOUNTING) ---
                getUniqueProjectRegions() {
                    const regions = this.masterProject
                        .map(p => (p.region || '').trim())
                        .filter(Boolean);
                    return [...new Set(regions)];
                },

                getProjectsByRegion(area) {
                    if (!area) return [];
                    return this.masterProject.filter(p => (p.region || '').trim() === area.trim());
                },

                onClientInvAreaChange() {
                    const projects = this.getProjectsByRegion(this.formClientInv.area);
                    if (projects.length > 0) {
                        this.formClientInv.lokasiPekerjaan = projects[0].projectName;
                        this.formClientInv.noPO = projects[0].noPO || '';
                    } else {
                        this.formClientInv.lokasiPekerjaan = '';
                        this.formClientInv.noPO = '';
                    }
                },

                onClientInvLokasiChange() {
                    const matched = this.masterProject.find(
                        p => (p.region || '').trim() === (this.formClientInv.area || '').trim() &&
                             p.projectName === this.formClientInv.lokasiPekerjaan
                    ) || this.masterProject.find(p => p.projectName === this.formClientInv.lokasiPekerjaan);
                    this.formClientInv.noPO = matched ? (matched.noPO || '') : '';
                },

                calcClientInvoiceTaxes(rawDpp) {
                    const dpp = Number(rawDpp) || 0;
                    if (dpp < 0) {
                        return { pph175: 0, ppn11: 0, nettTerima: dpp };
                    }
                    const pph175 = Math.round(dpp * 0.0175);
                    const ppn11 = Math.round(dpp * 0.11);
                    const nettTerima = dpp - pph175 + ppn11;
                    return { pph175, ppn11, nettTerima };
                },

                calcNettClientInvoice(dpp) {
                    return this.calcClientInvoiceTaxes(dpp).nettTerima;
                },

                openClientInvoiceModal() {
                    this.modalTitle = 'Input Invoice Klien & Rekap Cash Bank';
                    const regions = this.getUniqueProjectRegions();
                    const defaultArea = regions.length > 0 ? regions[0] : '';
                    const areaProjects = this.getProjectsByRegion(defaultArea);
                    const defaultLokasi = areaProjects.length > 0 ? areaProjects[0].projectName : '';
                    const defaultNoPO = areaProjects.length > 0 ? (areaProjects[0].noPO || '') : '';

                    this.formClientInv = {
                        area: defaultArea,
                        noPO: defaultNoPO,
                        lokasiPekerjaan: defaultLokasi,
                        termInv: 'Term I (40%)',
                        noInvoice: '',
                        tglInvoice: new Date().toISOString().split('T')[0],
                        noFakturPajak: '',
                        nilaiDpp: 0,
                        statusPembayaran: 'OUTSTANDING',
                        tglCb: ''
                    };
                    this.activeModal = 'client-inv';
                },

                saveClientInvoice() {
                    const dpp = Number(this.formClientInv.nilaiDpp) || 0;
                    const { pph175, ppn11, nettTerima } = this.calcClientInvoiceTaxes(dpp);

                    this.clientInvoices.unshift({
                        id: 'CINV-' + Date.now(),
                        ...this.formClientInv,
                        nilaiDpp: dpp,
                        pph175,
                        ppn11,
                        nettTerima
                    });
                    this.saveLocalState();
                    this.activeModal = '';
                    this.showToast('Invoice Klien & Rekap Cash Bank berhasil disimpan.');
                },

                markClientInvoicePaid(inv) {
                    inv.statusPembayaran = 'LUNAS';
                    inv.tglCb = new Date().toISOString().split('T')[0];
                    this.notifications.unshift({
                        id: 'NTF-' + Date.now(),
                        type: 'CLIENT_PAID',
                        title: 'Pembayaran Klien Lunas: ' + (inv.noInvoice || inv.noPO),
                        nominal: Number(inv.nettTerima) || 0,
                        detail: inv.lokasiPekerjaan + ' • ' + inv.termInv + ' • Tgl CB: ' + inv.tglCb,
                        timestamp: 'Baru saja',
                        isRead: false
                    });
                    this.saveLocalState();
                    this.showToast('Invoice ' + (inv.noInvoice || inv.noPO) + ' ditandai LUNAS (Cash & Bank diterima).');
                },

                markAllNotificationsRead() {
                    this.notifications.forEach(n => n.isRead = true);
                    this.saveLocalState();
                    this.showToast('Semua notifikasi ditandai sudah dibaca.');
                },

                // --- EXPORT CSV / EXCEL FUNCTIONS ---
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
                    this.showToast('File laporan "' + filename + '" berhasil diunduh.');
                },

                exportProjectsCSV() {
                    const headers = ['Kode Project', 'No PO Klien', 'Klien', 'Region', 'Nama Project', 'Tim Subcont', 'BoQ Klien Awal', 'BoQ Klien Akhir', 'Total BoQ Subcont Awal', 'Progress Fisik (%)', 'Cair Klien', 'Bayar Subcont Cair'];
                    const rows = this.masterProject.map(p => [
                        p.kodeProject,
                        p.noPO || '-',
                        this.getClientName(p.clientId),
                        p.region,
                        p.projectName,
                        (p.subcontIds || []).map(id => this.getSubcontName(id)).join(' | '),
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
                    const headers = ['Kode Project', 'Nama Project', 'No Invoice Subcont', 'Tanggal Pengajuan', 'Tim Subcont', 'Termin / Progress', 'Nominal Pembayaran (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan', 'Catatan Transfer'];
                    const rows = invs.map(i => [
                        i.kodeProject,
                        i.projectName,
                        i.noInvoice,
                        i.tanggal,
                        i.subcontName,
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
                    const headers = ['No Invoice Subcont', 'Tanggal Pengajuan', 'Kode Project', 'Nama Project', 'Nama Tim Subcont', 'Termin / Progress', 'Nominal (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan'];
                    const rows = invs.map(i => [
                        i.noInvoice,
                        i.tanggal,
                        i.kodeProject,
                        i.projectName,
                        i.subcontName,
                        i.termin,
                        i.nominal,
                        i.status === 'Paid' ? (i.tanggalBayar || '-') : 'Belum Cair',
                        i.status === 'Paid' ? 'Lunas Dicairkan' : i.status
                    ]);
                    this.downloadCSV('ACM_Invoice_Pembayaran_Subcont_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
                },

                exportBoqCSV() {
                    const headers = ['Tipe BoQ', 'Kode Project', 'Subcont', 'Designator', 'Nama Pekerjaan', 'Satuan', 'Vol Awal', 'Vol Akhir', 'Harga Satuan Material', 'Harga Satuan Jasa/Subcont', 'Total Nilai Awal'];
                    const clientRows = this.getProjectBoqLines(this.selectedBoqProject).map(l => [
                        'BoQ Klien',
                        l.kodeProject,
                        'Klien Utama',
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
                    const summary = this.getRekonSummary();
                    const headers = ['Kategori', 'Kode Project', 'Subcont', 'Kode / Designator', 'Uraian', 'Satuan', 'Vol Awal / Ambil', 'Vol Tambah / Terpasang', 'Vol Kurang / Return', 'Vol Rekon / Selisih', 'Harga Satuan', 'Total Nilai (Rp)'];
                    const jasaRows = this.getRekonJasaRows().map(r => [
                        'Rekon Jasa',
                        r.kodeProject,
                        this.getSubcontName(r.subcontId),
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
                        ['RINGKASAN', this.selectedRekonProject, this.selectedRekonSubcont === 'ALL' ? 'Semua Subcont' : this.getSubcontName(this.selectedRekonSubcont), '-', 'Total Hak Jasa Hasil Rekon', '-', '-', '-', '-', '-', '-', summary.totalJasaRekon],
                        ['RINGKASAN', this.selectedRekonProject, '-', '-', 'Potongan Selisih Material', '-', '-', '-', '-', '-', '-', -summary.potonganMaterial],
                        ['RINGKASAN', this.selectedRekonProject, '-', '-', 'Sudah Dicairkan Accounting (Paid)', '-', '-', '-', '-', '-', '-', -summary.totalSudahDicairkan],
                        ['RINGKASAN', this.selectedRekonProject, '-', '-', 'Tagihan Masih Proses (Pending)', '-', '-', '-', '-', '-', '-', -summary.totalMasihProses],
                        ['RINGKASAN', this.selectedRekonProject, '-', '-', 'TOTAL SISA HAK TAGIHAN SUBCONT', '-', '-', '-', '-', '-', '-', summary.sisaTagihanSubcont]
                    ];
                    this.downloadCSV('Hasil_Rekon_Subcont_' + this.selectedRekonProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...jasaRows, ...matRows, ...summaryRows]);
                },

                exportClientInvoicesCSV() {
                    const headers = ['No', 'Area', 'No PO', 'Lokasi Pekerjaan', 'Term Inv', 'No Invoice', 'Tgl Invoice', 'No Faktur Pajak', 'Nilai DPP', 'PPh 1.75%', 'PPN 11%', 'Nett Terima CB', 'Tgl CB', 'Status Pembayaran'];
                    const rows = this.clientInvoices.map((inv, i) => [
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

                showToast(msg) {
                    this.toast.message = msg;
                    this.toast.show = true;
                    setTimeout(() => { this.toast.show = false; }, 3500);
                }
            };
