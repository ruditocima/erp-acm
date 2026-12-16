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
        if (!item || !Array.isArray(item.drumAllocations)) return;
        this.warehouseFormError = '';
        const sum = item.drumAllocations.reduce((s, d) => {
            const q = Number(String(d.qty ?? '').replace(',', '.')) || 0;
            return s + (q > 0 ? q : 0);
        }, 0);
        item.qty = Math.round(sum * 10000) / 10000;
    },

    onWarehouseTxDrumPickEdit(item) {
        if (!item || !Array.isArray(item.drumPicks)) return;
        this.warehouseFormError = '';
        const sum = item.drumPicks.reduce((s, p) => {
            const q = Number(String(p.takeQty ?? '').replace(',', '.')) || 0;
            return s + (q > 0 ? q : 0);
        }, 0);
        item.qty = Math.round(sum * 10000) / 10000;
    },

    setWarehouseTxDrumPickMax(item, pick) {
        if (!pick) return;
        pick.takeQty = pick.available;
        this.onWarehouseTxDrumPickEdit(item);
    },

    clearWarehouseTxDrumPick(item, pick) {
        if (!pick) return;
        pick.takeQty = 0;
        this.onWarehouseTxDrumPickEdit(item);
    },

    onWarehouseTxGudangOrModeChange() {
        this.warehouseFormError = '';
        const items = Array.isArray(this.formWarehouseTx?.items) ? this.formWarehouseTx.items : [];
        items.forEach(it => this.syncWarehouseTxItemDrums(it, true));
    },

    // --- TRANSAKSI MUTASI GUDANG & TRANSFER ---
    openWarehouseTxModal(defaultType = 'MASUK', preset = null) {
        this.warehouseFormError = '';
        const today = new Date().toISOString().split('T')[0];
        const defGudang = preset?.gudangId
            || (this.warehouseGudangFilter && this.warehouseGudangFilter !== 'ALL' ? this.warehouseGudangFilter : '')
            || (this.warehouseMutGudangFilter && this.warehouseMutGudangFilter !== 'ALL' ? this.warehouseMutGudangFilter : '')
            || (this.warehouses?.[0]?.id || '');

        const autoNo = this.autoGenerateWarehouseDocNo(defaultType, today);

        this.modalTitle = 'Catat Mutasi Gudang (' + this.getWarehouseTxLabel(defaultType) + ')';
        this.formWarehouseTx = {
            tanggal: today,
            jenisTx: defaultType,
            gudangId: defGudang,
            targetGudangId: preset?.targetGudangId || '',
            kodeProject: preset?.kodeProject || '',
            subcontId: preset?.subcontId || '',
            segmen: preset?.segmen || '',
            noDokumen: autoNo,
            _autoNoDokumen: autoNo,
            keterangan: '',
            searchQuery: '',
            dropdownOpen: false,
            drumReuseEmpty: true,
            items: []
        };

        if (preset?.kodeBarang) {
            const brg = (this.masterBarang || []).find(b => b.kodeBarang === preset.kodeBarang);
            if (brg) {
                const initQty = preset.sisaBelumRekon && preset.sisaBelumRekon > 0 ? preset.sisaBelumRekon : '';
                this.formWarehouseTx.items.push(this.buildTxItemDraft(brg, initQty));
            }
        }

        this.activeModal = 'wh-tx';
        this.scheduleIconRefresh();
    },

    onWarehouseTxTypeChange() {
        this.warehouseFormError = '';
        const autoNo = this.autoGenerateWarehouseDocNo(
            this.formWarehouseTx.jenisTx,
            this.formWarehouseTx.tanggal
        );
        this.formWarehouseTx.noDokumen = autoNo;
        this.formWarehouseTx._autoNoDokumen = autoNo;
        this.modalTitle = 'Catat Mutasi Gudang (' + this.getWarehouseTxLabel(this.formWarehouseTx.jenisTx) + ')';
        if (this.formWarehouseTx.jenisTx !== 'KELUAR_SUBCONT' && this.formWarehouseTx.jenisTx !== 'RETURN_SUBCONT') {
            this.formWarehouseTx.kodeProject = '';
            this.formWarehouseTx.subcontId = '';
        }
        if (this.formWarehouseTx.jenisTx !== 'TRANSFER') {
            this.formWarehouseTx.targetGudangId = '';
        }
        (this.formWarehouseTx.items || []).forEach(it => this.syncWarehouseTxItemDrums(it, true));
    },

    onWarehouseTxDateChange() {
        if (!this.formWarehouseTx) return;
        const curNo = (this.formWarehouseTx.noDokumen || '').trim();
        if (!curNo || curNo === (this.formWarehouseTx._autoNoDokumen || '')) {
            const autoNo = this.autoGenerateWarehouseDocNo(
                this.formWarehouseTx.jenisTx,
                this.formWarehouseTx.tanggal
            );
            this.formWarehouseTx.noDokumen = autoNo;
            this.formWarehouseTx._autoNoDokumen = autoNo;
        }
    },

    selectProjectForWarehouseTx(kodeProject) {
        this.warehouseFormError = '';
        this.formWarehouseTx.kodeProject = kodeProject || '';
        const prj = this.getProjectByCode(this.formWarehouseTx.kodeProject);
        if (prj && Array.isArray(prj.subcontIds) && prj.subcontIds.length > 0) {
            if (!this.formWarehouseTx.subcontId || !prj.subcontIds.includes(this.formWarehouseTx.subcontId)) {
                this.formWarehouseTx.subcontId = prj.subcontIds[0];
            }
        }
        if (this.formWarehouseTx.jenisTx === 'RETURN_SUBCONT') {
            (this.formWarehouseTx.items || []).forEach(it => {
                it.returnDrumId = '';
                this.syncWarehouseTxItemDrums(it, false);
            });
        }
    },

    onWarehouseTxSubcontChange() {
        this.warehouseFormError = '';
        if (this.formWarehouseTx.jenisTx === 'RETURN_SUBCONT') {
            (this.formWarehouseTx.items || []).forEach(it => {
                it.returnDrumId = '';
                this.syncWarehouseTxItemDrums(it, false);
            });
        }
    },

    getSelectableSubcontsForWarehouseTx() {
        const all = Array.isArray(this.subconts) ? this.subconts : [];
        const prj = this.getProjectByCode(this.formWarehouseTx?.kodeProject);
        if (prj && Array.isArray(prj.subcontIds) && prj.subcontIds.length > 0) {
            const assigned = all.filter(s => prj.subcontIds.includes(s.id));
            const others = all.filter(s => !prj.subcontIds.includes(s.id));
            return [...assigned, ...others];
        }
        return all;
    },

    async saveWarehouseTx(downloadPdfAfter = false) {
        if (this.isSavingWarehouse) return;
        this.warehouseFormError = '';

        const f = this.formWarehouseTx;
        const items = Array.isArray(f.items) ? f.items : [];

        if ((this.warehouses || []).length > 0 && !f.gudangId) {
            this.warehouseFormError = f.jenisTx === 'TRANSFER'
                ? 'Pilih Gudang Asal terlebih dahulu.'
                : 'Pilih Gudang transaksi terlebih dahulu.';
            return;
        }
        if (f.jenisTx === 'TRANSFER') {
            if (!f.targetGudangId) {
                this.warehouseFormError = 'Pilih Gudang Tujuan untuk transaksi Transfer.';
                return;
            }
            if (f.targetGudangId === f.gudangId) {
                this.warehouseFormError = 'Gudang Asal dan Gudang Tujuan tidak boleh sama.';
                return;
            }
        }
        if (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'RETURN_SUBCONT') {
            if (!f.kodeProject || !f.subcontId) {
                this.warehouseFormError = 'Project dan Tim Subcont wajib dipilih untuk BAST Keluar / Return Subcont.';
                return;
            }
        }
        if (items.length === 0) {
            this.warehouseFormError = 'Pilih minimal 1 Material dari daftar barang terlebih dahulu.';
            return;
        }

        const rowsToBuild = [];
        for (const it of items) {
            const qty = Number(String(it.qty ?? '').replace(',', '.')) || 0;
            if (qty <= 0) {
                this.warehouseFormError = 'Jumlah (Qty) untuk material "' + it.kodeBarang + '" harus lebih besar dari 0.';
                return;
            }

            if (f.jenisTx === 'TRANSFER' || f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'PENYESUAIAN_KURANG') {
                const stats = this.getBarangStockStats(it.kodeBarang, f.gudangId || 'ALL');
                if (qty > stats.stokTersedia) {
                    const scopeLabel = f.gudangId ? ('di ' + this.getWarehouseLabelShort(f.gudangId) + ' ') : '';
                    this.warehouseFormError = 'Stok Approved "' + it.kodeBarang + '" ' + scopeLabel + 'tidak mencukupi! Tersedia: ' + stats.stokTersedia + ' ' + it.satuan;
                    return;
                }
            }

            if (f.jenisTx === 'RETURN_SUBCONT') {
                const subStats = this.getWarehouseSubcontMaterialStats(f.kodeProject, f.subcontId, it.kodeBarang);
                if (subStats.qtyAmbil > 0 && qty > subStats.sisaLapangan) {
                    this.warehouseFormError = 'Qty Return "' + it.kodeBarang + '" (' + qty + ') melebihi sisa material yang diambil Subcont (' + subStats.sisaLapangan + ' ' + it.satuan + ').';
                    return;
                }
            }

            if (it.isAdss) {
                if (f.jenisTx === 'MASUK' || f.jenisTx === 'STOK_AWAL') {
                    const allocs = Array.isArray(it.drumAllocations) ? it.drumAllocations : [];
                    if (allocs.length === 0) {
                        this.warehouseFormError = 'Alokasi Drum untuk kabel "' + it.kodeBarang + '" belum terbentuk.';
                        return;
                    }
                    const existingDrumMap = {};
                    this.getBarangDrumStats(it.kodeBarang, 'ALL', 'ALL', true).forEach(d => {
                        existingDrumMap[d.drumId.toUpperCase()] = Math.max(d.globalStock, d.pendingInbound || 0);
                    });
                    const seenIds = new Set();
                    for (const al of allocs) {
                        const cleanDrum = (al.drumId || '').trim();
                        const dQty = Number(String(al.qty ?? '').replace(',', '.')) || 0;
                        if (!cleanDrum || dQty <= 0) {
                            this.warehouseFormError = 'Setiap baris ID Drum dan Qty pada "' + it.kodeBarang + '" wajib diisi (> 0).';
                            return;
                        }
                        if (dQty > this.getAdssDrumCapacity()) {
                            this.warehouseFormError = 'Kapasitas 1 Drum kabel ADSS maksimal ' + this.getAdssDrumCapacity() + ' meter (' + cleanDrum + ' = ' + dQty + ').';
                            return;
                        }
                        const upperDrum = cleanDrum.toUpperCase();
                        if (seenIds.has(upperDrum)) {
                            this.warehouseFormError = 'ID Drum "' + cleanDrum + '" duplikat pada item "' + it.kodeBarang + '".';
                            return;
                        }
                        seenIds.add(upperDrum);
                        if ((existingDrumMap[upperDrum] || 0) > 0) {
                            this.warehouseFormError = 'Drum "' + cleanDrum + '" sudah memiliki stok / antrian masuk ' + existingDrumMap[upperDrum] + ' ' + it.satuan + '. Buat ID Drum baru.';
                            return;
                        }
                        rowsToBuild.push({
                            kodeBarang: it.kodeBarang,
                            namaBarang: it.namaBarang,
                            satuan: it.satuan,
                            drumId: cleanDrum,
                            qty: dQty
                        });
                    }
                } else if (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'TRANSFER' || f.jenisTx === 'PENYESUAIAN_KURANG') {
                    const picks = (Array.isArray(it.drumPicks) ? it.drumPicks : []).filter(p => (Number(String(p.takeQty ?? '').replace(',', '.')) || 0) > 0);
                    if (picks.length === 0) {
                        this.warehouseFormError = 'Pilih minimal 1 ID Drum yang diambil untuk kabel "' + it.kodeBarang + '".';
                        return;
                    }
                    let sumPick = 0;
                    for (const pk of picks) {
                        const tq = Number(String(pk.takeQty ?? '').replace(',', '.')) || 0;
                        if (tq > pk.available) {
                            this.warehouseFormError = 'Qty ambil Drum "' + pk.drumId + '" (' + tq + ') melebihi sisa stok drum (' + pk.available + ' ' + it.satuan + ').';
                            return;
                        }
                        sumPick += tq;
                        rowsToBuild.push({
                            kodeBarang: it.kodeBarang,
                            namaBarang: it.namaBarang,
                            satuan: it.satuan,
                            drumId: pk.isLegacyUntracked ? '' : pk.drumId,
                            qty: tq
                        });
                    }
                    if (Math.abs(sumPick - qty) > 0.01) {
                        this.warehouseFormError = 'Total alokasi Drum (' + sumPick + ') tidak sama dengan Qty "' + it.kodeBarang + '" (' + qty + ').';
                        return;
                    }
                } else if (f.jenisTx === 'RETURN_SUBCONT') {
                    const retDrum = (it.returnDrumId || '').trim();
                    if (!retDrum) {
                        this.warehouseFormError = 'Isi ID Drum tujuan return untuk kabel "' + it.kodeBarang + '".';
                        return;
                    }
                    rowsToBuild.push({
                        kodeBarang: it.kodeBarang,
                        namaBarang: it.namaBarang,
                        satuan: it.satuan,
                        drumId: retDrum,
                        qty
                    });
                }
            } else {
                rowsToBuild.push({
                    kodeBarang: it.kodeBarang,
                    namaBarang: it.namaBarang,
                    satuan: it.satuan,
                    drumId: '',
                    qty
                });
            }
        }

        const tanggal = f.tanggal || new Date().toISOString().split('T')[0];
        let cleanDocNo = (f.noDokumen || '').trim();
        const isCustomDocNo = Boolean(cleanDocNo) && cleanDocNo !== (f._autoNoDokumen || '');

        this.isSavingWarehouse = true;
        try {
            let remoteDocRows = null;
            if (supabaseClient) {
                const { data, error } = await supabaseClient
                    .from('warehouse_transactions')
                    .select('no_dokumen');
                if (!error && Array.isArray(data)) {
                    remoteDocRows = data;
                }
            }

            const existingDocSet = new Set();
            (this.warehouseTransactions || []).forEach(tx => {
                if (tx.noDokumen) existingDocSet.add(tx.noDokumen.trim().toUpperCase());
            });
            if (Array.isArray(remoteDocRows)) {
                remoteDocRows.forEach(r => {
                    if (r.no_dokumen) existingDocSet.add(String(r.no_dokumen).trim().toUpperCase());
                });
            }

            if (!cleanDocNo) {
                cleanDocNo = this.autoGenerateWarehouseDocNo(f.jenisTx, tanggal, remoteDocRows);
            } else if (existingDocSet.has(cleanDocNo.toUpperCase())) {
                if (isCustomDocNo) {
                    this.warehouseFormError = 'Nomor Dokumen "' + cleanDocNo + '" sudah digunakan transaksi lain! Gunakan tombol Auto atau nomor unik.';
                    this.isSavingWarehouse = false;
                    return;
                }
                cleanDocNo = this.autoGenerateWarehouseDocNo(f.jenisTx, tanggal, remoteDocRows);
            }

            const baseTs = Date.now();
            const createdAtStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            const newRows = rowsToBuild.map((r, idx) => ({
                id: 'WH-' + baseTs + '-' + idx + '-' + Math.random().toString(36).slice(2, 5),
                tanggal,
                jenisTx: f.jenisTx,
                gudangId: f.gudangId || '',
                targetGudangId: f.jenisTx === 'TRANSFER' ? (f.targetGudangId || '') : '',
                kodeBarang: r.kodeBarang,
                namaBarang: r.namaBarang,
                satuan: r.satuan,
                drumId: r.drumId || '',
                qty: r.qty,
                kodeProject: (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'RETURN_SUBCONT') ? (f.kodeProject || '') : '',
                subcontId: (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'RETURN_SUBCONT') ? (f.subcontId || '') : '',
                segmen: (f.segmen || '').trim(),
                noDokumen: cleanDocNo,
                keterangan: (f.keterangan || '').trim(),
                createdBy: this.currentUser || 'Warehouse',
                createdAt: createdAtStr,
                status: 'Pending Approval',
                approvedBy: '',
                approvedById: '',
                approvedByRole: '',
                approvedByJabatan: '',
                approvedAt: '',
                rejectedBy: '',
                rejectedReason: ''
            }));

            const totalQty = newRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'WH_BAST_SUBMITTED',
                title: 'Pengajuan Approval BAST Warehouse: ' + cleanDocNo,
                nominal: 0,
                detail: this.getWarehouseTxLabel(f.jenisTx)
                    + ' • ' + this.getWarehouseLabelShort(f.gudangId)
                    + (f.kodeProject ? (' • Project: ' + f.kodeProject) : '')
                    + ' • ' + items.length + ' Material (' + totalQty.toLocaleString('id-ID') + ') • Menunggu Approval PM',
                timestamp: createdAtStr,
                isRead: false,
                targetRoles: ['PM', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };

            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouse_transactions', newRows.map(r => this.mapWarehouseTxToDb(r)), 'id');
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
            for (let i = newRows.length - 1; i >= 0; i--) {
                this.warehouseTransactions.unshift(newRows[i]);
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.activeModal = '';
            this.showToast(
                'BAST "' + cleanDocNo + '" disimpan (Pending Approval PM). Stok akan terupdate setelah disetujui Project Manager.'
            );

            if (downloadPdfAfter && typeof this.downloadBastBarangPdf === 'function') {
                await this.downloadBastBarangPdf(cleanDocNo);
            }
        } catch (err) {
            this.warehouseFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async deleteWarehouseTx(id) {
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('warehouse_transactions', 'id', id);
            }
            this.warehouseTransactions = (this.warehouseTransactions || []).filter(t => t.id !== id);
            this.showToast('Catatan mutasi gudang dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus mutasi: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openRekonFromWarehouse(row) {
        if (!this.canAccessTab('prj-rekon')) {
            this.showToast('Role Anda tidak memiliki akses ke menu Rekon Subcont.');
            return;
        }
        this.selectedRekonProject = row.kodeProject;
        this.selectedRekonSubcont = row.subcontId;
        this.switchTab('prj-rekon');
    },

    // --- MENU BARU 1: REKAP TRANSAKSI WAREHOUSE ---
    resetWhRekapTxFilters() {
        this.whRekapTxFilter = { region: 'ALL', gudangId: 'ALL', jenisTx: 'ALL', dateFrom: '', dateTo: '', search: '' };
    },

    onWhRekapTxRegionChange() {
        const reg = this.whRekapTxFilter?.region || 'ALL';
        if (this.whRekapTxFilter?.gudangId && this.whRekapTxFilter.gudangId !== 'ALL') {
            const allowed = this.getWarehousesByRegion(reg, false);
            if (!allowed.some(w => w.id === this.whRekapTxFilter.gudangId)) {
                this.whRekapTxFilter.gudangId = 'ALL';
            }
        }
    },

    getWhRekapTxFilteredList() {
        const list = Array.isArray(this.warehouseTransactions) ? this.warehouseTransactions : [];
        const f = this.whRekapTxFilter || {};
        const reg = (f.region || 'ALL').trim().toLowerCase();
        const gdg = f.gudangId || 'ALL';
        const jns = f.jenisTx || 'ALL';
        const dFrom = (f.dateFrom || '').trim();
        const dTo = (f.dateTo || '').trim();
        const q = (f.search || '').trim().toLowerCase();

        return list.filter(tx => {
            if (!tx) return false;
            if (jns !== 'ALL' && tx.jenisTx !== jns) return false;
            if (gdg !== 'ALL' && tx.gudangId !== gdg && tx.targetGudangId !== gdg) return false;
            if (reg !== 'all') {
                const srcReg = (this.getWarehouseRegion(tx.gudangId) || '').toLowerCase();
                const dstReg = (this.getWarehouseRegion(tx.targetGudangId) || '').toLowerCase();
                if (srcReg !== reg && dstReg !== reg) return false;
            }
            if (dFrom && (tx.tanggal || '') < dFrom) return false;
            if (dTo && (tx.tanggal || '') > dTo) return false;
            if (q) {
                const srcName = this.getWarehouseName(tx.gudangId).toLowerCase();
                const dstName = tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId).toLowerCase() : '';
                const subName = tx.subcontId ? this.getSubcontName(tx.subcontId).toLowerCase() : '';
                const match = (tx.noDokumen || '').toLowerCase().includes(q)
                    || (tx.kodeBarang || '').toLowerCase().includes(q)
                    || (tx.namaBarang || '').toLowerCase().includes(q)
                    || (tx.drumId || '').toLowerCase().includes(q)
                    || (tx.kodeProject || '').toLowerCase().includes(q)
                    || (tx.keterangan || '').toLowerCase().includes(q)
                    || srcName.includes(q)
                    || dstName.includes(q)
                    || subName.includes(q);
                if (!match) return false;
            }
            return true;
        });
    },

    getWhRekapTxSummary() {
        const rows = this.getWhRekapTxFilteredList().filter(tx => this.isWarehouseTxApproved(tx));
        let totalMasuk = 0;
        let totalKeluar = 0;
        let totalReturn = 0;
        let totalTransfer = 0;
        let countMasuk = 0;
        let countKeluar = 0;
        let countReturn = 0;
        let countTransfer = 0;

        for (const tx of rows) {
            const qty = Number(tx.qty) || 0;
            if (tx.jenisTx === 'MASUK' || tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'PENYESUAIAN_TAMBAH') {
                totalMasuk += qty;
                countMasuk++;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                totalKeluar += qty;
                countKeluar++;
            } else if (tx.jenisTx === 'RETURN_SUBCONT') {
                totalReturn += qty;
                countReturn++;
            } else if (tx.jenisTx === 'TRANSFER') {
                totalTransfer += qty;
                countTransfer++;
            }
        }
        return {
            totalTx: rows.length,
            totalMasuk,
            totalKeluar,
            totalReturn,
            totalTransfer,
            countMasuk,
            countKeluar,
            countReturn,
            countTransfer
        };
    },

    getWhRekapTxByMaterial() {
        const rows = this.getWhRekapTxFilteredList().filter(tx => this.isWarehouseTxApproved(tx));
        const f = this.whRekapTxFilter || {};
        const scopeIds = this.getWarehouseScopeIds(f.gudangId || 'ALL', f.region || 'ALL');
        const map = {};

        for (const tx of rows) {
            if (!tx.kodeBarang) continue;
            if (!map[tx.kodeBarang]) {
                map[tx.kodeBarang] = {
                    kodeBarang: tx.kodeBarang,
                    namaBarang: tx.namaBarang || '',
                    satuan: tx.satuan || '',
                    masuk: 0,
                    keluar: 0,
                    returnQty: 0,
                    transferOut: 0,
                    transferIn: 0,
                    nettDelta: 0,
                    txCount: 0
                };
            }
            const m = map[tx.kodeBarang];
            const qty = Number(tx.qty) || 0;
            const srcInScope = scopeIds ? scopeIds.has(tx.gudangId) : true;
            const dstInScope = scopeIds ? scopeIds.has(tx.targetGudangId) : true;
            m.txCount++;

            if (tx.jenisTx === 'MASUK' || tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'PENYESUAIAN_TAMBAH') {
                if (srcInScope) m.masuk += qty;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                if (srcInScope) m.keluar += qty;
            } else if (tx.jenisTx === 'RETURN_SUBCONT') {
                if (srcInScope) m.returnQty += qty;
            } else if (tx.jenisTx === 'TRANSFER') {
                if (srcInScope) m.transferOut += qty;
                if (dstInScope) m.transferIn += qty;
            }
        }

        return Object.values(map).map(m => ({
            ...m,
            nettDelta: m.masuk + m.returnQty + m.transferIn - m.keluar - m.transferOut
        })).sort((a, b) => a.kodeBarang.localeCompare(b.kodeBarang));
    },

    // --- MENU BARU 2: REKAP MATERIAL PER PROYEK ---
    resetWhRekapPrjFilters() {
        this.whRekapPrjFilter = { kodeProject: '', region: 'ALL', gudangId: 'ALL', subcontId: 'ALL', search: '' };
    },

    onWhRekapPrjRegionChange() {
        const reg = this.whRekapPrjFilter?.region || 'ALL';
        if (this.whRekapPrjFilter?.gudangId && this.whRekapPrjFilter.gudangId !== 'ALL') {
            const allowed = this.getWarehousesByRegion(reg, false);
            if (!allowed.some(w => w.id === this.whRekapPrjFilter.gudangId)) {
                this.whRekapPrjFilter.gudangId = 'ALL';
            }
        }
    },

    getWhRekapPrjDetailRows() {
        const f = this.whRekapPrjFilter || {};
        const prjFilter = f.kodeProject || '';
        if (!prjFilter || prjFilter === 'ALL') return [];

        const regFilter = (f.region || 'ALL').trim().toLowerCase();
        const gdgFilter = f.gudangId || 'ALL';
        const subFilter = f.subcontId || 'ALL';
        const q = (f.search || '').trim().toLowerCase();
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();

        const barangMap = new Map();
        (this.masterBarang || []).forEach(b => {
            if (b && b.kodeBarang) barangMap.set(b.kodeBarang, b);
        });

        const grouped = {};

        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || !this.isWarehouseTxApproved(tx) || !tx.kodeProject || !tx.kodeBarang) return;
            if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;
            if (tx.kodeProject !== prjFilter) return;
            if (subFilter !== 'ALL' && (tx.subcontId || '') !== subFilter) return;
            if (gdgFilter !== 'ALL' && tx.gudangId !== gdgFilter) return;
            if (regFilter !== 'all') {
                const gReg = (this.getWarehouseRegion(tx.gudangId) || '').toLowerCase();
                if (gReg !== regFilter) return;
            }
            if (q) {
                const match = (tx.kodeBarang || '').toLowerCase().includes(q)
                    || (tx.namaBarang || '').toLowerCase().includes(q)
                    || (tx.kodeProject || '').toLowerCase().includes(q);
                if (!match) return;
            }

            const sid = tx.subcontId || 'NONE';
            const key = tx.kodeProject + '::' + sid + '::' + tx.kodeBarang;
            if (!grouped[key]) {
                const prj = this.getProjectByCode(tx.kodeProject);
                const brg = barangMap.get(tx.kodeBarang);
                grouped[key] = {
                    key,
                    kodeProject: tx.kodeProject,
                    projectName: prj ? prj.projectName : tx.kodeProject,
                    projectRegion: prj ? (prj.region || '-') : '-',
                    subcontId: tx.subcontId || '',
                    subcontName: tx.subcontId ? this.getSubcontName(tx.subcontId) : '-',
                    kodeBarang: tx.kodeBarang,
                    namaBarang: tx.namaBarang || '',
                    satuan: tx.satuan || '',
                    isClientSupplied: Boolean(brg?.isClientSupplied),
                    hargaSatuan: canSeePrice ? (Number(brg?.hargaSatuan) || 0) : 0,
                    gudangSet: new Set(),
                    qtyAmbil: 0,
                    qtyReturn: 0,
                    qtyTerpasangRekon: 0,
                    potonganKlaim: 0
                };
            }
            const g = grouped[key];
            if (tx.gudangId) g.gudangSet.add(this.getWarehouseLabelShort(tx.gudangId));
            const qty = Number(tx.qty) || 0;
            if (tx.jenisTx === 'KELUAR_SUBCONT') g.qtyAmbil += qty;
            if (tx.jenisTx === 'RETURN_SUBCONT') g.qtyReturn += qty;
        });

        const rekonMap = {};
        (this.rekonMaterials || []).forEach(rm => {
            if (!rm || !rm.kodeProject || !rm.kodeBarang) return;
            const key = rm.kodeProject + '::' + (rm.subcontId || 'NONE') + '::' + rm.kodeBarang;
            if (!rekonMap[key]) {
                rekonMap[key] = { terpasang: 0, potongan: 0 };
            }
            rekonMap[key].terpasang += Number(rm.qtyTerpasang) || 0;
            const selisih = Math.max(0, (Number(rm.qtyAmbil) || 0) - ((Number(rm.qtyTerpasang) || 0) + (Number(rm.qtyReturn) || 0)));
            rekonMap[key].potongan += selisih * (Number(rm.hargaSatuan) || 0);
        });

        return Object.values(grouped).map(g => {
            const rk = rekonMap[g.key] || { terpasang: 0, potongan: 0 };
            const qtyTerpasangRekon = rk.terpasang;
            const sisaBelumRekon = Math.max(0, g.qtyAmbil - g.qtyReturn - qtyTerpasangRekon);
            const qtyNettAmbil = Math.max(0, g.qtyAmbil - g.qtyReturn);
            const biayaMaterialAcm = (canSeePrice && !g.isClientSupplied)
                ? (qtyNettAmbil * g.hargaSatuan)
                : 0;

            return {
                ...g,
                gudangLabel: g.gudangSet.size > 0 ? Array.from(g.gudangSet).join(', ') : 'Gudang Umum / Legacy',
                qtyTerpasangRekon,
                potonganKlaim: rk.potongan,
                sisaBelumRekon,
                biayaMaterialAcm
            };
        }).sort((a, b) => a.kodeProject.localeCompare(b.kodeProject) || a.kodeBarang.localeCompare(b.kodeBarang));
    },

    getWhRekapPrjProjectSummary() {
        const detailRows = this.getWhRekapPrjDetailRows();
        const map = {};

        for (const r of detailRows) {
            if (!map[r.kodeProject]) {
                map[r.kodeProject] = {
                    kodeProject: r.kodeProject,
                    projectName: r.projectName,
                    projectRegion: r.projectRegion,
                    subcontSet: new Set(),
                    skuSet: new Set(),
                    gudangSet: new Set(),
                    totalAmbil: 0,
                    totalReturn: 0,
                    totalTerpasangRekon: 0,
                    totalSisaBelumRekon: 0,
                    totalPotonganKlaim: 0,
                    totalBiayaMaterialAcm: 0
                };
            }
            const p = map[r.kodeProject];
            if (r.subcontId) p.subcontSet.add(r.subcontId);
            p.skuSet.add(r.kodeBarang);
            if (r.gudangSet) r.gudangSet.forEach(g => p.gudangSet.add(g));
            p.totalAmbil += r.qtyAmbil;
            p.totalReturn += r.qtyReturn;
            p.totalTerpasangRekon += r.qtyTerpasangRekon;
            p.totalSisaBelumRekon += r.sisaBelumRekon;
            p.totalPotonganKlaim += r.potonganKlaim;
            p.totalBiayaMaterialAcm += (r.biayaMaterialAcm || 0);
        }

        return Object.values(map).map(p => ({
            ...p,
            subcontCount: p.subcontSet.size,
            skuCount: p.skuSet.size,
            gudangList: p.gudangSet.size > 0 ? Array.from(p.gudangSet).join(' | ') : 'Gudang Umum / Legacy'
        })).sort((a, b) => a.kodeProject.localeCompare(b.kodeProject));
    },

    getWhRekapPrjTotals() {
        const prjList = this.getWhRekapPrjProjectSummary();
        let totalAmbil = 0;
        let totalReturn = 0;
        let totalTerpasang = 0;
        let totalSisa = 0;
        let totalPotongan = 0;
        let totalBiayaMaterialAcm = 0;

        for (const p of prjList) {
            totalAmbil += p.totalAmbil;
            totalReturn += p.totalReturn;
            totalTerpasang += p.totalTerpasangRekon;
            totalSisa += p.totalSisaBelumRekon;
            totalPotongan += p.totalPotonganKlaim;
            totalBiayaMaterialAcm += (p.totalBiayaMaterialAcm || 0);
        }
        return {
            projectCount: prjList.length,
            totalAmbil,
            totalReturn,
            totalTerpasang,
            totalSisa,
            totalPotongan,
            totalBiayaMaterialAcm
        };
    }
};
```

---

#### 7. `js/export-pdf.js`
```javascript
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

    buildBastDocumentPayload(txOrDocNo) {
        let docNo = '';
        let seedTx = null;
        if (typeof txOrDocNo === 'string') {
            docNo = txOrDocNo.trim();
        } else if (txOrDocNo && typeof txOrDocNo === 'object') {
            seedTx = txOrDocNo;
            docNo = (txOrDocNo.noDokumen || '').trim();
        }

        let items = [];
        if (docNo) {
            items = (this.warehouseTransactions || [])
                .filter(t => t && (t.noDokumen || '').trim() === docNo)
                .sort((a, b) => (a.id || '').localeCompare(b.id || ''));
        }
        if (items.length === 0 && seedTx) {
            items = [seedTx];
        }
        if (items.length === 0) return null;

        const head = items[0];
        const titleMap = {
            'KELUAR_SUBCONT': 'BERITA ACARA SERAH TERIMA (BAST) MATERIAL',
            'RETURN_SUBCONT': 'BERITA ACARA PENGEMBALIAN (RETURN) MATERIAL',
            'TRANSFER': 'BERITA ACARA TRANSFER ANTAR GUDANG',
            'MASUK': 'BUKTI PENERIMAAN BARANG (INBOUND WAREHOUSE)',
            'STOK_AWAL': 'BERITA ACARA STOK AWAL GUDANG',
            'PENYESUAIAN_KURANG': 'BERITA ACARA PENYESUAIAN STOK GUDANG'
        };

        const prj = head.kodeProject ? this.getProjectByCode(head.kodeProject) : null;
        const totalQty = items.reduce((s, x) => s + (Number(x.qty) || 0), 0);

        return {
            noDokumen: docNo || head.id,
            tanggal: head.tanggal || '-',
            jenisTx: head.jenisTx,
            jenisLabel: this.getWarehouseTxLabel(head.jenisTx),
            docTitle: titleMap[head.jenisTx] || 'BERITA ACARA SERAH TERIMA BARANG',
            gudangLabel: this.getWarehouseName(head.gudangId) + ' (' + this.getWarehouseRegion(head.gudangId) + ')',
            targetGudangLabel: head.targetGudangId
                ? (this.getWarehouseName(head.targetGudangId) + ' (' + this.getWarehouseRegion(head.targetGudangId) + ')')
                : '',
            kodeProject: head.kodeProject || '',
            projectName: prj ? prj.projectName : (head.kodeProject || ''),
            subcontName: head.subcontId ? this.getSubcontName(head.subcontId) : '',
            keterangan: head.keterangan || '-',
            createdBy: head.createdBy || 'Warehouse / Logistik',
            createdAt: head.createdAt || '',
            status: (head.status || '').trim() || 'Approved',
            approvedBy: head.approvedBy || '',
            approvedByJabatan: head.approvedByJabatan || head.approvedByRole || '',
            approvedAt: head.approvedAt || '',
            rejectedBy: head.rejectedBy || '',
            rejectedReason: head.rejectedReason || '',
            items,
            totalQty
        };
    },

    async downloadBastBarangPdf(txOrDocNo) {
        const payload = this.buildBastDocumentPayload(txOrDocNo);
        if (!payload) {
            this.showToast('Data dokumen BAST Barang tidak ditemukan.');
            return;
        }

        const safeBase = 'BAST_' + String(payload.noDokumen || 'Material').replace(/[\\/?%*:|"<>]/g, '-');
        const loaded = await this.ensureJsPdfLoaded();

        if (loaded && window.jspdf && window.jspdf.jsPDF) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();
            const margin = 14;
            const contentW = pageW - margin * 2;

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(13);
            doc.setTextColor(15, 23, 42);
            doc.text('PT ACERO CETHA METALINDO', margin, 17);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(71, 85, 105);
            doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', margin, 21.5);
            doc.text('Divisi Warehouse & Logistik • Sumatera Region', margin, 25.5);

            doc.setFont('courier', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(15, 23, 42);
            doc.text('No: ' + payload.noDokumen, pageW - margin, 18, { align: 'right' });
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.text('Tanggal: ' + payload.tanggal, pageW - margin, 23, { align: 'right' });

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.7);
            doc.line(margin, 29, pageW - margin, 29);

            let yOffset = 32;
            if (payload.status !== 'Approved') {
                doc.setFillColor(254, 243, 199);
                doc.setDrawColor(180, 83, 9);
                doc.setLineWidth(0.4);
                doc.rect(margin, yOffset, contentW, 6.5, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.8);
                doc.setTextColor(120, 53, 15);
                const bannerText = payload.status === 'Rejected'
                    ? 'DOKUMEN DITOLAK PROJECT MANAGER (REJECTED) — STOK TIDAK BERUBAH'
                    : 'STATUS: MENUNGGU APPROVAL PROJECT MANAGER — STOK BELUM TERUPDATE';
                doc.text(bannerText, pageW / 2, yOffset + 4.3, { align: 'center' });
                yOffset += 8.5;
            }

            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(148, 163, 184);
            doc.setLineWidth(0.35);
            doc.rect(margin, yOffset, contentW, 9, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10.5);
            doc.setTextColor(15, 23, 42);
            doc.text(payload.docTitle, pageW / 2, yOffset + 5.8, { align: 'center' });

            let y = yOffset + 13;
            doc.setFontSize(8.2);
            const leftX = margin;
            const rightX = margin + 93;

            const drawMeta = (x, rowY, label, val, maxW = 60) => {
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(71, 85, 105);
                doc.text(label, x, rowY);
                doc.text(':', x + 27, rowY);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(15, 23, 42);
                const lines = doc.splitTextToSize(String(val || '-'), maxW);
                doc.text(lines, x + 29.5, rowY);
                return Math.max(5.2, lines.length * 4 + 1.2);
            };

            let yL = y;
            yL += drawMeta(leftX, yL, 'Jenis Transaksi', payload.jenisLabel, 60);
            yL += drawMeta(leftX, yL, 'Gudang Asal', payload.gudangLabel, 60);
            if (payload.targetGudangLabel) {
                yL += drawMeta(leftX, yL, 'Gudang Tujuan', payload.targetGudangLabel, 60);
            }
            yL += drawMeta(leftX, yL, 'Dicatat Oleh', payload.createdBy, 60);

            let yR = y;
            if (payload.kodeProject) {
                yR += drawMeta(rightX, yR, 'Kode Project', payload.kodeProject, 59);
                yR += drawMeta(rightX, yR, 'Nama Project', payload.projectName, 59);
            }
            if (payload.subcontName) {
                yR += drawMeta(rightX, yR, 'Tim Subcont', payload.subcontName, 59);
            }
            yR += drawMeta(rightX, yR, 'Status Approval', payload.status, 59);
            yR += drawMeta(rightX, yR, 'Keterangan', payload.keterangan, 59);

            y = Math.max(yL, yR) + 3;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(30, 41, 59);
            const introText = payload.jenisTx === 'KELUAR_SUBCONT'
                ? 'Pada hari ini dilakukan penyerahan material proyek dari Gudang PT Acero Cetha Metalindo kepada Tim Subcont pelaksana dengan rincian material sebagai berikut:'
                : payload.jenisTx === 'RETURN_SUBCONT'
                ? 'Pada hari ini dilakukan pengembalian (return) sisa material proyek dari Tim Subcont ke Gudang PT Acero Cetha Metalindo dengan rincian sebagai berikut:'
                : payload.jenisTx === 'TRANSFER'
                ? 'Pada hari ini dilakukan pengiriman/transfer material antar gudang PT Acero Cetha Metalindo dengan rincian sebagai berikut:'
                : 'Berikut adalah rincian catatan material pada transaksi gudang PT Acero Cetha Metalindo:';
            const introLines = doc.splitTextToSize(introText, contentW);
            doc.text(introLines, margin, y);
            y += introLines.length * 4 + 2.5;

            const cols = [
                { label: 'No', w: 10, align: 'center' },
                { label: 'Kode Barang', w: 32, align: 'left' },
                { label: 'Nama Material', w: 68, align: 'left' },
                { label: 'ID Drum', w: 24, align: 'center' },
                { label: 'Satuan', w: 18, align: 'center' },
                { label: 'Qty', w: 30, align: 'right' }
            ];

            const drawTableHeader = (startY) => {
                doc.setLineWidth(0.3);
                let cx = margin;
                cols.forEach(c => {
                    // Reset fill & draw color pada SETIAP sel agar sel setelah kolom 'No' tidak menjadi hitam
                    doc.setFillColor(226, 232, 240);
                    doc.setDrawColor(15, 23, 42);
                    doc.rect(cx, startY, c.w, 7, 'FD');
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(8);
                    doc.setTextColor(15, 23, 42);
                    const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 2 : cx + 2);
                    doc.text(c.label, tx, startY + 4.7, { align: c.align });
                    cx += c.w;
                });
                return startY + 7;
            };

            y = drawTableHeader(y);

            payload.items.forEach((it, idx) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                const nameLines = doc.splitTextToSize(String(it.namaBarang || '-'), cols[2].w - 4);
                const rowH = Math.max(6.5, nameLines.length * 3.8 + 2.6);

                if (y + rowH > pageH - 55) {
                    doc.addPage();
                    y = drawTableHeader(16);
                }

                const vals = [
                    String(idx + 1),
                    String(it.kodeBarang || '-'),
                    nameLines,
                    String(it.drumId || '-'),
                    String(it.satuan || '-'),
                    (Number(it.qty) || 0).toLocaleString('id-ID')
                ];

                let cx = margin;
                cols.forEach((c, ci) => {
                    doc.setDrawColor(100, 116, 139);
                    doc.setLineWidth(0.2);
                    doc.rect(cx, y, c.w, rowH);
                    doc.setTextColor(15, 23, 42);
                    if (ci === 1 || ci === 3 || ci === 5) doc.setFont('courier', ci === 5 ? 'bold' : 'normal');
                    else doc.setFont('helvetica', 'normal');

                    const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 2 : cx + 2);
                    doc.text(vals[ci], tx, y + 4.3, { align: c.align });
                    cx += c.w;
                });
                y += rowH;
            });

            if (y + 12 > pageH - 50) {
                doc.addPage();
                y = 18;
            }
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.3);
            doc.rect(margin, y, contentW - 30, 7, 'FD');
            doc.rect(margin + contentW - 30, y, 30, 7, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text('TOTAL KUANTITAS (' + payload.items.length + ' Baris Item)', margin + contentW - 33, y + 4.7, { align: 'right' });
            doc.setFont('courier', 'bold');
            doc.text(payload.totalQty.toLocaleString('id-ID'), pageW - margin - 2, y + 4.7, { align: 'right' });
            y += 12;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(51, 65, 85);
            const closing = 'Demikian Berita Acara ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya. Material yang telah diserahterimakan menjadi tanggung jawab pihak penerima.';
            const closingLines = doc.splitTextToSize(closing, contentW);
            doc.text(closingLines, margin, y);
            y += closingLines.length * 4 + 8;

            if (y + 38 > pageH - 12) {
                doc.addPage();
                y = 20;
            }

            const sigW = contentW / 3;
            const sigCenters = [margin + sigW * 0.5, margin + sigW * 1.5, margin + sigW * 2.5];
            const receiverRole = payload.jenisTx === 'KELUAR_SUBCONT'
                ? (payload.subcontName || 'Penerima (Subcont)')
                : payload.jenisTx === 'TRANSFER'
                ? 'Kepala Gudang Tujuan'
                : 'Kepala Gudang / Logistik';

            const pmApproverName = payload.status === 'Approved'
                ? (payload.approvedBy || 'Project Manager')
                : '( Menunggu Approval PM )';

            const sigHeaders = [
                ['Diserahkan Oleh,', 'Admin Gudang / Logistik'],
                ['Mengetahui / Menyetujui,', 'Project Manager'],
                ['Diterima Oleh,', receiverRole]
            ];
            const sigNames = [
                payload.createdBy || 'Warehouse / Logistik',
                pmApproverName,
                '( ........................................ )'
            ];

            sigCenters.forEach((sx, si) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8.2);
                doc.setTextColor(15, 23, 42);
                doc.text(sigHeaders[si][0], sx, y, { align: 'center' });
                doc.setFont('helvetica', 'bold');
                doc.text(sigHeaders[si][1], sx, y + 4.5, { align: 'center' });

                if (si === 1 && payload.status === 'Approved') {
                    doc.setDrawColor(4, 120, 87);
                    doc.setTextColor(4, 120, 87);
                    doc.setFontSize(7);
                    doc.rect(sx - 14, y + 11, 28, 6, 'D');
                    doc.text('APPROVED BY PM', sx, y + 15, { align: 'center' });
                }

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8.2);
                doc.setTextColor(15, 23, 42);
                doc.text(sigNames[si], sx, y + 25, { align: 'center' });
                doc.setDrawColor(100, 116, 139);
                doc.line(sx - 23, y + 26, sx + 23, y + 26);

                if (si === 1 && payload.status === 'Approved' && payload.approvedAt) {
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(6.8);
                    doc.setTextColor(71, 85, 105);
                    doc.text(payload.approvedAt, sx, y + 30, { align: 'center' });
                }
            });

            doc.save(safeBase + '.pdf');
            this.showToast('BAST PDF "' + safeBase + '.pdf" berhasil diunduh.');
        } else {
            document.title = safeBase;
            this.bastPrintData = payload;
            this.printMode = 'bast';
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
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const scopeName = this.warehouseGudangFilter !== 'ALL'
            ? this.getWarehouseName(this.warehouseGudangFilter)
            : (this.warehouseRegionFilter !== 'ALL' ? ('Regional ' + this.warehouseRegionFilter) : 'Semua Gudang');
        const headers = ['Lingkup Gudang', 'Kode Barang', 'Nama Barang', 'Kategori', 'Kepemilikan', 'Satuan', 'Total Masuk', 'Transfer Masuk', 'Keluar Subcont', 'Transfer Keluar', 'Total Return', 'Stok Tersedia', 'Rincian Drum Aktif'];
        if (canSeePrice) {
            headers.push('Harga Satuan (Rp)', 'Nilai Stok ACM (Rp)');
        }
        const rows = this.getFilteredWarehouseBarangWithStats().map(b => {
            const base = [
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
                b.stats.stokTersedia,
                (b.activeDrums && b.activeDrums.length) ? b.activeDrums.map(d => d.drumId + ':' + d.stokTersedia).join(' | ') : '-'
            ];
            if (canSeePrice) {
                base.push(b.hargaSatuan || 0, b.nilaiStok || 0);
            }
            return base;
        });
        this.downloadCSV('ACM_Warehouse_Stok_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseMutasiCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Status Approval', 'Approved By (PM)', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan (Transfer)', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'ID Drum', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getFilteredWarehouseTransactions().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            tx.status || 'Approved',
            tx.approvedBy || '-',
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.drumId || '-',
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
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Status Approval', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'ID Drum', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getWhRekapTxFilteredList().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            tx.status || 'Approved',
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.drumId || '-',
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
        if (!this.whRekapPrjFilter?.kodeProject || this.whRekapPrjFilter.kodeProject === 'ALL') {
            this.showToast('Pilih Proyek terlebih dahulu.');
            return;
        }
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const headers = ['Kode Proyek', 'Nama Proyek', 'Area Proyek', 'Tim Subcont', 'Gudang Asal', 'Kode Barang', 'Nama Barang', 'Satuan', 'Qty Ambil (BAST)', 'Qty Return Gudang', 'Qty Terpasang (Rekon)', 'Sisa Belum Rekon', 'Potongan Klaim (Rp)'];
        if (canSeePrice) {
            headers.push('Harga Satuan (Rp)', 'Biaya Material ACM (Rp)');
        }
        const rows = this.getWhRekapPrjDetailRows().map(r => {
            const base = [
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
            ];
            if (canSeePrice) {
                base.push(r.hargaSatuan || 0, r.biayaMaterialAcm || 0);
            }
            return base;
        });
        this.downloadCSV('ACM_Warehouse_Rekap_Per_Proyek_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    showToast(msg) {
        this.toast.message = msg;
        this.toast.show = true;
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { this.toast.show = false; }, 3500);
    }
};
```

---

#### 8. `index.html`
```html
<!DOCTYPE html>
<html lang="id" class="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ACM-ERP | Integrated System</title>
    <!-- Tailwind CSS & Config -->
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="js/tailwind-config.js"></script>
    <!-- External Libraries (jsPDF di-lazy-load saat cetak Kwitansi / BAST PDF) -->
    <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/cdn.min.js"></script>
    <script src="https://unpkg.com/lucide@0.454.0"></script>
    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
    <!-- Google Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
    <!-- Custom Modular Styles -->
    <link rel="stylesheet" href="css/theme.css">
    <link rel="stylesheet" href="css/print.css">
    <style>
        @media print {
            body.printing-bast #printable-bast {
                display: block !important;
            }
        }
    </style>
</head>
<body class="antialiased selection:bg-cyan-500 selection:text-slate-950"
      :class="printMode === 'spk' ? 'printing-spk' : (printMode === 'rekon' ? 'printing-rekon' : (printMode === 'kwitansi' ? 'printing-kwitansi' : (printMode === 'bast' ? 'printing-bast' : '')))"
      @keydown.escape.window="if (confirmDialog.show) { closeConfirmModal(); } else if (['notif-inbox','attachment-preview','project-subcont-payments','profile-settings','wh-adss-drums','wh-bast-preview'].includes(activeModal)) { activeModal = ''; }"
      x-data="acmErpApp()">

    <!-- ==================== 1. LOGIN SCREEN ==================== -->
    <template x-if="!isLoggedIn">
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/95 backdrop-blur-xl px-4 print:hidden">
            <div class="w-full max-w-md bg-[#0c1222] border border-slate-800 rounded-2xl shadow-2xl p-7 relative overflow-hidden">
                <div class="absolute -top-24 -right-24 w-56 h-56 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
                <div class="absolute -bottom-24 -left-24 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

                <div class="text-center mb-6">
                    <div class="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/20 mb-3">
                        <i data-lucide="network" class="w-6 h-6"></i>
                    </div>
                    <h1 class="text-xl font-bold tracking-tight text-white">ACM ENTERPRISE ERP</h1>
                    <p class="text-xs text-slate-400 mt-1">PT Acero Cetha Metalindo • FTTH Operations</p>
                </div>

                <form @submit.prevent="login" class="space-y-4">
                    <div>
                        <label class="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Email / Username</label>
                        <input type="text" x-model="loginForm.identifier" required autocomplete="username" placeholder="email atau username" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 transition">
                    </div>
                    <div>
                        <label class="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Password</label>
                        <input type="password" x-model="loginForm.password" required autocomplete="current-password" placeholder="••••••••" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 transition">
                    </div>

                    <p x-show="loginError" class="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2" x-text="loginError"></p>

                    <button type="submit" :disabled="isLoading" class="w-full mt-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold py-2.5 rounded-lg shadow-lg shadow-cyan-600/20 transition duration-200 text-xs flex items-center justify-center gap-2">
                        <span x-show="isLoading" class="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                        <span x-text="isLoading ? 'Memverifikasi Akun & Role...' : 'Masuk'"></span>
                    </button>
                </form>

                <div class="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                    <span>Divisi YOFC • V5.5</span>
                    <span>PT Acero Cetha Metalindo</span>
                </div>
            </div>
        </div>
    </template>

    <!-- ==================== 2. MAIN INTEGRATED WORKSPACE ==================== -->
    <template x-if="isLoggedIn">
        <div class="h-screen flex flex-col md:flex-row overflow-hidden print:hidden">

            <div x-show="mobileMenuOpen" @click="mobileMenuOpen = false" class="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-sm md:hidden"></div>

            <!-- SIDEBAR NAVIGATION -->
            <aside :class="mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
                   class="fixed md:static inset-y-0 left-0 z-40 w-64 bg-[#0c1222] border-r border-slate-800 flex flex-col justify-between shrink-0 h-screen overflow-y-auto transition-transform duration-200 ease-in-out">
                <div>
                    <div class="h-14 flex items-center justify-between px-5 border-b border-slate-800 sticky top-0 bg-[#0c1222] z-10">
                        <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20">
                                <i data-lucide="layers" class="w-4 h-4"></i>
                            </div>
                            <div>
                                <span class="font-bold text-sm tracking-wide text-white">ACM-ERP</span>
                                <span class="block text-[9px] text-cyan-400 font-semibold uppercase tracking-widest"
                                      x-text="'DIVISI: ' + (userDivisi || '-').toUpperCase()"></span>
                            </div>
                        </div>
                        <button type="button" @click="mobileMenuOpen = false" class="md:hidden text-slate-400 hover:text-white p-1.5 rounded-lg">
                            <i data-lucide="x" class="w-4 h-4"></i>
                        </button>
                    </div>

                    <nav class="p-3 space-y-1 text-xs">
                        <a href="#" @click.prevent="switchTab('dashboard')" :class="currentTab === 'dashboard' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                            <i data-lucide="layout-dashboard" class="w-4 h-4"></i> Dashboard Utama
                        </a>

                        <!-- MENU UTAMA 1: PROJECT -->
                        <template x-if="canAccessModule('project')">
                            <div class="pt-3">
                                <div class="flex items-center justify-between px-3 mb-1.5">
                                    <span class="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">1. Menu Utama Project</span>
                                    <span class="text-[9px] bg-cyan-500/10 text-cyan-300 px-1.5 py-0.5 rounded">PM / Ops</span>
                                </div>
                                <div class="space-y-0.5">
                                    <a x-show="canPerm('khs', 'R')" href="#" @click.prevent="switchTab('prj-khs')" :class="currentTab === 'prj-khs' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="book-open" class="w-3.5 h-3.5"></i> Master KHS &amp; Klien
                                    </a>
                                    <a x-show="canPerm('project_list', 'R')" href="#" @click.prevent="switchTab('prj-list')" :class="currentTab === 'prj-list' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="folder-kanban" class="w-3.5 h-3.5"></i> Master Project
                                    </a>
                                    <a x-show="canPerm('project_finance', 'R')" href="#" @click.prevent="switchTab('prj-keuangan')" :class="currentTab === 'prj-keuangan' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="wallet" class="w-3.5 h-3.5"></i> Keuangan Project
                                    </a>

                                    <div x-show="canAccessModule('subcont_group')" class="space-y-0.5">
                                        <button type="button"
                                                @click="toggleSubcontMenu()"
                                                :class="isSubcontGroupActive() ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'"
                                                class="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-transparent font-medium transition text-left">
                                            <span class="flex items-center gap-2.5">
                                                <i data-lucide="users" class="w-3.5 h-3.5"></i>
                                                <span>Master Subcont</span>
                                            </span>
                                            <i data-lucide="chevron-down" class="w-3.5 h-3.5 transition-transform duration-200" :class="subcontMenuOpen ? 'rotate-180 text-cyan-400' : ''"></i>
                                        </button>

                                        <div x-show="subcontMenuOpen" x-transition.opacity.duration.150ms class="pl-3 ml-3 border-l border-slate-800 space-y-0.5 py-0.5">
                                            <a x-show="canPerm('subcont_data', 'R')" href="#" @click.prevent="switchTab('prj-subcont')" :class="currentTab === 'prj-subcont' ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-transparent text-[11px] transition">
                                                <i data-lucide="user-cog" class="w-3 h-3 shrink-0"></i><span class="truncate">Data Subcont</span>
                                            </a>
                                            <a x-show="canPerm('subcont_boq_spk', 'R')" href="#" @click.prevent="switchTab('prj-boq')" :class="currentTab === 'prj-boq' ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-transparent text-[11px] transition">
                                                <i data-lucide="calculator" class="w-3 h-3 shrink-0"></i><span class="truncate">BoQ | SPK Subcont</span>
                                            </a>
                                            <a x-show="canPerm('subcont_inv_input', 'R')" href="#" @click.prevent="switchTab('prj-subcont-inv')" :class="currentTab === 'prj-subcont-inv' ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-transparent text-[11px] transition">
                                                <i data-lucide="receipt" class="w-3 h-3 shrink-0"></i><span class="truncate">Invoice Subcont</span>
                                            </a>
                                            <a x-show="canAccessTab('prj-rekon')" href="#" @click.prevent="switchTab('prj-rekon')" :class="currentTab === 'prj-rekon' ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-transparent text-[11px] transition">
                                                <i data-lucide="scale" class="w-3 h-3 shrink-0"></i><span class="truncate">Rekon Subcont</span>
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </template>

                        <!-- MENU WASPANG -->
                        <template x-if="canAccessModule('waspang')">
                            <div class="pt-3">
                                <div class="flex items-center justify-between px-3 mb-1.5">
                                    <span class="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Lapangan / Waspang</span>
                                    <span class="text-[9px] bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded">Field</span>
                                </div>
                                <a href="#" @click.prevent="switchTab('waspang-daily')" :class="currentTab === 'waspang-daily' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                    <i data-lucide="clipboard-check" class="w-3.5 h-3.5"></i> Update Waspang
                                </a>
                            </div>
                        </template>

                        <!-- MENU UTAMA 2: ACCOUNTING -->
                        <template x-if="canAccessModule('accounting')">
                            <div class="pt-3">
                                <div class="flex items-center justify-between px-3 mb-1.5">
                                    <span class="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">2. Menu Utama Accounting</span>
                                    <span x-show="unreadNotificationsCount() > 0" class="text-[9px] bg-rose-500 text-white font-bold px-1.5 py-0.5 rounded-full animate-pulse" x-text="unreadNotificationsCount()"></span>
                                </div>
                                <div class="space-y-0.5">
                                    <a href="#" @click.prevent="switchTab('acc-notif')" :class="currentTab === 'acc-notif' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center justify-between px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <span class="flex items-center gap-2.5"><i data-lucide="bell-ring" class="w-3.5 h-3.5"></i> Notifikasi &amp; Antrian Proses</span>
                                        <span x-show="unreadNotificationsCount() > 0" class="w-2 h-2 rounded-full bg-rose-500"></span>
                                    </a>
                                    <a href="#" @click.prevent="switchTab('acc-client-inv')" :class="currentTab === 'acc-client-inv' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5"></i> Invoice Klien &amp; Rekap CB
                                    </a>
                                    <a href="#" @click.prevent="switchTab('acc-subcont-pay')" :class="currentTab === 'acc-subcont-pay' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="wallet" class="w-3.5 h-3.5"></i> Pembayaran Tagihan Subcont
                                    </a>
                                    <a href="#" @click.prevent="switchTab('acc-rekap-bulanan')" :class="currentTab === 'acc-rekap-bulanan' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="bar-chart-3" class="w-3.5 h-3.5"></i> Rekap Bulanan &amp; Cash Flow
                                    </a>
                                </div>
                            </div>
                        </template>

                        <!-- MENU UTAMA 3: DOCUMENT CONTROL -->
                        <template x-if="canAccessModule('doccontrol')">
                            <div class="pt-3">
                                <div class="flex items-center justify-between px-3 mb-1.5">
                                    <span class="text-[10px] font-bold text-sky-400 uppercase tracking-wider">3. Menu Document Control</span>
                                    <span class="text-[9px] bg-sky-500/10 text-sky-300 px-1.5 py-0.5 rounded">DOC</span>
                                </div>
                                <div class="space-y-0.5">
                                    <a href="#" @click.prevent="switchTab('doccontrol')" :class="currentTab === 'doccontrol' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="folder-check" class="w-3.5 h-3.5"></i> Update Status Dokumen Project
                                    </a>
                                </div>
                            </div>
                        </template>

                        <!-- MENU UTAMA 4: WAREHOUSE -->
                        <template x-if="canAccessModule('warehouse')">
                            <div class="pt-3">
                                <div class="flex items-center justify-between px-3 mb-1.5">
                                    <span class="text-[10px] font-bold text-purple-400 uppercase tracking-wider">4. Menu Utama Warehouse</span>
                                    <span x-show="getPendingWarehouseBastApprovals().length > 0" class="text-[9px] bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded-full" x-text="getPendingWarehouseBastApprovals().length"></span>
                                    <span x-show="getPendingWarehouseBastApprovals().length === 0" class="text-[9px] bg-purple-500/10 text-purple-300 px-1.5 py-0.5 rounded">WH</span>
                                </div>
                                <div class="space-y-0.5">
                                    <a x-show="canPerm('warehouse_master', 'R')" href="#" @click.prevent="switchTab('wh-master')" :class="currentTab === 'wh-master' ? 'bg-purple-500/10 text-purple-300 border-purple-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="package" class="w-3.5 h-3.5"></i> Master Gudang &amp; Stok
                                    </a>
                                    <a x-show="canPerm('warehouse_mutasi', 'R')" href="#" @click.prevent="switchTab('wh-mutasi')" :class="currentTab === 'wh-mutasi' ? 'bg-purple-500/10 text-purple-300 border-purple-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center justify-between px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <span class="flex items-center gap-2.5"><i data-lucide="arrow-left-right" class="w-3.5 h-3.5"></i> Mutasi, Transfer &amp; BAST</span>
                                        <span x-show="getPendingWarehouseBastApprovals().length > 0" class="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-bold" x-text="getPendingWarehouseBastApprovals().length"></span>
                                    </a>
                                    <a x-show="canPerm('warehouse_rekap', 'R')" href="#" @click.prevent="switchTab('wh-rekap-tx')" :class="currentTab === 'wh-rekap-tx' ? 'bg-purple-500/10 text-purple-300 border-purple-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="clipboard-list" class="w-3.5 h-3.5"></i> Rekap Transaksi
                                    </a>
                                    <a x-show="canPerm('warehouse_rekap', 'R')" href="#" @click.prevent="switchTab('wh-rekap-prj')" :class="currentTab === 'wh-rekap-prj' ? 'bg-purple-500/10 text-purple-300 border-purple-500/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-transparent font-medium transition">
                                        <i data-lucide="folder-kanban" class="w-3.5 h-3.5"></i> Rekap per Proyek
                                    </a>
                                </div>
                            </div>
                        </template>
                    </nav>
                </div>

                <!-- User Footer -->
                <div class="p-3.5 border-t border-slate-800 bg-slate-900/60 space-y-2">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2.5 overflow-hidden">
                            <div class="w-8 h-8 rounded-full bg-slate-800 border border-cyan-500/30 flex items-center justify-center font-bold text-cyan-400 text-xs shrink-0" x-text="(currentUser || 'US').substring(0,2).toUpperCase()"></div>
                            <div class="overflow-hidden">
                                <p class="text-[11px] font-semibold text-white truncate" x-text="currentUser"></p>
                                <p class="text-[9px] text-cyan-400 font-medium truncate" x-text="userJabatan || currentRole || '-'"></p>
                            </div>
                        </div>
                        <button type="button" @click="logout" class="text-slate-400 hover:text-rose-400 p-2 rounded-lg hover:bg-slate-800 transition" title="Keluar Sistem">
                            <i data-lucide="log-out" class="w-4 h-4"></i>
                        </button>
                    </div>
                    <button type="button" @click="openProfileSettingsModal()" class="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-[11px] font-medium text-slate-200 hover:text-cyan-300 transition">
                        <i data-lucide="user-cog" class="w-3.5 h-3.5 text-cyan-400"></i>
                        <span>Profil &amp; Pengaturan</span>
                    </button>
                </div>
            </aside>

            <!-- MAIN WORKSPACE AREA -->
            <main class="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-[#060913]">
                <header class="h-14 border-b border-slate-800 bg-[#0c1222]/80 backdrop-blur sticky top-0 z-20 flex items-center justify-between px-4 md:px-6 shrink-0">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <button type="button" @click="mobileMenuOpen = true" class="md:hidden p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white">
                            <i data-lucide="menu" class="w-4 h-4"></i>
                        </button>
                        <h2 class="text-xs sm:text-sm font-bold text-white tracking-wide truncate" x-text="getTabTitle()"></h2>
                    </div>
                    <div class="flex items-center gap-2 sm:gap-3 shrink-0">
                        <button type="button" @click="openNotifCenter()" class="relative p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-cyan-400 transition" title="Notifikasi Khusus Role Anda">
                            <i data-lucide="bell" class="w-4 h-4"></i>
                            <span x-show="unreadNotificationsCount() > 0" class="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center" x-text="unreadNotificationsCount()"></span>
                        </button>
                        <div class="hidden sm:flex items-center gap-1.5 border px-3 py-1 rounded-full text-[10px] font-medium"
                             :class="isRegionRestricted() ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-200' : 'bg-slate-800/80 border-slate-700 text-slate-300'">
                            <span>Area:</span>
                            <strong class="text-cyan-400" x-text="userRegion()"></strong>
                            <span x-show="isRegionRestricted()" class="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">FILTER AKTIF</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" x-show="canPerm('admin_config', 'R')" @click="openSupabaseConfigModal()"
                                    :class="supabaseReady ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20' : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'"
                                    class="flex items-center gap-1.5 border px-2.5 py-1 rounded-full text-[10px] font-medium transition cursor-pointer"
                                    :title="supabaseReady ? ('Terhubung ke Supabase • Terakhir Sync: ' + (lastSupabaseSync || 'Baru saja')) : 'Klik untuk menghubungkan URL &amp; Anon Key Supabase'">
                                <span class="w-1.5 h-1.5 rounded-full animate-pulse" :class="supabaseReady ? 'bg-emerald-400' : 'bg-amber-400'"></span>
                                <span class="hidden sm:inline" x-text="isSyncingSupabase ? 'Syncing Cloud...' : (supabaseReady ? 'Supabase Realtime' : 'Setup Supabase')"></span>
                                <span class="sm:hidden" x-text="supabaseReady ? 'Cloud' : 'Local'"></span>
                            </button>
                            <button type="button" x-show="supabaseReady && canPerm('admin_config', 'R')" @click="manualSyncSupabase()" :disabled="isSyncingSupabase"
                                    class="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-emerald-400 hover:bg-slate-700 disabled:opacity-50 transition"
                                    title="Tarik &amp; Sinkronkan Ulang Data dari Supabase">
                                <i data-lucide="cloud-download" class="w-3.5 h-3.5" :class="isSyncingSupabase ? 'animate-bounce' : ''"></i>
                            </button>
                        </div>
                    </div>
                </header>

                <div class="p-4 md:p-6 space-y-6">

                    <div x-show="missingExtensionTables && missingExtensionTables.length > 0 && canPerm('admin_config', 'R')"
                         class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <strong>Perhatian Admin:</strong> Tabel Supabase (<span class="font-mono" x-text="(missingExtensionTables || []).join(', ')"></span>) belum dibuat. Jalankan skrip SQL migrasi agar Warehouse, SPK, dan BA Rekon tersimpan di Cloud.
                        </div>
                        <button type="button" @click="openSupabaseConfigModal()" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold">
                            Buka SQL Setup
                        </button>
                    </div>

                    <!-- ==================== TAB: DASHBOARD UTAMA ==================== -->
                    <template x-if="currentTab === 'dashboard'">
                        <div class="space-y-6">
                            <div x-show="getNormalizedRoleKey() !== 'MITRA'" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4">
                                    <div class="flex items-center justify-between text-slate-400 text-[10px] font-semibold uppercase">
                                        <span>Total Nilai Kontrak Project</span>
                                        <i data-lucide="briefcase" class="w-4 h-4 text-cyan-400"></i>
                                    </div>
                                    <div class="mt-2 text-lg font-bold text-white font-mono" x-text="formatRupiah(totalProjectContractValue())"></div>
                                    <div class="mt-1 text-[10px] text-cyan-400" x-text="masterProject.length + ' Project Multi-Subcont'"></div>
                                </div>
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4">
                                    <div class="flex items-center justify-between text-slate-400 text-[10px] font-semibold uppercase">
                                        <span>Realisasi Cash &amp; Bank (Klien)</span>
                                        <i data-lucide="landmark" class="w-4 h-4 text-emerald-400"></i>
                                    </div>
                                    <div class="mt-2 text-lg font-bold text-emerald-400 font-mono" x-text="formatRupiah(totalClientCashIn())"></div>
                                    <div class="mt-1 text-[10px] text-slate-400">Nett Terima Setelah PPh &amp; PPN</div>
                                </div>
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4">
                                    <div class="flex items-center justify-between text-slate-400 text-[10px] font-semibold uppercase">
                                        <span>Tagihan Subcont Pending</span>
                                        <i data-lucide="clock" class="w-4 h-4 text-amber-400"></i>
                                    </div>
                                    <div class="mt-2 text-lg font-bold text-amber-400 font-mono" x-text="formatRupiah(totalSubcontPending())"></div>
                                    <div class="mt-1 text-[10px] text-slate-400" x-text="subcontInvoices.filter(i => i.status !== 'Paid').length + ' Invoice Menunggu'"></div>
                                </div>
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4">
                                    <div class="flex items-center justify-between text-slate-400 text-[10px] font-semibold uppercase">
                                        <span>Total Dicairkan ke Subcont</span>
                                        <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-400"></i>
                                    </div>
                                    <div class="mt-2 text-lg font-bold text-emerald-400 font-mono" x-text="formatRupiah(totalSubcontPaidAll())"></div>
                                    <div class="mt-1 text-[10px] text-emerald-300" x-text="subcontInvoices.filter(i => i.status === 'Paid').length + ' Termin Sudah Dicairkan'"></div>
                                </div>
                            </div>

                            <div class="bg-[#0c1222] border border-slate-800 rounded-xl overflow-hidden">
                                <div class="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/50">
                                    <div class="flex items-center gap-2">
                                        <i data-lucide="shield-check" class="w-4 h-4 text-amber-400"></i>
                                        <h3 class="text-xs font-bold text-white uppercase tracking-wider">Antrian Approval Dokumen Resmi (SPK, BA Rekon &amp; BAST Warehouse)</h3>
                                    </div>
                                    <div class="flex items-center gap-2 text-[10px] flex-wrap">
                                        <span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold" x-text="getPendingSpkApprovals().length + ' SPK Pending'"></span>
                                        <span class="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-semibold" x-text="getPendingBaRekonApprovals().length + ' BA Rekon Pending'"></span>
                                        <span class="px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 font-semibold" x-text="getPendingWarehouseBastApprovals().length + ' BAST WH Pending'"></span>
                                    </div>
                                </div>
                                <div class="overflow-x-auto">
                                    <table class="w-full text-left border-collapse">
                                        <thead>
                                            <tr class="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-slate-900/70">
                                                <th class="p-3">Jenis &amp; Nomor Dokumen</th>
                                                <th class="p-3">Project / Gudang &amp; Subcont</th>
                                                <th class="p-3 text-right">Nilai / Total Qty</th>
                                                <th class="p-3">Pembuat (Creator)</th>
                                                <th class="p-3 text-center">Status &amp; Approver</th>
                                                <th class="p-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody class="divide-y divide-slate-800/60 text-xs">
                                            <template x-for="doc in getPendingSpkApprovals()" :key="'q-spk-' + doc.id">
                                                <tr class="hover:bg-slate-800/30">
                                                    <td class="p-3">
                                                        <span class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[9px] font-bold">SPK SUBCONT</span>
                                                        <span x-show="doc.segmen" class="ml-1 px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[9px] font-bold" x-text="doc.segmen"></span>
                                                        <div class="font-mono font-bold text-cyan-400 mt-1" x-text="doc.noSpk"></div>
                                                    </td>
                                                    <td class="p-3">
                                                        <div class="font-semibold text-white" x-text="doc.kodeProject + ' - ' + doc.projectName"></div>
                                                        <div class="text-[10px] text-amber-300" x-text="doc.subcontName + (doc.segmen ? ' • ' + doc.segmen : '')"></div>
                                                    </td>
                                                    <td class="p-3 text-right font-mono font-bold text-white" x-text="formatRupiah(doc.totalNilai)"></td>
                                                    <td class="p-3 text-[11px] text-slate-300">
                                                        <span x-text="doc.createdBy"></span>
                                                        <span class="block text-[9px] text-slate-400" x-text="doc.createdByJabatan || doc.createdByRole"></span>
                                                    </td>
                                                    <td class="p-3 text-center">
                                                        <span class="px-2 py-0.5 rounded text-[10px] font-semibold" :class="getSpkStatusBadgeClass(doc.status)" x-text="doc.status"></span>
                                                        <div class="text-[9px] text-slate-400 mt-0.5" x-text="'Approver: ' + getSpkApproverLabel(doc)"></div>
                                                    </td>
                                                    <td class="p-3 text-right">
                                                        <button type="button" @click="openApprovalQueueItem('SPK', doc)"
                                                                class="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition"
                                                                :class="canApproveSpkDoc(doc) ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-cyan-300'">
                                                            <span x-text="canApproveSpkDoc(doc) ? 'Review &amp; Approve →' : 'Lihat Detail'"></span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            </template>

                                            <template x-for="doc in getPendingBaRekonApprovals()" :key="'q-bar-' + doc.id">
                                                <tr class="hover:bg-slate-800/30">
                                                    <td class="p-3">
                                                        <span class="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[9px] font-bold">BA REKON</span>
                                                        <span x-show="doc.segmen" class="ml-1 px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[9px] font-bold" x-text="doc.segmen"></span>
                                                        <div class="font-mono font-bold text-cyan-400 mt-1" x-text="doc.noBaRekon"></div>
                                                    </td>
                                                    <td class="p-3">
                                                        <div class="font-semibold text-white" x-text="doc.kodeProject + ' - ' + doc.projectName"></div>
                                                        <div class="text-[10px] text-amber-300" x-text="doc.subcontName + (doc.segmen ? ' • ' + doc.segmen : '')"></div>
                                                    </td>
                                                    <td class="p-3 text-right font-mono font-bold text-emerald-400" x-text="formatRupiah(doc.summary?.sisaTagihanSubcont || 0)"></td>
                                                    <td class="p-3 text-[11px] text-slate-300">
                                                        <span x-text="doc.createdBy"></span>
                                                        <span class="block text-[9px] text-slate-400" x-text="doc.createdByJabatan || doc.createdByRole"></span>
                                                    </td>
                                                    <td class="p-3 text-center">
                                                        <span class="px-2 py-0.5 rounded text-[10px] font-semibold" :class="getBaRekonStatusBadgeClass(doc.status)" x-text="doc.status"></span>
                                                        <div class="text-[9px] text-slate-400 mt-0.5" x-text="getBaRekonApproverLabel(doc)"></div>
                                                    </td>
                                                    <td class="p-3 text-right">
                                                        <button type="button" @click="openApprovalQueueItem('BA_REKON', doc)"
                                                                class="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition"
                                                                :class="(canApproveBaRekonL1(doc) || canApproveBaRekonL2(doc)) ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-cyan-300'">
                                                            <span x-text="(canApproveBaRekonL1(doc) || canApproveBaRekonL2(doc)) ? 'Review &amp; Approve →' : 'Lihat Detail'"></span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            </template>

                                            <template x-for="doc in getPendingWarehouseBastApprovals()" :key="'q-whbast-' + doc.noDokumen">
                                                <tr class="hover:bg-slate-800/30">
                                                    <td class="p-3">
                                                        <span class="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[9px] font-bold">BAST WAREHOUSE</span>
                                                        <span class="ml-1 px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[9px] font-semibold" x-text="doc.jenisLabel"></span>
                                                        <div class="font-mono font-bold text-cyan-400 mt-1" x-text="doc.noDokumen"></div>
                                                    </td>
                                                    <td class="p-3">
                                                        <div class="font-semibold text-white" x-text="doc.gudangLabel + (doc.targetGudangLabel ? (' → ' + doc.targetGudangLabel) : '')"></div>
                                                        <div class="text-[10px] text-amber-300" x-text="(doc.kodeProject ? (doc.kodeProject + (doc.subcontName ? ' • ' + doc.subcontName : '')) : (doc.itemCount + ' Baris Material'))"></div>
                                                    </td>
                                                    <td class="p-3 text-right font-mono font-bold text-purple-300">
                                                        <div x-text="doc.totalQty.toLocaleString('id-ID') + ' Unit/m'"></div>
                                                        <div class="text-[10px] font-sans text-slate-400 font-normal" x-text="doc.itemCount + ' Baris Item'"></div>
                                                    </td>
                                                    <td class="p-3 text-[11px] text-slate-300">
                                                        <span x-text="doc.createdBy"></span>
                                                        <span class="block text-[9px] text-slate-400" x-text="doc.tanggal"></span>
                                                    </td>
                                                    <td class="p-3 text-center">
                                                        <span class="px-2 py-0.5 rounded text-[10px] font-semibold" :class="getWarehouseBastStatusBadgeClass(doc.status)" x-text="doc.status"></span>
                                                        <div class="text-[9px] text-slate-400 mt-0.5">Approver: Project Manager (PM)</div>
                                                    </td>
                                                    <td class="p-3 text-right">
                                                        <button type="button" @click="openWarehouseBastPreviewModal(doc.noDokumen)"
                                                                class="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition"
                                                                :class="canApproveWarehouseBast(doc) ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-cyan-300'">
                                                            <span x-text="canApproveWarehouseBast(doc) ? 'Review &amp; Approve →' : 'Lihat Detail'"></span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            </template>

                                            <tr x-show="getPendingSpkApprovals().length === 0 && getPendingBaRekonApprovals().length === 0 && getPendingWarehouseBastApprovals().length === 0">
                                                <td colspan="6" class="p-5 text-center text-slate-500 text-xs">Tidak ada dokumen SPK, BA Rekon, atau BAST Warehouse yang sedang menunggu persetujuan.</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-5">
                                <h3 class="text-xs font-bold text-white uppercase tracking-wider mb-3">Arsitektur Multi-Subcont, Multi-Segmen (FDT) &amp; Approval Terpadu</h3>
                                <div class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                                    <div class="p-3.5 rounded-lg bg-slate-950 border border-cyan-500/20">
                                        <span class="text-[10px] font-bold text-cyan-400 uppercase">1. SPK per Segmen/FDT</span>
                                        <p class="text-slate-300 mt-1">1 BoQ Project Utama dapat dipecah menjadi beberapa SPK per <strong>Subcont &amp; Segmen (FDT01, FDT02)</strong>.</p>
                                    </div>
                                    <div class="p-3.5 rounded-lg bg-slate-950 border border-purple-500/20">
                                        <span class="text-[10px] font-bold text-purple-400 uppercase">2. Multi-Gudang &amp; Approval PM</span>
                                        <p class="text-slate-300 mt-1">Seluruh transaksi BAST gudang &amp; <strong>Drum ADSS (3.000m)</strong> wajib di-approve <strong>Project Manager</strong> sebelum stok berubah.</p>
                                    </div>
                                    <div class="p-3.5 rounded-lg bg-slate-950 border border-amber-500/20">
                                        <span class="text-[10px] font-bold text-amber-400 uppercase">3. Waspang &amp; BA Rekon</span>
                                        <p class="text-slate-300 mt-1">Opname lapangan &amp; BA Rekon dengan 2-Tier Approval: <strong>Tahap 1 (PM) → Tahap 2 Final (Accounting)</strong>.</p>
                                    </div>
                                    <div class="p-3.5 rounded-lg bg-slate-950 border border-emerald-500/20">
                                        <span class="text-[10px] font-bold text-emerald-400 uppercase">4. Accounting &amp; Kwitansi</span>
                                        <p class="text-slate-300 mt-1">Pencairan tagihan subcont otomatis tersinkron ke Divisi Project lengkap dengan Kwitansi PDF resmi.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <!-- ==================== MENU PROJECT 1: MASTER KHS & KLIEN ==================== -->
                    <template x-if="currentTab === 'prj-khs'">
                        <div class="space-y-4">
                            <div class="flex flex-wrap items-center justify-between gap-3">
                                <div><h3 class="text-sm font-bold text-white">Master KHS (Kontrak Harga Satuan) &amp; Klien</h3></div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <select x-model="selectedKhsClient" @change="onClientFilterChange()" class="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-cyan-300 font-semibold">
                                        <template x-for="c in clients" :key="c.id"><option :value="c.id" x-text="'Klien: ' + c.name"></option></template>
                                    </select>
                                    <select x-model="selectedKhsVersionId" class="bg-slate-950 border border-amber-500/30 rounded-lg px-3 py-2 text-xs text-amber-300 font-semibold">
                                        <template x-for="v in getFilteredKhsVersions()" :key="v.id"><option :value="v.id" :selected="v.id === selectedKhsVersionId" x-text="v.versionName + (v.isDefault ? ' (Aktif / Default)' : '')"></option></template>
                                    </select>
                                    <button type="button" x-show="canPerm('khs', 'C')" @click="openClientModal()" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-2 rounded-lg border border-slate-700">+ Tambah Klien</button>
                                    <button type="button" x-show="canPerm('khs', 'C')" @click="openKhsVersionModal()" class="bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 text-xs px-3 py-2 rounded-lg border border-amber-500/30">+ Buat Versi KHS Baru</button>
                                    <button type="button" x-show="canPerm('khs', 'C')" @click="openKhsItemModal()" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg">+ Item KHS Baru</button>
                                </div>
                            </div>

                            <div class="bg-[#0c1222] border border-amber-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <span class="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">Versi KHS Yang Sedang Ditampilkan:</span>
                                    <div class="text-sm font-bold text-white mt-0.5" x-text="getActiveKhsVersionName()"></div>
                                </div>
                                <div class="flex flex-wrap items-center gap-3">
                                    <input type="text" x-model="khsSearch" placeholder="Cari designator / nama pekerjaan..." class="bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 min-w-[220px] focus:outline-none">
                                    <span class="text-xs text-slate-300" x-text="getFilteredKhsItems().length + ' Item Pekerjaan'"></span>
                                </div>
                            </div>

                            <div class="bg-[#0c1222] border border-slate-800 rounded-xl overflow-x-auto">
                                <table class="w-full text-left border-collapse">
                                    <thead>
                                        <tr class="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-slate-900/70">
                                            <th class="p-3">Klien &amp; Versi KHS</th><th class="p-3">Designator</th><th class="p-3">Nama Pekerjaan</th><th class="p-3">Satuan</th><th class="p-3">Status Material</th><th class="p-3 text-right">Harga Satuan Material</th><th class="p-3 text-right">Harga Satuan Jasa</th><th class="p-3 text-right">Total Harga Satuan</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-800/60 text-xs">
                                        <template x-for="item in getFilteredKhsItems()" :key="item.id">
                                            <tr class="hover:bg-slate-800/30">
                                                <td class="p-3"><div class="font-semibold text-cyan-400" x-text="getClientName(item.clientId)"></div><span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono" x-text="getKhsVersionNameById(item.khsVersionId)"></span></td>
                                                <td class="p-3 font-mono text-indigo-300 font-semibold" x-text="item.designator"></td>
                                                <td class="p-3 text-white" x-text="item.namaPekerjaan"></td>
                                                <td class="p-3 text-slate-400" x-text="item.satuan"></td>
                                                <td class="p-3"><span x-show="item.isClientMaterial" class="px-2 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/30">Material Klien (Rp 0)</span><span x-show="!item.isClientMaterial" class="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">Material ACM</span></td>
                                                <td class="p-3 text-right font-mono" :class="item.isClientMaterial ? 'text-amber-400' : 'text-slate-200'" x-text="item.isClientMaterial ? 'Rp 0 (Free-Issue)' : formatRupiah(item.hargaMaterial)"></td>
                                                <td class="p-3 text-right font-mono text-slate-200" x-text="formatRupiah(item.hargaJasa)"></td>
                                                <td class="p-3 text-right font-mono font-bold text-emerald-400" x-text="formatRupiah((item.isClientMaterial ? 0 : item.hargaMaterial) + item.hargaJasa)"></td>
                                            </tr>
                                        </template>
                                        <tr x-show="getFilteredKhsItems().length === 0"><td colspan="8" class="p-6 text-center text-slate-500 text-xs">Tidak ada item KHS yang cocok.</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </template>

                    <!-- ==================== MENU PROJECT 2: MASTER SUBCONT ==================== -->
                    <template x-if="currentTab === 'prj-subcont'">
                        <div class="space-y-4">
                            <div class="flex flex-wrap items-center justify-between gap-3">
                                <div><h3 class="text-sm font-bold text-white">Manajemen Subcont</h3></div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <select x-model="selectedSubcontId" @change="expandedSubcontSpkProject = ''" class="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-cyan-300 font-semibold">
                                        <template x-for="s in subconts" :key="s.id"><option :value="s.id" x-text="'Tim Subcont: ' + s.name + ' (' + s.area + ')'"></option></template>
                                    </select>
                                    <button type="button" x-show="canPerm('subcont_data', 'C')" @click="openSubcontModal()" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-2 rounded-lg border border-slate-700">+ Tambah Subcont</button>
                                    <button type="button" x-show="canPerm('subcont_data', 'C') && subcontSubTab === 'rates'" @click="openSubcontRateModal()" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg">+ Set Harga Subcont</button>
                                </div>
                            </div>

                            <div class="flex flex-wrap items-center justify-between gap-3 bg-[#0c1222] border border-slate-800 rounded-xl p-2.5">
                                <div class="inline-flex flex-wrap gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
                                    <button type="button" @click="subcontSubTab = 'rates'; scheduleIconRefresh()" :class="subcontSubTab === 'rates' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'" class="px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5">
                                        <i data-lucide="tags" class="w-3.5 h-3.5"></i><span>Rate Card Subcont</span>
                                    </button>
                                    <button type="button" @click="subcontSubTab = 'projects'; scheduleIconRefresh()" :class="subcontSubTab === 'projects' ? 'bg-amber-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'" class="px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5">
                                        <i data-lucide="folder-kanban" class="w-3.5 h-3.5"></i><span>List Project &amp; SPK</span>
                                        <span class="px-1.5 py-0.2 rounded-full text-[10px] font-mono" :class="subcontSubTab === 'projects' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-300'" x-text="getSubcontAllocatedProjects(selectedSubcontId).length"></span>
                                    </button>
                                </div>
                                <div class="flex flex-wrap items-center gap-2 px-2">
                                    <input x-show="subcontSubTab === 'rates'" type="text" x-model="subcontRateSearch" placeholder="Cari designator / pekerjaan..." class="bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none">
                                    <div class="text-[11px] text-slate-400">Subcont Aktif: <strong class="text-amber-300" x-text="getSubcontName(selectedSubcontId)"></strong></div>
                                </div>
                            </div>

                            <template x-if="subcontSubTab === 'rates'">
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl overflow-x-auto">
                                    <table class="w-full text-left border-collapse">
                                        <thead><tr class="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-slate-900/70"><th class="p-3">Nama Tim Subcont</th><th class="p-3">Designator</th><th class="p-3">Nama Pekerjaan</th><th class="p-3">Satuan</th><th class="p-3 text-right">Harga Satuan Subcont</th></tr></thead>
                                        <tbody class="divide-y divide-slate-800/60 text-xs">
                                            <template x-for="rate in getFilteredSubcontRates()" :key="rate.id">
                                                <tr class="hover:bg-slate-800/30">
                                                    <td class="p-3 font-semibold text-cyan-400" x-text="getSubcontName(rate.subcontId)"></td>
                                                    <td class="p-3 font-mono text-indigo-300" x-text="rate.designator"></td>
                                                    <td class="p-3 text-white" x-text="rate.namaPekerjaan"></td>
                                                    <td class="p-3 text-slate-400" x-text="rate.satuan"></td>
                                                    <td class="p-3 text-right font-mono font-bold text-amber-400" x-text="formatRupiah(rate.hargaSubcont)"></td>
                                                </tr>
                                            </template>
                                            <tr x-show="getFilteredSubcontRates().length === 0"><td colspan="5" class="p-6 text-center text-slate-500 text-xs">Belum ada rate harga satuan untuk subcont ini.</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                            </template>

                            <template x-if="subcontSubTab === 'projects'">
                                <div class="space-y-4">
                                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                        <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4"><span class="text-[10px] font-bold text-slate-400 uppercase block">Project Dialokasikan</span><div class="text-lg font-bold font-mono text-white mt-1" x-text="getSubcontAllocatedProjects(selectedSubcontId).length + ' Project'"></div><span class="text-[10px] text-cyan-400" x-text="getSubcontAllocatedProjects(selectedSubcontId).reduce((s, r) => s + r.itemCount, 0) + ' Item Pekerjaan SPK'"></span></div>
                                        <div class="bg-[#0c1222] border border-amber-500/20 rounded-xl p-4"><span class="text-[10px] font-bold text-amber-400 uppercase block">Total Nilai SPK Awal</span><div class="text-base font-bold font-mono text-amber-300 mt-1" x-text="formatRupiah(getSubcontAllocatedProjects(selectedSubcontId).reduce((s, r) => s + r.nilaiSpkAwal, 0))"></div><span class="text-[10px] text-slate-400">Akumulasi target SPK subcont</span></div>
                                        <div class="bg-[#0c1222] border border-cyan-500/20 rounded-xl p-4"><span class="text-[10px] font-bold text-cyan-400 uppercase block">Total Realisasi SPK (Akhir)</span><div class="text-base font-bold font-mono text-cyan-300 mt-1" x-text="formatRupiah(getSubcontAllocatedProjects(selectedSubcontId).reduce((s, r) => s + r.nilaiSpkAkhir, 0))"></div><span class="text-[10px] text-slate-400">Berdasarkan realisasi Waspang / Rekon</span></div>
                                        <div class="bg-[#0c1222] border border-emerald-500/20 rounded-xl p-4"><span class="text-[10px] font-bold text-emerald-400 uppercase block">Sudah Dicairkan Accounting</span><div class="text-base font-bold font-mono text-emerald-400 mt-1" x-text="formatRupiah(getSubcontAllocatedProjects(selectedSubcontId).reduce((s, r) => s + r.totalPaid, 0))"></div><span class="text-[10px] text-amber-300" x-text="'Pending: ' + formatRupiah(getSubcontAllocatedProjects(selectedSubcontId).reduce((s, r) => s + r.totalPending, 0))"></span></div>
                                    </div>

                                    <template x-if="isMobile">
                                        <div class="space-y-3">
                                            <template x-for="row in getSubcontAllocatedProjects(selectedSubcontId)" :key="'mob-subprj-' + row.project.kodeProject">
                                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4 space-y-3">
                                                    <div class="flex items-start justify-between gap-2">
                                                        <div><span class="font-mono font-bold text-cyan-400 text-xs" x-text="row.project.kodeProject"></span><span class="ml-1.5 px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-slate-300" x-text="row.project.region || '-'"></span><div class="text-[10px] text-slate-400 font-mono mt-0.5" x-text="'PO: ' + (row.project.noPO || '-')"></div></div>
                                                        <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono" x-text="'Fisik: ' + row.progressFisik + '%'"></span>
                                                    </div>
                                                    <div class="text-xs font-semibold text-white" x-text="row.project.projectName"></div>
                                                    <div class="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono">
                                                        <div><span class="block text-[9px] font-sans text-slate-400">SPK Awal (<span x-text="row.itemCount + ' Item'"></span>)</span><span class="text-amber-300 font-bold" x-text="formatRupiah(row.nilaiSpkAwal)"></span></div>
                                                        <div><span class="block text-[9px] font-sans text-slate-400">SPK Akhir / Cair</span><span class="text-cyan-300 block" x-text="formatRupiah(row.nilaiSpkAkhir)"></span><span class="text-emerald-400 text-[10px]" x-text="'Cair: ' + formatRupiah(row.totalPaid)"></span></div>
                                                    </div>
                                                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                        <button type="button" @click="toggleSubcontSpkExpand(row.project.kodeProject)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold"><span x-text="expandedSubcontSpkProject === row.project.kodeProject ? 'Tutup Item SPK' : 'Rincian Item SPK (' + row.itemCount + ')'"></span></button>
                                                        <div class="flex items-center gap-1.5">
                                                            <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="openSpkPreviewModal(row.project.kodeProject, selectedSubcontId, false, row.spkLines[0]?.segmen || '')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-semibold">SPK PDF</button>
                                                            <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="selectedBoqProject = row.project.kodeProject; selectedBoqSubcontFilter = selectedSubcontId; selectedBoqSegmenFilter = 'ALL'; switchTab('prj-boq')" class="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold">BoQ | SPK →</button>
                                                        </div>
                                                    </div>
                                                    <div x-show="expandedSubcontSpkProject === row.project.kodeProject" class="pt-2 border-t border-slate-800 space-y-1.5">
                                                        <template x-for="it in row.spkLines" :key="'mob-subitem-' + it.id">
                                                            <div class="p-2 rounded bg-slate-950 border border-slate-800/80 text-[10px]"><div class="flex justify-between font-mono text-indigo-300 font-bold"><span><span x-show="it.segmen" class="text-cyan-300 mr-1" x-text="'[' + it.segmen + ']'"></span><span x-text="it.designator"></span></span><span class="text-amber-400" x-text="formatRupiah((Number(it.volAwal)||0) * (Number(it.hargaSubcont)||0))"></span></div><div class="text-slate-200 mt-0.5" x-text="it.namaPekerjaan"></div><div class="text-slate-400 font-mono mt-0.5" x-text="'Target: ' + it.volAwal + ' ' + (it.satuan||'') + ' | Realisasi: ' + it.volAkhir + ' @ ' + formatRupiah(it.hargaSubcont)"></div></div>
                                                        </template>
                                                        <div x-show="row.spkLines.length === 0" class="text-[10px] text-slate-500 italic">Belum ada item SPK yang dialokasikan pada project ini.</div>
                                                    </div>
                                                </div>
                                            </template>
                                            <div x-show="getSubcontAllocatedProjects(selectedSubcontId).length === 0" class="bg-[#0c1222] border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500">Belum ada project &amp; SPK yang dialokasikan ke subcont ini.</div>
                                        </div>
                                    </template>

                                    <template x-if="!isMobile">
                                        <div class="bg-[#0c1222] border border-slate-800 rounded-xl overflow-x-auto">
                                            <table class="w-full text-left border-collapse">
                                                <thead>
                                                    <tr class="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-slate-900/70">
                                                        <th class="p-3">Kode Project &amp; PO</th><th class="p-3">Nama Project &amp; Klien</th><th class="p-3 text-center">Item SPK</th><th class="p-3 text-right">Nilai SPK (Awal)</th><th class="p-3 text-right">Realisasi SPK (Akhir)</th><th class="p-3 text-center">Progress Fisik</th><th class="p-3 text-right">Sudah Cair / Pending</th><th class="p-3 text-right">Aksi SPK</th>
                                                    </tr>
                                                </thead>
                                                <tbody class="divide-y divide-slate-800/60 text-xs">
                                                    <template x-for="row in getSubcontAllocatedProjects(selectedSubcontId)" :key="'subprj-' + row.project.kodeProject">
                                                        <tr class="hover:bg-slate-800/30 align-top">
                                                            <td class="p-3"><div class="font-mono font-bold text-cyan-400" x-text="row.project.kodeProject"></div><div class="text-[10px] text-slate-400 font-mono mt-0.5" x-text="'PO: ' + (row.project.noPO || '-')"></div><span class="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300" x-text="row.project.region || '-'"></span></td>
                                                            <td class="p-3">
                                                                <div class="font-semibold text-white" x-text="row.project.projectName"></div>
                                                                <div class="text-[10px] text-indigo-400 mt-0.5" x-text="getClientName(row.project.clientId)"></div>
                                                                <div x-show="expandedSubcontSpkProject === row.project.kodeProject" class="mt-3 rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
                                                                    <table class="w-full text-left border-collapse text-[11px]">
                                                                        <thead><tr class="border-b border-slate-800 text-slate-400 text-[9px] uppercase bg-slate-900"><th class="p-2">Segmen</th><th class="p-2">Designator &amp; Uraian</th><th class="p-2 text-center">Target</th><th class="p-2 text-center">Realisasi</th><th class="p-2 text-right">Harga Satuan</th><th class="p-2 text-right">Total Awal</th></tr></thead>
                                                                        <tbody class="divide-y divide-slate-800/60">
                                                                            <template x-for="it in row.spkLines" :key="'dt-spk-' + it.id">
                                                                                <tr><td class="p-2 font-mono"><span x-show="it.segmen" class="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-bold" x-text="it.segmen"></span><span x-show="!it.segmen" class="text-slate-500 text-[10px]">-</span></td><td class="p-2"><span class="font-mono font-bold text-indigo-300" x-text="it.designator"></span><div class="text-slate-200 text-[10px]" x-text="it.namaPekerjaan"></div></td><td class="p-2 text-center font-mono text-slate-300" x-text="it.volAwal + ' ' + (it.satuan || '')"></td><td class="p-2 text-center font-mono text-amber-300 font-bold" x-text="it.volAkhir + ' ' + (it.satuan || '')"></td><td class="p-2 text-right font-mono text-slate-300" x-text="formatRupiah(it.hargaSubcont)"></td><td class="p-2 text-right font-mono font-bold text-amber-400" x-text="formatRupiah((Number(it.volAwal)||0) * (Number(it.hargaSubcont)||0))"></td></tr>
                                                                            </template>
                                                                            <tr x-show="row.spkLines.length === 0"><td colspan="6" class="p-3 text-center text-slate-500 italic">Belum ada alokasi item SPK untuk subcont ini pada project ini.</td></tr>
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </td>
                                                            <td class="p-3 text-center"><button type="button" @click="toggleSubcontSpkExpand(row.project.kodeProject)" class="px-2.5 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 transition" :class="expandedSubcontSpkProject === row.project.kodeProject ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'"><span x-text="row.itemCount + ' Item'"></span><i data-lucide="chevron-down" class="w-3 h-3 transition-transform" :class="expandedSubcontSpkProject === row.project.kodeProject ? 'rotate-180' : ''"></i></button></td>
                                                            <td class="p-3 text-right font-mono font-bold text-amber-300" x-text="formatRupiah(row.nilaiSpkAwal)"></td>
                                                            <td class="p-3 text-right font-mono font-bold text-cyan-300" x-text="formatRupiah(row.nilaiSpkAkhir)"></td>
                                                            <td class="p-3 text-center"><div class="w-24 mx-auto"><div class="flex justify-between text-[10px] mb-1"><span class="text-slate-400">Fisik</span><span class="font-bold text-amber-300 font-mono" x-text="row.progressFisik + '%'"></span></div><div class="w-full bg-slate-800 rounded-full h-1.5"><div class="bg-amber-500 h-1.5 rounded-full" :style="'width:' + row.progressFisik + '%'"></div></div></div></td>
                                                            <td class="p-3 text-right font-mono"><div class="text-emerald-400 font-bold" x-text="formatRupiah(row.totalPaid)"></div><div x-show="row.totalPending > 0" class="text-[10px] text-amber-300" x-text="'Pending: ' + formatRupiah(row.totalPending)"></div></td>
                                                            <td class="p-3 text-right space-x-1 whitespace-nowrap">
                                                                <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="openSpkPreviewModal(row.project.kodeProject, selectedSubcontId, false, row.spkLines[0]?.segmen || '')" class="bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1"><i data-lucide="file-text" class="w-3 h-3"></i> SPK PDF</button>
                                                                <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="selectedBoqProject = row.project.kodeProject; selectedBoqSubcontFilter = selectedSubcontId; selectedBoqSegmenFilter = 'ALL'; switchTab('prj-boq')" class="bg-cyan-600/20 hover:bg-cyan-600/40 text-cyan-300 border border-cyan-500/30 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold">BoQ | SPK →</button>
                                                            </td>
                                                        </tr>
                                                    </template>
                                                    <tr x-show="getSubcontAllocatedProjects(selectedSubcontId).length === 0"><td colspan="8" class="p-6 text-center text-slate-500 text-xs">Belum ada project dan SPK yang dialokasikan untuk tim subcont <strong class="text-amber-300" x-text="getSubcontName(selectedSubcontId)"></strong>.</td></tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </template>
                                </div>
                            </template>
                        </div>
                    </template>

                    <!-- ==================== MENU PROJECT 3A: MASTER PROJECT ==================== -->
                    <template x-if="currentTab === 'prj-list'">
                        <div class="space-y-4">
                            <div class="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 class="text-sm font-bold text-white">Master Project &amp; Tim Subcont Pelaksana</h3>
                                    <p class="text-[11px] text-slate-400 mt-0.5">Sumber Data: <span class="text-cyan-400 font-semibold">Supabase Cloud &amp; CSV</span> • <span x-text="lastCsvImport ? 'Terakhir Import: ' + lastCsvImport : 'Siap import file .csv'"></span></p>
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <input type="file" id="csvProjectInput" accept=".csv" @change="importProjectsFromCSV($event)" class="hidden">
                                    <button type="button" x-show="canPerm('project_import', 'C')" @click="downloadProjectTemplateCSV()" class="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-2.5 rounded-lg flex items-center gap-1.5 transition" title="Unduh contoh format CSV"><i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 text-cyan-400"></i><span>Template CSV</span></button>
                                    <button type="button" x-show="canPerm('project_import', 'C')" @click="document.getElementById('csvProjectInput').click()" class="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-3.5 py-2.5 rounded-lg shadow-lg shadow-indigo-600/20 flex items-center gap-1.5 transition"><i data-lucide="upload" class="w-3.5 h-3.5"></i><span>Import CSV</span></button>
                                    <button type="button" x-show="canPerm('project_export', 'R')" @click="exportProjectsCSV()" class="bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-semibold px-3.5 py-2.5 rounded-lg flex items-center gap-1.5"><i data-lucide="download" class="w-3.5 h-3.5"></i> Export CSV / Excel</button>
                                    <button type="button" x-show="canPerm('project_create', 'C')" @click="openNewProjectModal()" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-lg shadow-cyan-600/20 flex items-center gap-1.5"><i data-lucide="plus" class="w-4 h-4"></i> Input Project Baru</button>
                                </div>
                            </div>

                            <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                                <div class="lg:col-span-2">
                                    <label class="block text-[10px] text-slate-400 uppercase mb-1">Cari Nama / Kode Project / PO</label>
                                    <input type="text" x-model="masterProjectSearchName" @input="masterProjectDisplayLimit = 30" placeholder="Ketik nama, kode project, atau No PO..." class="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-slate-400 uppercase mb-1">Bulan (Masa)</label>
                                    <select x-model="masterProjectFilterMonth" @change="masterProjectDisplayLimit = 30" class="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200 focus:outline-none">
                                        <option value="ALL">Semua Bulan</option>
                                        <option value="01">Januari (01)</option><option value="02">Februari (02)</option><option value="03">Maret (03)</option><option value="04">April (04)</option><option value="05">Mei (05)</option><option value="06">Juni (06)</option><option value="07">Juli (07)</option><option value="08">Agustus (08)</option><option value="09">September (09)</option><option value="10">Oktober (10)</option><option value="11">November (11)</option><option value="12">Desember (12)</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-[10px] text-slate-400 uppercase mb-1">Tahun (Masa)</label>
                                    <select x-model="masterProjectFilterYear" @change="masterProjectDisplayLimit = 30" class="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-2.5 py-1.5 text-xs text-cyan-200 focus:outline-none">
                                        <option value="ALL">Semua Tahun</option>
                                        <template x-for="yr in getMasterProjectYears()" :key="'mprj-yr-' + yr"><option :value="yr" x-text="yr"></option></template>
                                    </select>
                                </div>
                                <div class="flex items-end gap-1.5">
                                    <div class="flex-1"><label class="block text-[10px] text-slate-400 uppercase mb-1">Urutkan Masa</label><select x-model="masterProjectSortMasa" @change="masterProjectDisplayLimit = 30" class="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg px-2.5 py-1.5 text-xs text-amber-300 focus:outline-none"><option value="NONE">Default</option><option value="ASC">Terlama → Terbaru</option><option value="DESC">Terbaru → Terlama</option></select></div>
                                    <button type="button" @click="resetMasterProjectFilters()" title="Reset Filter" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700">Reset</button>
                                </div>
                            </div>

                            <template x-if="isMobile">
                                <div class="space-y-3">
                                    <template x-for="prj in getVisibleMasterProjects()" :key="'mob-mprj-' + (prj.id || prj.kodeProject)">
                                        <div class="bg-[#0c1222] border border-slate-800 rounded-xl p-4 space-y-3">
                                            <div class="flex items-start justify-between gap-2">
                                                <div><span class="text-[9px] text-slate-400 uppercase block">Masa</span><input type="date" :disabled="!canPerm('project_list', 'U')" x-model="prj.masa" @change="updateProjectDirect(prj, 'Masa ' + prj.kodeProject + ' diperbarui di Supabase')" class="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-[10px] text-cyan-200 font-mono"></div>
                                                <div><span class="font-mono font-bold text-cyan-400 text-xs" x-text="prj.kodeProject"></span><span class="ml-1.5 px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-slate-300" x-text="prj.region"></span><div class="text-[10px] text-slate-400 font-mono mt-0.5" x-text="'PO: ' + (prj.noPO || '-')"></div></div>
                                                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono" x-text="'Fisik: ' + getProjectPhysicalProgress(prj.kodeProject) + '%'"></span>
                                            </div>
                                            <div>
                                                <div class="font-semibold text-white text-xs" x-text="prj.projectName"></div>
                                                <div class="grid grid-cols-2 gap-1.5 mt-2">
                                                    <select :disabled="!canPerm('project_list', 'U')" :value="prj.clientId || ''" x-effect="$nextTick(() => { $el.value = prj.clientId || ''; })" @change="onProjectInlineClientChange(prj, $event.target.value)" class="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[10px] text-indigo-300 font-semibold">
                                                        <option value="" :selected="!prj.clientId">-- Pilih Klien --</option>
                                                        <template x-for="c in clients" :key="'mob-c-' + prj.kodeProject + '-' + c.id"><option :value="c.id" :selected="c.id === prj.clientId" x-text="c.name"></option></template>
                                                    </select>
                                                    <select :disabled="!canPerm('project_list', 'U')" :value="prj.khsVersionId || ''" x-effect="$nextTick(() => { $el.value = prj.khsVersionId || ''; })" @change="onProjectInlineKhsChange(prj, $event.target.value)" class="bg-slate-950 border border-amber-500/30 rounded px-2 py-1 text-[10px] text-amber-300 font-mono">
                                                        <option value="" :selected="!prj.khsVersionId">-- Pilih Versi KHS --</option>
                                                        <template x-for="v in getProjectKhsVersionsForProject(prj)" :key="'mob-v-' + prj.kodeProject + '-' + v.id"><option :value="v.id" :selected="v.id === prj.khsVersionId" x-text="v.versionName"></option></template>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="space-y-1.5">
                                                <span class="text-[10px] font-semibold text-slate-400 uppercase block">Tim Subcont &amp; SPK:</span>
                                                <template x-if="getProjectSpkGroups(prj.kodeProject).length === 0"><div class="text-[11px] text-slate-500 italic">Belum ada subcont ditugaskan</div></template>
                                                <template x-for="grp in getProjectSpkGroups(prj.kodeProject)" :key="'mob-msub-' + prj.kodeProject + '-' + grp.key">
                                                    <div class="flex items-center justify-between bg-slate-950 border border-slate-800 px-2.5 py-1.5 rounded-lg text-[11px]">
                                                        <div class="flex items-center gap-1.5 flex-wrap">
                                                            <span class="font-semibold text-amber-300" x-text="getSubcontName(grp.subcontId)"></span>
                                                            <span x-show="grp.segmen" class="px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono text-[9px] font-bold" x-text="grp.segmen"></span>
                                                        </div>
                                                        <div class="flex items-center gap-2"><span class="font-mono text-amber-400" x-text="getSubcontPhysicalProgress(prj.kodeProject, grp.subcontId, grp.segmen) + '%'"></span><button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="openSpkPreviewModal(prj.kodeProject, grp.subcontId, false, grp.segmen)" class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-semibold">SPK PDF</button></div>
                                                    </div>
                                                </template>
                                            </div>
                                            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px]">
                                                <div class="flex items-center gap-1"><span class="text-slate-500 font-semibold uppercase">Status Inv:</span><span class="font-mono text-emerald-300 font-semibold" x-text="getProjectStatusInv(prj)"></span></div>
                                                <div class="flex items-center gap-1"><span class="text-slate-500 font-semibold uppercase">Status Doc:</span><span class="font-semibold text-sky-300" x-text="getProjectStatusDoc(prj.kodeProject)"></span></div>
                                            </div>
                                            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                                                <button type="button" x-show="canPerm('project_list', 'U')" @click="openManageProjectSubconts(prj)" class="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-semibold flex items-center gap-1"><i data-lucide="user-plus" class="w-3.5 h-3.5"></i> + Kelola Subcont</button>
                                                <div class="flex items-center gap-1.5">
                                                    <button type="button" x-show="canPerm('project_list', 'U')" @click="openEditProjectModal(prj)" class="px-2.5 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/30 text-[11px] font-semibold">Edit</button>
                                                    <button type="button" x-show="canPerm('project_finance', 'R')" @click="selectedFinanceProject = prj.kodeProject; switchTab('prj-keuangan')" class="px-2.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">Keuangan</button>
                                                    <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="selectedBoqProject = prj.kodeProject; selectedBoqSubcontFilter = 'ALL'; selectedBoqSegmenFilter = 'ALL'; switchTab('prj-boq')" class="px-3 py-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/40 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">BoQ &amp; SPK →</button>
                                                </div>
                                            </div>
                                        </div>
                                    </template>
                                </div>
                            </template>

                            <template x-if="!isMobile">
                                <div class="bg-[#0c1222] border border-slate-800 rounded-xl overflow-x-auto">
                                    <table class="w-full text-left border-collapse whitespace-nowrap">
                                        <thead>
                                            <tr class="border-b border-slate-800 text-slate-400 text-[10px] uppercase bg-slate-900/70">
                                                <th class="p-3">Masa</th><th class="p-3">Kode Project / No PO</th><th class="p-3">Klien | Versi KHS</th><th class="p-3">Nama Project | Region</th><th class="p-3">Tim Subcont &amp; SPK (Segmen)</th><th class="p-3 text-center">Status Inv</th><th class="p-3 text-center">Status Doc</th><th class="p-3 text-center">Progress Fisik</th><th class="p-3 text-right">Aksi Project</th>
                                            </tr>
                                        </thead>
                                        <tbody class="divide-y divide-slate-800/60 text-xs">
                                            <template x-for="prj in getVisibleMasterProjects()" :key="'mprj-' + (prj.id || prj.kodeProject)">
                                                <tr class="hover:bg-slate-800/30 align-top">
                                                    <td class="p-3"><input type="date" :disabled="!canPerm('project_list', 'U')" x-model="prj.masa" @change="updateProjectDirect(prj, 'Masa ' + prj.kodeProject + ' diperbarui di Supabase')" class="bg-slate-950 border border-slate-700 hover:border-cyan-500/50 rounded-lg px-2 py-1 text-[11px] text-cyan-200 font-mono focus:outline-none focus:border-cyan-500"></td>
                                                    <td class="p-3"><div class="font-mono font-bold text-cyan-400" x-text="prj.kodeProject"></div><div class="text-[10px] text-slate-400 font-mono mt-0.5" x-text="'PO: ' + (prj.noPO || '-')"></div></td>
                                                    <td class="p-3">
                                                        <div class="space-y-1.5 min-w-[165px]">
                                                            <select :disabled="!canPerm('project_list', 'U')" :value="prj.clientId || ''" x-effect="$nextTick(() => { $el.value = prj.clientId || ''; })" @change="onProjectInlineClientChange(prj, $event.target.value)" class="w-full bg-slate-950 border border-slate-700 hover:border-indigo-500/50 rounded px-2 py-1 text-[11px] text-indigo-300 font-semibold focus:outline-none">
                                                                <option value="" :selected="!prj.clientId">-- Pilih Klien --</option>
                                                                <template x-for="c in clients" :key="'tbl-c-' + prj.kodeProject + '-' + c.id"><option :value="c.id" :selected="c.id === prj.clientId" x-text="c.name"></option></template>
                                                            </select>
                                                        </div>
                                                        <div class="space-y-1.5 min-w-[165px] mt-1">
                                                            <select :disabled="!canPerm('project_list', 'U')" :value="prj.khsVersionId || ''" x-effect="$nextTick(() => { $el.value = prj.khsVersionId || ''; })" @change="onProjectInlineKhsChange(prj, $event.target.value)" class="w-full bg-slate-950 border border-amber-500/30 hover:border-amber-400 rounded px-2 py-1 text-[10px] text-amber-300 font-mono focus:outline-none">
                                                                <option value="" :selected="!prj.khsVersionId">-- Pilih Versi KHS --</option>
                                                                <template x-for="v in getProjectKhsVersionsForProject(prj)" :key="'tbl-v-' + prj.kodeProject + '-' + v.id"><option :value="v.id" :selected="v.id === prj.khsVersionId" x-text="v.versionName"></option></template>
                                                            </select>
                                                        </div>
                                                    </td>
                                                    <td class="p-3 whitespace-normal w-[200px] min-w-[200px] max-w-[200px]"><div class="font-normal text-[11px] text-cyan-50" x-text="prj.projectName"></div><span class="inline-block mt-1 px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300" x-text="prj.region"></span></td>
                                                    <td class="p-3">
                                                        <div class="space-y-1.5">
                                                            <template x-if="getProjectSpkGroups(prj.kodeProject).length === 0"><div class="text-[11px] text-slate-500 italic">Belum ada subcont</div></template>
                                                            <template x-for="grp in getProjectSpkGroups(prj.kodeProject)" :key="'mprj-s-' + prj.kodeProject + '-' + grp.key">
                                                                <div class="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 px-2.5 py-1 rounded-lg">
                                                                    <div class="flex items-center gap-1.5">
                                                                        <span class="text-[11px] font-semibold text-amber-300" x-text="getSubcontName(grp.subcontId)"></span>
                                                                        <span x-show="grp.segmen" class="px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono text-[9px] font-bold" x-text="grp.segmen"></span>
                                                                    </div>
                                                                    <div class="flex items-center gap-1.5">
                                                                        <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono" x-text="getSubcontPhysicalProgress(prj.kodeProject, grp.subcontId, grp.segmen) + '%'"></span>
                                                                        <button type="button" x-show="canPerm('subcont_boq_spk', 'R')" @click="openSpkPreviewModal(prj.kodeProject, grp.subcontId, false
