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
        return (this.subcontBoqLines || [])
            .filter(s => {
                if (s.kodeProject !== this.selectedRekonProject) return false;
                if (this.selectedRekonSubcont !== 'ALL' && s.subcontId !== this.selectedRekonSubcont) return false;
                if (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL') {
                    const seg = (s.segmenArea || '').trim();
                    if (this.selectedRekonSegmen === '__EMPTY__') return seg === '';
                    return seg === this.selectedRekonSegmen;
                }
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
                return {
                    ...s,
                    volAwal,
                    volRekon,
                    volTambah,
                    volKurang,
                    hargaSubcont,
                    nilaiAwal,
                    nilaiRekon,
                    nilaiSelisih: nilaiRekon - nilaiAwal
                };
            });
    },

    getFilteredRekonMaterials() {
        return (this.rekonMaterials || []).filter(m => {
            if (m.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && m.subcontId !== this.selectedRekonSubcont) return false;
            if (this.selectedRekonSegmen && this.selectedRekonSegmen !== 'ALL') {
                const seg = (m.segmenArea || '').trim();
                if (this.selectedRekonSegmen === '__EMPTY__') return seg === '';
                return seg === this.selectedRekonSegmen;
            }
            return true;
        });
    },

    calcMaterialSelisih(m) {
        return Math.max(0, (Number(m.qtyAmbil) || 0) - ((Number(m.qtyTerpasang) || 0) + (Number(m.qtyReturn) || 0)));
    },

    calcMaterialPotongan(m) {
        return this.calcMaterialSelisih(m) * (Number(m.hargaSatuan) || 0);
    },

    getFilteredRekonInvoices() {
        return (this.subcontInvoices || []).filter(inv => {
            if (inv.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && inv.subcontId !== this.selectedRekonSubcont) return false;
            return true;
        });
    },

    getRekonSummary() {
        const rows = this.getRekonJasaRows();
        const mats = this.getFilteredRekonMaterials();
        const invs = this.getFilteredRekonInvoices();

        let volAwalTotal = 0, volTambahTotal = 0, volKurangTotal = 0, volRekonTotal = 0, sisaVolumeTotal = 0;
        let nilaiKontrakAwal = 0, nilaiTambah = 0, nilaiKurang = 0, totalJasaRekon = 0;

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

        let totalSudahDicairkan = 0, totalMasihProses = 0;
        for (const i of invs) {
            const nom = Number(i.nominal) || 0;
            if (i.status === 'Paid') totalSudahDicairkan += nom;
            else totalMasihProses += nom;
        }

        const totalSudahDitagih = totalSudahDicairkan + totalMasihProses;
        return {
            volAwalTotal, volTambahTotal, volKurangTotal, volRekonTotal, sisaVolumeTotal,
            nilaiKontrakAwal, nilaiTambah, nilaiKurang, nilaiTambahKurang, totalJasaRekon,
            potonganMaterial, totalSudahDicairkan, totalMasihProses, totalSudahDitagih,
            sisaTagihanSubcont: totalJasaRekon - potonganMaterial - totalSudahDitagih
        };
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
        const defaultSeg = (this.selectedRekonSegmen && !['ALL', '__EMPTY__'].includes(this.selectedRekonSegmen)) ? this.selectedRekonSegmen : '';

        this.modalTitle = 'Input Hasil Rekon Jasa & Pekerjaan Tambah / Kurang';
        this.formRekonAdjust = {
            subcontId: defaultSub,
            segmenArea: defaultSeg,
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
        this.modalTitle = 'Update Volume Hasil Rekon • ' + row.designator + (row.segmenArea ? ' (' + row.segmenArea + ')' : '');
        this.formRekonAdjust = {
            subcontId: row.subcontId,
            segmenArea: row.segmenArea || '',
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
        this.formRekonAdjust.segmenArea = line.segmenArea || '';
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
                this.showToast('Volume hasil rekon item ' + line.designator + ' tersimpan.');
            } else {
                if (!this.formRekonAdjust.subcontId) return;
                const newExtra = {
                    id: 'SBOQ-' + Date.now(),
                    kodeProject: this.selectedRekonProject,
                    subcontId: this.formRekonAdjust.subcontId,
                    segmenArea: (this.formRekonAdjust.segmenArea || '').trim(),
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
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(newExtra)], 'id');
                }
                if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
                this.subcontBoqLines.push(newExtra);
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
        const defaultSeg = (this.selectedRekonSegmen && !['ALL', '__EMPTY__'].includes(this.selectedRekonSegmen)) ? this.selectedRekonSegmen : '';

        this.modalTitle = 'Input Rekonsiliasi Material & Pemotongan Selisih';
        this.formRekonMat = {
            subcontId: defaultSub,
            segmenArea: defaultSeg,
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
        if (typeof this.getWarehouseSubcontMaterialStats !== 'function') {
            this.rekonMatWarehouseRef = { qtyAmbil: 0, qtyReturn: 0, sisaLapangan: 0, hasData: false };
            return;
        }
        const st = this.getWarehouseSubcontMaterialStats(
            this.selectedRekonProject,
            this.formRekonMat.subcontId,
            this.formRekonMat.kodeBarang
        );
        const hasData = st.qtyAmbil > 0 || st.qtyReturn > 0;
        this.rekonMatWarehouseRef = { ...st, hasData };
        if (hasData) {
            this.formRekonMat.qtyAmbil = st.qtyAmbil;
            this.formRekonMat.qtyReturn = st.qtyReturn;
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
        const newMat = {
            id: 'RMAT-' + Date.now(),
            kodeProject: this.selectedRekonProject,
            subcontId: this.formRekonMat.subcontId,
            segmenArea: (this.formRekonMat.segmenArea || '').trim(),
            kodeBarang: this.formRekonMat.kodeBarang,
            namaBarang: brg ? brg.namaBarang : this.formRekonMat.kodeBarang,
            satuan: brg ? brg.sat : 'Unit',
            qtyAmbil: Number(this.formRekonMat.qtyAmbil) || 0,
            qtyTerpasang: Number(this.formRekonMat.qtyTerpasang) || 0,
            qtyReturn: Number(this.formRekonMat.qtyReturn) || 0,
            hargaSatuan: Number(this.formRekonMat.hargaSatuan) || 0,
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
        const sisa = Math.max(0, this.getRekonSummary().sisaTagihanSubcont);
        this.modalTitle = 'Ajukan Sisa Tagihan Hasil Rekon ke Accounting';
        this.formSubcontInv = {
            kodeProject: this.selectedRekonProject,
            subcontId: subId,
            noInvoice: 'INV-REKON-' + ((this.subcontInvoices?.length || 0) + 1).toString().padStart(3, '0'),
            termin: 'Pelunasan Hasil Rekon Akhir (100%)',
            nominal: sisa,
            attachmentUrl: '',
            attachmentName: ''
        };
        this.activeModal = 'subcont-inv';
    }
};
