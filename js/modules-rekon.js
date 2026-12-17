window.ACM_ModulesRekon = {
    openProjectRekonTab(kodeProject) {
        this.selectedRekonProject = kodeProject;
        this.selectedRekonSubcont = 'ALL';
        this.selectedRekonSegmen = 'ALL';
        this.switchTab('prj-rekon');
    },

    onRekonProjectChange() {
        this.selectedRekonSubcont = 'ALL';
        this.selectedRekonSegmen = 'ALL';
    },

    getRekonJasaRows() {
        const key = 'rkJasa:' + (this.selectedRekonProject || '') + ':' + (this.selectedRekonSubcont || 'ALL') + ':' + (this.selectedRekonSegmen || 'ALL');
        return this.memoizeFrame(key, () => (this.subcontBoqLines || [])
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

    openRekonAdjustModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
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
            subcontBoqLineId: '',
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            volAwalRef: 0,
            volRekonBaru: 0,
            hargaSubcont: 0
        };
        this.activeModal = 'rekon-adjust';
    },

    openQuickEditRekonVol(row) {
        this.modalTitle = 'Update Volume Hasil Rekon • ' + row.designator + (row.segmen ? ' [' + row.segmen + ']' : '');
        this.formRekonAdjust = {
            subcontId: row.subcontId,
            segmen: row.segmen || '',
            mode: 'existing',
            subcontBoqLineId: row.id,
            designator: row.designator,
            namaPekerjaan: row.namaPekerjaan,
            satuan: row.satuan,
            volAwalRef: row.volAwal,
            volRekonBaru: row.volRekon,
            hargaSubcont: row.hargaSubcont
        };
        this.activeModal = 'rekon-adjust';
    },

    onSelectExistingLineForRekon() {
        const line = (this.subcontBoqLines || []).find(x => x.id === this.formRekonAdjust.subcontBoqLineId);
        if (!line) return;
        this.formRekonAdjust.segmen = line.segmen || '';
        this.formRekonAdjust.volAwalRef = Number(line.volAwal) || 0;
        this.formRekonAdjust.volRekonBaru = Number(line.volAkhir) || 0;
    },

    async saveRekonAdjust() {
        if (this.isSubmitting) return;
        this.isSubmitting = true;

        try {
            if (this.formRekonAdjust.mode === 'existing') {
                const line = (this.subcontBoqLines || []).find(x => x.id === this.formRekonAdjust.subcontBoqLineId);
                if (!line) return;

                const prevLineVol = Number(line.volAkhir) || 0;
                const prevTotalSubVol = (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === this.selectedRekonProject && s.designator === line.designator)
                    .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
                const mainBoq = (this.projectBoqLines || []).find(b => b.kodeProject === this.selectedRekonProject && b.designator === line.designator);
                const prevMainVol = mainBoq ? (Number(mainBoq.volAkhir) || 0) : 0;
                const existingInternalVol = mainBoq ? Math.max(0, prevMainVol - prevTotalSubVol) : 0;

                line.volAkhir = Number(this.formRekonAdjust.volRekonBaru) || 0;

                const newTotalSubVol = (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === this.selectedRekonProject && s.designator === line.designator)
                    .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
                if (mainBoq) mainBoq.volAkhir = newTotalSubVol + existingInternalVol;

                if (supabaseClient) {
                    this.isLocalPushing = true;
                    try {
                        await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(line)], 'id');
                        if (mainBoq) await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(mainBoq)], 'id');
                    } catch (dbErr) {
                        line.volAkhir = prevLineVol;
                        if (mainBoq) mainBoq.volAkhir = prevMainVol;
                        throw dbErr;
                    }
                }
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.showToast('Volume hasil rekon item ' + line.designator + ' tersimpan.');
            } else {
                if (!this.formRekonAdjust.subcontId) return;
                const cleanSegmen = (this.formRekonAdjust.segmen || '').trim().toUpperCase();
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
                    designator: (this.formRekonAdjust.designator || '').trim(),
                    namaPekerjaan: (this.formRekonAdjust.namaPekerjaan || '').trim(),
                    satuan: (this.formRekonAdjust.satuan || 'Meter').trim(),
                    hargaSubcont: Number(this.formRekonAdjust.hargaSubcont) || 0,
                    volAwal: 0,
                    volAkhir: Number(this.formRekonAdjust.volRekonBaru) || 0,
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
                this.showToast('Item pekerjaan tambah baru tersimpan.');
            }
            this.activeModal = '';
        } catch (err) {
            this.showToast('Gagal simpan rekon jasa: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openRekonMaterialModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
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
            kodeBarang: this.masterBarang?.[0]?.kodeBarang || '',
            qtyAmbil: 0,
            qtyTerpasang: 0,
            qtyReturn: 0,
            hargaSatuan: 0,
            keterangan: ''
        };
        this.onRekonMatSelectionChange();
        this.activeModal = 'rekon-material';
    },

    onRekonMatSelectionChange() {
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const brg = (this.masterBarang || []).find(b => b.kodeBarang === this.formRekonMat.kodeBarang);
        const hargaMaster = canSeePrice ? (Number(brg?.hargaSatuan) || 0) : 0;

        if (typeof this.getWarehouseSubcontMaterialStats !== 'function') {
            this.rekonMatWarehouseRef = {
                qtyAmbil: 0,
                qtyReturn: 0,
                sisaLapangan: 0,
                hargaMaster,
                isClientSupplied: Boolean(brg?.isClientSupplied),
                hasData: false
            };
        } else {
            const st = this.getWarehouseSubcontMaterialStats(
                this.selectedRekonProject,
                this.formRekonMat.subcontId,
                this.formRekonMat.kodeBarang
            );
            const hasData = st.qtyAmbil > 0 || st.qtyReturn > 0;
            this.rekonMatWarehouseRef = {
                ...st,
                hargaMaster,
                isClientSupplied: Boolean(brg?.isClientSupplied),
                hasData
            };
            if (hasData) {
                this.formRekonMat.qtyAmbil = st.qtyAmbil;
                this.formRekonMat.qtyReturn = st.qtyReturn;
            }
        }

        if (canSeePrice) {
            this.formRekonMat.hargaSatuan = hargaMaster;
        } else {
            this.formRekonMat.hargaSatuan = 0;
        }
    },

    pullRekonMatFromWarehouse() {
        if (!this.rekonMatWarehouseRef?.hasData) {
            this.showToast('Belum ada catatan BAST Gudang untuk material & subcont ini.');
            return;
        }
        this.formRekonMat.qtyAmbil = this.rekonMatWarehouseRef.qtyAmbil;
        this.formRekonMat.qtyReturn = this.rekonMatWarehouseRef.qtyReturn;
        this.showToast('Qty Ambil & Return ditarik dari data BAST Warehouse.');
    },

    async saveRekonMaterial() {
        if (this.isSubmitting) return;
        const brg = (this.masterBarang || []).find(b => b.kodeBarang === this.formRekonMat.kodeBarang);
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const newMat = {
            id: 'RMAT-' + Date.now(),
            kodeProject: this.selectedRekonProject,
            subcontId: this.formRekonMat.subcontId,
            segmen: (this.formRekonMat.segmen || '').trim().toUpperCase(),
            kodeBarang: this.formRekonMat.kodeBarang,
            namaBarang: brg ? brg.namaBarang : this.formRekonMat.kodeBarang,
            satuan: brg ? brg.sat : 'Unit',
            qtyAmbil: Number(this.formRekonMat.qtyAmbil) || 0,
            qtyTerpasang: Number(this.formRekonMat.qtyTerpasang) || 0,
            qtyReturn: Number(this.formRekonMat.qtyReturn) || 0,
            hargaSatuan: canSeePrice ? (Number(this.formRekonMat.hargaSatuan) || 0) : 0,
            keterangan: (this.formRekonMat.keterangan || '').trim()
        };
        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('rekon_materials', [this.mapRekonMaterialToDb(newMat)], 'id');
            }
            if (!Array.isArray(this.rekonMaterials)) this.rekonMaterials = [];
            this.rekonMaterials.push(newMat);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Data rekonsiliasi material tersimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan rekon material: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeRekonMaterial(id) {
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

        this.modalTitle = 'Ajukan Sisa Tagihan Hasil Rekon ke Accounting';
        this.formSubcontInv = {
            kodeProject: this.selectedRekonProject,
            subcontId: subId,
            spkId: matchedSpk ? matchedSpk.id : '',
            noSpk: matchedSpk ? matchedSpk.noSpk : '',
            nilaiSpk: matchedSpk ? this.getSpkTotalNilai(matchedSpk) : 0,
            paidSpk,
            spkProgress: matchedSpk ? this.getSpkPhysicalProgress(matchedSpk) : 0,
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