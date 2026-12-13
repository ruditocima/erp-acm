window.ACM_Helpers = {
    generateUuidFallback() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    isSafeUrl(url) {
        if (!url || typeof url !== 'string') return false;
        const trimmed = url.trim();
        return /^https?:\/\//i.test(trimmed)
            || /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)
            || /^data:application\/pdf;base64,/i.test(trimmed);
    },

    openConfirmModal(title, message, onConfirm, confirmLabel = 'Ya, Hapus') {
        this.confirmDialog = {
            show: true,
            title: title || 'Konfirmasi Tindakan',
            message: message || 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
            confirmLabel,
            onConfirm
        };
    },

    closeConfirmModal() {
        this.confirmDialog = { show: false, title: '', message: '', confirmLabel: 'Ya, Hapus', onConfirm: null };
    },

    async executeConfirmAction() {
        const fn = this.confirmDialog?.onConfirm;
        this.closeConfirmModal();
        if (typeof fn === 'function') await fn();
    },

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
        const c = (this.clients || []).find(x => x.id === clientId);
        return c ? c.name : (clientId || '-');
    },

    getSubcontName(subcontId) {
        const s = (this.subconts || []).find(x => x.id === subcontId);
        return s ? s.name : (subcontId || '-');
    },

    getProjectByCode(kodeProject) {
        if (!kodeProject) return undefined;
        return (this.masterProject || []).find(p => p.kodeProject === kodeProject);
    },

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

    getProjectSegmenList(kodeProject) {
        if (!kodeProject) return [];
        const set = new Set();
        (this.subcontBoqLines || []).forEach(s => {
            if (s.kodeProject === kodeProject && s.segmenArea && s.segmenArea.trim()) {
                set.add(s.segmenArea.trim());
            }
        });
        return Array.from(set).sort();
    },

    getProjectBoqSegmenGroups(kodeProject) {
        if (!kodeProject) return [];
        const prj = this.getProjectByCode(kodeProject);
        const mode = this.boqMode || 'awal';
        const groups = new Map();

        (this.subcontBoqLines || []).forEach(s => {
            if (s.kodeProject !== kodeProject || !s.subcontId) return;
            const seg = (s.segmenArea || '').trim();
            const key = s.subcontId + '::' + seg;
            let g = groups.get(key);
            if (!g) {
                g = {
                    key,
                    subcontId: s.subcontId,
                    segmenArea: seg,
                    subcontName: this.getSubcontName(s.subcontId),
                    itemCount: 0,
                    totalNilai: 0,
                    volAwalSum: 0,
                    volAkhirSum: 0
                };
                groups.set(key, g);
            }
            const va = Number(s.volAwal) || 0;
            const vk = Number(s.volAkhir) || 0;
            const hs = Number(s.hargaSubcont) || 0;
            g.itemCount += 1;
            g.totalNilai += (mode === 'awal' ? va : vk) * hs;
            g.volAwalSum += va;
            g.volAkhirSum += vk;
        });

        const hasSubInMap = new Set();
        groups.forEach(g => hasSubInMap.add(g.subcontId));

        (prj?.subcontIds || []).forEach(sid => {
            if (!hasSubInMap.has(sid)) {
                groups.set(sid + '::', {
                    key: sid + '::',
                    subcontId: sid,
                    segmenArea: '',
                    subcontName: this.getSubcontName(sid),
                    itemCount: 0,
                    totalNilai: 0,
                    volAwalSum: 0,
                    volAkhirSum: 0
                });
            }
        });

        return Array.from(groups.values())
            .map(g => ({
                ...g,
                progress: g.volAwalSum === 0 ? 0 : Math.min(100, Math.round((g.volAkhirSum / g.volAwalSum) * 100))
            }))
            .sort((a, b) => a.subcontName.localeCompare(b.subcontName) || a.segmenArea.localeCompare(b.segmenArea));
    },

    getSubcontAllocatedProjects(subcontId) {
        const sid = subcontId || this.selectedSubcontId;
        if (!sid || !Array.isArray(this.masterProject)) return [];

        const spkByProject = new Map();
        (this.subcontBoqLines || []).forEach(s => {
            if (s.subcontId !== sid) return;
            let arr = spkByProject.get(s.kodeProject);
            if (!arr) { arr = []; spkByProject.set(s.kodeProject, arr); }
            arr.push(s);
        });

        const invByProject = new Map();
        (this.subcontInvoices || []).forEach(inv => {
            if (inv.subcontId !== sid) return;
            let stat = invByProject.get(inv.kodeProject);
            if (!stat) { stat = { paid: 0, pending: 0 }; invByProject.set(inv.kodeProject, stat); }
            const nom = Number(inv.nominal) || 0;
            if (inv.status === 'Paid') stat.paid += nom;
            else stat.pending += nom;
        });

        const result = [];
        for (const p of this.masterProject) {
            const hasSub = (Array.isArray(p.subcontIds) && p.subcontIds.includes(sid)) || spkByProject.has(p.kodeProject);
            if (!hasSub) continue;

            const spkLines = spkByProject.get(p.kodeProject) || [];
            let nilaiSpkAwal = 0, nilaiSpkAkhir = 0, volAwalSum = 0, volAkhirSum = 0;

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

    getFilteredFinanceProjects() {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        if (!this.selectedFinanceProject) return [];
        if (this.selectedFinanceProject === 'ALL') return list;
        return list.filter(p => p.kodeProject === this.selectedFinanceProject);
    },

    getFinanceOverviewStats() {
        const list = this.getFilteredFinanceProjects();
        const codeSet = new Set(list.map(p => p.kodeProject));
        const isAll = this.selectedFinanceProject === 'ALL';

        let klienAwal = 0, klienAkhir = 0;
        (this.projectBoqLines || []).forEach(l => {
            if (!codeSet.has(l.kodeProject)) return;
            const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
            klienAwal += (Number(l.volAwal) || 0) * unit;
            klienAkhir += (Number(l.volAkhir) || 0) * unit;
        });

        let subAwal = 0, subAkhir = 0;
        (this.subcontBoqLines || []).forEach(s => {
            if (!codeSet.has(s.kodeProject)) return;
            const hs = Number(s.hargaSubcont) || 0;
            subAwal += (Number(s.volAwal) || 0) * hs;
            subAkhir += (Number(s.volAkhir) || 0) * hs;
        });

        let cashIn = 0, cashOut = 0;
        if (isAll) {
            cashIn = this.totalClientCashIn();
            cashOut = this.totalSubcontPaidAll();
        } else {
            const poSet = new Set(list.map(p => p.noPO).filter(Boolean));
            (this.clientInvoices || []).forEach(i => {
                if (i.statusPembayaran === 'LUNAS' && poSet.has(i.noPO)) cashIn += Number(i.nettTerima) || 0;
            });
            (this.subcontInvoices || []).forEach(i => {
                if (i.status === 'Paid' && codeSet.has(i.kodeProject)) cashOut += Number(i.nominal) || 0;
            });
        }

        return { klienAwal, klienAkhir, subAwal, subAkhir, marginAwal: klienAwal - subAwal, cashIn, cashOut };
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

    getFilteredKhsVersions() {
        return (this.khsVersions || []).filter(v => v.clientId === this.selectedKhsClient);
    },

    getFormProjectKhsVersions() {
        const cid = this.formProject?.clientId || '';
        const seenIds = new Set(), seenNames = new Set();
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
        const matched = prj.clientId ? all.filter(v => v.clientId === prj.clientId || v.id === prj.khsVersionId) : all;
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
        const v = (this.khsVersions || []).find(x => x.id === this.selectedKhsVersionId);
        return v ? v.versionName : 'Semua Versi KHS';
    },

    getKhsVersionNameById(vid) {
        const v = (this.khsVersions || []).find(x => x.id === vid);
        return v ? v.versionName : 'KHS Standar';
    },

    getFilteredKhsItems() {
        const q = (this.khsSearch || '').trim().toLowerCase();
        return (this.khsItems || []).filter(i => {
            if (i.clientId !== this.selectedKhsClient) return false;
            if (this.selectedKhsVersionId && i.khsVersionId && i.khsVersionId !== this.selectedKhsVersionId) return false;
            if (q) {
                return (i.designator || '').toLowerCase().includes(q)
                    || (i.namaPekerjaan || '').toLowerCase().includes(q)
                    || (i.satuan || '').toLowerCase().includes(q);
            }
            return true;
        });
    },

    getAvailableKhsItemsForBoqProject() {
        const prj = this.getProjectByCode(this.selectedBoqProject);
        if (!prj || !prj.clientId) return this.khsItems || [];
        return (this.khsItems || []).filter(k => {
            if (k.clientId !== prj.clientId) return false;
            if (prj.khsVersionId && k.khsVersionId) return k.khsVersionId === prj.khsVersionId;
            return true;
        });
    },

    getFilteredSubcontRates() {
        const q = (this.subcontRateSearch || '').trim().toLowerCase();
        return (this.subcontRates || []).filter(r => {
            if (r.subcontId !== this.selectedSubcontId) return false;
            if (q) return (r.designator || '').toLowerCase().includes(q) || (r.namaPekerjaan || '').toLowerCase().includes(q);
            return true;
        });
    },

    getFilteredClientInvoicesList() {
        const q = (this.clientInvSearch || '').trim().toLowerCase();
        const list = Array.isArray(this.clientInvoices) ? this.clientInvoices : [];
        if (!q) return list;
        return list.filter(inv =>
            (inv.area || '').toLowerCase().includes(q)
            || (inv.noPO || '').toLowerCase().includes(q)
            || (inv.lokasiPekerjaan || '').toLowerCase().includes(q)
            || (inv.noInvoice || '').toLowerCase().includes(q)
            || (inv.statusPembayaran || '').toLowerCase().includes(q)
        );
    },

    getFilteredSubcontPayList() {
        const q = (this.subcontPaySearch || '').trim().toLowerCase();
        const list = Array.isArray(this.subcontInvoices) ? this.subcontInvoices : [];
        if (!q) return list;
        return list.filter(inv =>
            (inv.noInvoice || '').toLowerCase().includes(q)
            || (inv.kodeProject || '').toLowerCase().includes(q)
            || (inv.projectName || '').toLowerCase().includes(q)
            || (inv.subcontName || '').toLowerCase().includes(q)
            || (inv.status || '').toLowerCase().includes(q)
        );
    },

    getProjectBoqLines(kodeProject) {
        if (!kodeProject) return [];
        return (this.projectBoqLines || []).filter(l => l.kodeProject === kodeProject);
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

    getSubcontBoqLines(kodeProject, subcontId, segmenArea = null) {
        if (!kodeProject) return [];
        return (this.subcontBoqLines || []).filter(s => {
            if (s.kodeProject !== kodeProject) return false;
            if (subcontId && s.subcontId !== subcontId) return false;
            if (segmenArea !== null && segmenArea !== undefined) {
                return (s.segmenArea || '').trim() === String(segmenArea).trim();
            }
            return true;
        });
    },

    getFilteredSubcontBoqLines() {
        if (!this.selectedBoqProject) return [];
        const all = (this.subcontBoqLines || []).filter(s => s.kodeProject === this.selectedBoqProject);
        return all.filter(s => {
            if (this.selectedBoqSubcontFilter !== 'ALL' && s.subcontId !== this.selectedBoqSubcontFilter) return false;
            if (this.selectedBoqSegmenFilter && this.selectedBoqSegmenFilter !== 'ALL') {
                const seg = (s.segmenArea || '').trim();
                if (this.selectedBoqSegmenFilter === '__EMPTY__') return seg === '';
                return seg === this.selectedBoqSegmenFilter;
            }
            return true;
        });
    },

    getSubcontProjectBoqTotal(kodeProject, subcontId, mode, segmenArea = null) {
        return this.getSubcontBoqLines(kodeProject, subcontId, segmenArea).reduce((sum, s) => {
            const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
            return sum + (vol * (Number(s.hargaSubcont) || 0));
        }, 0);
    },

    getAllSubcontsProjectBoqTotal(kodeProject, mode) {
        if (!kodeProject) return 0;
        return (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject)
            .reduce((sum, s) => {
                const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                return sum + (vol * (Number(s.hargaSubcont) || 0));
            }, 0);
    },

    getAllocatedSubcontVolumeForDesignator(kodeProject, designator) {
        return (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject && s.designator === designator)
            .reduce((sum, s) => sum + (Number(s.volAwal) || 0), 0);
    },

    getInternalBoqTarget(kodeProject, boqLine) {
        if (!boqLine) return 0;
        return Math.max(0, (Number(boqLine.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(kodeProject, boqLine.designator));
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
        return totalAwal === 0 ? 0 : Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
    },

    getSubcontPhysicalProgress(kodeProject, subcontId, segmenArea = null) {
        const lines = this.getSubcontBoqLines(kodeProject, subcontId, segmenArea);
        if (!lines.length) return 0;
        const totalAwal = lines.reduce((s, l) => s + (Number(l.volAwal) || 0), 0);
        const totalAkhir = lines.reduce((s, l) => s + (Number(l.volAkhir) || 0), 0);
        return totalAwal === 0 ? 0 : Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
    },

    getProjectClientPaid(noPO) {
        if (!noPO) return 0;
        return (this.clientInvoices || [])
            .filter(i => i.noPO === noPO && i.statusPembayaran === 'LUNAS')
            .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
    },

    getProjectSubcontPaid(kodeProject) {
        return (this.subcontInvoices || [])
            .filter(i => i.kodeProject === kodeProject && i.status === 'Paid')
            .reduce((s, i) => s + (Number(i.nominal) || 0), 0);
    },

    getProjectSubcontPaidCount(kodeProject) {
        return (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.status === 'Paid').length;
    },

    getProjectStatusInv(prj) {
        if (!prj || !prj.noPO) return 'Belum Ada Invoice';
        const lunas = (this.clientInvoices || []).filter(i => i.noPO === prj.noPO && i.statusPembayaran === 'LUNAS');
        if (!lunas.length) return 'Belum Cair';
        const last = lunas[lunas.length - 1];
        return last.termInv + (last.tglCb ? ' • ' + last.tglCb : '');
    },

    getProjectDocMeta(kodeProject) {
        return (this.projectDocStatus || []).find(x => x.kodeProject === kodeProject) || {};
    },

    getProjectStatusDoc(kodeProject) {
        return this.getProjectDocMeta(kodeProject).status || 'BELUM LENGKAP';
    },

    async setProjectDocStatus(prj, status) {
        if (!prj || !status) return;
        const existing = (this.projectDocStatus || []).find(x => x.kodeProject === prj.kodeProject);
        const ts = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        let rowObj;
        const prevStatus = existing ? existing.status : '';
        if (existing) {
            existing.status = status; existing.updatedBy = this.currentUser; existing.updatedAt = ts; rowObj = existing;
        } else {
            rowObj = { kodeProject: prj.kodeProject, status, updatedBy: this.currentUser, updatedAt: ts };
            this.projectDocStatus.push(rowObj);
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(rowObj)], 'kode_project');
            }
            this.showToast('Status dokumen ' + prj.kodeProject + ' diperbarui ke: ' + status);
        } catch (err) {
            if (existing) existing.status = prevStatus;
            this.showToast('Gagal simpan status dokumen ke Supabase: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    docStatusStats() {
        const stats = { 'BELUM LENGKAP': 0, 'ONGOING': 0, 'LENGKAP (Siap Dibayar)': 0, 'TERKIRIM KE KLIEN': 0 };
        this.getFilteredDocProjects().forEach(p => {
            const st = this.getProjectStatusDoc(p.kodeProject);
            if (['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING', 'UPLOAD', 'RFSC'].includes(st)) stats['ONGOING'] += 1;
            else if (['RECON ACM-YOFC', 'VERIF PUSAT', 'PAC | BAST I'].includes(st)) stats['LENGKAP (Siap Dibayar)'] += 1;
            else if (['FAC | BAST FINAL', 'CLOSED DC'].includes(st)) stats['TERKIRIM KE KLIEN'] += 1;
            else stats['BELUM LENGKAP'] += 1;
        });
        return stats;
    },

    getProjectFinanceStatusText(prj) {
        const invs = (this.clientInvoices || []).filter(i => i.noPO === prj.noPO);
        if (!invs.length) return 'Belum Ada Invoice Klien';
        const lunasCount = invs.filter(i => i.statusPembayaran === 'LUNAS').length;
        return lunasCount + '/' + invs.length + ' Term Cair Klien';
    },

    totalProjectContractValue() {
        const validCodes = new Set((this.masterProject || []).map(p => p.kodeProject));
        return (this.projectBoqLines || []).reduce((s, l) => validCodes.has(l.kodeProject) ? s + this.calcBoqLineClientTotal(l, 'awal') : s, 0);
    },

    totalClientCashIn() {
        return (this.clientInvoices || []).filter(i => i.statusPembayaran === 'LUNAS').reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
    },

    totalSubcontPending() {
        return (this.subcontInvoices || []).filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
    },

    totalSubcontPaidAll() {
        return (this.subcontInvoices || []).filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
    },

    unreadNotificationsCount() {
        if (typeof this.getMyNotifications === 'function' && typeof this.isNotificationReadByMe === 'function') {
            return this.getMyNotifications(false).filter(n => !this.isNotificationReadByMe(n)).length;
        }
        return (this.notifications || []).filter(n => !n.isRead).length;
    },

    getProjectAdendumLogs(kodeProject) {
        return kodeProject ? (this.adendumLogs || []).filter(l => l.kodeProject === kodeProject) : [];
    }
};
