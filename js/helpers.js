window.ACM_Helpers = {
    // --- HELPER FORMATTING & TERBILANG ---
    formatRupiah(val) {
        const num = Number(val) || 0;
        const sign = num < 0 ? '-' : '';
        return sign + 'Rp ' + Math.abs(num).toLocaleString('id-ID');
    },

    terbilangRupiah(angka) {
        const rawNum = Number(angka) || 0;
        const isNegative = rawNum < 0;
        const num = Math.floor(Math.abs(rawNum));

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

        const hasilTerbilang = konversi(num).replace(/\s+/g, ' ').trim() + ' rupiah';
        return isNegative ? 'minus ' + hasilTerbilang : hasilTerbilang;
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
        if (!kodeProject) return undefined;
        return this.masterProject.find(p => p.kodeProject === kodeProject);
    },

    // --- HELPER SEARCHABLE DROPDOWN PROJECT ---
    filterProjectsByQuery(query) {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        const q = (query || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(p => {
            if (!p) return false;
            return (p.kodeProject || '').toLowerCase().includes(q)
                || (p.projectName || '').toLowerCase().includes(q)
                || (p.noPO || '').toLowerCase().includes(q)
                || (p.region || '').toLowerCase().includes(q);
        });
    },

    getProjectSelectLabel(kodeProject, fallbackText = 'Pilih Project...') {
        if (!kodeProject) return fallbackText;
        if (kodeProject === 'ALL') return 'Semua Project';
        const p = this.getProjectByCode(kodeProject);
        return p ? (p.kodeProject + ' - ' + p.projectName) : kodeProject;
    },

    // --- HELPER LIST PROJECT & SPK PER SUBCONT (SINGLE-PASS CEPAT) ---
    getSubcontAllocatedProjects(subcontId) {
        const sid = subcontId || this.selectedSubcontId;
        if (!sid || !Array.isArray(this.masterProject)) return [];

        const spkByProject = new Map();
        (this.subcontBoqLines || []).forEach(s => {
            if (s.subcontId !== sid) return;
            let arr = spkByProject.get(s.kodeProject);
            if (!arr) {
                arr = [];
                spkByProject.set(s.kodeProject, arr);
            }
            arr.push(s);
        });

        const invByProject = new Map();
        (this.subcontInvoices || []).forEach(inv => {
            if (inv.subcontId !== sid) return;
            let stat = invByProject.get(inv.kodeProject);
            if (!stat) {
                stat = { paid: 0, pending: 0 };
                invByProject.set(inv.kodeProject, stat);
            }
            const nom = Number(inv.nominal) || 0;
            if (inv.status === 'Paid') stat.paid += nom;
            else stat.pending += nom;
        });

        const result = [];
        for (const p of this.masterProject) {
            const hasSub = (Array.isArray(p.subcontIds) && p.subcontIds.includes(sid)) || spkByProject.has(p.kodeProject);
            if (!hasSub) continue;

            const spkLines = spkByProject.get(p.kodeProject) || [];
            let nilaiSpkAwal = 0;
            let nilaiSpkAkhir = 0;
            let volAwalSum = 0;
            let volAkhirSum = 0;

            for (const s of spkLines) {
                const va = Number(s.volAwal) || 0;
                const vk = Number(s.volAkhir) || 0;
                const hs = Number(s.hargaSubcont) || 0;
                nilaiSpkAwal += va * hs;
                nilaiSpkAkhir += vk * hs;
                volAwalSum += va;
                volAkhirSum += vk;
            }

            const progressFisik = volAwalSum === 0 ? 0 : Math.min(100, Math.round((volAkhirSum / volAwalSum) * 100));
            const invStat = invByProject.get(p.kodeProject) || { paid: 0, pending: 0 };

            result.push({
                project: p,
                spkLines,
                itemCount: spkLines.length,
                nilaiSpkAwal,
                nilaiSpkAkhir,
                progressFisik,
                totalPaid: invStat.paid,
                totalPending: invStat.pending
            });
        }
        return result;
    },

    // --- HELPER FILTER KEUANGAN, DOC CONTROL & WASPANG ---
    getFilteredFinanceProjects() {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        if (!this.selectedFinanceProject) return [];
        if (this.selectedFinanceProject === 'ALL') return list;
        return list.filter(p => p.kodeProject === this.selectedFinanceProject);
    },

    getFilteredDocProjects() {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        if (!this.selectedDocProject) return [];
        if (this.selectedDocProject === 'ALL') return list;
        return list.filter(p => p.kodeProject === this.selectedDocProject);
    },

    getFilteredWaspangLogs() {
        if (!this.waspangForm || !this.waspangForm.kodeProject) return [];
        return (this.waspangLogs || []).filter(l => l.kodeProject === this.waspangForm.kodeProject);
    },

    // --- HELPER MULTI-VERSI KHS ---
    getFilteredKhsVersions() {
        return this.khsVersions.filter(v => v.clientId === this.selectedKhsClient);
    },

    getFormProjectKhsVersions() {
        const cid = this.formProject?.clientId || '';
        const seenIds = new Set();
        const seenNames = new Set();
        return (this.khsVersions || []).filter(v => {
            if (!v || v.clientId !== cid) return false;
            const idKey = String(v.id || '').trim();
            const nameKey = String(v.versionName || '').trim().toLowerCase();
            if (!idKey || seenIds.has(idKey)) return false;
            if (nameKey && seenNames.has(nameKey)) return false;
            seenIds.add(idKey);
            if (nameKey) seenNames.add(nameKey);
            return true;
        });
    },

    getProjectKhsVersionsForProject(prj) {
        if (!prj) return [];
        const all = Array.isArray(this.khsVersions) ? this.khsVersions : [];
        const matched = prj.clientId
            ? all.filter(v => v.clientId === prj.clientId || v.id === prj.khsVersionId)
            : all;
        const seen = new Set();
        return matched.filter(v => {
            if (!v || !v.id || seen.has(v.id)) return false;
            seen.add(v.id);
            return true;
        });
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
        if (!prj || !prj.clientId) return this.khsItems;
        return this.khsItems.filter(k => {
            if (k.clientId !== prj.clientId) return false;
            if (prj.khsVersionId && k.khsVersionId) return k.khsVersionId === prj.khsVersionId;
            return true;
        });
    },

    getFilteredSubcontRates() {
        return this.subcontRates.filter(r => r.subcontId === this.selectedSubcontId);
    },

    // --- PERHITUNGAN BOQ KLIEN VS MULTI-SUBCONT & INTERNAL ---
    getProjectBoqLines(kodeProject) {
        if (!kodeProject) return [];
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
        if (!kodeProject) return [];
        return this.subcontBoqLines.filter(s => s.kodeProject === kodeProject && (!subcontId || s.subcontId === subcontId));
    },

    getFilteredSubcontBoqLines() {
        if (!this.selectedBoqProject) return [];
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
        if (!kodeProject) return 0;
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

    getInternalBoqTarget(kodeProject, boqLine) {
        if (!boqLine) return 0;
        const allocatedSub = this.getAllocatedSubcontVolumeForDesignator(kodeProject, boqLine.designator);
        return Math.max(0, (Number(boqLine.volAwal) || 0) - allocatedSub);
    },

    getInternalBoqRealisasi(kodeProject, boqLine) {
        if (!boqLine) return 0;
        const subRealisasi = (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject && s.designator === boqLine.designator)
            .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
        return Math.max(0, (Number(boqLine.volAkhir) || 0) - subRealisasi);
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

    async setProjectDocStatus(prj, status) {
        if (!prj || !status) return;
        const existing = this.projectDocStatus.find(x => x.kodeProject === prj.kodeProject);
        const ts = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        let rowObj;
        if (existing) {
            existing.status = status;
            existing.updatedBy = this.currentUser;
            existing.updatedAt = ts;
            rowObj = existing;
        } else {
            rowObj = { kodeProject: prj.kodeProject, status: status, updatedBy: this.currentUser, updatedAt: ts };
            this.projectDocStatus.push(rowObj);
        }
        try {
            if (supabaseClient) {
                await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(rowObj)], 'kode_project');
            }
            this.showToast('Status dokumen ' + prj.kodeProject + ' diperbarui ke: ' + status);
        } catch (err) {
            this.showToast('Gagal simpan status dokumen ke Supabase: ' + (err.message || err));
        }
    },

    docStatusStats() {
        const stats = {
            'BELUM LENGKAP': 0,
            'ONGOING': 0,
            'LENGKAP (Siap Dibayar)': 0,
            'TERKIRIM KE KLIEN': 0
        };
        this.getFilteredDocProjects().forEach(p => {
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
        const validCodes = new Set((this.masterProject || []).map(p => p.kodeProject));
        return (this.projectBoqLines || []).reduce((s, l) => {
            if (!validCodes.has(l.kodeProject)) return s;
            return s + this.calcBoqLineClientTotal(l, 'awal');
        }, 0);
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
        if (typeof this.getMyNotifications === 'function' && typeof this.isNotificationReadByMe === 'function') {
            return this.getMyNotifications(false).filter(n => !this.isNotificationReadByMe(n)).length;
        }
        return this.notifications.filter(n => !n.isRead).length;
    },

    getProjectAdendumLogs(kodeProject) {
        if (!kodeProject) return [];
        return this.adendumLogs.filter(l => l.kodeProject === kodeProject);
    }
};
