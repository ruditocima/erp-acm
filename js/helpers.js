window.ACM_Helpers = {
    invalidateMemo() {
        this._frameMemo = null;
        this._memoFlushScheduled = false;
    },

    memoizeFrame(key, computeFn) {
        if (!this._frameMemo) this._frameMemo = Object.create(null);
        if (Object.prototype.hasOwnProperty.call(this._frameMemo, key)) {
            return this._frameMemo[key];
        }
        const val = computeFn();
        this._frameMemo[key] = val;
        if (!this._memoFlushScheduled) {
            this._memoFlushScheduled = true;
            queueMicrotask(() => {
                this._frameMemo = null;
                this._memoFlushScheduled = false;
            });
        }
        return val;
    },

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

    // --- KEAMANAN URL & DIALOG KONFIRMASI ---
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
        this.confirmDialog = {
            show: false,
            title: '',
            message: '',
            confirmLabel: 'Ya, Hapus',
            onConfirm: null
        };
    },

    async executeConfirmAction() {
        const fn = this.confirmDialog?.onConfirm;
        this.closeConfirmModal();
        if (typeof fn === 'function') {
            await fn();
        }
    },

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

    // --- HELPER LIST PROJECT & SPK PER SUBCONT (SINGLE-PASS + MEMOIZED) ---
    getSubcontAllocatedProjects(subcontId) {
        const sid = subcontId || this.selectedSubcontId;
        if (!sid || !Array.isArray(this.masterProject)) return [];

        return this.memoizeFrame('subAllocPrj:' + sid, () => {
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
        });
    },

    // --- HELPER BIAYA MATERIAL ACM (GUDANG) PER PROJECT (HANYA BAST APPROVED) ---
    getProjectMaterialAcmCost(kodeProject) {
        if (!kodeProject) return 0;
        return this.memoizeFrame('matAcmCost:' + kodeProject, () => {
            const barangMap = new Map();
            (this.masterBarang || []).forEach(b => {
                if (b && b.kodeBarang) barangMap.set(b.kodeBarang, b);
            });

            const qtyByBarang = {};
            (this.warehouseTransactions || []).forEach(tx => {
                if (!tx || tx.kodeProject !== kodeProject || !tx.kodeBarang) return;
                if (tx.status && tx.status !== 'Approved') return;
                if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;
                if (!qtyByBarang[tx.kodeBarang]) qtyByBarang[tx.kodeBarang] = 0;
                const q = Number(tx.qty) || 0;
                if (tx.jenisTx === 'KELUAR_SUBCONT') qtyByBarang[tx.kodeBarang] += q;
                else if (tx.jenisTx === 'RETURN_SUBCONT') qtyByBarang[tx.kodeBarang] -= q;
            });

            let totalCost = 0;
            Object.keys(qtyByBarang).forEach(kode => {
                const brg = barangMap.get(kode);
                if (!brg || brg.isClientSupplied) return;
                const nettQty = Math.max(0, qtyByBarang[kode]);
                totalCost += nettQty * (Number(brg.hargaSatuan) || 0);
            });
            return totalCost;
        });
    },

    // --- HELPER FILTER KEUANGAN, DOC CONTROL & WASPANG ---
    getFilteredFinanceProjects() {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        if (!this.selectedFinanceProject) return [];
        if (this.selectedFinanceProject === 'ALL') return list;
        return list.filter(p => p.kodeProject === this.selectedFinanceProject);
    },

    getFinanceOverviewStats() {
        return this.memoizeFrame('finStats:' + (this.selectedFinanceProject || ''), () => {
            const list = this.getFilteredFinanceProjects();
            const codeSet = new Set(list.map(p => p.kodeProject));
            const isAll = this.selectedFinanceProject === 'ALL';

            let klienAwal = 0;
            let klienAkhir = 0;
            (this.projectBoqLines || []).forEach(l => {
                if (!codeSet.has(l.kodeProject)) return;
                const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                klienAwal += (Number(l.volAwal) || 0) * unit;
                klienAkhir += (Number(l.volAkhir) || 0) * unit;
            });

            let subAwal = 0;
            let subAkhir = 0;
            (this.subcontBoqLines || []).forEach(s => {
                if (!codeSet.has(s.kodeProject)) return;
                const hs = Number(s.hargaSubcont) || 0;
                subAwal += (Number(s.volAwal) || 0) * hs;
                subAkhir += (Number(s.volAkhir) || 0) * hs;
            });

            let materialAcmCost = 0;
            if (typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice()) {
                list.forEach(p => {
                    materialAcmCost += this.getProjectMaterialAcmCost(p.kodeProject);
                });
            }

            let cashIn = 0;
            let cashOut = 0;
            if (isAll) {
                cashIn = this.totalClientCashIn();
                cashOut = this.totalSubcontPaidAll();
            } else {
                const poSet = new Set(list.map(p => p.noPO).filter(Boolean));
                (this.clientInvoices || []).forEach(i => {
                    if (i.statusPembayaran === 'LUNAS' && poSet.has(i.noPO)) {
                        cashIn += Number(i.nettTerima) || 0;
                    }
                });
                (this.subcontInvoices || []).forEach(i => {
                    if (i.status === 'Paid' && codeSet.has(i.kodeProject)) {
                        cashOut += Number(i.nominal) || 0;
                    }
                });
            }

            return {
                klienAwal,
                klienAkhir,
                subAwal,
                subAkhir,
                materialAcmCost,
                marginAwal: klienAwal - subAwal,
                marginNett: klienAwal - subAwal - materialAcmCost,
                cashIn