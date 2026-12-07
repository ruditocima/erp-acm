window.ACM_Helpers = {
                // --- HELPER FORMATTING & TERBILANG ---
                formatRupiah(val) {
                    const num = Number(val) || 0;
                    const sign = num < 0 ? '-' : '';
                    return sign + 'Rp ' + Math.abs(num).toLocaleString('id-ID');
                },

                terbilangRupiah(angka) {
                    const num = Math.floor(Math.abs(Number(angka) || 0));
                    if (num === 0) return 'nol rupiah';
                    const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
                    const konversi = (n) => {
                        if (n < 12) return satuan[n];
                        if (n < 20) return konversi(n - 10) + ' belas';
                        if (n < 100) return konversi(Math.floor(n / 10)) + ' puluh ' + konversi(n % 10);
                        if (n < 200) return 'seratus ' + konversi(n - 100);
                        if (n < 1000) return konversi(Math.floor(n / 100)) + ' ratus ' + konversi(n % 100);
                        if (n < 2000) return 'seribu ' + konversi(n - 1000);
                        if (n < 1000000) return konversi(Math.floor(n / 1000)) + ' ribu ' + konversi(n % 1000);
                        if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + ' juta ' + konversi(n % 1000000);
                        if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + ' miliar ' + konversi(n % 1000000000);
                        return konversi(Math.floor(n / 1000000000000)) + ' triliun ' + konversi(n % 1000000000000);
                    };
                    return konversi(num).replace(/\s+/g, ' ').trim() + ' rupiah';
                },

                getClientName(clientId) {
                    const c = this.clients.find(x => x.id === clientId);
                    return c ? c.name : clientId;
                },

                getSubcontName(subcontId) {
                    const s = this.subconts.find(x => x.id === subcontId);
                    return s ? s.name : subcontId;
                },

                getProjectByCode(kodeProject) {
                    return this.masterProject.find(p => p.kodeProject === kodeProject);
                },

                // --- HELPER MULTI-VERSI KHS ---
                getFilteredKhsVersions() {
                    return this.khsVersions.filter(v => v.clientId === this.selectedKhsClient);
                },

                onClientFilterChange() {
                    const list = this.getFilteredKhsVersions();
                    const def = list.find(v => v.isDefault) || list[0];
                    this.selectedKhsVersionId = def ? def.id : '';
                },

                getActiveKhsVersionName() {
                    const v = this.khsVersions.find(x => x.id === this.selectedKhsVersionId);
                    return v ? v.versionName : 'Semua Versi KHS';
                },

                getKhsVersionNameById(vid) {
                    const v = this.khsVersions.find(x => x.id === vid);
                    return v ? v.versionName : 'KHS Standar';
                },

                getFilteredKhsItems() {
                    return this.khsItems.filter(i => {
                        if (i.clientId !== this.selectedKhsClient) return false;
                        if (this.selectedKhsVersionId && i.khsVersionId) {
                            return i.khsVersionId === this.selectedKhsVersionId;
                        }
                        return true;
                    });
                },

                getAvailableKhsItemsForBoqProject() {
                    const prj = this.getProjectByCode(this.selectedBoqProject);
                    if (!prj) return this.khsItems;
                    return this.khsItems.filter(k => {
                        if (k.clientId !== prj.clientId) return false;
                        if (prj.khsVersionId && k.khsVersionId) return k.khsVersionId === prj.khsVersionId;
                        return true;
                    });
                },

                getFilteredSubcontRates() {
                    return this.subcontRates.filter(r => r.subcontId === this.selectedSubcontId);
                },

                // --- PERHITUNGAN BOQ KLIEN VS MULTI-SUBCONT ---
                getProjectBoqLines(kodeProject) {
                    return this.projectBoqLines.filter(l => l.kodeProject === kodeProject);
                },

                calcBoqLineClientTotal(line, mode) {
                    const vol = mode === 'awal' ? (Number(line.volAwal) || 0) : (Number(line.volAkhir) || 0);
                    const mat = line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0);
                    const jasa = Number(line.hargaJasa) || 0;
                    return vol * (mat + jasa);
                },

                getProjectBoqTotal(kodeProject, mode) {
                    return this.getProjectBoqLines(kodeProject).reduce((sum, l) => sum + this.calcBoqLineClientTotal(l, mode), 0);
                },

                getSubcontBoqLines(kodeProject, subcontId) {
                    return this.subcontBoqLines.filter(s => s.kodeProject === kodeProject && (!subcontId || s.subcontId === subcontId));
                },

                getFilteredSubcontBoqLines() {
                    const all = this.subcontBoqLines.filter(s => s.kodeProject === this.selectedBoqProject);
                    if (this.selectedBoqSubcontFilter === 'ALL') return all;
                    return all.filter(s => s.subcontId === this.selectedBoqSubcontFilter);
                },

                getSubcontProjectBoqTotal(kodeProject, subcontId, mode) {
                    return this.getSubcontBoqLines(kodeProject, subcontId).reduce((sum, s) => {
                        const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                        return sum + (vol * (Number(s.hargaSubcont) || 0));
                    }, 0);
                },

                getAllSubcontsProjectBoqTotal(kodeProject, mode) {
                    return this.subcontBoqLines
                        .filter(s => s.kodeProject === kodeProject)
                        .reduce((sum, s) => {
                            const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                            return sum + (vol * (Number(s.hargaSubcont) || 0));
                        }, 0);
                },

                getAllocatedSubcontVolumeForDesignator(kodeProject, designator) {
                    return this.subcontBoqLines
                        .filter(s => s.kodeProject === kodeProject && s.designator === designator)
                        .reduce((sum, s) => sum + (Number(s.volAwal) || 0), 0);
                },

                getProjectPhysicalProgress(kodeProject) {
                    const lines = this.getProjectBoqLines(kodeProject);
                    if (!lines.length) return 0;
                    const totalAwal = lines.reduce((s, l) => s + (Number(l.volAwal) || 0), 0);
                    const totalAkhir = lines.reduce((s, l) => s + (Number(l.volAkhir) || 0), 0);
                    if (totalAwal === 0) return 0;
                    return Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
                },

                getSubcontPhysicalProgress(kodeProject, subcontId) {
                    const lines = this.getSubcontBoqLines(kodeProject, subcontId);
                    if (!lines.length) return 0;
                    const totalAwal = lines.reduce((s, l) => s + (Number(l.volAwal) || 0), 0);
                    const totalAkhir = lines.reduce((s, l) => s + (Number(l.volAkhir) || 0), 0);
                    if (totalAwal === 0) return 0;
                    return Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
                },

                getProjectClientPaid(noPO) {
                    if (!noPO) return 0;
                    return this.clientInvoices
                        .filter(i => i.noPO === noPO && i.statusPembayaran === 'LUNAS')
                        .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
                },

                getProjectSubcontPaid(kodeProject) {
                    return this.subcontInvoices
                        .filter(i => i.kodeProject === kodeProject && i.status === 'Paid')
                        .reduce((s, i) => s + (Number(i.nominal) || 0), 0);
                },

                getProjectSubcontPaidCount(kodeProject) {
                    return this.subcontInvoices.filter(i => i.kodeProject === kodeProject && i.status === 'Paid').length;
                },

                // --- HELPER STATUS INVOICE (REF: DATA ACCOUNTING) & STATUS DOKUMEN ---
                getProjectStatusInv(prj) {
                    if (!prj || !prj.noPO) return 'Belum Ada Invoice';
                    const lunas = this.clientInvoices.filter(i => i.noPO === prj.noPO && i.statusPembayaran === 'LUNAS');
                    if (!lunas.length) return 'Belum Cair';
                    const last = lunas[lunas.length - 1];
                    return last.termInv + (last.tglCb ? ' \u2022 ' + last.tglCb : '');
                },

                getProjectDocMeta(kodeProject) {
                    return this.projectDocStatus.find(x => x.kodeProject === kodeProject) || {};
                },

                getProjectStatusDoc(kodeProject) {
                    const d = this.getProjectDocMeta(kodeProject);
                    return d.status || 'BELUM LENGKAP';
                },

                setProjectDocStatus(prj, status) {
                    if (!prj || !status) return;
                    const existing = this.projectDocStatus.find(x => x.kodeProject === prj.kodeProject);
                    const ts = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
                    if (existing) {
                        existing.status = status;
                        existing.updatedBy = this.currentUser;
                        existing.updatedAt = ts;
                    } else {
                        this.projectDocStatus.push({ kodeProject: prj.kodeProject, status: status, updatedBy: this.currentUser, updatedAt: ts });
                    }
                    this.saveLocalState();
                    this.showToast('Status dokumen ' + prj.kodeProject + ' diperbarui ke: ' + status);
                },

                docStatusStats() {
    const stats = {
        'BELUM LENGKAP': 0,
        'ONGOING': 0,
        'LENGKAP (Siap Dibayar)': 0,
        'TERKIRIM KE KLIEN': 0
    };
    this.masterProject.forEach(p => {
        const st = this.getProjectStatusDoc(p.kodeProject);
        if (['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING', 'UPLOAD', 'RFSC'].includes(st)) {
            stats['ONGOING'] += 1;
        } else if (['RECON ACM-YOFC', 'VERIF PUSAT', 'PAC | BAST I'].includes(st)) {
            stats['LENGKAP (Siap Dibayar)'] += 1;
        } else if (['FAC | BAST FINAL', 'CLOSED DC'].includes(st)) {
            stats['TERKIRIM KE KLIEN'] += 1;
        } else {
            stats['BELUM LENGKAP'] += 1;
        }
    });
    return stats;
},

                getProjectFinanceStatusText(prj) {
                    const invs = this.clientInvoices.filter(i => i.noPO === prj.noPO);
                    if (!invs.length) return 'Belum Ada Invoice Klien';
                    const lunasCount = invs.filter(i => i.statusPembayaran === 'LUNAS').length;
                    return lunasCount + '/' + invs.length + ' Term Cair Klien';
                },

                totalProjectContractValue() {
                    return this.masterProject.reduce((s, p) => s + this.getProjectBoqTotal(p.kodeProject, 'awal'), 0);
                },

                totalClientCashIn() {
                    return this.clientInvoices.filter(i => i.statusPembayaran === 'LUNAS').reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
                },

                totalSubcontPending() {
                    return this.subcontInvoices.filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
                },

                totalSubcontPaidAll() {
                    return this.subcontInvoices.filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
                },

                unreadNotificationsCount() {
                    return this.notifications.filter(n => !n.isRead).length;
                },

                getProjectAdendumLogs(kodeProject) {
                    return this.adendumLogs.filter(l => l.kodeProject === kodeProject);
                },

};
