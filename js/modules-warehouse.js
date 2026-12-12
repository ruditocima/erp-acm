window.ACM_ModulesWarehouse = {
    // --- PERHITUNGAN STOK REALTIME DARI LEDGER TRANSAKSI ---
    getWarehouseStockMap() {
        const map = {};
        (this.masterBarang || []).forEach(b => {
            if (!b || !b.kodeBarang) return;
            map[b.kodeBarang] = {
                masuk: 0,
                keluar: 0,
                returnQty: 0,
                stokTersedia: 0
            };
        });

        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx || !tx.kodeBarang) return;
            if (!map[tx.kodeBarang]) {
                map[tx.kodeBarang] = { masuk: 0, keluar: 0, returnQty: 0, stokTersedia: 0 };
            }
            const qty = Number(tx.qty) || 0;
            const entry = map[tx.kodeBarang];
            if (tx.jenisTx === 'STOK_AWAL' || tx.jenisTx === 'MASUK' || tx.jenisTx === 'PENYESUAIAN_TAMBAH') {
                entry.masuk += qty;
            } else if (tx.jenisTx === 'KELUAR_SUBCONT' || tx.jenisTx === 'PENYESUAIAN_KURANG') {
                entry.keluar += qty;
            } else if (tx.jenisTx === 'RETURN_SUBCONT') {
                entry.returnQty += qty;
            }
        });

        Object.keys(map).forEach(k => {
            const e = map[k];
            e.stokTersedia = e.masuk + e.returnQty - e.keluar;
        });
        return map;
    },

    getBarangStockStats(kodeBarang) {
        const map = this.getWarehouseStockMap();
        return map[kodeBarang] || { masuk: 0, keluar: 0, returnQty: 0, stokTersedia: 0 };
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

    getFilteredWarehouseTransactions() {
        const list = Array.isArray(this.warehouseTransactions) ? this.warehouseTransactions : [];
        const prjFilter = this.warehouseMutProjectFilter || 'ALL';
        const typeFilter = this.warehouseMutTypeFilter || 'ALL';
        return list.filter(tx => {
            if (!tx) return false;
            if (prjFilter !== 'ALL' && tx.kodeProject !== prjFilter) return false;
            if (typeFilter !== 'ALL' && tx.jenisTx !== typeFilter) return false;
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
        (this.warehouseTransactions || []).forEach(tx => {
            if (!tx.kodeProject || !tx.subcontId || !tx.kodeBarang) return;
            if (this.warehouseMutProjectFilter !== 'ALL' && tx.kodeProject !== this.warehouseMutProjectFilter) return;
            if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;

            const key = tx.kodeProject + '::' + tx.subcontId + '::' + tx.kodeBarang;
            if (!grouped[key]) {
                grouped[key] = {
                    key,
                    kodeProject: tx.kodeProject,
                    subcontId: tx.subcontId,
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
            'PENYESUAIAN_KURANG': 'Penyesuaian (-)'
        };
        return map[jenisTx] || jenisTx;
    },

    getWarehouseTxBadgeClass(jenisTx) {
        if (jenisTx === 'MASUK' || jenisTx === 'STOK_AWAL') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
        if (jenisTx === 'KELUAR_SUBCONT') return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
        if (jenisTx === 'RETURN_SUBCONT') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
    },

    autoGenerateWarehouseDocNo(jenisTx, dateStr = '') {
        const prefixMap = {
            'STOK_AWAL': 'WH-INIT-',
            'MASUK': 'WH-IN-',
            'KELUAR_SUBCONT': 'BAST-OUT-',
            'RETURN_SUBCONT': 'BAST-RET-',
            'PENYESUAIAN_KURANG': 'WH-ADJ-'
        };
        const prefix = prefixMap[jenisTx] || 'WH-TX-';
        const d = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = d.slice(2, 6);
        const fullPrefix = prefix + yymm + '-';

        let maxSeq = 0;
        (this.warehouseTransactions || []).forEach(tx => {
            if (tx.noDokumen && tx.noDokumen.startsWith(fullPrefix)) {
                const tail = parseInt(tx.noDokumen.slice(fullPrefix.length), 10);
                if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
            }
        });
        return fullPrefix + String(maxSeq + 1).padStart(3, '0');
    },

    // --- CRUD MASTER BARANG ---
    openBarangModal() {
        this.warehouseFormError = '';
        this.modalTitle = 'Tambah Master Barang Gudang';
        this.formBarang = {
            isEdit: false,
            kodeBarang: '',
            kategori: 'Kabel FO',
            jenis: 'Material ACM',
            namaBarang: '',
            isClientSupplied: false,
            sat: 'Meter',
            stokAwal: 0
        };
        this.activeModal = 'wh-barang';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    openEditBarangModal(item) {
        this.warehouseFormError = '';
        this.modalTitle = 'Edit Master Barang • ' + item.kodeBarang;
        this.formBarang = {
            isEdit: true,
            kodeBarang: item.kodeBarang,
            kategori: item.kategori || 'Kabel FO',
            jenis: item.isClientSupplied ? 'Material Klien' : (item.jenis || 'Material ACM'),
            namaBarang: item.namaBarang || '',
            isClientSupplied: Boolean(item.isClientSupplied),
            sat: item.sat || 'Meter',
            stokAwal: 0
        };
        this.activeModal = 'wh-barang';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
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

        if (!kode || !nama) {
            this.warehouseFormError = 'Kode Barang dan Nama Barang wajib diisi.';
            return;
        }
        if (!this.formBarang.isEdit && (this.masterBarang || []).some(b => b.kodeBarang.toUpperCase() === kode)) {
            this.warehouseFormError = 'Kode Barang "' + kode + '" sudah terdaftar!';
            return;
        }

        const itemObj = {
            kodeBarang: kode,
            kategori: kategori || 'Umum',
            jenis: isClientSupplied ? 'Material Klien' : jenis,
            namaBarang: nama,
            isClientSupplied,
            sat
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
                    const initTx = {
                        id: 'WH-' + Date.now(),
                        tanggal: new Date().toISOString().split('T')[0],
                        jenisTx: 'STOK_AWAL',
                        kodeBarang: kode,
                        namaBarang: nama,
                        satuan: sat,
                        qty: stokAwal,
                        kodeProject: '',
                        subcontId: '',
                        noDokumen: this.autoGenerateWarehouseDocNo('STOK_AWAL'),
                        keterangan: 'Saldo awal saat registrasi Master Barang',
                        createdBy: this.currentUser || 'Warehouse',
                        createdAt: new Date().toLocaleString('id-ID')
                    };
                    if (supabaseClient) {
                        try {
                            await this.upsertRows('warehouse_transactions', [this.mapWarehouseTxToDb(initTx)], 'id');
                        } catch (txErr) {
                            console.warn('Stok awal warehouse_transactions warning:', txErr);
                        }
                    }
                    if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
                    this.warehouseTransactions.unshift(initTx);
                }
            }

            this.activeModal = '';
            this.showToast('Master Barang "' + kode + '" berhasil disimpan ke Supabase!');
        } catch (err) {
            this.warehouseFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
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

    // --- TRANSAKSI MUTASI GUDANG (INBOUND, BAST KELUAR, RETURN) ---
    openWarehouseTxModal(defaultType = 'MASUK', preset = null) {
        this.warehouseFormError = '';
        const today = new Date().toISOString().split('T')[0];
        const firstBarang = preset?.kodeBarang || this.masterBarang?.[0]?.kodeBarang || '';
        this.modalTitle = 'Catat Mutasi Gudang (' + this.getWarehouseTxLabel(defaultType) + ')';
        this.formWarehouseTx = {
            tanggal: today,
            jenisTx: defaultType,
            kodeBarang: firstBarang,
            qty: '',
            kodeProject: preset?.kodeProject || '',
            subcontId: preset?.subcontId || '',
            noDokumen: this.autoGenerateWarehouseDocNo(defaultType, today),
            keterangan: ''
        };
        this.activeModal = 'wh-tx';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    onWarehouseTxTypeChange() {
        this.warehouseFormError = '';
        this.formWarehouseTx.noDokumen = this.autoGenerateWarehouseDocNo(
            this.formWarehouseTx.jenisTx,
            this.formWarehouseTx.tanggal
        );
        this.modalTitle = 'Catat Mutasi Gudang (' + this.getWarehouseTxLabel(this.formWarehouseTx.jenisTx) + ')';
        if (this.formWarehouseTx.jenisTx !== 'KELUAR_SUBCONT' && this.formWarehouseTx.jenisTx !== 'RETURN_SUBCONT') {
            this.formWarehouseTx.kodeProject = '';
            this.formWarehouseTx.subcontId = '';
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

    async saveWarehouseTx() {
        if (this.isSavingWarehouse) return;
        this.warehouseFormError = '';

        const f = this.formWarehouseTx;
        const qty = Number(String(f.qty ?? '').replace(',', '.')) || 0;
        const brg = (this.masterBarang || []).find(b => b.kodeBarang === f.kodeBarang);

        if (!brg) {
            this.warehouseFormError = 'Pilih Material dari Master Barang terlebih dahulu.';
            return;
        }
        if (qty <= 0) {
            this.warehouseFormError = 'Jumlah (Qty) harus lebih besar dari 0.';
            return;
        }

        if (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'RETURN_SUBCONT') {
            if (!f.kodeProject || !f.subcontId) {
                this.warehouseFormError = 'Project dan Tim Subcont wajib dipilih untuk BAST Keluar / Return Subcont.';
                return;
            }
        }

        if (f.jenisTx === 'KELUAR_SUBCONT' || f.jenisTx === 'PENYESUAIAN_KURANG') {
            const stats = this.getBarangStockStats(brg.kodeBarang);
            if (qty > stats.stokTersedia) {
                this.warehouseFormError = 'Stok gudang tidak mencukupi! Stok tersedia saat ini: ' + stats.stokTersedia + ' ' + brg.sat;
                return;
            }
        }

        if (f.jenisTx === 'RETURN_SUBCONT') {
            const subStats = this.getWarehouseSubcontMaterialStats(f.kodeProject, f.subcontId, brg.kodeBarang);
            if (subStats.qtyAmbil > 0 && qty > subStats.sisaLapangan) {
                this.warehouseFormError = 'Qty Return (' + qty + ') melebihi sisa material yang diambil Subcont (' + subStats.sisaLapangan + ' ' + brg.sat + ').';
                return;
            }
        }

        const newTx = {
            id: 'WH-' + Date.now(),
            tanggal: f.tanggal || new Date().toISOString().split('T')[0],
            jenisTx: f.jenisTx,
            kodeBarang: brg.kodeBarang,
            namaBarang: brg.namaBarang,
            satuan: brg.sat,
            qty: qty,
            kodeProject: f.kodeProject || '',
            subcontId: f.subcontId || '',
            noDokumen: (f.noDokumen || '').trim() || this.autoGenerateWarehouseDocNo(f.jenisTx, f.tanggal),
            keterangan: (f.keterangan || '').trim(),
            createdBy: this.currentUser || 'Warehouse',
            createdAt: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        };

        this.isSavingWarehouse = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('warehouse_transactions', [this.mapWarehouseTxToDb(newTx)], 'id');
            }
            if (!Array.isArray(this.warehouseTransactions)) this.warehouseTransactions = [];
            this.warehouseTransactions.unshift(newTx);
            this.activeModal = '';
            this.showToast('Transaksi gudang "' + newTx.noDokumen + '" tersimpan ke Supabase!');
        } catch (err) {
            this.warehouseFormError = 'Gagal simpan ke Supabase (pastikan tabel warehouse_transactions sudah dibuat): ' + (err.message || err);
        } finally {
            this.isSavingWarehouse = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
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

    exportWarehouseStockCSV() {
        const headers = ['Kode Barang', 'Nama Barang', 'Kategori', 'Kepemilikan', 'Satuan', 'Total Masuk', 'Total Keluar Subcont', 'Total Return', 'Stok Tersedia'];
        const rows = this.getFilteredWarehouseBarang().map(b => {
            const st = this.getBarangStockStats(b.kodeBarang);
            return [
                b.kodeBarang,
                b.namaBarang,
                b.kategori,
                b.isClientSupplied ? 'Material Klien (Free-Issue)' : 'Material ACM',
                b.sat,
                st.masuk,
                st.keluar,
                st.returnQty,
                st.stokTersedia
            ];
        });
        this.downloadCSV('ACM_Warehouse_Stok_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseMutasiCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Kode Barang', 'Nama Barang', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getFilteredWarehouseTransactions().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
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
    }
};
