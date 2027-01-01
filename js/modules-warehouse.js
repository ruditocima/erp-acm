window.ACM_ModulesWarehouse = {
    toggleWhMutasiSection(section) {
        if (section === 'rekap') {
            this.showWhMutasiRekap = !this.showWhMutasiRekap;
        } else if (section === 'riwayat') {
            this.showWhMutasiRiwayat = !this.showWhMutasiRiwayat;
        }
        this.scheduleIconRefresh();
    },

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
        this.whMasterDisplayLimit = 50;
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

    isTxLocationInScope(locationGudangId, scopeIds, allowLegacyEmpty) {
        if (!scopeIds) return true;
        if (allowLegacyEmpty && !locationGudangId) return true;
        return scopeIds.has(locationGudangId);
    },

    getBarangDrumStats(kodeBarang, gudangFilter = 'ALL', regionFilter = 'ALL', includePendingInbound = false) {
        if (!kodeBarang) return [];
        const scopeIds = this.getWarehouseScopeIds(gudangFilter, regionFilter);
        const allowLegacyEmpty = (!gudangFilter || gudangFilter === 'ALL') && (!regionFilter || regionFilter === 'ALL');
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

            const srcInScope = this.isTxLocationInScope(tx.gudangId, scopeIds, allowLegacyEmpty);
            const dstInScope = this.isTxLocationInScope(tx.targetGudangId, scopeIds, allowLegacyEmpty);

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
            .map(d => {
                const scopedNet = d.masuk + d.returnQty + d.transferIn - d.keluar - d.transferOut;
                const globalNet = d.globalMasuk + d.globalReturn - d.globalKeluar;
                const effectiveGlobal = (typeof this.isRegionRestricted === 'function' && this.isRegionRestricted())
                    ? Math.max(globalNet, scopedNet)
                    : globalNet;
                return {
                    ...d,
                    stokTersedia: scopedNet,
                    globalStock: effectiveGlobal
                };
            })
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

    openWarehouseStockCardModal(itemOrKode) {
        const kodeBarang = typeof itemOrKode === 'string'
            ? itemOrKode.trim()
            : (itemOrKode?.kodeBarang || '').trim();
        if (!kodeBarang) return;

        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        const scopeIds = this.getWarehouseScopeIds(gdgFilter, regFilter);
        const allowLegacyEmpty = (!gdgFilter || gdgFilter === 'ALL') && (!regFilter || regFilter === 'ALL');
        const masterItem = (typeof itemOrKode === 'object' && itemOrKode)
            ? itemOrKode
            : (this.masterBarang || []).find(b => b && b.kodeBarang === kodeBarang);

        const chronological = (this.warehouseTransactions || [])
            .filter(tx => tx && tx.kodeBarang === kodeBarang && this.isWarehouseTxApproved(tx))
            .slice()
            .sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || '') || (a.id || '').localeCompare(b.id || ''));

        let running = 0;
        const cardRows = [];

        chronological.forEach(tx => {
            const qty = Number(tx.qty) || 0;
            const srcIn = this.isTxLocationInScope(tx.gudangId, scopeIds, allowLegacyEmpty);
            const dstIn = this.isTxLocationInScope(tx.targetGudangId, scopeIds, allowLegacyEmpty);
            let delta = 0;

            if (tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'MASUK' || tx.jenisTx === 'PENYESUAIAN_TAMBAH' || tx.jenisTx === 'RETURN_SUBCONT') {
                if (srcIn) delta = qty;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                if (srcIn) delta = -qty;
            } else if (tx.jenisTx === 'TRANSFER') {
                if (srcIn && !dstIn) delta = -qty;
                else if (!srcIn && dstIn) delta = qty;
            }

            if (delta === 0) return;
            running += delta;
            cardRows.push({
                id: tx.id,
                tanggal: tx.tanggal || '-',
                noDokumen: tx.noDokumen || '-',
                jenisLabel: this.getWarehouseTxLabel(tx.jenisTx),
                jenisTx: tx.jenisTx,
                gudangLabel: this.getWarehouseLabelShort(tx.gudangId),
                drumId: tx.drumId || '',
                refInfo: tx.kodeProject ? (tx.kodeProject + (tx.subcontId ? ' • ' + this.getSubcontName(tx.subcontId) : '')) : (tx.keterangan || '-'),
                delta,
                saldo: running
            });
        });

        const scopeLabel = gdgFilter !== 'ALL'
            ? this.getWarehouseName(gdgFilter)
            : (regFilter !== 'ALL' ? ('Regional ' + regFilter) : 'Semua Gudang');

        this.whStockCardModal = {
            kodeBarang,
            namaBarang: masterItem?.namaBarang || kodeBarang,
            sat: masterItem?.sat || 'Unit',
            scopeLabel,
            endingStock: running,
            rows: cardRows.reverse()
        };
        this.modalTitle = 'Kartu Stok Material • ' + kodeBarang;
        this.activeModal = 'wh-stock-card';
        this.scheduleIconRefresh();
    },

    openAdssDrumDetailModal(itemOrKode) {
        const kodeBarang = typeof itemOrKode === 'string'
            ? itemOrKode.trim()
            : (itemOrKode?.kodeBarang || '').trim();
        if (!kodeBarang || !this.isAdssCableCode(kodeBarang)) return;

        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        const masterItem = (typeof itemOrKode === 'object' && itemOrKode)
            ? itemOrKode
            : (this.masterBarang || []).find(b => b && b.kodeBarang === kodeBarang);

        const namaBarang = masterItem?.namaBarang || kodeBarang;
        const sat = masterItem?.sat || 'Meter';
        const stats = masterItem?.stats || this.getBarangStockStats(kodeBarang, gdgFilter, regFilter);
        const totalStok = Number(stats?.stokTersedia) || 0;

        let drums = this.getActiveDrumsForBarang(kodeBarang, gdgFilter, regFilter)
            .filter(d => (Number(d.stokTersedia) || 0) > 0)
            .map(d => ({
                kodeBarang,
                namaBarang,
                drumId: d.drumId || 'NON-DRUM',
                stokTersedia: Number(d.stokTersedia) || 0
            }));

        if (drums.length === 0 && Array.isArray(masterItem?.activeDrums) && masterItem.activeDrums.length > 0) {
            drums = masterItem.activeDrums
                .filter(d => (Number(d.stokTersedia) || 0) > 0)
                .map(d => ({
                    kodeBarang,
                    namaBarang,
                    drumId: d.drumId || 'NON-DRUM',
                    stokTersedia: Number(d.stokTersedia) || 0
                }));
        }

        if (drums.length === 0 && totalStok > 0) {
            drums = [{
                kodeBarang,
                namaBarang,
                drumId: 'NON-DRUM',
                stokTersedia: totalStok
            }];
        }

        const scopeLabel = gdgFilter !== 'ALL'
            ? this.getWarehouseName(gdgFilter)
            : (regFilter !== 'ALL' ? ('Regional ' + regFilter) : 'Semua Gudang');

        this.whAdssDetailModal = {
            kodeBarang,
            namaBarang,
            sat,
            totalStok,
            scopeLabel,
            drums
        };
        this.modalTitle = 'Rincian Stok Kabel ADSS per Drum ID • ' + kodeBarang;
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

    // --- PERHITUNGAN STOK REALTIME PER GUDANG & REGIONAL (HANYA TRANSAKSI APPROVED, MEMOIZED) ---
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
        const cacheKey = 'whStockMap:' + gudangFilter + ':' + regionFilter;
        return this.memoizeFrame(cacheKey, () => {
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
            const allowLegacyEmpty = (!gudangFilter || gudangFilter === 'ALL') && (!regionFilter || regionFilter === 'ALL');

            (this.warehouseTransactions || []).forEach(tx => {
                if (!tx || !tx.kodeBarang || !this.isWarehouseTxApproved(tx)) return;
                if (!map[tx.kodeBarang]) {
                    map[tx.kodeBarang] = { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
                }
                const qty = Number(tx.qty) || 0;
                const entry = map[tx.kodeBarang];
                const srcInScope = this.isTxLocationInScope(tx.gudangId, scopeIds, allowLegacyEmpty);
                const dstInScope = this.isTxLocationInScope(tx.targetGudangId, scopeIds, allowLegacyEmpty);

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
        });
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
        const showEmpty = Boolean(this.whShowEmptyStock);
        const showLowOnly = Boolean(this.whShowLowStockOnly);
        const q = (this.warehouseSearch || '').trim();
        const cat = this.warehouseCategoryFilter || 'ALL';
        const cacheKey = 'whFiltBrg:' + gdgFilter + ':' + regFilter + ':' + showEmpty + ':' + showLowOnly + ':' + cat + ':' + q;

        return this.memoizeFrame(cacheKey, () => {
            const stockMap = this.getWarehouseStockMap(gdgFilter, regFilter);
            const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();

            const visibleWarehouses = this.getWarehousesByRegion(regFilter, false);
            const perGudangMaps = gdgFilter === 'ALL'
                ? visibleWarehouses.map(w => ({
                    gudang: w,
                    map: this.getWarehouseStockMap(w.id, 'ALL')
                }))
                : [];

            return this.getFilteredWarehouseBarang()
                .map(b => {
                    const stats = stockMap[b.kodeBarang] || { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
                    if (!showEmpty && (Number(stats.stokTersedia) || 0) <= 0) return null;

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
                    const hargaSatuan = canSeePrice ? (Number(b.hargaSatuan) || 0) : 0;
                    const nilaiStok = (canSeePrice && !b.isClientSupplied)
                        ? (Math.max(0, stats.stokTersedia) * hargaSatuan)
                        : 0;

                    const minStok = Number(b.minStok) || 0;
                    const isLowStock = minStok > 0 && stats.stokTersedia <= minStok;
                    if (showLowOnly && !isLowStock) return null;
                    return {
                        ...b,
                        minStok,
                        isLowStock,
                        hargaSatuan,
                        nilaiStok,
                        isAdss,
                        stats,
                        byGudang
                    };
                })
                .filter(Boolean);
        });
    },

    getVisibleWarehouseBarangWithStats() {
        return this.getFilteredWarehouseBarangWithStats().slice(0, this.whMasterDisplayLimit || 50);
    },

    loadMoreWhMaster() {
        this.whMasterDisplayLimit = (this.whMasterDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllWhMaster() {
        this.whMasterDisplayLimit = this.getFilteredWarehouseBarangWithStats().length || 9999;
        this.scheduleIconRefresh();
    },

    getWarehouseSummaryCounts() {
        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        return this.memoizeFrame('whSumCounts:' + gdgFilter + ':' + regFilter, () => {
            const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
            const stockMap = this.getWarehouseStockMap(gdgFilter, regFilter);
            const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
            let acmCount = 0;
            let clientCount = 0;
            let emptyCount = 0;
            let lowStockCount = 0;
            let totalAssetValue = 0;

            for (const b of list) {
                if (!b) continue;
                if (b.isClientSupplied) clientCount++;
                else acmCount++;
                const st = stockMap[b.kodeBarang]?.stokTersedia ?? 0;
                if (st <= 0) emptyCount++;
                const minStok = Number(b.minStok) || 0;
                if (minStok > 0 && st <= minStok) lowStockCount++;
                if (canSeePrice && !b.isClientSupplied && st > 0) {
                    totalAssetValue += st * (Number(b.hargaSatuan) || 0);
                }
            }
            return {
                total: list.length,
                acmCount,
                clientCount,
                emptyCount,
                lowStockCount,
                totalAssetValue,
                warehouseCount: this.getWarehousesByRegion(regFilter, false).length
            };
        });
    },

    getFilteredWarehouseTransactions() {
        const prjFilter = this.warehouseMutProjectFilter || 'ALL';
        const typeFilter = this.warehouseMutTypeFilter || 'ALL';
        const gdgFilter = this.warehouseMutGudangFilter || 'ALL';
        const statusFilter = this.warehouseMutStatusFilter || 'ALL';
        const q = (this.warehouseMutSearch || '').trim().toLowerCase();
        return this.memoizeFrame('filtWhTx:' + prjFilter + ':' + typeFilter + ':' + gdgFilter + ':' + statusFilter + ':' + q, () => {
            const list = Array.isArray(this.warehouseTransactions) ? this.warehouseTransactions : [];
            return list.filter(tx => {
                if (!tx) return false;
                if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return false;
                if (typeFilter !== 'ALL' && tx.jenisTx !== typeFilter) return false;
                if (gdgFilter !== 'ALL' && tx.gudangId !== gdgFilter && tx.targetGudangId !== gdgFilter) return false;
                if (statusFilter !== 'ALL' && (tx.status || 'Approved') !== statusFilter) return false;
                if (q) {
                    const subName = tx.subcontId ? this.getSubcontName(tx.subcontId).toLowerCase() : '';
                    const matched = (tx.noDokumen || '').toLowerCase().includes(q)
                        || (tx.kodeBarang || '').toLowerCase().includes(q)
                        || (tx.namaBarang || '').toLowerCase().includes(q)
                        || (tx.drumId || '').toLowerCase().includes(q)
                        || (tx.kodeProject || '').toLowerCase().includes(q)
                        || (tx.keterangan || '').toLowerCase().includes(q)
                        || subName.includes(q);
                    if (!matched) return false;
                }
                return true;
            });
        });
    },

    getVisibleWarehouseTransactions() {
        return this.getFilteredWarehouseTransactions().slice(0, this.whMutasiDisplayLimit || 50);
    },

    loadMoreWhMutasi() {
        this.whMutasiDisplayLimit = (this.whMutasiDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllWhMutasi() {
        this.whMutasiDisplayLimit = this.getFilteredWarehouseTransactions().length || 9999;
        this.scheduleIconRefresh();
    },

    // --- ANTRIAN APPROVAL & REVIEW BAST WAREHOUSE OLEH PROJECT MANAGER ---
    getPendingWarehouseBastApprovals() {
        return this.memoizeFrame('whPendBast', () => {
            const map = {};
            (this.warehouseTransactions || []).forEach(tx => {
                if (!tx || tx.status !== 'Pending Approval') return;
                const docNo = (tx.noDokumen || tx.id || '').trim();
                if (!docNo) return;
                if (!map[docNo]) {
                    const prj = tx.kodeProject ? this.getProjectByCode(tx.kodeProject) : null;
                    const resolvedSubId = tx.subcontId || (tx.jenisTx === 'KELUAR_SUBCONT' ? 'Other Subcont' : '');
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
                        subcontId: resolvedSubId,
                        subcontName: resolvedSubId ? this.getSubcontName(resolvedSubId) : '',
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
        });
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
            tx => tx && (((tx.noDokumen || '').trim() === cleanDocNo) || (!(tx.noDokumen || '').trim() && tx.id === cleanDocNo)) && tx.status === 'Pending Approval'
        );
        if (pendingRows.length === 0) {
            this.showToast('Tidak ada baris BAST berstatus Pending Approval untuk "' + cleanDocNo + '".');
            return;
        }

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
                if (subStats.qtyAmbil > 0 && qty > subStats.sisaLapangan + 1e-6) {
                    this.showToast('Gagal Approve: Qty Return "' + r.kodeBarang + '" melebihi sisa material yang diambil Subcont (' + subStats.sisaLapangan + ' ' + r.satuan + ').');
                    return;
                }
            } else if ((r.jenisTx === 'MASUK' || r.jenisTx === 'STOK_AWAL') && r.drumId && this.isAdssCableCode(r.kodeBarang)) {
                const drumInfo = this.getBarangDrumStats(r.kodeBarang, 'ALL', 'ALL', false)
                    .find(d => d.drumId.toUpperCase() === r.drumId.toUpperCase());
                if (drumInfo && drumInfo.globalStock > 1e-6) {
                    this.showToast('Gagal Approve: Drum "' + r.drumId + '" pada "' + r.kodeBarang + '" sudah memiliki stok aktif (' + drumInfo.globalStock + ' ' + r.satuan + ').');
                    return;
                }
            }
        }

        for (const need of Object.values(outboundNeedBySku)) {
            const avail = this.getBarangStockStats(need.kodeBarang, need.gudangId).stokTersedia;
            if (need.qty > avail + 1e-6) {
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
            if (dNeed.qty > dAvail + 1e-6) {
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
                const rowIds = pendingRows.map(r => r.id).filter(Boolean);
                const headDb = this.mapWarehouseTxToDb(pendingRows[0]);
                const { data, error } = await supabaseClient
                    .from('warehouse_transactions')
                    .update({
                        status: 'Approved',
                        approved_by: headDb.approved_by,
                        approved_by_id: headDb.approved_by_id,
                        approved_by_role: headDb.approved_by_role,
                        approved_by_jabatan: headDb.approved_by_jabatan,
                        approved_at: headDb.approved_at,
                        rejected_by: '',
                        rejected_reason: ''
                    })
                    .in('id', rowIds)
                    .eq('status', 'Pending Approval')
                    .select('id');

                if (error) {
                    await this.upsertRows('warehouse_transactions', pendingRows.map(r => this.mapWarehouseTxToDb(r)), 'id');
                } else if (!Array.isArray(data) || data.length === 0) {
                    await this.pullTablesFromSupabase(['warehouse_transactions'], false);
                    throw new Error('BAST ini sudah diproses/di-approve oleh user lain.');
                }
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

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
            if (typeof this.sendBastPdfToTelegram === 'function') {
                this.sendBastPdfToTelegram(cleanDocNo, 'APPROVED');
            }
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
            tx => tx && (((tx.noDokumen || '').trim() === cleanDocNo) || (!(tx.noDokumen || '').trim() && tx.id === cleanDocNo)) && tx.status === 'Pending Approval'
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
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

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
        const prjFilter = this.warehouseMutProjectFilter || 'ALL';
        const gdgFilter = this.warehouseMutGudangFilter || 'ALL';
        return this.memoizeFrame('whPrjSubSum:' + prjFilter + ':' + gdgFilter, () => {
            const grouped = {};

            (this.warehouseTransactions || []).forEach(tx => {
                if (!this.isWarehouseTxApproved(tx)) return;
                if (!tx.kodeProject || !tx.subcontId || !tx.kodeBarang) return;
                if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return;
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
        });
    },

    getWarehouseTxLabel(jenisTx) {
        const map = {
            'STOK_AWAL': 'Stok Awal',
            'MASUK': 'Masuk',
            'KELUAR_SUBCONT': 'Keluar',
            'RETURN_SUBCONT': 'Return',
            'TRANSFER': 'Transfer',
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

    getWarehouseDocAreaTag(gudangId = '') {
        const wh = gudangId ? this.getWarehouseObj(gudangId) : null;
        let raw = wh ? (wh.kodeGudang || wh.region || '') : '';
        if (!raw && typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) {
            raw = this.getDefaultUserRegion();
        }
        const cleaned = String(raw || '')
            .trim()
            .toUpperCase()
            .replace(/^(GDG|GUDANG|WH)[-_]?/i, '')
            .replace(/[^A-Z0-9-]+/g, '')
            .replace(/^-+|-+$/g, '');
        return cleaned ? cleaned.slice(0, 12) : 'PUSAT';
    },

    getWarehouseDocPrefix(jenisTx, dateStr = '', gudangId = '') {
        const prefixMap = {
            'STOK_AWAL': 'WH-INIT-',
            'MASUK': 'WH-IN-',
            'KELUAR_SUBCONT': 'BAST-OUT-',
            'RETURN_SUBCONT': 'BAST-RET-',
            'TRANSFER': 'WH-TRF-',
            'PENYESUAIAN_KURANG': 'WH-ADJ-'
        };
        const basePrefix = prefixMap[jenisTx] || 'WH-TX-';
        const d = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = d.length >= 6 ? d.slice(2, 6) : (String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0'));
        const areaTag = this.getWarehouseDocAreaTag(gudangId);
        return basePrefix + areaTag + '-' + yymm + '-';
    },

    autoGenerateWarehouseDocNo(jenisTx, dateStr = '', remoteRows = null, gudangId = '') {
        const fullPrefix = this.getWarehouseDocPrefix(jenisTx, dateStr, gudangId);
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
            this.formWarehouseTx.tanggal,
            null,
            this.formWarehouseTx.gudangId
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
        if (!this.canPerm('warehouse_master', this.formGudang.isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengelola data gudang.');
            return;
        }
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

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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
        if (!this.canPerm('warehouse_master', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus gudang.');
            return;
        }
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
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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
            minStok: 0,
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
            minStok: Number(item.minStok) || 0,
            stokAwal: 0,
            gudangId: ''
        };
        this.activeModal = 'wh-barang';
        this.scheduleIconRefresh();
    },

    async saveBarang() {
        if (!this.canPerm('warehouse_master', this.formBarang.isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengelola master barang.');
            return;
        }
        if (this.isSavingWarehouse) return;
        this.warehouseFormError = '';

        const kode = (this.formBarang.kodeBarang || '').trim().toUpperCase();
        const nama = (this.formBarang.namaBarang || '').trim();
        const kategori = (this.formBarang.kategori || '').trim();
        const jenis = (this.formBarang.jenis || 'Material ACM').trim();
        const sat = (this.formBarang.sat || 'Unit').trim();
        const isClientSupplied = jenis === 'Material Klien' || Boolean(this.formBarang.isClientSupplied);
        const rawStokAwal = Number(String(this.formBarang.stokAwal ?? '').replace(',', '.'));
        if (!this.formBarang.isEdit && (!Number.isFinite(rawStokAwal) || rawStokAwal < 0)) {
            this.warehouseFormError = 'Saldo Stok Awal tidak boleh bernilai minus.';
            return;
        }
        const stokAwal = Number.isFinite(rawStokAwal) ? rawStokAwal : 0;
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

        const rawMinStok = Number(String(this.formBarang.minStok ?? '').replace(',', '.'));
        const minStok = (Number.isFinite(rawMinStok) && rawMinStok > 0) ? rawMinStok : 0;
        const itemObj = {
            kodeBarang: kode,
            kategori: kategori || 'Umum',
            jenis: isClientSupplied ? 'Material Klien' : jenis,
            namaBarang: nama,
            isClientSupplied,
            sat,
            hargaSatuan,
            minStok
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
                    const nowStr = new Date().toLocaleString('id-ID');
                    const today = new Date().toISOString().split('T')[0];
                    let remoteInitDocs = null;
                    if (supabaseClient) {
                        const initPrefix = this.getWarehouseDocPrefix('STOK_AWAL', today, gudangId);
                        const { data: rDocs } = await supabaseClient
                            .from('warehouse_transactions')
                            .select('no_dokumen')
                            .ilike('no_dokumen', initPrefix + '%')
                            .order('no_dokumen', { ascending: false })
                            .limit(1000);
                        if (Array.isArray(rDocs)) remoteInitDocs = rDocs;
                    }
                    const docNo = this.autoGenerateWarehouseDocNo('STOK_AWAL', today, remoteInitDocs, gudangId);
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
                    if (typeof this.sendBastPdfToTelegram === 'function') {
                        this.sendBastPdfToTelegram(docNo, 'SUBMITTED');
                    }
                }
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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
        if (!this.canPerm('warehouse_master', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus barang.');
            return;
        }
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
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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
        if (this.formWarehouseTx && !this.formWarehouseTx._editingDocNo) {
            const curNo = (this.formWarehouseTx.noDokumen || '').trim();
            if (!curNo || curNo === (this.formWarehouseTx._autoNoDokumen || '')) {
                const autoNo = this.autoGenerateWarehouseDocNo(
                    this.formWarehouseTx.jenisTx,
                    this.formWarehouseTx.tanggal,
                    null,
                    this.formWarehouseTx.gudangId
                );
                this.formWarehouseTx.noDokumen = autoNo;
                this.formWarehouseTx._autoNoDokumen = autoNo;
            }
        }
        const items = Array.isArray(this.formWarehouseTx?.items) ? this.formWarehouseTx.items : [];
        items.forEach(it => this.syncWarehouseTxItemDrums(it, true));
    },

    // --- TRANSAKSI MUTASI GUDANG & TRANSFER ---
    editWarehouseBast(noDokumen) {
        if (!this.canPerm('warehouse_mutasi', 'U') && !this.canPerm('warehouse_mutasi', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengedit BAST.');
            return;
        }
        const payload = this.buildBastDocumentPayload(noDokumen);
        if (!payload || !payload.items.length) {
            this.showToast('Dokumen BAST tidak ditemukan.');
            return;
        }
        if (payload.status === 'Approved') {
            this.showToast('BAST sudah Approved dan tidak dapat diedit.');
            return;
        }
        const head = payload.items[0];
        this.warehouseFormError = '';
        this.modalTitle = 'Edit & Ajukan Ulang BAST • ' + payload.noDokumen;

        const groupedItems = {};
        payload.items.forEach(tx => {
            if (!groupedItems[tx.kodeBarang]) {
                const brg = (this.masterBarang || []).find(b => b.kodeBarang === tx.kodeBarang) || {
                    kodeBarang: tx.kodeBarang,
                    namaBarang: tx.namaBarang,
                    sat: tx.satuan,
                    isClientSupplied: false
                };
                groupedItems[tx.kodeBarang] = this.buildTxItemDraft(brg, 0);
                groupedItems[tx.kodeBarang]._rawDrums = [];
            }
            const qty = Number(tx.qty) || 0;
            groupedItems[tx.kodeBarang].qty = (Number(groupedItems[tx.kodeBarang].qty) || 0) + qty;
            if (tx.drumId) {
                groupedItems[tx.kodeBarang]._rawDrums.push({ drumId: tx.drumId, qty });
            }
        });

        this.formWarehouseTx = {
            _editingDocNo: payload.noDokumen,
            _editingRowIds: payload.items.map(r => r.id).filter(Boolean),
            tanggal: head.tanggal || new Date().toISOString().split('T')[0],
            jenisTx: head.jenisTx,
            gudangId: head.gudangId || '',
            targetGudangId: head.targetGudangId || '',
            kodeProject: head.kodeProject || '',
            subcontId: head.subcontId === 'Other Subcont' ? '' : (head.subcontId || ''),
            segmen: head.segmen || '',
            noDokumen: payload.noDokumen,
            _autoNoDokumen: payload.noDokumen,
            keterangan: head.keterangan || '',
            attachmentUrl: head.attachmentUrl || '',
            attachmentName: head.attachmentName || '',
            searchQuery: '',
            dropdownOpen: false,
            drumReuseEmpty: true,
            items: Object.values(groupedItems)
        };

        this.formWarehouseTx.items.forEach(it => {
            this.syncWarehouseTxItemDrums(it, false);
            if (it.isAdss && Array.isArray(it._rawDrums) && it._rawDrums.length > 0) {
                if (head.jenisTx === 'MASUK' || head.jenisTx === 'STOK_AWAL') {
                    it.drumAllocations = it._rawDrums.map(d => ({ drumId: d.drumId, qty: d.qty, isReuse: false }));
                } else if (head.jenisTx === 'RETURN_SUBCONT') {
                    it.returnDrumId = it._rawDrums[0].drumId;
                } else if (Array.isArray(it.drumPicks)) {
                    const pickMap = new Map(it._rawDrums.map(d => [d.drumId.toUpperCase(), d.qty]));
                    it.drumPicks.forEach(p => {
                        const hit = pickMap.get(p.drumId.toUpperCase());
                        if (hit !== undefined) p.takeQty = hit;
                    });
                }
            }
            delete it._rawDrums;
        });

        this.activeModal = 'wh-tx';
        this.scheduleIconRefresh();
    },

    openWarehouseTxModal(defaultType = 'MASUK', preset = null) {
        this.warehouseFormError = '';
        const today = new Date().toISOString().split('T')[0];
        const defGudang = preset?.gudangId
            || (this.warehouseGudangFilter && this.warehouseGudangFilter !== 'ALL' ? this.warehouseGudangFilter : '')
            || (this.warehouseMutGudangFilter && this.warehouseMutGudangFilter !== 'ALL' ? this.warehouseMutGudangFilter : '')
            || (this.warehouses?.[0]?.id || '');

        const autoNo = this.autoGenerateWarehouseDocNo(defaultType, today, null, defGudang);

        this.modalTitle = 'Catat Mutasi Gudang (' + this.getWarehouseTxLabel(defaultType) + ')';
        this.formWarehouseTx = {
            _editingDocNo: '',
            _editingRowIds: [],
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
            attachmentUrl: '',
            attachmentName: '',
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
            this.formWarehouseTx.tanggal,
            null,
            this.formWarehouseTx.gudangId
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
                this.formWarehouseTx.tanggal,
                null,
                this.formWarehouseTx.gudangId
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
            if (!this.formWarehouseTx.subcontId || (this.formWarehouseTx.subcontId !== 'Other Subcont' && !prj.subcontIds.includes(this.formWarehouseTx.subcontId))) {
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
        if (!this.canPerm('warehouse_mutasi', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mencatat mutasi gudang.');
            return;
        }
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
        if (f.jenisTx === 'RETURN_SUBCONT') {
            if (!f.kodeProject || !f.subcontId) {
                this.warehouseFormError = 'Project dan Tim Subcont wajib dipilih untuk BAST Return.';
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
                if (qty > stats.stokTersedia + 1e-6) {
                    const scopeLabel = f.gudangId ? ('di ' + this.getWarehouseLabelShort(f.gudangId) + ' ') : '';
                    this.warehouseFormError = 'Stok Approved "' + it.kodeBarang + '" ' + scopeLabel + 'tidak mencukupi! Tersedia: ' + stats.stokTersedia + ' ' + it.satuan;
                    return;
                }
            }

            if (f.jenisTx === 'RETURN_SUBCONT' && f.kodeProject && f.subcontId) {
                const subStats = this.getWarehouseSubcontMaterialStats(f.kodeProject, f.subcontId, it.kodeBarang);
                if (subStats.qtyAmbil > 0 && qty > subStats.sisaLapangan + 1e-6) {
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
                        if (dQty > this.getAdssDrumCapacity() + 1e-6) {
                            this.warehouseFormError = 'Kapasitas 1 Drum kabel ADSS maksimal ' + this.getAdssDrumCapacity() + ' meter (' + cleanDrum + ' = ' + dQty + ').';
                            return;
                        }
                        const upperDrum = cleanDrum.toUpperCase();
                        if (seenIds.has(upperDrum)) {
                            this.warehouseFormError = 'ID Drum "' + cleanDrum + '" duplikat pada item "' + it.kodeBarang + '".';
                            return;
                        }
                        seenIds.add(upperDrum);
                        if ((existingDrumMap[upperDrum] || 0) > 1e-6) {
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
                        if (tq > pk.available + 1e-6) {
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

        const docPrefix = this.getWarehouseDocPrefix(f.jenisTx, tanggal, f.gudangId);

        this.isSavingWarehouse = true;
        try {
            let remoteDocRows = null;
            if (supabaseClient) {
                const { data, error } = await supabaseClient
                    .from('warehouse_transactions')
                    .select('no_dokumen')
                    .ilike('no_dokumen', docPrefix + '%')
                    .order('no_dokumen', { ascending: false })
                    .limit(1000);
                if (!error && Array.isArray(data)) {
                    remoteDocRows = data;
                }
                if (isCustomDocNo && cleanDocNo) {
                    const { data: customData, error: customErr } = await supabaseClient
                        .from('warehouse_transactions')
                        .select('no_dokumen')
                        .ilike('no_dokumen', cleanDocNo)
                        .limit(5);
                    if (!customErr && Array.isArray(customData) && customData.length > 0) {
                        remoteDocRows = [...(remoteDocRows || []), ...customData];
                    }
                }
            }

            const editingIdsSet = new Set(Array.isArray(f._editingRowIds) ? f._editingRowIds : []);
            const editingDocUpper = (f._editingDocNo || '').trim().toUpperCase();
            const existingDocSet = new Set();
            (this.warehouseTransactions || []).forEach(tx => {
                if (editingIdsSet.has(tx.id)) return;
                if (tx.noDokumen) existingDocSet.add(tx.noDokumen.trim().toUpperCase());
            });
            if (Array.isArray(remoteDocRows)) {
                remoteDocRows.forEach(r => {
                    const rDoc = String(r.no_dokumen || '').trim().toUpperCase();
                    if (rDoc && rDoc !== editingDocUpper) existingDocSet.add(rDoc);
                });
            }

            if (!cleanDocNo) {
                cleanDocNo = this.autoGenerateWarehouseDocNo(f.jenisTx, tanggal, remoteDocRows, f.gudangId);
            } else if (existingDocSet.has(cleanDocNo.toUpperCase())) {
                if (isCustomDocNo) {
                    this.warehouseFormError = 'Nomor Dokumen "' + cleanDocNo + '" sudah digunakan transaksi lain! Gunakan tombol Auto atau nomor unik.';
                    this.isSavingWarehouse = false;
                    return;
                }
                cleanDocNo = this.autoGenerateWarehouseDocNo(f.jenisTx, tanggal, remoteDocRows, f.gudangId);
            }

            const resolvedProject = (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'RETURN_SUBCONT')
                ? (f.kodeProject || '').trim()
                : '';
            const resolvedSubcontId = f.jenisTx === 'KELUAR_SUBCONT'
                ? ((f.subcontId || '').trim() || 'Other Subcont')
                : (f.jenisTx === 'RETURN_SUBCONT' ? (f.subcontId || '').trim() : '');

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
                kodeProject: resolvedProject,
                subcontId: resolvedSubcontId,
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
                rejectedReason: '',
                attachmentUrl: f.attachmentUrl || '',
                attachmentName: f.attachmentName || ''
            }));

            const totalQty = newRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'WH_BAST_SUBMITTED',
                title: 'Pengajuan Approval BAST Warehouse: ' + cleanDocNo,
                nominal: 0,
                detail: this.getWarehouseTxLabel(f.jenisTx)
                    + ' • ' + this.getWarehouseLabelShort(f.gudangId)
                    + (resolvedProject ? (' • Project: ' + resolvedProject) : '')
                    + (resolvedSubcontId ? (' • Subcont: ' + this.getSubcontName(resolvedSubcontId)) : '')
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

                if (editingIdsSet.size === 0 && !isCustomDocNo) {
                    const { data: sameDocRows } = await supabaseClient
                        .from('warehouse_transactions')
                        .select('id')
                        .eq('no_dokumen', cleanDocNo)
                        .limit(50);
                    const myIdSet = new Set(newRows.map(r => r.id));
                    const foreignRows = (sameDocRows || []).filter(r => r && !myIdSet.has(r.id));
                    if (foreignRows.length > 0) {
                        const myMinId = [...myIdSet].sort()[0] || '';
                        const hasEarlierForeign = foreignRows.some(r => String(r.id || '') < myMinId);
                        if (hasEarlierForeign) {
                            const { data: latestDocs } = await supabaseClient
                                .from('warehouse_transactions')
                                .select('no_dokumen')
                                .ilike('no_dokumen', docPrefix + '%')
                                .order('no_dokumen', { ascending: false })
                                .limit(1000);
                            cleanDocNo = this.autoGenerateWarehouseDocNo(f.jenisTx, tanggal, latestDocs || [], f.gudangId);
                            newRows.forEach(r => { r.noDokumen = cleanDocNo; });
                            await supabaseClient
                                .from('warehouse_transactions')
                                .update({ no_dokumen: cleanDocNo })
                                .in('id', Array.from(myIdSet));
                            notif.title = 'Pengajuan Approval BAST Warehouse: ' + cleanDocNo;
                        }
                    }
                }

                if (editingIdsSet.size > 0) {
                    await this.softDeleteRowsIn('warehouse_transactions', 'id', Array.from(editingIdsSet));
                }
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
            if (editingIdsSet.size > 0) {
                this.warehouseTransactions = this.warehouseTransactions.filter(tx => !editingIdsSet.has(tx.id));
            }
            for (let i = newRows.length - 1; i >= 0; i--) {
                this.warehouseTransactions.unshift(newRows[i]);
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

            this.activeModal = '';
            this.showToast(
                'BAST "' + cleanDocNo + '" disimpan (Pending Approval PM). Stok akan terupdate setelah disetujui Project Manager.'
            );
            if (typeof this.sendBastPdfToTelegram === 'function') {
                this.sendBastPdfToTelegram(cleanDocNo, 'SUBMITTED');
            }

            if (downloadPdfAfter && typeof this.downloadBastBarangPdf === 'function') {
                await this.downloadBastBarangPdf(cleanDocNo);
            }
        } catch (err) {
            const errMsg = 'Gagal simpan mutasi gudang ke Supabase: ' + (err.message || err);
            this.warehouseFormError = errMsg;
            this.showToast(errMsg);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async deleteWarehouseTx(id) {
        if (!this.canPerm('warehouse_mutasi', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus mutasi gudang.');
            return;
        }
        const target = (this.warehouseTransactions || []).find(t => t && t.id === id);
        if (target && this.isWarehouseTxApproved(target) && this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Terkunci: BAST yang sudah Approved tidak dapat dihapus kecuali oleh Super Admin.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('warehouse_transactions', 'id', id);
            }
            this.warehouseTransactions = (this.warehouseTransactions || []).filter(t => t.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Catatan mutasi gudang dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus mutasi: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openRekonFromWarehouse(row) {
        if (!this.canAccessTab('prj-boq')) {
            this.showToast('Role Anda tidak memiliki akses ke menu BoQ | Rekon Subcont.');
            return;
        }
        this.selectedBoqProject = row.kodeProject;
        this.selectedBoqSubcontFilter = row.subcontId;
        this.selectedBoqSegmenFilter = 'ALL';
        this.selectedRekonProject = row.kodeProject;
        this.selectedRekonSubcont = row.subcontId;
        this.selectedRekonSegmen = 'ALL';
        this.boqSubTab = 'rekon';
        this.switchTab('prj-boq');
    },

    // --- MENU 3: REKAP TRANSAKSI WAREHOUSE ---
    resetWhRekapTxFilters() {
        this.whRekapTxFilter = { region: 'ALL', gudangId: 'ALL', jenisTx: 'ALL', dateFrom: '', dateTo: '', search: '' };
        this.whRekapTxDisplayLimit = 50;
    },

    onWhRekapTxRegionChange() {
        const reg = this.whRekapTxFilter?.region || 'ALL';
        if (this.whRekapTxFilter?.gudangId && this.whRekapTxFilter.gudangId !== 'ALL') {
            const allowed = this.getWarehousesByRegion(reg, false);
            if (!allowed.some(w => w.id === this.whRekapTxFilter.gudangId)) {
                this.whRekapTxFilter.gudangId = 'ALL';
            }
        }
        this.whRekapTxDisplayLimit = 50;
    },

    getWhRekapTxFilteredList() {
        const f = this.whRekapTxFilter || {};
        const key = 'whRkTx:' + (f.region || 'ALL') + ':' + (f.gudangId || 'ALL') + ':' + (f.jenisTx || 'ALL') + ':' + (f.dateFrom || '') + ':' + (f.dateTo || '') + ':' + (f.search || '');
        return this.memoizeFrame(key, () => {
            const list = Array.isArray(this.warehouseTransactions) ? this.warehouseTransactions : [];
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
                    const subName = tx.subcontId
                        ? this.getSubcontName(tx.subcontId).toLowerCase()
                        : (tx.jenisTx === 'KELUAR_SUBCONT' ? 'other subcont' : '');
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
        });
    },

    getVisibleWhRekapTxList() {
        return this.getWhRekapTxFilteredList().slice(0, this.whRekapTxDisplayLimit || 50);
    },

    loadMoreWhRekapTx() {
        this.whRekapTxDisplayLimit = (this.whRekapTxDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllWhRekapTx() {
        this.whRekapTxDisplayLimit = this.getWhRekapTxFilteredList().length || 9999;
        this.scheduleIconRefresh();
    },

    getWhRekapTxSummary() {
        const f = this.whRekapTxFilter || {};
        const key = 'whRkTxSum:' + (f.region || 'ALL') + ':' + (f.gudangId || 'ALL') + ':' + (f.jenisTx || 'ALL') + ':' + (f.dateFrom || '') + ':' + (f.dateTo || '') + ':' + (f.search || '');
        return this.memoizeFrame(key, () => {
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
        });
    },

    getWhRekapTxByMaterial() {
        const f = this.whRekapTxFilter || {};
        const key = 'whRkTxMat:' + (f.region || 'ALL') + ':' + (f.gudangId || 'ALL') + ':' + (f.jenisTx || 'ALL') + ':' + (f.dateFrom || '') + ':' + (f.dateTo || '') + ':' + (f.search || '');
        return this.memoizeFrame(key, () => {
            const rows = this.getWhRekapTxFilteredList().filter(tx => this.isWarehouseTxApproved(tx));
            const scopeIds = this.getWarehouseScopeIds(f.gudangId || 'ALL', f.region || 'ALL');
            const allowLegacyEmpty = (!f.gudangId || f.gudangId === 'ALL') && (!f.region || f.region === 'ALL');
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
                const srcInScope = this.isTxLocationInScope(tx.gudangId, scopeIds, allowLegacyEmpty);
                const dstInScope = this.isTxLocationInScope(tx.targetGudangId, scopeIds, allowLegacyEmpty);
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
        });
    },

    // --- MENU 4: REKAP MATERIAL PER PROYEK ---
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

        const keyCache = 'whRkPrj:' + prjFilter + ':' + (f.region || 'ALL') + ':' + (f.gudangId || 'ALL') + ':' + (f.subcontId || 'ALL') + ':' + (f.search || '');
        return this.memoizeFrame(keyCache, () => {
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
        });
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
        const f = this.whRekapPrjFilter || {};
        const keyCache = 'whRkPrjTot:' + (f.kodeProject || '') + ':' + (f.region || 'ALL') + ':' + (f.gudangId || 'ALL') + ':' + (f.subcontId || 'ALL') + ':' + (f.search || '');
        return this.memoizeFrame(keyCache, () => {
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
        });
    }
};
