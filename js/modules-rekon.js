window.ACM_ModulesRekon = {
    openProjectRekonTab(kodeProject) {
        this.selectedBoqProject = kodeProject;
        this.selectedBoqSubcontFilter = 'ALL';
        this.selectedBoqSegmenFilter = 'ALL';
        this.selectedRekonProject = kodeProject;
        this.selectedRekonSubcont = 'ALL';
        this.selectedRekonSegmen = 'ALL';
        this.boqSubTab = 'rekon';
        this.switchTab('prj-boq');
    },

    onRekonProjectChange() {
        this.selectedRekonSubcont = 'ALL';
        this.selectedRekonSegmen = 'ALL';
    },

    isRekonRowLocked(rowOrMat) {
        if (!rowOrMat) return false;
        const kode = rowOrMat.kodeProject || this.selectedRekonProject;
        const subId = rowOrMat.subcontId;
        const seg = (rowOrMat.segmen || '').trim();
        if (!kode || !subId) return false;
        return typeof this.isBaRekonApproved === 'function'
            ? this.isBaRekonApproved(kode, subId, seg)
            : false;
    },

    getCurrentRekonApprovedDoc() {
        if (!this.selectedRekonProject || !this.selectedRekonSubcont || this.selectedRekonSubcont === 'ALL') {
            return null;
        }
        const seg = (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL')
            ? this.selectedRekonSegmen
            : '';
        if (this.selectedRekonSegmen === 'ALL') {
            const segs = typeof this.getProjectSegments === 'function'
                ? this.getProjectSegments(this.selectedRekonProject, this.selectedRekonSubcont)
                : [];
            if (segs.length === 0) {
                return this.getApprovedBaRekonDoc(this.selectedRekonProject, this.selectedRekonSubcont, '');
            }
            const docs = segs.map(s => this.getApprovedBaRekonDoc(this.selectedRekonProject, this.selectedRekonSubcont, s));
            return docs.every(Boolean) ? docs[0] : null;
        }
        return this.getApprovedBaRekonDoc(this.selectedRekonProject, this.selectedRekonSubcont, seg);
    },

    isCurrentRekonScopeLocked() {
        return Boolean(this.getCurrentRekonApprovedDoc());
    },

    getRekonJasaRows() {
        const key = 'rkJasa:' + (this.selectedRekonProject || '') + ':' + (this.selectedRekonSubcont || 'ALL') + ':' + (this.selectedRekonSegmen || 'ALL');
        return this.memoizeFrame(key, () => this.sortBoqItemsByKhsId(this.subcontBoqLines || [], this.selectedRekonProject)
            .filter(s => {
                if (s.kodeProject !== this.selectedRekonProject) return false;
                if (this.selectedRekonSubcont !== 'ALL' && s.subcontId !== this.selectedRekonSubcont) return false;
                if (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL' && (s.segmen || '').trim() !== this.selectedRekonSegmen) return false;
                return true;
            })
            .map(s => {
                const volAwal = Number(s.volAwal) || 0;
                const volRekon = Number(s.volAkhir) || 0;
                const hargaSubcont = Number(s.hargaSubcont) || 0;
                const volTambah = volRekon > volAwal ? (volRekon - volAwal) : 0;
                const volKurang = volRekon < volAwal ? (volAwal - volRekon) : 0;
                const nilaiAwal = volAwal * hargaSubcont;
                const nilaiRekon = volRekon * hargaSubcont;
                const nilaiSelisih = nilaiRekon - nilaiAwal;
                return {
                    ...s,
                    volAwal,
                    volRekon,
                    volTambah,
                    volKurang,
                    hargaSubcont,
                    nilaiAwal,
                    nilaiRekon,
                    nilaiSelisih
                };
            }));
    },

    getFilteredRekonMaterials() {
        const key = 'rkMats:' + (this.selectedRekonProject || '') + ':' + (this.selectedRekonSubcont || 'ALL') + ':' + (this.selectedRekonSegmen || 'ALL');
        return this.memoizeFrame(key, () => (this.rekonMaterials || []).filter(m => {
            if (m.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && m.subcontId !== this.selectedRekonSubcont) return false;
            if (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL' && (m.segmen || '').trim() !== this.selectedRekonSegmen) return false;
            return true;
        }));
    },

    calcMaterialSelisih(m) {
        const ambil = Number(m.qtyAmbil) || 0;
        const terpasang = Number(m.qtyTerpasang) || 0;
        const ret = Number(m.qtyReturn) || 0;
        return Math.max(0, ambil - (terpasang + ret));
    },

    calcMaterialPotongan(m) {
        return this.calcMaterialSelisih(m) * (Number(m.hargaSatuan) || 0);
    },

    getFilteredRekonInvoices() {
        const key = 'rkInvs:' + (this.selectedRekonProject || '') + ':' + (this.selectedRekonSubcont || 'ALL') + ':' + (this.selectedRekonSegmen || 'ALL');
        return this.memoizeFrame(key, () => (this.subcontInvoices || []).filter(inv => {
            if (inv.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && inv.subcontId !== this.selectedRekonSubcont) return false;
            if (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL' && (inv.segmen || '').trim() !== this.selectedRekonSegmen) return false;
            return true;
        }));
    },

    getRekonSummary() {
        const key = 'rkSum:' + (this.selectedRekonProject || '') + ':' + (this.selectedRekonSubcont || 'ALL') + ':' + (this.selectedRekonSegmen || 'ALL');
        return this.memoizeFrame(key, () => {
            const rows = this.getRekonJasaRows();
            const mats = this.getFilteredRekonMaterials();
            const invs = this.getFilteredRekonInvoices();

            let volAwalTotal = 0;
            let volTambahTotal = 0;
            let volKurangTotal = 0;
            let volRekonTotal = 0;
            let sisaVolumeTotal = 0;
            let nilaiKontrakAwal = 0;
            let nilaiTambah = 0;
            let nilaiKurang = 0;
            let totalJasaRekon = 0;

            for (const r of rows) {
                volAwalTotal += r.volAwal;
                volTambahTotal += r.volTambah;
                volKurangTotal += r.volKurang;
                volRekonTotal += r.volRekon;
                sisaVolumeTotal += Math.max(0, r.volAwal - r.volRekon);
                nilaiKontrakAwal += r.nilaiAwal;
                nilaiTambah += r.volTambah * r.hargaSubcont;
                nilaiKurang += r.volKurang * r.hargaSubcont;
                totalJasaRekon += r.nilaiRekon;
            }

            const nilaiTambahKurang = nilaiTambah - nilaiKurang;
            const potonganMaterial = mats.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);

            let totalSudahDicairkan = 0;
            let totalMasihProses = 0;
            for (const i of invs) {
                const nom = Number(i.nominal) || 0;
                if (i.status === 'Paid') totalSudahDicairkan += nom;
                else totalMasihProses += nom;
            }

            const totalSudahDitagih = totalSudahDicairkan + totalMasihProses;
            const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;

            return {
                volAwalTotal,
                volTambahTotal,
                volKurangTotal,
                volRekonTotal,
                sisaVolumeTotal,
                nilaiKontrakAwal,
                nilaiTambah,
                nilaiKurang,
                nilaiTambahKurang,
                totalJasaRekon,
                potonganMaterial,
                totalSudahDicairkan,
                totalMasihProses,
                totalSudahDitagih,
                sisaTagihanSubcont
            };
        });
    },

    // --- MODAL INPUT HASIL REKON JASA & PEKERJAAN TAMBAH / KURANG (MULTI-SELECT & SEARCHABLE) ---
    getFilteredSpkLinesForRekonAdjust() {
        const subId = this.formRekonAdjust?.subcontId;
        if (!this.selectedRekonProject || !subId) return [];
        const lines = this.getSubcontBoqLines(this.selectedRekonProject, subId) || [];
        const q = (this.formRekonAdjust?.searchQuery || '').trim().toLowerCase();
        if (!q) return lines;
        return lines.filter(l =>
            (l.designator || '').toLowerCase().includes(q)
            || (l.namaPekerjaan || '').toLowerCase().includes(q)
            || (l.segmen || '').toLowerCase().includes(q)
            || (l.satuan || '').toLowerCase().includes(q)
        );
    },

    isSpkLineSelectedInRekonAdjust(lineId) {
        return Array.isArray(this.formRekonAdjust?.items)
            && this.formRekonAdjust.items.some(it => it.subcontBoqLineId === lineId);
    },

    buildRekonAdjustItemDraft(sline) {
        return {
            subcontBoqLineId: sline.id,
            segmen: sline.segmen || '',
            designator: sline.designator,
            namaPekerjaan: sline.namaPekerjaan,
            satuan: sline.satuan || 'Meter',
            volAwalRef: Number(sline.volAwal) || 0,
            volRekonBaru: Number(sline.volAkhir) || 0,
            hargaSubcont: Number(sline.hargaSubcont) || 0
        };
    },

    toggleSpkLineInRekonAdjust(sline) {
        if (!sline || !this.formRekonAdjust) return;
        if (this.isBaRekonApproved(this.selectedRekonProject, sline.subcontId, sline.segmen || '')) {
            this.showToast('Terkunci: BA Rekon untuk "' + sline.designator + '" sudah Approved dan tidak dapat diubah.');
            return;
        }
        if (!Array.isArray(this.formRekonAdjust.items)) this.formRekonAdjust.items = [];
        const idx = this.formRekonAdjust.items.findIndex(it => it.subcontBoqLineId === sline.id);
        if (idx !== -1) {
            this.formRekonAdjust.items.splice(idx, 1);
        } else {
            this.formRekonAdjust.items.push(this.buildRekonAdjustItemDraft(sline));
        }
        this.scheduleIconRefresh();
    },

    selectAllFilteredSpkLinesForRekonAdjust() {
        const filtered = this.getFilteredSpkLinesForRekonAdjust();
        if (!filtered.length) return;
        if (!Array.isArray(this.formRekonAdjust.items)) this.formRekonAdjust.items = [];
        const existingIds = new Set(this.formRekonAdjust.items.map(it => it.subcontBoqLineId));
        let added = 0;
        let skippedLocked = 0;
        filtered.forEach(sline => {
            if (existingIds.has(sline.id)) return;
            if (this.isBaRekonApproved(this.selectedRekonProject, sline.subcontId, sline.segmen || '')) {
                skippedLocked++;
                return;
            }
            this.formRekonAdjust.items.push(this.buildRekonAdjustItemDraft(sline));
            existingIds.add(sline.id);
            added++;
        });
        if (added > 0) {
            this.showToast(added + ' item SPK Subcont ditambahkan' + (skippedLocked > 0 ? (' (' + skippedLocked + ' item terkunci dilewati)') : '') + '.');
        } else if (skippedLocked > 0) {
            this.showToast('Seluruh item pada filter ini sudah terkunci karena BA Rekon Approved.');
        }
        this.scheduleIconRefresh();
    },

    removeSpkLineFromRekonAdjust(lineId) {
        if (!Array.isArray(this.formRekonAdjust?.items)) return;
        this.formRekonAdjust.items = this.formRekonAdjust.items.filter(it => it.subcontBoqLineId !== lineId);
    },

    onRekonAdjustSubcontChange() {
        if (!this.formRekonAdjust) return;
        this.formRekonAdjust.items = [];
        this.formRekonAdjust.searchQuery = '';
        this.formRekonAdjust.dropdownOpen = false;
    },

    onRekonAdjustModeChange() {
        if (!this.formRekonAdjust) return;
        this.formRekonAdjust.searchQuery = '';
        this.formRekonAdjust.dropdownOpen = false;
    },

    openRekonAdjustModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (this.isCurrentRekonScopeLocked()) {
            this.showToast('Data terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved dan tidak dapat diubah lagi.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        const defaultSegmen = (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL')
            ? this.selectedRekonSegmen
            : '';
        this.modalTitle = 'Input Hasil Rekon Jasa & Pekerjaan Tambah / Kurang';
        this.formRekonAdjust = {
            subcontId: defaultSub,
            segmen: defaultSegmen,
            mode: 'existing',
            searchQuery: '',
            dropdownOpen: false,
            items: [],
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            volRekonBaru: 0,
            hargaSubcont: 0
        };
        this.activeModal = 'rekon-adjust';
        this.scheduleIconRefresh();
    },

    openQuickEditRekonVol(row) {
        if (this.isRekonRowLocked(row)) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved dan tidak dapat diubah lagi.');
            return;
        }
        this.modalTitle = 'Update Volume Hasil Rekon • ' + row.designator + (row.segmen ? ' [' + row.segmen + ']' : '');
        this.formRekonAdjust = {
            subcontId: row.subcontId,
            segmen: row.segmen || '',
            mode: 'existing',
            searchQuery: '',
            dropdownOpen: false,
            items: [{
                subcontBoqLineId: row.id,
                segmen: row.segmen || '',
                designator: row.designator,
                namaPekerjaan: row.namaPekerjaan,
                satuan: row.satuan || 'Meter',
                volAwalRef: Number(row.volAwal) || 0,
                volRekonBaru: Number(row.volRekon) || 0,
                hargaSubcont: Number(row.hargaSubcont) || 0
            }],
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            volRekonBaru: 0,
            hargaSubcont: 0
        };
        this.activeModal = 'rekon-adjust';
        this.scheduleIconRefresh();
    },

    async saveRekonAdjust() {
        if (!this.canPerm('pekerjaan_tk', 'C') && !this.canPerm('pekerjaan_tk', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah hasil rekon jasa.');
            return;
        }
        if (this.isSubmitting) return;
        const cleanNum = (v) => {
            const n = Number(String(v ?? '').replace(',', '.'));
            return Number.isFinite(n) ? n : 0;
        };

        if (this.formRekonAdjust.mode === 'existing') {
            if (!this.formRekonAdjust.subcontId) {
                this.showToast('Pilih Tim Subcont terlebih dahulu.');
                return;
            }
            const items = Array.isArray(this.formRekonAdjust.items) ? this.formRekonAdjust.items : [];
            if (items.length === 0) {
                this.showToast('Pilih minimal 1 Item SPK Subcont terlebih dahulu.');
                return;
            }

            const prevSnapshots = [];
            const updatedLines = [];
            for (const it of items) {
                const line = (this.subcontBoqLines || []).find(x => x.id === it.subcontBoqLineId);
                if (!line) continue;
                if (this.isBaRekonApproved(line.kodeProject, line.subcontId, line.segmen || '')) {
                    this.showToast('Terkunci: BA Rekon untuk "' + line.designator + '" sudah Approved dan tidak dapat diubah lagi.');
                    return;
                }
                const rawVol = String(it.volRekonBaru ?? '').trim();
                const parsedVol = cleanNum(rawVol);
                if (rawVol === '' || parsedVol < 0) {
                    this.showToast('Volume Akhir Rekon untuk "' + it.designator + '" tidak valid (>= 0).');
                    return;
                }
                prevSnapshots.push({ line, volAkhir: Number(line.volAkhir) || 0 });
                line.volAkhir = Math.max(0, parsedVol);
                updatedLines.push(line);
            }

            if (updatedLines.length === 0) {
                this.showToast('Item SPK Subcont tidak ditemukan.');
                return;
            }

            this.isSubmitting = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    try {
                        await this.upsertRows('subcont_boq_lines', updatedLines.map(l => this.mapSubcontBoqToDb(l)), 'id');
                    } catch (dbErr) {
                        prevSnapshots.forEach(s => { s.line.volAkhir = s.volAkhir; });
                        throw dbErr;
                    }
                }
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.activeModal = '';
                this.showToast(updatedLines.length + ' item hasil rekon subcont tersimpan.');
            } catch (err) {
                this.showToast('Gagal simpan rekon jasa: ' + (err.message || err));
            } finally {
                this.isSubmitting = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
            return;
        }

        // MODE: new-extra
        if (!this.formRekonAdjust.subcontId) {
            this.showToast('Pilih Tim Subcont terlebih dahulu.');
            return;
        }
        const cleanSegmen = (this.formRekonAdjust.segmen || '').trim().toUpperCase();
        if (this.isBaRekonApproved(this.selectedRekonProject, this.formRekonAdjust.subcontId, cleanSegmen)) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved dan tidak dapat ditambah pekerjaan baru.');
            return;
        }

        const designator = (this.formRekonAdjust.designator || '').trim();
        const namaPekerjaan = (this.formRekonAdjust.namaPekerjaan || '').trim();
        const volRekonBaru = cleanNum(this.formRekonAdjust.volRekonBaru);
        const hargaSubcont = cleanNum(this.formRekonAdjust.hargaSubcont);
        if (!designator || !namaPekerjaan || volRekonBaru <= 0) {
            this.showToast('Designator, Uraian Pekerjaan, dan Volume Kerja Tambah (> 0) wajib diisi.');
            return;
        }
        if (hargaSubcont < 0) {
            this.showToast('Harga Satuan Subcont tidak boleh negatif.');
            return;
        }

        this.isSubmitting = true;
        try {
            const prj = this.getProjectByCode(this.selectedRekonProject);
            let segAdded = false;
            if (prj && cleanSegmen) {
                if (!Array.isArray(prj.segments)) prj.segments = [];
                if (!prj.segments.includes(cleanSegmen)) {
                    prj.segments.push(cleanSegmen);
                    segAdded = true;
                }
            }

            const newExtra = {
                id: 'SBOQ-' + Date.now(),
                kodeProject: this.selectedRekonProject,
                subcontId: this.formRekonAdjust.subcontId,
                segmen: cleanSegmen,
                designator,
                namaPekerjaan,
                satuan: (this.formRekonAdjust.satuan || 'Meter').trim(),
                hargaSubcont,
                volAwal: 0,
                volAkhir: volRekonBaru,
                isExtraWork: true
            };
            if (supabaseClient) {
                this.isLocalPushing = true;
                if (segAdded && prj) await this.updateProjectDirect(prj);
                await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(newExtra)], 'id');
            }
            if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
            this.subcontBoqLines.push(newExtra);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Item pekerjaan tambah baru subcont tersimpan.');
        } catch (err) {
            this.showToast('Gagal simpan rekon jasa: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MODAL INPUT REKONSILIASI MATERIAL & PEMOTONGAN SELISIH (MULTI-SELECT & SEARCHABLE) ---
    getFilteredBarangForRekonMatModal() {
        const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
        const q = (this.formRekonMat?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(b =>
            (b.kodeBarang || '').toLowerCase().includes(q)
            || (b.namaBarang || '').toLowerCase().includes(q)
            || (b.kategori || '').toLowerCase().includes(q)
            || (b.jenis || '').toLowerCase().includes(q)
        );
    },

    isBarangSelectedInRekonMatModal(kodeBarang) {
        return Array.isArray(this.formRekonMat?.items)
            && this.formRekonMat.items.some(it => it.kodeBarang === kodeBarang);
    },

    getRekonMatBastRefForBarang(kodeBarang) {
        if (typeof this.getWarehouseSubcontMaterialStats !== 'function') {
            return { qtyAmbil: 0, qtyReturn: 0, sisaLapangan: 0, hasData: false };
        }
        const st = this.getWarehouseSubcontMaterialStats(
            this.selectedRekonProject,
            this.formRekonMat?.subcontId || '',
            kodeBarang
        );
        return {
            ...st,
            hasData: st.qtyAmbil > 0 || st.qtyReturn > 0
        };
    },

    buildRekonMatItemDraft(brg) {
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const hargaMaster = canSeePrice ? (Number(brg?.hargaSatuan) || 0) : 0;
        const ref = this.getRekonMatBastRefForBarang(brg.kodeBarang);
        return {
            kodeBarang: brg.kodeBarang,
            namaBarang: brg.namaBarang || brg.kodeBarang,
            satuan: brg.sat || 'Unit',
            isClientSupplied: Boolean(brg.isClientSupplied),
            qtyAmbil: ref.hasData ? ref.qtyAmbil : 0,
            qtyTerpasang: 0,
            qtyReturn: ref.hasData ? ref.qtyReturn : 0,
            hargaSatuan: hargaMaster,
            keterangan: '',
            whQtyAmbil: ref.qtyAmbil,
            whQtyReturn: ref.qtyReturn,
            whHasData: ref.hasData,
            hargaMaster
        };
    },

    toggleBarangInRekonMatModal(brg) {
        if (!brg || !this.formRekonMat) return;
        if (!Array.isArray(this.formRekonMat.items)) this.formRekonMat.items = [];
        const idx = this.formRekonMat.items.findIndex(it => it.kodeBarang === brg.kodeBarang);
        if (idx !== -1) {
            this.formRekonMat.items.splice(idx, 1);
        } else {
            this.formRekonMat.items.push(this.buildRekonMatItemDraft(brg));
        }
        this.scheduleIconRefresh();
    },

    selectAllBastMaterialsForRekonMat() {
        const list = Array.isArray(this.masterBarang) ? this.masterBarang : [];
        if (!this.formRekonMat.subcontId) {
            this.showToast('Pilih Tim Subcont terlebih dahulu.');
            return;
        }
        if (!Array.isArray(this.formRekonMat.items)) this.formRekonMat.items = [];
        const existingCodes = new Set(this.formRekonMat.items.map(it => it.kodeBarang));
        let added = 0;
        list.forEach(brg => {
            if (!brg || existingCodes.has(brg.kodeBarang)) return;
            const ref = this.getRekonMatBastRefForBarang(brg.kodeBarang);
            if (!ref.hasData) return;
            this.formRekonMat.items.push(this.buildRekonMatItemDraft(brg));
            existingCodes.add(brg.kodeBarang);
            added++;
        });
        if (added > 0) {
            this.showToast(added + ' material dari BAST Gudang ditambahkan.');
        } else {
            this.showToast('Belum ada material BAST Gudang (atau semua sudah terpilih).');
        }
        this.scheduleIconRefresh();
    },

    removeBarangFromRekonMatModal(kodeBarang) {
        if (!Array.isArray(this.formRekonMat?.items)) return;
        this.formRekonMat.items = this.formRekonMat.items.filter(it => it.kodeBarang !== kodeBarang);
    },

    pullRekonMatItemFromWarehouse(it) {
        if (!it || !it.whHasData) {
            this.showToast('Belum ada catatan BAST Gudang untuk material & subcont ini.');
            return;
        }
        it.qtyAmbil = it.whQtyAmbil;
        it.qtyReturn = it.whQtyReturn;
        this.showToast('Qty Ambil & Return "' + it.kodeBarang + '" ditarik dari data BAST Warehouse.');
    },

    onRekonMatSubcontChange() {
        if (!Array.isArray(this.formRekonMat?.items)) return;
        this.formRekonMat.items.forEach(it => {
            const ref = this.getRekonMatBastRefForBarang(it.kodeBarang);
            it.whQtyAmbil = ref.qtyAmbil;
            it.whQtyReturn = ref.qtyReturn;
            it.whHasData = ref.hasData;
            if (ref.hasData) {
                it.qtyAmbil = ref.qtyAmbil;
                it.qtyReturn = ref.qtyReturn;
            }
        });
    },

    calcRekonMatItemSelisih(it) {
        const ambil = Number(String(it?.qtyAmbil ?? '').replace(',', '.')) || 0;
        const pasang = Number(String(it?.qtyTerpasang ?? '').replace(',', '.')) || 0;
        const ret = Number(String(it?.qtyReturn ?? '').replace(',', '.')) || 0;
        return Math.max(0, ambil - (pasang + ret));
    },

    openRekonMaterialModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (this.isCurrentRekonScopeLocked()) {
            this.showToast('Data terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved dan tidak dapat diubah lagi.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        const defaultSegmen = (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL')
            ? this.selectedRekonSegmen
            : '';
        this.modalTitle = 'Input Rekonsiliasi Material & Pemotongan Selisih';
        this.formRekonMat = {
            subcontId: defaultSub,
            segmen: defaultSegmen,
            searchQuery: '',
            dropdownOpen: false,
            items: []
        };
        this.activeModal = 'rekon-material';
        this.scheduleIconRefresh();
    },

    async saveRekonMaterial() {
        if (!this.canPerm('rekon_material', 'C') && !this.canPerm('rekon_material', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menyimpan rekon material.');
            return;
        }
        if (this.isSubmitting) return;
        if (!this.formRekonMat.subcontId) {
            this.showToast('Pilih Tim Subcont terlebih dahulu.');
            return;
        }
        const cleanSegmen = (this.formRekonMat.segmen || '').trim().toUpperCase();
        if (this.isBaRekonApproved(this.selectedRekonProject, this.formRekonMat.subcontId, cleanSegmen)) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved dan tidak dapat diubah lagi.');
            return;
        }

        const items = Array.isArray(this.formRekonMat.items) ? this.formRekonMat.items : [];
        if (items.length === 0) {
            this.showToast('Pilih minimal 1 Material (Warehouse) terlebih dahulu.');
            return;
        }

        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const cleanNum = (v) => {
            const n = Number(String(v ?? '').replace(',', '.'));
            return Number.isFinite(n) ? n : 0;
        };
        const baseTs = Date.now();
        let newMats = [];

        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const qtyAmbil = cleanNum(it.qtyAmbil);
            const qtyTerpasang = cleanNum(it.qtyTerpasang);
            const qtyReturn = cleanNum(it.qtyReturn);
            if (qtyAmbil < 0 || qtyTerpasang < 0 || qtyReturn < 0) {
                this.showToast('Kuantitas untuk "' + it.kodeBarang + '" tidak boleh negatif.');
                return;
            }
            newMats.push({
                id: 'RMAT-' + baseTs + '-' + i + '-' + Math.random().toString(36).slice(2, 5),
                kodeProject: this.selectedRekonProject,
                subcontId: this.formRekonMat.subcontId,
                segmen: cleanSegmen,
                kodeBarang: it.kodeBarang,
                namaBarang: it.namaBarang,
                satuan: it.satuan || 'Unit',
                qtyAmbil,
                qtyTerpasang,
                qtyReturn,
                hargaSatuan: canSeePrice ? Math.max(0, cleanNum(it.hargaSatuan)) : 0,
                keterangan: (it.keterangan || '').trim()
            });
        }

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let saved;
                try {
                    saved = await this.upsertRows('rekon_materials', newMats.map(m => this.mapRekonMaterialToDb(m)), 'id');
                } catch (firstErr) {
                    const msg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (msg.includes('uuid') || msg.includes('22p02')) {
                        newMats = newMats.map(m => ({ ...m, id: this.generateUuidFallback() }));
                        saved = await this.upsertRows('rekon_materials', newMats.map(m => this.mapRekonMaterialToDb(m)), 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newMats = saved.map(r => this.mapRekonMaterialFromDb(r));
                }
            }
            if (!Array.isArray(this.rekonMaterials)) this.rekonMaterials = [];
            this.rekonMaterials.push(...newMats);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast(newMats.length + ' data rekonsiliasi material tersimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan rekon material: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeRekonMaterial(id) {
        if (!this.canPerm('rekon_material', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus rekon material.');
            return;
        }
        const target = (this.rekonMaterials || []).find(m => m.id === id);
        if (target && this.isRekonRowLocked(target)) {
            this.showToast('Terkunci: BA Rekon sudah Approved, data material rekon tidak dapat dihapus.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('rekon_materials', 'id', id);
            }
            this.rekonMaterials = (this.rekonMaterials || []).filter(m => m.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Baris rekon material dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus rekon material: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openSubcontInvoiceModalForRekon() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const subId = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        const seg = (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL') ? this.selectedRekonSegmen : '';
        const sisa = Math.max(0, this.getRekonSummary().sisaTagihanSubcont);

        const spks = typeof this.getSelectableSpksForInv === 'function'
            ? this.getSelectableSpksForInv(this.selectedRekonProject, subId)
            : [];
        const matchedSpk = spks.find(d => (d.segmen || '').trim() === seg) || spks[0] || null;
        const paidSpk = (matchedSpk && typeof this.getSpkPaidTotal === 'function')
            ? this.getSpkPaidTotal(this.selectedRekonProject, subId, matchedSpk.noSpk, matchedSpk.segmen || '')
            : 0;
        const nilaiSpk = matchedSpk ? this.getSpkTotalNilai(matchedSpk) : 0;
        const spkProgress = matchedSpk ? this.getSpkPhysicalProgress(matchedSpk) : 0;
        const bisaTagih = typeof this.calcSubcontInvBisaTagih === 'function'
            ? this.calcSubcontInvBisaTagih(nilaiSpk, spkProgress, paidSpk)
            : Math.max(0, Math.round((nilaiSpk * 0.9) * (spkProgress / 100) - paidSpk));

        this.modalTitle = 'Ajukan Sisa Tagihan Hasil Rekon ke Accounting';
        this.formSubcontInv = {
            kodeProject: this.selectedRekonProject,
            subcontId: subId,
            spkId: matchedSpk ? matchedSpk.id : '',
            noSpk: matchedSpk ? matchedSpk.noSpk : '',
            nilaiSpk,
            paidSpk,
            spkProgress,
            bisaTagih,
            segmen: matchedSpk ? (matchedSpk.segmen || '').trim().toUpperCase() : seg,
            noInvoice: matchedSpk ? this.generateSubcontInvoiceNumber(this.selectedRekonProject, subId, matchedSpk.noSpk) : '',
            termin: 'Pelunasan Hasil Rekon Akhir (100%)' + (seg ? ' • ' + seg : ''),
            nominal: sisa,
            attachmentUrl: '',
            attachmentName: ''
        };
        this.activeModal = 'subcont-inv';
        this.scheduleIconRefresh();
    }
};