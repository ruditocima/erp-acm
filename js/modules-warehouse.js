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

    getBarangDrumStats(kodeBarang, gudangFilter = 'ALL', regionFilter = 'ALL') {
        if (!kodeBarang) return [];
        const scopeIds = this.getWarehouseScopeIds(gudangFilter, regionFilter);
        const drumMap = {};

        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || tx.kodeBarang !== kodeBarang) return;
            const dId = (tx.drumId || '').trim();
            if (!dId) return;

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
                    globalStock: 0
                };
            }
            const entry = drumMap[dId];
            const qty = Number(tx.qty) || 0;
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
        const list = this.getBarangDrumStats(kodeBarang, gudangFilter, regionFilter)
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
        return this.getBarangDrumStats(kodeBarang, 'ALL', 'ALL')
            .filter(d => d.globalStock <= 0);
    },

    getSubcontTakenDrumsForMaterial(kodeProject, subcontId, kodeBarang) {
        if (!kodeProject || !subcontId || !kodeBarang) return [];
        const map = {};
        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || tx.kodeProject !== kodeProject || tx.subcontId !== subcontId || tx.kodeBarang !== kodeBarang) return;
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
        const allDrums = this.getBarangDrumStats(kodeBarang, 'ALL', 'ALL');
        const emptyDrums = reuseEmpty ? allDrums.filter(d => d.globalStock <= 0) : [];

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

    // --- PERHITUNGAN STOK REALTIME PER GUDANG & REGIONAL ---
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
            if (!tx || !tx.kodeBarang) return;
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

        return this.getFilteredWarehouseBarang().map(b => {
            const byGudang = [];
            if (gdgFilter === 'ALL') {
                perGudangMaps.forEach(entry => {
                    const st = entry.map[b.kodeBarang];
                    if (st && (st.stokTersedia !== 0 || st.masuk > 0 || st.keluar > 0 || st.transferIn > 0 || st.transferOut > 0)) {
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
                ? this.getBarangDrumStats(b.kodeBarang, gdgFilter, regFilter).filter(d => d.stokTersedia > 0)
                : [];
            const emptyDrumsCount = isAdss
                ? this.getEmptyDrumsForBarang(b.kodeBarang).length
                : 0;

            const stats = stockMap[b.kodeBarang] || { masuk: 0, keluar: 0, returnQty: 0, transferIn: 0, transferOut: 0, stokTersedia: 0 };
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
        });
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
        return list.filter(tx => {
            if (!tx) return false;
            if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return false;
            if (typeFilter !== 'ALL' && tx.jenisTx !== typeFilter) return false;
            if (gdgFilter !== 'ALL' && tx.gudangId !== gdgFilter && tx.targetGudangId !== gdgFilter) return false;
            return true;
        });
    },

    getWarehouseSubcontMaterialStats(kodeProject, subcontId, kodeBarang) {
        if (!kodeProject || !subcontId || !kodeBarang) {
            return { qtyAmbil: 0, qtyReturn: 0, sisaLapangan: 0 };
        }
        let qtyAmbil = 0;
        let qtyReturn = 0;
        (this.warehouseTransactions || []).forEach(tx => {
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

                    if (this.isAdssCableCode(kode)) {
                        const splits = this.buildAutoInboundDrumSplit(kode, stokAwal, true);
                        initRows = splits.map((sp, i) => ({
                            id: 'WH-' + baseTs + '-' + i,
                            tanggal: today,
                            jenisTx: 'STOK_AWAL',
                            gudangId,
                            targetGudangId: '',
                            kodeBarang: kode,
                            namaBarang: nama,
                            satuan: sat,
                            drumId: sp.drumId,
                            qty: sp.qty,
                            kodeProject: '',
                            subcontId: '',
                            segmen: '',
                            noDokumen: docNo,
                            keterangan: 'Saldo awal saat registrasi Master Barang' + (gudangId ? (' (' + this.getWarehouseName(gudangId) + ')') : ''),
                            createdBy: this.currentUser || 'Warehouse',
                            createdAt: nowStr
                        }));
                    } else {
                        initRows = [{
                            id: 'WH-' + baseTs,
                            tanggal: today,
                            jenisTx: 'STOK_AWAL',
                            gudangId,
                            targetGudangId: '',
                            kodeBarang: kode,
                            namaBarang: nama,
                            satuan: sat,
                            drumId: '',
                            qty: stokAwal,
                            kodeProject: '',
                            subcontId: '',
                            segmen: '',
                            noDokumen: docNo,
                            keterangan: 'Saldo awal saat registrasi Master Barang' + (gudangId ? (' (' + this.getWarehouseName(gudangId) + ')') : ''),
                            createdBy: this.currentUser || 'Warehouse',
                            createdAt: nowStr
                        }];
                    }

                    if (supabaseClient) {
                        await this.upsertRows('warehouse_transactions', initRows.map(r => this.mapWarehouseTxToDb(r)), 'id').catch(() => {});
                    }
                    if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
                    for (let i = initRows.length - 1; i >= 0; i--) {
                        this.warehouseTransactions.unshift(initRows[i]);
                    }
                }
            }

            this.activeModal = '';
            this.showToast('Master Barang "' + kode + '" berhasil disimpan ke Supabase!');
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
                    const existing = this.getBarangDrumStats(item.kodeBarang, 'ALL', 'ALL');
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
                    this.warehouseFormError = 'Stok "' + it.kodeBarang + '" ' + scopeLabel + 'tidak mencukupi! Tersedia: ' + stats.stokTersedia + ' ' + it.satuan;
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
                    this.getBarangDrumStats(it.kodeBarang, 'ALL', 'ALL').forEach(d => {
                        existingDrumMap[d.drumId.toUpperCase()] = d.globalStock;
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
                            this.warehouseFormError = 'Drum "' + cleanDrum + '" masih memiliki stok ' + existingDrumMap[upperDrum] + ' ' + it.satuan + '. Transaksi masuk hanya boleh mengisi drum yang stok = 0 atau buat ID Drum baru.';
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
                createdAt: createdAtStr
            }));

            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouse_transactions', newRows.map(r => this.mapWarehouseTxToDb(r)), 'id');
            }
            if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
            for (let i = newRows.length - 1; i >= 0; i--) {
                this.warehouseTransactions.unshift(newRows[i]);
            }

            this.activeModal = '';
            this.showToast(
                'Transaksi "' + cleanDocNo + '" (' + items.length + ' material, ' + newRows.length + ' baris stok/drum) tersimpan!'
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
        const rows = this.getWhRekapTxFilteredList();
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
        const rows = this.getWhRekapTxFilteredList();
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
        this.whRekapPrjFilter = { kodeProject: 'ALL', region: 'ALL', gudangId: 'ALL', subcontId: 'ALL', search: '' };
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
        const prjFilter = f.kodeProject || 'ALL';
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
            if (!tx || !tx.kodeProject || !tx.kodeBarang) return;
            if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;
            if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return;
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