window.ACM_ModulesWarehouse = {
    // --- HELPER MASTER GUDANG & REGIONAL ---
    getWarehouseRegions(includeAllRegions = false) {
        const regSet = new Set();
        const whList = includeAllRegions
            ? ((this.allWarehouses && this.allWarehouses.length) ? this.allWarehouses : (this.warehouses || []))
            : (this.warehouses || []);
        whList.forEach(w => {
            if (w && (w.region || '').trim()) regSet.add(w.region.trim());
        });
        if (!includeAllRegions && typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) {
            return Array.from(regSet).sort();
        }
        (this.masterProject || []).forEach(p => {
            if (p && (p.region || '').trim()) regSet.add(p.region.trim());
        });
        if (regSet.size === 0) {
            ['Palembang', 'SUMBAR', 'Jambi', 'Medan', 'Lampung', 'Pekanbaru', 'Bengkulu'].forEach(r => regSet.add(r));
        }
        return Array.from(regSet).sort();
    },

    getWarehousesByRegion(regionFilter = 'ALL', includeAllRegions = false) {
        const list = includeAllRegions
            ? ((this.allWarehouses && this.allWarehouses.length) ? this.allWarehouses : (this.warehouses || []))
            : (this.warehouses || []);
        if (!regionFilter || regionFilter === 'ALL') return list;
        const target = regionFilter.trim().toLowerCase();
        return list.filter(w => w && (w.region || '').trim().toLowerCase() === target);
    },

    getWarehouseObj(gudangId) {
        if (!gudangId) return null;
        return (this.allWarehouses || []).find(w => w.id === gudangId)
            || (this.warehouses || []).find(w => w.id === gudangId)
            || null;
    },

    getWarehouseName(gudangId) {
        if (!gudangId) return 'Gudang Umum / Legacy';
        const w = this.getWarehouseObj(gudangId);
        return w ? (w.kodeGudang + ' - ' + w.namaGudang) : gudangId;
    },

    getWarehouseLabelShort(gudangId) {
        if (!gudangId) return 'Umum / Legacy';
        const w = this.getWarehouseObj(gudangId);
        return w ? (w.namaGudang + ' (' + (w.region || '-') + ')') : gudangId;
    },

    getWarehouseRegion(gudangId) {
        const w = this.getWarehouseObj(gudangId);
        return w ? (w.region || '-') : '-';
    },

    getTransferTargetWarehouses() {
        const list = (this.allWarehouses && this.allWarehouses.length)
            ? this.allWarehouses
            : (this.warehouses || []);
        const srcId = this.formWarehouseTx?.gudangId || '';
        return list.filter(w => w && w.id !== srcId);
    },

    onWarehouseRegionFilterChange() {
        if (this.warehouseGudangFilter && this.warehouseGudangFilter !== 'ALL') {
            const allowed = this.getWarehousesByRegion(this.warehouseRegionFilter, false);
            if (!allowed.some(w => w.id === this.warehouseGudangFilter)) {
                this.warehouseGudangFilter = 'ALL';
            }
        }
    },

    // --- HELPER DRUM KABEL ADSS (1 DRUM = 3.000 MTR) ---
    isAdssCableCode(kodeBarang) {
        return String(kodeBarang || '').trim().toUpperCase().startsWith('ADSS');
    },

    getAdssDrumCapacity() {
        return 3000;
    },

    parseDrumNumber(drumId) {
        const m = String(drumId || '').match(/(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
    },

    formatDrumId(num) {
        const n = Math.max(1, parseInt(num, 10) || 1);
        return 'Drum' + String(n).padStart(2, '0');
    },

    isWarehouseTxApproved(tx) {
        if (!tx) return false;
        const st = (tx.status || '').trim();
        return !st || st === 'Approved';
    },

    getWarehouseBastStatusBadgeClass(status) {
        if (!status || status === 'Approved') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
        if (status === 'Pending Approval') return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
        if (status === 'Rejected') return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    },

    getBarangDrumStats(kodeBarang, gudangFilter = 'ALL', regionFilter = 'ALL', includePendingInbound = false) {
        if (!kodeBarang) return [];
        const scopeIds = this.getWarehouseScopeIds(gudangFilter, regionFilter);
        const drumMap = {};

        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || tx.kodeBarang !== kodeBarang) return;
            const dId = (tx.drumId || '').trim();
            if (!dId) return;

            const isApproved = this.isWarehouseTxApproved(tx);
            const isPendingInbound = includePendingInbound
                && tx.status === 'Pending Approval'
                && (tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'MASUK' || tx.jenisTx === 'PENYESUAIAN_TAMBAH');

            if (!isApproved && !isPendingInbound) return;

            if (!drumMap[dId]) {
                drumMap[dId] = {
                    drumId: dId,
                    masuk: 0,
                    keluar: 0,
                    returnQty: 0,
                    transferIn: 0,
                    transferOut: 0,
                    stokTersedia: 0,
                    globalMasuk: 0,
                    globalKeluar: 0,
                    globalReturn: 0,
                    globalStock: 0,
                    pendingInbound: 0
                };
            }
            const entry = drumMap[dId];
            const qty = Number(tx.qty) || 0;

            if (isPendingInbound) {
                entry.pendingInbound += qty;
                return;
            }

            const srcInScope = scopeIds ? scopeIds.has(tx.gudangId) : true;
            const dstInScope = scopeIds ? scopeIds.has(tx.targetGudangId) : true;

            if (tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'MASUK' || tx.jenisTx === 'PENYESUAIAN_TAMBAH') {
                entry.globalMasuk += qty;
                if (srcInScope) entry.masuk += qty;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                entry.globalKeluar += qty;
                if (srcInScope) entry.keluar += qty;
            } else if (tx.jenisTx === 'RETURN_SUBCONT') {
                entry.globalReturn += qty;
                if (srcInScope) entry.returnQty += qty;
            } else if (tx.jenisTx === 'TRANSFER') {
                if (srcInScope) entry.transferOut += qty;
                if (dstInScope) entry.transferIn += qty;
            }
        });

        return Object.values(drumMap)
            .map(d => ({
                ...d,
                stokTersedia: d.masuk + d.returnQty + d.transferIn - d.keluar - d.transferOut,
                globalStock: d.globalMasuk + d.globalReturn - d.globalKeluar
            }))
            .sort((a, b) => {
                const na = this.parseDrumNumber(a.drumId);
                const nb = this.parseDrumNumber(b.drumId);
                if (na !== nb) return na - nb;
                return a.drumId.localeCompare(b.drumId);
            });
    },

    getActiveDrumsForBarang(kodeBarang, gudangFilter = 'ALL', regionFilter = 'ALL') {
        const list = this.getBarangDrumStats(kodeBarang, gudangFilter, regionFilter, false)
            .filter(d => d.stokTersedia > 0);
        const totalScope = this.getBarangStockStats(kodeBarang, gudangFilter, regionFilter).stokTersedia;
        const drumSum = list.reduce((s, d) => s + d.stokTersedia, 0);
        const legacyUntracked = Math.max(0, totalScope - drumSum);
        if (legacyUntracked > 0) {
            list.push({
                drumId: 'NON-DRUM',
                isLegacyUntracked: true,
                stokTersedia: legacyUntracked,
                globalStock: legacyUntracked
            });
        }
        return list;
    },

    getEmptyDrumsForBarang(kodeBarang) {
        return this.getBarangDrumStats(kodeBarang, 'ALL', 'ALL', false)
            .filter(d => d.globalStock <= 0);
    },

    openAdssDrumDetailModal(item) {
        if (!item || !this.isAdssCableCode(item.kodeBarang)) return;
        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        const drums = this.getActiveDrumsForBarang(item.kodeBarang, gdgFilter, regFilter)
            .filter(d => d.stokTersedia > 0)
            .map(d => ({
                kodeBarang: item.kodeBarang,
                namaBarang: item.namaBarang,
                drumId: d.drumId,
                stokTersedia: d.stokTersedia
            }));
        const scopeLabel = gdgFilter !== 'ALL'
            ? this.getWarehouseName(gdgFilter)
            : (regFilter !== 'ALL' ? ('Regional ' + regFilter) : 'Semua Gudang');

        this.whAdssDetailModal = {
            kodeBarang: item.kodeBarang,
            namaBarang: item.namaBarang,
            sat: item.sat || 'Meter',
            totalStok: item.stats?.stokTersedia || 0,
            scopeLabel,
            drums
        };
        this.modalTitle = 'Rincian Stok Kabel ADSS per Drum ID • ' + item.kodeBarang;
        this.activeModal = 'wh-adss-drums';
        this.scheduleIconRefresh();
    },

    getSubcontTakenDrumsForMaterial(kodeProject, subcontId, kodeBarang) {
        if (!kodeProject || !subcontId || !kodeBarang) return [];
        const map = {};
        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || !this.isWarehouseTxApproved(tx)) return;
            if (tx.kodeProject !== kodeProject || tx.subcontId !== subcontId || tx.kodeBarang !== kodeBarang) return;
            const dId = (tx.drumId || '').trim();
            if (!dId) return;
            if (!map[dId]) map[dId] = { drumId: dId, taken: 0, returned: 0, remaining: 0 };
            const q = Number(tx.qty) || 0;
            if (tx.jenisTx === 'KELUAR_SUBCONT') map[dId].taken += q;
            else if (tx.jenisTx === 'RETURN_SUBCONT') map[dId].returned += q;
        });
        return Object.values(map)
            .map(d => ({ ...d, remaining: Math.max(0, d.taken - d.returned) }))
            .sort((a, b) => this.parseDrumNumber(a.drumId) - this.parseDrumNumber(b.drumId));
    },

    buildAutoInboundDrumSplit(kodeBarang, totalQty, reuseEmpty = true) {
        const qty = Number(String(totalQty ?? '').replace(',', '.')) || 0;
        if (qty <= 0) return [];

        const cap = this.getAdssDrumCapacity();
        const allDrums = this.getBarangDrumStats(kodeBarang, 'ALL', 'ALL', true);
        const emptyDrums = reuseEmpty ? allDrums.filter(d => d.globalStock <= 0 && (d.pendingInbound || 0) <= 0) : [];

        let maxNum = 0;
        allDrums.forEach(d => {
            const n = this.parseDrumNumber(d.drumId);
            if (n > maxNum) maxNum = n;
        });

        const result = [];
        let remaining = qty;
        let emptyIdx = 0;

        while (remaining > 0.0001) {
            const chunk = Math.min(cap, Math.round(remaining * 10000) / 10000);
            if (emptyIdx < emptyDrums.length) {
                result.push({
                    drumId: emptyDrums[emptyIdx].drumId,
                    qty: chunk,
                    isReuse: true
                });
                emptyIdx++;
            } else {
                maxNum += 1;
                result.push({
                    drumId: this.formatDrumId(maxNum),
                    qty: chunk,
                    isReuse: false
                });
            }
            remaining = Math.round((remaining - chunk) * 10000) / 10000;
        }
        return result;
    },

    // --- PERHITUNGAN STOK REALTIME PER GUDANG & REGIONAL (HANYA TRANSAKSI APPROVED) ---
    getWarehouseScopeIds(gudangFilter = 'ALL', regionFilter = 'ALL') {
        if (gudangFilter && gudangFilter !== 'ALL') {
            return new Set([gudangFilter]);
        }
        if (regionFilter && regionFilter !== 'ALL') {
            return new Set(this.getWarehousesByRegion(regionFilter, false).map(w => w.id));
        }
        if (typeof this.isRegionRestricted === 'function' && this.isRegionRestricted() && (this.warehouses || []).length > 0) {
            return new Set((this.warehouses || []).map(w => w.id));
        }
        return null;
    },

    getWarehouseStockMap(gudangFilter = 'ALL', regionFilter = 'ALL') {
        const map = {};
        (this.masterBarang || []).forEach(b => {
            if (!b || !b.kodeBarang) return;
            map[b.kodeBarang] = {
                masuk: 0,
                keluar: 0,
                returnQty: 0,
                transferIn: 0,
                transferOut: 0,
                stokTersedia: 0
            };
        });

        const scopeIds = this.getWarehouseScopeIds(gudangFilter, regionFilter);

        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || !tx.kodeBarang || !this.isWarehouseTxApproved(tx)) return;
            if (!map[tx.kodeBarang]) {
                map[tx.kodeBarang] = { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
            }
            const qty = Number(tx.qty) || 0;
            const entry = map[tx.kodeBarang];
            const srcInScope = scopeIds ? scopeIds.has(tx.gudangId) : true;
            const dstInScope = scopeIds ? scopeIds.has(tx.targetGudangId) : true;

            if (tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'MASUK' || tx.jenisTx === 'PENYESUAIAN_TAMBAH') {
                if (srcInScope) entry.masuk += qty;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                if (srcInScope) entry.keluar += qty;
            } else if (tx.jenisTx === 'RETURN_SUBCONT') {
                if (srcInScope) entry.returnQty += qty;
            } else if (tx.jenisTx === 'TRANSFER') {
                if (srcInScope) entry.transferOut += qty;
                if (dstInScope) entry.transferIn += qty;
            }
        });

        Object.keys(map).forEach(k => {
            const e = map[k];
            e.stokTersedia = e.masuk + e.returnQty + e.transferIn - e.keluar - e.transferOut;
        });
        return map;
    },

    getBarangStockStats(kodeBarang, gudangFilter = 'ALL', regionFilter = 'ALL') {
        const map = this.getWarehouseStockMap(gudangFilter, regionFilter);
        return map[kodeBarang] || { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
    },

    getGudangStockSummary(gudangId) {
        if (!gudangId) return { skuCount: 0, totalQty: 0 };
        const map = this.getWarehouseStockMap(gudangId, 'ALL');
        let skuCount = 0;
        let totalQty = 0;
        Object.values(map).forEach(st => {
            if (st.stokTersedia > 0) {
                skuCount++;
                totalQty += st.stokTersedia;
            }
        });
        return { skuCount, totalQty };
    },

    getWarehouseCategories() {
        const cats = new Set();
        (this.masterBarang || []).forEach(b => {
            if (b && b.kategori) cats.add(b.kategori);
        });
        return Array.from(cats).sort();
    },

    getFilteredWarehouseBarang() {
        const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
        const q = (this.warehouseSearch || '').trim().toLowerCase();
        const cat = this.warehouseCategoryFilter || 'ALL';

        return list.filter(b => {
            if (!b) return false;
            if (cat === 'CLIENT' && !b.isClientSupplied) return false;
            if (cat === 'ACM' && b.isClientSupplied) return false;
            if (!['ALL', 'CLIENT', 'ACM'].includes(cat) && (b.kategori || '') !== cat) return false;
            if (q) {
                const match = (b.kodeBarang || '').toLowerCase().includes(q)
                    || (b.namaBarang || '').toLowerCase().includes(q)
                    || (b.kategori || '').toLowerCase().includes(q)
                    || (b.jenis || '').toLowerCase().includes(q);
                if (!match) return false;
            }
            return true;
        });
    },

    getFilteredWarehouseBarangWithStats() {
        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        const stockMap = this.getWarehouseStockMap(gdgFilter, regFilter);
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();

        const visibleWarehouses = this.getWarehousesByRegion(regFilter, false);
        const perGudangMaps = visibleWarehouses.map(w => ({
            gudang: w,
            map: this.getWarehouseStockMap(w.id, 'ALL')
        }));

        return this.getFilteredWarehouseBarang()
            .map(b => {
                const stats = stockMap[b.kodeBarang] || { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
                if ((Number(stats.stokTersedia) || 0) <= 0) return null;

                const byGudang = [];
                if (gdgFilter === 'ALL') {
                    perGudangMaps.forEach(entry => {
                        const st = entry.map[b.kodeBarang];
                        if (st && st.stokTersedia > 0) {
                            byGudang.push({
                                gudangId: entry.gudang.id,
                                kodeGudang: entry.gudang.kodeGudang,
                                namaGudang: entry.gudang.namaGudang,
                                region: entry.gudang.region,
                                stokTersedia: st.stokTersedia
                            });
                        }
                    });
                }
                const isAdss = this.isAdssCableCode(b.kodeBarang);
                const activeDrums = isAdss
                    ? this.getBarangDrumStats(b.kodeBarang, gdgFilter, regFilter, false).filter(d => d.stokTersedia > 0)
                    : [];
                const emptyDrumsCount = isAdss
                    ? this.getEmptyDrumsForBarang(b.kodeBarang).length
                    : 0;

                const hargaSatuan = canSeePrice ? (Number(b.hargaSatuan) || 0) : 0;
                const nilaiStok = (canSeePrice && !b.isClientSupplied)
                    ? (Math.max(0, stats.stokTersedia) * hargaSatuan)
                    : 0;

                return {
                    ...b,
                    hargaSatuan,
                    nilaiStok,
                    isAdss,
                    activeDrums,
                    emptyDrumsCount,
                    stats,
                    byGudang
                };
            })
            .filter(Boolean);
    },

    getWarehouseSummaryCounts() {
        const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
        const stockMap = this.getWarehouseStockMap(
            this.warehouseGudangFilter || 'ALL',
            this.warehouseRegionFilter || 'ALL'
        );
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        let acmCount = 0;
        let clientCount = 0;
        let emptyCount = 0;
        let totalAssetValue = 0;

        for (const b of list) {
            if (!b) continue;
            if (b.isClientSupplied) clientCount++;
            else acmCount++;
            const st = stockMap[b.kodeBarang]?.stokTersedia ?? 0;
            if (st <= 0) emptyCount++;
            if (canSeePrice && !b.isClientSupplied && st > 0) {
                totalAssetValue += st * (Number(b.hargaSatuan) || 0);
            }
        }
        return {
            total: list.length,
            acmCount,
            clientCount,
            emptyCount,
            totalAssetValue,
            warehouseCount: this.getWarehousesByRegion(this.warehouseRegionFilter || 'ALL', false).length
        };
    },

    getFilteredWarehouseTransactions() {
        const list = Array.isArray(this.warehouseTransactions) ? this.warehouseTransactions : [];
        const prjFilter = this.warehouseMutProjectFilter || 'ALL';
        const typeFilter = this.warehouseMutTypeFilter || 'ALL';
        const gdgFilter = this.warehouseMutGudangFilter || 'ALL';
        const statusFilter = this.warehouseMutStatusFilter || 'ALL';
        return list.filter(tx => {
            if (!tx) return false;
            if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return false;
            if (typeFilter !== 'ALL' && tx.jenisTx !== typeFilter) return false;
            if (gdgFilter !== 'ALL' && tx.gudangId !== gdgFilter && tx.targetGudangId !== gdgFilter) return false;
            if (statusFilter !== 'ALL' && (tx.status || 'Approved') !== statusFilter) return false;
            return true;
        });
    },

    // --- ANTRIAN APPROVAL & REVIEW BAST WAREHOUSE OLEH PROJECT MANAGER ---
    getPendingWarehouseBastApprovals() {
        const map = {};
        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || tx.status !== 'Pending Approval') return;
            const docNo = (tx.noDokumen || tx.id || '').trim();
            if (!docNo) return;
            if (!map[docNo]) {
                const prj = tx.kodeProject ? this.getProjectByCode(tx.kodeProject) : null;
                map[docNo] = {
                    noDokumen: docNo,
                    tanggal: tx.tanggal || '-',
                    jenisTx: tx.jenisTx,
                    jenisLabel: this.getWarehouseTxLabel(tx.jenisTx),
                    gudangId: tx.gudangId || '',
                    gudangLabel: this.getWarehouseLabelShort(tx.gudangId),
                    targetGudangId: tx.targetGudangId || '',
                    targetGudangLabel: tx.targetGudangId ? this.getWarehouseLabelShort(tx.targetGudangId) : '',
                    kodeProject: tx.kodeProject || '',
                    projectName: prj ? prj.projectName : '',
                    subcontId: tx.subcontId || '',
                    subcontName: tx.subcontId ? this.getSubcontName(tx.subcontId) : '',
                    createdBy: tx.createdBy || 'Warehouse',
                    createdAt: tx.createdAt || '',
                    status: 'Pending Approval',
                    itemCount: 0,
                    totalQty: 0,
                    rows: []
                };
            }
            map[docNo].itemCount += 1;
            map[docNo].totalQty += Number(tx.qty) || 0;
            map[docNo].rows.push(tx);
        });
        return Object.values(map).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.noDokumen || '').localeCompare(a.noDokumen || ''));
    },

    openWarehouseBastPreviewModal(txOrDocNo) {
        const payload = this.buildBastDocumentPayload(txOrDocNo);
        if (!payload) {
            this.showToast('Data BAST Warehouse tidak ditemukan.');
            return;
        }
        this.rejectDocBox = { show: false, type: '', reason: '' };
        this.whBastDraft = payload;
        this.modalTitle = 'Detail & Approval BAST Warehouse • ' + payload.noDokumen;
        this.activeModal = 'wh-bast-preview';
        this.scheduleIconRefresh();
    },

    async approveWarehouseBast(noDokumen) {
        if (this.isSavingWarehouse) return;
        const cleanDocNo = String(noDokumen || '').trim();
        if (!cleanDocNo) return;

        if (!this.canApproveWarehouseBast()) {
            this.showToast('Akses ditolak: Persetujuan BAST Warehouse wajib dilakukan oleh Project Manager (PM).');
            return;
        }

        const pendingRows = (this.warehouseTransactions || []).filter(
            tx => tx && (tx.noDokumen || '').trim() === cleanDocNo && tx.status === 'Pending Approval'
        );
        if (pendingRows.length === 0) {
            this.showToast('Tidak ada baris BAST berstatus Pending Approval untuk "' + cleanDocNo + '".');
            return;
        }

        // Validasi ulang kecukupan stok & drum saat Approval
        const outboundNeedBySku = {};
        const outboundNeedByDrum = {};
        for (const r of pendingRows) {
            const qty = Number(r.qty) || 0;
            if (r.jenisTx === 'TRANSFER' || r.jenisTx === 'KELUAR_SUBCONT' || r.jenisTx === 'PENYESUAIAN_KURANG') {
                const skuKey = (r.gudangId || 'ALL') + '::' + r.kodeBarang;
                if (!outboundNeedBySku[skuKey]) {
                    outboundNeedBySku[skuKey] = { gudangId: r.gudangId || 'ALL', kodeBarang: r.kodeBarang, satuan: r.satuan, qty: 0 };
                }
                outboundNeedBySku[skuKey].qty += qty;

                if (r.drumId && this.isAdssCableCode(r.kodeBarang)) {
                    const drumKey = (r.gudangId || 'ALL') + '::' + r.kodeBarang + '::' + r.drumId;
                    if (!outboundNeedByDrum[drumKey]) {
                        outboundNeedByDrum[drumKey] = { gudangId: r.gudangId || 'ALL', kodeBarang: r.kodeBarang, drumId: r.drumId, satuan: r.satuan, qty: 0 };
                    }
                    outboundNeedByDrum[drumKey].qty += qty;
                }
            } else if (r.jenisTx === 'RETURN_SUBCONT' && r.kodeProject && r.subcontId) {
                const subStats = this.getWarehouseSubcontMaterialStats(r.kodeProject, r.subcontId, r.kodeBarang);
                if (subStats.qtyAmbil > 0 && qty > subStats.sisaLapangan) {
                    this.showToast('Gagal Approve: Qty Return "' + r.kodeBarang + '" melebihi sisa material yang diambil Subcont (' + subStats.sisaLapangan + ' ' + r.satuan + ').');
                    return;
                }
            } else if ((r.jenisTx === 'MASUK' || r.jenisTx === 'STOK_AWAL') && r.drumId && this.isAdssCableCode(r.kodeBarang)) {
                const drumInfo = this.getBarangDrumStats(r.kodeBarang, 'ALL', 'ALL', false)
                    .find(d => d.drumId.toUpperCase() === r.drumId.toUpperCase());
                if (drumInfo && drumInfo.globalStock > 0) {
                    this.showToast('Gagal Approve: Drum "' + r.drumId + '" pada "' + r.kodeBarang + '" sudah memiliki stok aktif (' + drumInfo.globalStock + ' ' + r.satuan + ').');
                    return;
                }
            }
        }

        for (const need of Object.values(outboundNeedBySku)) {
            const avail = this.getBarangStockStats(need.kodeBarang, need.gudangId).stokTersedia;
            if (need.qty > avail) {
                this.showToast(
                    'Gagal Approve: Stok Approved "' + need.kodeBarang + '" di ' + this.getWarehouseLabelShort(need.gudangId)
                    + ' tidak mencukupi (Butuh: ' + need.qty + ', Tersedia: ' + avail + ' ' + need.satuan + ').'
                );
                return;
            }
        }

        for (const dNeed of Object.values(outboundNeedByDrum)) {
            const dInfo = this.getBarangDrumStats(dNeed.kodeBarang, dNeed.gudangId, 'ALL', false)
                .find(d => d.drumId.toUpperCase() === dNeed.drumId.toUpperCase());
            const dAvail = dInfo ? dInfo.stokTersedia : 0;
            if (dNeed.qty > dAvail) {
                this.showToast(
                    'Gagal Approve: Stok Drum "' + dNeed.drumId + '" (' + dNeed.kodeBarang + ') tidak mencukupi (Butuh: ' + dNeed.qty + ', Tersedia: ' + dAvail + ' ' + dNeed.satuan + ').'
                );
                return;
            }
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const approverName = this.currentUser || 'Project Manager';
        const approverJabatan = (this.userJabatan || '').trim() || this.currentRole || 'Project Manager';

        const prevStates = pendingRows.map(r => ({
            row: r,
            status: r.status,
            approvedBy: r.approvedBy,
            approvedById: r.approvedById,
            approvedByRole: r.approvedByRole,
            approvedByJabatan: r.approvedByJabatan,
            approvedAt: r.approvedAt,
            rejectedBy: r.rejectedBy,
            rejectedReason: r.rejectedReason
        }));

        pendingRows.forEach(r => {
            r.status = 'Approved';
            r.approvedBy = approverName;
            r.approvedById = this.currentUserId || '';
            r.approvedByRole = this.currentRole || 'Project Manager';
            r.approvedByJabatan = approverJabatan;
            r.approvedAt = nowStr;
            r.rejectedBy = '';
            r.rejectedReason = '';
        });

        this.isSavingWarehouse = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouse_transactions', pendingRows.map(r => this.mapWarehouseTxToDb(r)), 'id');
            }

            const head = pendingRows[0];
            const totalQty = pendingRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'WH_BAST_APPROVED',
                title: 'BAST Warehouse Disetujui PM: ' + cleanDocNo,
                nominal: 0,
                detail: this.getWarehouseTxLabel(head.jenisTx) + ' • ' + pendingRows.length + ' baris (' + totalQty.toLocaleString('id-ID') + ') • Approved oleh: ' + approverName + ' (' + approverJabatan + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['WH', 'SM', 'SPV', 'PM', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) {
                this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            if (this.activeModal === 'wh-bast-preview' && this.whBastDraft?.noDokumen === cleanDocNo) {
                this.whBastDraft = this.buildBastDocumentPayload(cleanDocNo);
            }
            this.rejectDocBox = { show: false, type: '', reason: '' };
            this.showToast('BAST "' + cleanDocNo + '" resmi APPROVED! Stok barang gudang telah terupdate.');
        } catch (err) {
            prevStates.forEach(p => {
                p.row.status = p.status;
                p.row.approvedBy = p.approvedBy;
                p.row.approvedById = p.approvedById;
                p.row.approvedByRole = p.approvedByRole;
                p.row.approvedByJabatan = p.approvedByJabatan;
                p.row.approvedAt = p.approvedAt;
                p.row.rejectedBy = p.rejectedBy;
                p.row.rejectedReason = p.rejectedReason;
            });
            this.showToast('Gagal approve BAST Warehouse: ' + (err.message || err));
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async confirmRejectWarehouseBast() {
        if (this.isSavingWarehouse) return;
        const cleanDocNo = String(this.whBastDraft?.noDokumen || '').trim();
        const reason = (this.rejectDocBox?.reason || '').trim();
        if (!cleanDocNo) return;
        if (!this.canApproveWarehouseBast()) {
            this.showToast('Akses ditolak: Hanya Project Manager / Super Admin yang dapat menolak BAST ini.');
            return;
        }
        if (!reason) {
            this.showToast('Alasan penolakan BAST wajib diisi.');
            return;
        }

        const pendingRows = (this.warehouseTransactions || []).filter(
            tx => tx && (tx.noDokumen || '').trim() === cleanDocNo && tx.status === 'Pending Approval'
        );
        if (pendingRows.length === 0) {
            this.showToast('Tidak ada baris BAST berstatus Pending Approval untuk ditolak.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const rejecterLabel = (this.currentUser || 'PM') + (this.userJabatan ? ' (' + this.userJabatan + ')' : '');

        const prevStates = pendingRows.map(r => ({
            row: r,
            status: r.status,
            rejectedBy: r.rejectedBy,
            rejectedReason: r.rejectedReason
        }));

        pendingRows.forEach(r => {
            r.status = 'Rejected';
            r.rejectedBy = rejecterLabel;
            r.rejectedReason = reason;
        });

        this.isSavingWarehouse = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouse_transactions', pendingRows.map(r => this.mapWarehouseTxToDb(r)), 'id');
            }

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'WH_BAST_REJECTED',
                title: 'BAST Warehouse Ditolak PM: ' + cleanDocNo,
                nominal: 0,
                detail: 'Alasan: ' + reason + ' • Oleh: ' + rejecterLabel,
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['WH', 'SM', 'SPV', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) {
                this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.whBastDraft = this.buildBastDocumentPayload(cleanDocNo);
            this.rejectDocBox = { show: false, type: '', reason: '' };
            this.showToast('BAST "' + cleanDocNo + '" ditolak. Stok gudang tidak berubah.');
        } catch (err) {
            prevStates.forEach(p => {
                p.row.status = p.status;
                p.row.rejectedBy = p.rejectedBy;
                p.row.rejectedReason = p.rejectedReason;
            });
            this.showToast('Gagal menolak BAST Warehouse: ' + (err.message || err));
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    getWarehouseSubcontMaterialStats(kodeProject, subcontId, kodeBarang) {
        if (!kodeProject || !subcontId || !kodeBarang) {
            return { qtyAmbil: 0, qtyReturn: 0, sisaLapangan: 0 };
        }
        let qtyAmbil = 0;
        let qtyReturn = 0;
        (this.warehouseTransactions || []).forEach(tx => {
            if (!this.isWarehouseTxApproved(tx)) return;
            if (tx.kodeProject !== kodeProject || tx.subcontId !== subcontId || tx.kodeBarang !== kodeBarang) return;
            const q = Number(tx.qty) || 0;
            if (tx.jenisTx === 'KELUAR_SUBCONT') qtyAmbil += q;
            else if (tx.jenisTx === 'RETURN_SUBCONT') qtyReturn += q;
        });
        return {
            qtyAmbil,
            qtyReturn,
            sisaLapangan: Math.max(0, qtyAmbil - qtyReturn)
        };
    },

    getWarehouseProjectSubcontSummary() {
        const grouped = {};
        const gdgFilter = this.warehouseMutGudangFilter || 'ALL';

        (this.warehouseTransactions || []).forEach(tx => {
            if (!this.isWarehouseTxApproved(tx)) return;
            if (!tx.kodeProject || !tx.subcontId || !tx.kodeBarang) return;
            if (this.warehouseMutProjectFilter !== 'ALL' && tx.kodeProject !== this.warehouseMutProjectFilter) return;
            if (gdgFilter !== 'ALL' && tx.gudangId !== gdgFilter) return;
            if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;

            const key = tx.kodeProject + '::' + tx.subcontId + '::' + tx.kodeBarang;
            if (!grouped[key]) {
                grouped[key] = {
                    key,
                    kodeProject: tx.kodeProject,
                    subcontId: tx.subcontId,
                    gudangId: tx.gudangId || '',
                    kodeBarang: tx.kodeBarang,
                    namaBarang: tx.namaBarang,
                    satuan: tx.satuan,
                    qtyAmbil: 0,
                    qtyReturn: 0,
                    qtyTerpasangRekon: 0
                };
            }
            const q = Number(tx.qty) || 0;
            if (tx.jenisTx === 'KELUAR_SUBCONT') grouped[key].qtyAmbil += q;
            if (tx.jenisTx === 'RETURN_SUBCONT') grouped[key].qtyReturn += q;
        });

        (this.rekonMaterials || []).forEach(rm => {
            const key = rm.kodeProject + '::' + rm.subcontId + '::' + rm.kodeBarang;
            if (grouped[key]) {
                grouped[key].qtyTerpasangRekon += Number(rm.qtyTerpasang) || 0;
            }
        });

        return Object.values(grouped).map(r => ({
            ...r,
            sisaBelumRekon: Math.max(0, r.qtyAmbil - r.qtyReturn - r.qtyTerpasangRekon)
        }));
    },

    getWarehouseTxLabel(jenisTx) {
        const map = {
            'STOK_AWAL': 'Stok Awal Gudang',
            'MASUK': 'Barang Masuk (Inbound)',
            'KELUAR_SUBCONT': 'BAST Keluar (Subcont)',
            'RETURN_SUBCONT': 'Return dari Subcont',
            'TRANSFER': 'Transfer Antar Gudang',
            'PENYESUAIAN_KURANG': 'Penyesuaian (-)'
        };
        return map[jenisTx] || jenisTx;
    },

    getWarehouseTxBadgeClass(jenisTx) {
        if (jenisTx === 'MASUK' || jenisTx === 'STOK_AWAL') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
        if (jenisTx === 'KELUAR_SUBCONT') return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
        if (jenisTx === 'RETURN_SUBCONT') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        if (jenisTx === 'TRANSFER') return 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30';
        return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
    },

    autoGenerateWarehouseDocNo(jenisTx, dateStr = '', remoteRows = null) {
        const prefixMap = {
            'STOK_AWAL': 'WH-INIT-',
            'MASUK': 'WH-IN-',
            'KELUAR_SUBCONT': 'BAST-OUT-',
            'RETURN_SUBCONT': 'BAST-RET-',
            'TRANSFER': 'WH-TRF-',
            'PENYESUAIAN_KURANG': 'WH-ADJ-'
        };
        const prefix = prefixMap[jenisTx] || 'WH-TX-';
        const d = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = d.length >= 6 ? d.slice(2, 6) : (String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0'));
        const fullPrefix = prefix + yymm + '-';
        const fullPrefixUpper = fullPrefix.toUpperCase();

        let maxSeq = 0;
        const usedNumbers = new Set();

        const inspectDocNo = (rawNo) => {
            const no = String(rawNo || '').trim();
            if (!no) return;
            const upper = no.toUpperCase();
            usedNumbers.add(upper);
            if (upper.startsWith(fullPrefixUpper)) {
                const tail = upper.slice(fullPrefixUpper.length);
                const m = tail.match(/^(\d+)$/);
                if (m) {
                    const seq = parseInt(m[1], 10);
                    if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
                }
            }
        };

        (this.warehouseTransactions || []).forEach(tx => inspectDocNo(tx.noDokumen));
        if (Array.isArray(remoteRows)) {
            remoteRows.forEach(r => inspectDocNo(r.no_dokumen ?? r.noDokumen));
        }

        let nextSeq = maxSeq + 1;
        let candidate = fullPrefix + String(nextSeq).padStart(3, '0');
        while (usedNumbers.has(candidate.toUpperCase())) {
            nextSeq += 1;
            candidate = fullPrefix + String(nextSeq).padStart(3, '0');
        }
        return candidate;
    },

    regenerateWarehouseDocNo() {
        if (!this.formWarehouseTx) return;
        const nextNo = this.autoGenerateWarehouseDocNo(
            this.formWarehouseTx.jenisTx,
            this.formWarehouseTx.tanggal
        );
        this.formWarehouseTx.noDokumen = nextNo;
        this.formWarehouseTx._autoNoDokumen = nextNo;
        this.showToast('Nomor dokumen otomatis diset: ' + nextNo);
    },

    // --- CRUD MASTER GUDANG PER REGIONAL ---
    openGudangModal() {
        this.warehouseFormError = '';
        this.modalTitle = 'Tambah Gudang Baru (Regional)';
        this.formGudang = {
            isEdit: false,
            id: '',
            kodeGudang: '',
            namaGudang: '',
            region: this.isRegionRestricted() ? this.getDefaultUserRegion() : (this.warehouseRegionFilter !== 'ALL' ? this.warehouseRegionFilter : 'Palembang'),
            alamat: '',
            pic: ''
        };
        this.activeModal = 'wh-gudang';
        this.scheduleIconRefresh();
    },

    openEditGudangModal(w) {
        this.warehouseFormError = '';
        this.modalTitle = 'Edit Data Gudang • ' + w.kodeGudang;
        this.formGudang = {
            isEdit: true,
            id: w.id,
            kodeGudang: w.kodeGudang || '',
            namaGudang: w.namaGudang || '',
            region: w.region || '',
            alamat: w.alamat || '',
            pic: w.pic || ''
        };
        this.activeModal = 'wh-gudang';
        this.scheduleIconRefresh();
    },

    async saveGudang() {
        if (this.isSavingWarehouse) return;
        this.warehouseFormError = '';

        const kodeGudang = (this.formGudang.kodeGudang || '').trim().toUpperCase();
        const namaGudang = (this.formGudang.namaGudang || '').trim();
        const region = (this.formGudang.region || '').trim();

        if (!kodeGudang || !namaGudang || !region) {
            this.warehouseFormError = 'Kode Gudang, Nama Gudang, dan Regional wajib diisi.';
            return;
        }
        if (this.isRegionRestricted() && !this.isRegionAllowed(region)) {
            this.warehouseFormError = 'Regional gudang harus sesuai wilayah akses Anda (' + this.getUserAllowedRegions().join(', ') + ').';
            return;
        }
        if (!this.formGudang.isEdit && (this.allWarehouses || this.warehouses || []).some(w => (w.kodeGudang || '').toUpperCase() === kodeGudang)) {
            this.warehouseFormError = 'Kode Gudang "' + kodeGudang + '" sudah terdaftar.';
            return;
        }

        const obj = {
            id: this.formGudang.id || ('GDG-' + Date.now()),
            kodeGudang,
            namaGudang,
            region,
            alamat: (this.formGudang.alamat || '').trim(),
            pic: (this.formGudang.pic || '').trim()
        };

        this.isSavingWarehouse = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouses', [this.mapWarehouseToDb(obj)], 'id');
            }
            if (!Array.isArray(this.allWarehouses)) this.allWarehouses = [];
            const allIdx = this.allWarehouses.findIndex(w => w.id === obj.id);
            if (allIdx !== -1) this.allWarehouses[allIdx] = obj;
            else this.allWarehouses.push(obj);

            if (!Array.isArray(this.warehouses)) this.warehouses = [];
            const idx = this.warehouses.findIndex(w => w.id === obj.id);
            if (idx !== -1) this.warehouses[idx] = obj;
            else if (!this.isRegionRestricted() || this.isRegionAllowed(obj.region)) this.warehouses.push(obj);

            this.activeModal = '';
            this.showToast('Gudang "' + obj.kodeGudang + ' - ' + obj.namaGudang + '" tersimpan ke Supabase!');
        } catch (err) {
            this.warehouseFormError = 'Gagal simpan gudang ke Supabase: ' + (err.message || err);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async deleteGudang(id) {
        const used = (this.warehouseTransactions || []).some(tx => tx.gudangId === id || tx.targetGudangId === id);
        if (used) {
            this.showToast('Tidak dapat menghapus gudang karena sudah memiliki riwayat transaksi.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('warehouses', 'id', id);
            }
            this.allWarehouses = (this.allWarehouses || []).filter(w => w.id !== id);
            this.warehouses = (this.warehouses || []).filter(w => w.id !== id);
            if (this.warehouseGudangFilter === id) this.warehouseGudangFilter = 'ALL';
            if (this.warehouseMutGudangFilter === id) this.warehouseMutGudangFilter = 'ALL';
            this.showToast('Gudang berhasil dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus gudang: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- CRUD MASTER BARANG ---
    openBarangModal() {
        this.warehouseFormError = '';
        this.modalTitle = 'Tambah Master Barang Gudang';
        const defGudang = (this.warehouseGudangFilter && this.warehouseGudangFilter !== 'ALL')
            ? this.warehouseGudangFilter
            : (this.warehouses?.[0]?.id || '');
        this.formBarang = {
            isEdit: false,
            kodeBarang: '',
            kategori: 'Kabel FO',
            jenis: 'Material ACM',
            namaBarang: '',
            isClientSupplied: false,
            sat: 'Meter',
            hargaSatuan: 0,
            stokAwal: 0,
            gudangId: defGudang
        };
        this.activeModal = 'wh-barang';
        this.scheduleIconRefresh();
    },

    openEditBarangModal(item) {
        this.warehouseFormError = '';
        this.modalTitle = 'Edit Master Barang • ' + item.kodeBarang;
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        this.formBarang = {
            isEdit: true,
            kodeBarang: item.kodeBarang,
            kategori: item.kategori || 'Kabel FO',
            jenis: item.isClientSupplied ? 'Material Klien' : (item.jenis || 'Material ACM'),
            namaBarang: item.namaBarang || '',
            isClientSupplied: Boolean(item.isClientSupplied),
            sat: item.sat || 'Meter',
            hargaSatuan: canSeePrice ? (Number(item.hargaSatuan) || 0) : 0,
            stokAwal: 0,
            gudangId: ''
        };
        this.activeModal = 'wh-barang';
        this.scheduleIconRefresh();
    },

    async saveBarang() {
        if (this.isSavingWarehouse) return;
        this.warehouseFormError = '';

        const kode = (this.formBarang.kodeBarang || '').trim().toUpperCase();
        const nama = (this.formBarang.namaBarang || '').trim();
        const kategori = (this.formBarang.kategori || '').trim();
        const jenis = (this.formBarang.jenis || 'Material ACM').trim();
        const sat = (this.formBarang.sat || 'Unit').trim();
        const isClientSupplied = jenis === 'Material Klien' || Boolean(this.formBarang.isClientSupplied);
        const stokAwal = Number(this.formBarang.stokAwal) || 0;
        const gudangId = this.formBarang.gudangId || this.warehouses?.[0]?.id || '';

        const existingItem = (this.masterBarang || []).find(b => b.kodeBarang.toUpperCase() === kode);
        const canEditPrice = typeof this.canEditWarehousePrice === 'function' && this.canEditWarehousePrice();
        let hargaSatuan = existingItem ? (Number(existingItem.hargaSatuan) || 0) : 0;
        if (canEditPrice) {
            const rawPrice = Number(String(this.formBarang.hargaSatuan ?? '').replace(',', '.'));
            if (Number.isFinite(rawPrice) && rawPrice < 0) {
                this.warehouseFormError = 'Harga Satuan tidak boleh bernilai minus.';
                return;
            }
            hargaSatuan = Number.isFinite(rawPrice) ? rawPrice : 0;
        }

        if (!kode || !nama) {
            this.warehouseFormError = 'Kode Barang dan Nama Barang wajib diisi.';
            return;
        }
        if (!this.formBarang.isEdit && existingItem) {
            this.warehouseFormError = 'Kode Barang "' + kode + '" sudah terdaftar!';
            return;
        }
        if (!this.formBarang.isEdit && stokAwal > 0 && (this.warehouses || []).length > 0 && !gudangId) {
            this.warehouseFormError = 'Pilih Gudang penempatan untuk saldo stok awal.';
            return;
        }

        const itemObj = {
            kodeBarang: kode,
            kategori: kategori || 'Umum',
            jenis: isClientSupplied ? 'Material Klien' : jenis,
            namaBarang: nama,
            isClientSupplied,
            sat,
            hargaSatuan
        };

        this.isSavingWarehouse = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('master_barang', [this.mapBarangToDb(itemObj)], 'kode_barang');
            }

            if (!Array.isArray(this.masterBarang)) this.masterBarang = [];
            if (this.formBarang.isEdit) {
                const idx = this.masterBarang.findIndex(b => b.kodeBarang === kode);
                if (idx !== -1) this.masterBarang[idx] = itemObj;
            } else {
                this.masterBarang.push(itemObj);

                if (stokAwal > 0) {
                    const docNo = this.autoGenerateWarehouseDocNo('STOK_AWAL');
                    const nowStr = new Date().toLocaleString('id-ID');
                    const today = new Date().toISOString().split('T')[0];
                    const baseTs = Date.now();
                    let initRows = [];

                    const baseFields = {
                        tanggal: today,
                        jenisTx: 'STOK_AWAL',
                        gudangId,
                        targetGudangId: '',
                        kodeBarang: kode,
                        namaBarang: nama,
                        satuan: sat,
                        kodeProject: '',
                        subcontId: '',
                        segmen: '',
                        noDokumen: docNo,
                        keterangan: 'Saldo awal saat registrasi Master Barang' + (gudangId ? (' (' + this.getWarehouseName(gudangId) + ')') : ''),
                        createdBy: this.currentUser || 'Warehouse',
                        createdAt: nowStr,
                        status: 'Pending Approval',
                        approvedBy: '',
                        approvedById: '',
                        approvedByRole: '',
                        approvedByJabatan: '',
                        approvedAt: '',
                        rejectedBy: '',
                        rejectedReason: ''
                    };

                    if (this.isAdssCableCode(kode)) {
                        const splits = this.buildAutoInboundDrumSplit(kode, stokAwal, true);
                        initRows = splits.map((sp, i) => ({
                            ...baseFields,
                            id: 'WH-' + baseTs + '-' + i,
                            drumId: sp.drumId,
                            qty: sp.qty
                        }));
                    } else {
                        initRows = [{
                            ...baseFields,
                            id: 'WH-' + baseTs,
                            drumId: '',
                            qty: stokAwal
                        }];
                    }

                    if (supabaseClient) {
                        await this.upsertRows('warehouse_transactions', initRows.map(r => this.mapWarehouseTxToDb(r)), 'id').catch(() => {});
                    }
                    if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
                    for (let i = initRows.length - 1; i >= 0; i--) {
                        this.warehouseTransactions.unshift(initRows[i]);
                    }

                    const notif = {
                        id: 'NTF-' + Date.now(),
                        type: 'WH_BAST_SUBMITTED',
                        title: 'Approval BAST Stok Awal Warehouse: ' + docNo,
                        nominal: 0,
                        detail: kode + ' (' + stokAwal + ' ' + sat + ') • Menunggu Approval Project Manager',
                        timestamp: nowStr,
                        isRead: false,
                        targetRoles: ['PM', 'SUPER_ADMIN'],
                        createdById: this.currentUserId || '',
                        readBy: []
                    };
                    if (supabaseClient) {
                        this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                    }
                    if (!Array.isArray(this.notifications)) this.notifications = [];
                    this.notifications.unshift(notif);
                }
            }

            this.activeModal = '';
            this.showToast(
                (!this.formBarang.isEdit && stokAwal > 0)
                    ? ('Master Barang "' + kode + '" disimpan! Saldo stok awal menunggu Approval PM.')
                    : ('Master Barang "' + kode + '" berhasil disimpan ke Supabase!')
            );
        } catch (err) {
            this.warehouseFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async deleteBarang(kodeBarang) {
        const usedInTx = (this.warehouseTransactions || []).some(tx => tx.kodeBarang === kodeBarang);
        const usedInRekon = (this.rekonMaterials || []).some(rm => rm.kodeBarang === kodeBarang);
        if (usedInTx || usedInRekon) {
            this.showToast('Tidak dapat menghapus "' + kodeBarang + '" karena sudah tercatat dalam transaksi gudang / rekon material.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('master_barang', 'kode_barang', kodeBarang);
            }
            this.masterBarang = (this.masterBarang || []).filter(b => b.kodeBarang !== kodeBarang);
            this.showToast('Barang "' + kodeBarang + '" berhasil dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus barang: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MULTI-ITEM SEARCHABLE DROPDOWN & DRUM LOGISTICS UNTUK MODAL MUTASI ---
    getFilteredBarangForTxModal() {
        const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
        const q = (this.formWarehouseTx?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(b => {
            if (!b) return false;
            return (b.kodeBarang || '').toLowerCase().includes(q)
                || (b.namaBarang || '').toLowerCase().includes(q)
                || (b.kategori || '').toLowerCase().includes(q)
                || (b.jenis || '').toLowerCase().includes(q);
        });
    },

    isBarangSelectedInTxModal(kodeBarang) {
        return Array.isArray(this.formWarehouseTx?.items)
            && this.formWarehouseTx.items.some(it => it.kodeBarang === kodeBarang);
    },

    buildTxItemDraft(b, presetQty = '') {
        const isAdss = this.isAdssCableCode(b.kodeBarang);
        const item = {
            kodeBarang: b.kodeBarang,
            namaBarang: b.namaBarang,
            satuan: b.sat || 'Unit',
            isClientSupplied: Boolean(b.isClientSupplied),
            isAdss,
            qty: presetQty !== '' && presetQty !== undefined ? presetQty : '',
            drumAllocations: [],
            drumPicks: [],
            takenDrums: [],
            returnDrumId: ''
        };
        this.syncWarehouseTxItemDrums(item, true);
        return item;
    },

    toggleBarangInTxModal(b) {
        if (!b || !this.formWarehouseTx) return;
        this.warehouseFormError = '';
        if (!Array.isArray(this.formWarehouseTx.items)) this.formWarehouseTx.items = [];
        const idx = this.formWarehouseTx.items.findIndex(it => it.kodeBarang === b.kodeBarang);
        if (idx !== -1) {
            this.formWarehouseTx.items.splice(idx, 1);
        } else {
            this.formWarehouseTx.items.push(this.buildTxItemDraft(b));
        }
        this.scheduleIconRefresh();
    },

    removeBarangFromTxModal(kodeBarang) {
        if (!Array.isArray(this.formWarehouseTx?.items)) return;
        this.formWarehouseTx.items = this.formWarehouseTx.items.filter(it => it.kodeBarang !== kodeBarang);
    },

    hasAdssItemInTxModal() {
        return Array.isArray(this.formWarehouseTx?.items) && this.formWarehouseTx.items.some(it => it.isAdss);
    },

    syncWarehouseTxItemDrums(item, resetPicks = false) {
        if (!item) return;
        const f = this.formWarehouseTx || {};
        const jenis = f.jenisTx || 'MASUK';
        const gudangId = f.gudangId || 'ALL';

        if (!item.isAdss) {
            item.drumAllocations = [];
            item.drumPicks = [];
            item.takenDrums = [];
            return;
        }

        if (jenis === 'MASUK' || jenis === 'STOK_AWAL') {
            item.drumPicks = [];
            item.takenDrums = [];
            item.drumAllocations = this.buildAutoInboundDrumSplit(
                item.kodeBarang,
                item.qty,
                f.drumReuseEmpty !== false
            );
        } else if (jenis === 'KELUAR_SUBCONT' || jenis === 'TRANSFER' || jenis === 'PENYESUAIAN_KURANG') {
            item.drumAllocations = [];
            item.takenDrums = [];
            const activeDrums = this.getActiveDrumsForBarang(item.kodeBarang, gudangId);
            const prevPickMap = {};
            if (!resetPicks && Array.isArray(item.drumPicks)) {
                item.drumPicks.forEach(p => { prevPickMap[p.drumId] = p.takeQty; });
            }
            item.drumPicks = activeDrums.map(d => ({
                drumId: d.drumId,
                isLegacyUntracked: Boolean(d.isLegacyUntracked),
                available: d.stokTersedia,
                takeQty: prevPickMap[d.drumId] !== undefined ? prevPickMap[d.drumId] : 0
            }));
            if (resetPicks && (Number(String(item.qty ?? '').replace(',', '.')) || 0) > 0) {
                this.distributeOutboundQtyToDrums(item);
            }
        } else if (jenis === 'RETURN_SUBCONT') {
            item.drumAllocations = [];
            item.drumPicks = [];
            const taken = this.getSubcontTakenDrumsForMaterial(f.kodeProject, f.subcontId, item.kodeBarang);
            item.takenDrums = taken;
            if (!item.returnDrumId) {
                const withRem = taken.find(d => d.remaining > 0) || taken[0];
                if (withRem) {
                    item.returnDrumId = withRem.drumId;
                } else {
                    const existing = this.getBarangDrumStats(item.kodeBarang, 'ALL', 'ALL', false);
                    item.returnDrumId = existing.length > 0 ? existing[0].drumId : 'Drum01';
                }
            }
        }
    },

    distributeOutboundQtyToDrums(item) {
        if (!item || !item.isAdss || !Array.isArray(item.drumPicks)) return;
        let remaining = Number(String(item.qty ?? '').replace(',', '.')) || 0;
        if (remaining < 0) remaining = 0;

        item.drumPicks.forEach(p => {
            if (remaining <= 0.0001) {
                p.takeQty = 0;
                return;
            }
            const take = Math.min(p.available, Math.round(remaining * 10000) / 10000);
            p.takeQty = take;
            remaining = Math.round((remaining - take) * 10000) / 10000;
        });
    },

    onWarehouseTxItemQtyChange(item) {
        if (!item) return;
        this.warehouseFormError = '';
        const jenis = this.formWarehouseTx?.jenisTx || 'MASUK';
        if (!item.isAdss) return;

        if (jenis === 'MASUK' || jenis === 'STOK_AWAL') {
            item.drumAllocations = this.buildAutoInboundDrumSplit(
                item.kodeBarang,
                item.qty,
                this.formWarehouseTx.drumReuseEmpty !== false
            );
        } else if (jenis === 'KELUAR_SUBCONT' || jenis === 'TRANSFER' || jenis === 'PENYESUAIAN_KURANG') {
            this.distributeOutboundQtyToDrums(item);
        }
    },

    onWarehouseTxInboundDrumEdit(item) {
        if (!
