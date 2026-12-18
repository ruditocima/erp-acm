window.ACM_ModulesRekonClient = {
    openClientRekonTab(kodeProject) {
        if (typeof this.canAccessTab === 'function' && !this.canAccessTab('prj-rekon-client')) {
            this.showToast('Akses ditolak: Role Anda tidak memiliki izin membuka menu Rekon Klien.');
            return;
        }
        this.selectedClientRekonProject = kodeProject || '';
        this.clientRekonSearch = '';
        this.switchTab('prj-rekon-client');
    },

    onClientRekonProjectChange() {
        this.clientRekonSearch = '';
    },

    getClientRekonRows() {
        const kode = this.selectedClientRekonProject;
        if (!kode) return [];
        const q = (this.clientRekonSearch || '').trim().toLowerCase();

        return (this.projectBoqLines || [])
            .filter(l => {
                if (!l || l.kodeProject !== kode) return false;
                if (q) {
                    return (l.designator || '').toLowerCase().includes(q)
                        || (l.namaPekerjaan || '').toLowerCase().includes(q)
                        || (l.satuan || '').toLowerCase().includes(q);
                }
                return true;
            })
            .map(l => {
                const volAwal = Number(l.volAwal) || 0;
                const volAkhir = Number(l.volAkhir) || 0;
                const volTambah = volAkhir > volAwal ? (volAkhir - volAwal) : 0;
                const volKurang = volAkhir < volAwal ? (volAwal - volAkhir) : 0;
                const hargaMat = l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0);
                const hargaJasa = Number(l.hargaJasa) || 0;
                const hargaSatuan = hargaMat + hargaJasa;
                const nilaiAwal = volAwal * hargaSatuan;
                const nilaiAkhir = volAkhir * hargaSatuan;
                const nilaiSelisih = nilaiAkhir - nilaiAwal;
                const fieldRef = typeof this.getProjectFieldRealisasiForDesignator === 'function'
                    ? this.getProjectFieldRealisasiForDesignator(kode, l.designator)
                    : 0;
                const isExtraWork = volAwal === 0 && volAkhir > 0;

                return {
                    ...l,
                    volAwal,
                    volAkhir,
                    volTambah,
                    volKurang,
                    hargaMat,
                    hargaJasa,
                    hargaSatuan,
                    nilaiAwal,
                    nilaiAkhir,
                    nilaiSelisih,
                    fieldRef,
                    isExtraWork
                };
            });
    },

    getClientRekonAllRowsUnfiltered() {
        const kode = this.selectedClientRekonProject;
        if (!kode) return [];
        return (this.projectBoqLines || [])
            .filter(l => l && l.kodeProject === kode)
            .map(l => {
                const volAwal = Number(l.volAwal) || 0;
                const volAkhir = Number(l.volAkhir) || 0;
                const volTambah = volAkhir > volAwal ? (volAkhir - volAwal) : 0;
                const volKurang = volAkhir < volAwal ? (volAwal - volAkhir) : 0;
                const hargaMat = l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0);
                const hargaJasa = Number(l.hargaJasa) || 0;
                const hargaSatuan = hargaMat + hargaJasa;
                return {
                    ...l,
                    volAwal,
                    volAkhir,
                    volTambah,
                    volKurang,
                    hargaMat,
                    hargaJasa,
                    hargaSatuan,
                    nilaiAwal: volAwal * hargaSatuan,
                    nilaiAkhir: volAkhir * hargaSatuan,
                    nilaiSelisih: (volAkhir * hargaSatuan) - (volAwal * hargaSatuan),
                    isExtraWork: volAwal === 0 && volAkhir > 0
                };
            });
    },

    getClientRekonInvoices() {
        const prj = this.getProjectByCode(this.selectedClientRekonProject);
        if (!prj || !prj.noPO) return [];
        const targetPo = prj.noPO.trim().toLowerCase();
        return (this.clientInvoices || []).filter(i => (i.noPO || '').trim().toLowerCase() === targetPo);
    },

    getClientRekonAdendumHistory() {
        if (!this.selectedClientRekonProject) return [];
        return (this.adendumLogs || []).filter(l => l.kodeProject === this.selectedClientRekonProject);
    },

    getClientRekonSummary() {
        const rows = this.getClientRekonAllRowsUnfiltered();
        const invs = this.getClientRekonInvoices();
        const kode = this.selectedClientRekonProject;

        let nilaiKontrakAwal = 0;
        let nilaiTambah = 0;
        let nilaiKurang = 0;
        let totalNilaiAkhirKlien = 0;
        let volAwalTotal = 0;
        let volAkhirTotal = 0;
        let jumlahItemSudahRekon = 0;

        for (const r of rows) {
            volAwalTotal += r.volAwal;
            volAkhirTotal += r.volAkhir;
            nilaiKontrakAwal += r.nilaiAwal;
            nilaiTambah += r.volTambah * r.hargaSatuan;
            nilaiKurang += r.volKurang * r.hargaSatuan;
            totalNilaiAkhirKlien += r.nilaiAkhir;
            if (r.volAkhir > 0) jumlahItemSudahRekon++;
        }

        const nilaiTambahKurang = nilaiTambah - nilaiKurang;
        const totalSudahDitagihDpp = invs.reduce((s, i) => s + (Number(i.nilaiDpp) || 0), 0);
        const totalSudahCairNett = invs
            .filter(i => i.statusPembayaran === 'LUNAS')
            .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
        const sisaBelumDitagihDpp = totalNilaiAkhirKlien - totalSudahDitagihDpp;

        const totalRekonSubcontAkhir = kode ? this.getAllSubcontsProjectBoqTotal(kode, 'akhir') : 0;
        const totalSubcontAwal = kode ? this.getAllSubcontsProjectBoqTotal(kode, 'awal') : 0;
        const canSeeWhPrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const totalMaterialAcmCost = (kode && canSeeWhPrice) ? this.getProjectMaterialAcmCost(kode) : 0;
        const estimasiMarginAkhir = totalNilaiAkhirKlien - totalRekonSubcontAkhir - totalMaterialAcmCost;

        return {
            volAwalTotal,
            volAkhirTotal,
            nilaiKontrakAwal,
            nilaiTambah,
            nilaiKurang,
            nilaiTambahKurang,
            totalNilaiAkhirKlien,
            totalSudahDitagihDpp,
            totalSudahCairNett,
            sisaBelumDitagihDpp,
            totalRekonSubcontAkhir,
            totalSubcontAwal,
            totalMaterialAcmCost,
            estimasiMarginAkhir,
            jumlahItemSudahRekon,
            totalItemCount: rows.length
        };
    },

    getAvailableKhsForClientRekon() {
        const prj = this.getProjectByCode(this.selectedClientRekonProject);
        let list = Array.isArray(this.khsItems) ? this.khsItems : [];
        if (prj && prj.clientId) {
            const byCli = list.filter(k => k.clientId === prj.clientId);
            if (prj.khsVersionId) {
                const byVer = byCli.filter(k => !k.khsVersionId || k.khsVersionId === prj.khsVersionId);
                if (byVer.length > 0) list = byVer;
                else if (byCli.length > 0) list = byCli;
            } else if (byCli.length > 0) {
                list = byCli;
            }
        }
        const q = (this.formClientRekonAdjust?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(k =>
            (k.designator || '').toLowerCase().includes(q)
            || (k.namaPekerjaan || '').toLowerCase().includes(q)
            || (k.satuan || '').toLowerCase().includes(q)
        );
    },

    openClientRekonAdjustModal(mode = 'existing', row = null) {
        if (!this.selectedClientRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (mode === 'existing' && row) {
            this.modalTitle = 'Update Volume Rekon Klien • ' + row.designator;
            this.formClientRekonAdjust = {
                mode: 'existing',
                boqLineId: row.id,
                designator: row.designator,
                namaPekerjaan: row.namaPekerjaan,
                satuan: row.satuan || 'Meter',
                isClientMaterial: Boolean(row.isClientMaterial),
                khsItemId: '',
                searchQuery: '',
                dropdownOpen: false,
                volAwalRef: Number(row.volAwal) || 0,
                fieldRealisasiRef: Number(row.fieldRef) || 0,
                volAkhirBaru: Number(row.volAkhir) || 0,
                hargaMaterial: row.isClientMaterial ? 0 : (Number(row.hargaMaterial) || 0),
                hargaJasa: Number(row.hargaJasa) || 0,
                alasan: ''
            };
        } else if (mode === 'new-extra') {
            this.modalTitle = 'Tambah Item Pekerjaan Tambah Baru (Rekon Klien)';
            this.formClientRekonAdjust = {
                mode: 'new-extra',
                boqLineId: '',
                designator: '',
                namaPekerjaan: '',
                satuan: 'Meter',
                isClientMaterial: false,
                khsItemId: '',
                searchQuery: '',
                dropdownOpen: false,
                volAwalRef: 0,
                fieldRealisasiRef: 0,
                volAkhirBaru: 0,
                hargaMaterial: 0,
                hargaJasa: 0,
                alasan: ''
            };
        } else {
            this.modalTitle = 'Pekerjaan Tambah / Kurang (Rekon Klien)';
            this.formClientRekonAdjust = {
                mode: 'existing',
                boqLineId: '',
                designator: '',
                namaPekerjaan: '',
                satuan: 'Meter',
                isClientMaterial: false,
                khsItemId: '',
                searchQuery: '',
                dropdownOpen: false,
                volAwalRef: 0,
                fieldRealisasiRef: 0,
                volAkhirBaru: 0,
                hargaMaterial: 0,
                hargaJasa: 0,
                alasan: ''
            };
        }
        this.activeModal = 'client-rekon-adjust';
        this.scheduleIconRefresh();
    },

    onSelectExistingBoqForClientRekon() {
        const line = (this.projectBoqLines || []).find(
            x => x.id === this.formClientRekonAdjust.boqLineId && x.kodeProject === this.selectedClientRekonProject
        );
        if (!line) return;
        this.formClientRekonAdjust.designator = line.designator;
        this.formClientRekonAdjust.namaPekerjaan = line.namaPekerjaan;
        this.formClientRekonAdjust.satuan = line.satuan || 'Meter';
        this.formClientRekonAdjust.isClientMaterial = Boolean(line.isClientMaterial);
        this.formClientRekonAdjust.volAwalRef = Number(line.volAwal) || 0;
        this.formClientRekonAdjust.fieldRealisasiRef = typeof this.getProjectFieldRealisasiForDesignator === 'function'
            ? this.getProjectFieldRealisasiForDesignator(this.selectedClientRekonProject, line.designator)
            : 0;
        this.formClientRekonAdjust.volAkhirBaru = Number(line.volAkhir) || 0;
        this.formClientRekonAdjust.hargaMaterial = line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0);
        this.formClientRekonAdjust.hargaJasa = Number(line.hargaJasa) || 0;
    },

    selectKhsItemForClientRekon(khs) {
        if (!khs) return;
        this.formClientRekonAdjust.khsItemId = khs.id;
        this.formClientRekonAdjust.designator = khs.designator;
        this.formClientRekonAdjust.namaPekerjaan = khs.namaPekerjaan;
        this.formClientRekonAdjust.satuan = khs.satuan || 'Meter';
        this.formClientRekonAdjust.isClientMaterial = Boolean(khs.isClientMaterial);
        this.formClientRekonAdjust.hargaMaterial = khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0);
        this.formClientRekonAdjust.hargaJasa = Number(khs.hargaJasa) || 0;
        this.formClientRekonAdjust.dropdownOpen = false;
    },

    async saveClientRekonAdjust() {
        if (this.isSubmitting) return;
        if (!this.canPerm('rekon_client', 'U') && !this.canPerm('pekerjaan_tk_client', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah Rekon Klien.');
            return;
        }
        const f = this.formClientRekonAdjust;
        const cleanNum = (v) => {
            const n = Number(String(v ?? '').replace(',', '.'));
            return Number.isFinite(n) ? n : 0;
        };

        this.isSubmitting = true;
        try {
            if (f.mode === 'existing') {
                const line = (this.projectBoqLines || []).find(x => x.id === f.boqLineId);
                if (!line) {
                    this.showToast('Pilih item BoQ Klien terlebih dahulu.');
                    return;
                }
                const prevVolAkhir = Number(line.volAkhir) || 0;
                const prevMat = Number(line.hargaMaterial) || 0;
                const prevJasa = Number(line.hargaJasa) || 0;
                const nextVolAkhir = Math.max(0, cleanNum(f.volAkhirBaru));
                const nextMat = line.isClientMaterial ? 0 : Math.max(0, cleanNum(f.hargaMaterial));
                const nextJasa = Math.max(0, cleanNum(f.hargaJasa));

                line.volAkhir = nextVolAkhir;
                line.hargaMaterial = nextMat;
                line.hargaJasa = nextJasa;

                const alasanClean = (f.alasan || '').trim();
                const logEntry = {
                    id: 'REV-' + Date.now(),
                    kodeProject: line.kodeProject,
                    designator: line.designator,
                    oldVolAwal: Number(line.volAwal) || 0,
                    newVolAwal: Number(line.volAwal) || 0,
                    oldHargaMaterial: prevMat,
                    newHargaMaterial: nextMat,
                    oldHargaJasa: prevJasa,
                    newHargaJasa: nextJasa,
                    alasan: '[REKON KLIEN] Vol Akhir: ' + prevVolAkhir + ' → ' + nextVolAkhir + (alasanClean ? (' • ' + alasanClean) : ''),
                    timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                    user: this.currentUser || 'Project'
                };

                if (supabaseClient) {
                    this.isLocalPushing = true;
                    try {
                        await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(line)], 'id');
                        await this.upsertRows('adendum_logs', [this.mapAdendumToDb(logEntry)], 'id').catch(() => {});
                    } catch (dbErr) {
                        line.volAkhir = prevVolAkhir;
                        line.hargaMaterial = prevMat;
                        line.hargaJasa = prevJasa;
                        throw dbErr;
                    }
                }
                if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
                this.adendumLogs.unshift(logEntry);
                this.showToast('Volume Rekon Klien "' + line.designator + '" diperbarui menjadi ' + nextVolAkhir + '.');
            } else {
                const designator = (f.designator || '').trim();
                const namaPekerjaan = (f.namaPekerjaan || '').trim();
                const volAkhirBaru = cleanNum(f.volAkhirBaru);
                if (!designator || !namaPekerjaan || volAkhirBaru <= 0) {
                    this.showToast('Designator, Uraian Pekerjaan, dan Volume Kerja Tambah (> 0) wajib diisi.');
                    return;
                }
                const isClientMat = Boolean(f.isClientMaterial);
                const hargaMaterial = isClientMat ? 0 : Math.max(0, cleanNum(f.hargaMaterial));
                const hargaJasa = Math.max(0, cleanNum(f.hargaJasa));

                let newLine = {
                    id: 'BOQ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
                    kodeProject: this.selectedClientRekonProject,
                    designator,
                    namaPekerjaan,
                    satuan: (f.satuan || 'Meter').trim(),
                    isClientMaterial: isClientMat,
                    hargaMaterial,
                    hargaJasa,
                    volAwal: 0,
                    volAkhir: volAkhirBaru
                };

                const alasanClean = (f.alasan || '').trim();
                const logEntry = {
                    id: 'REV-' + Date.now(),
                    kodeProject: this.selectedClientRekonProject,
                    designator,
                    oldVolAwal: 0,
                    newVolAwal: 0,
                    oldHargaMaterial: 0,
                    newHargaMaterial: hargaMaterial,
                    oldHargaJasa: 0,
                    newHargaJasa: hargaJasa,
                    alasan: '[REKON KLIEN - KERJA TAMBAH BARU] Vol Akhir: ' + volAkhirBaru + (alasanClean ? (' • ' + alasanClean) : ''),
                    timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                    user: this.currentUser || 'Project'
                };

                if (supabaseClient) {
                    this.isLocalPushing = true;
                    let saved;
                    try {
                        saved = await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(newLine)], 'id');
                    } catch (firstErr) {
                        const msg = String(firstErr?.message || firstErr || '').toLowerCase();
                        if (msg.includes('uuid') || msg.includes('22p02')) {
                            newLine.id = this.generateUuidFallback();
                            saved = await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(newLine)], 'id');
                        } else {
                            throw firstErr;
                        }
                    }
                    if (Array.isArray(saved) && saved[0]) {
                        newLine = this.mapProjectBoqFromDb(saved[0]);
                    }
                    await this.upsertRows('adendum_logs', [this.mapAdendumToDb(logEntry)], 'id').catch(() => {});
                }

                if (!Array.isArray(this.projectBoqLines)) this.projectBoqLines = [];
                this.projectBoqLines.push(newLine);
                if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
                this.adendumLogs.unshift(logEntry);
                this.showToast('Item Pekerjaan Tambah Baru Klien "' + designator + '" berhasil disimpan.');
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan Rekon Klien: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeClientRekonExtraLine(line) {
        if (!line || (Number(line.volAwal) || 0) > 0) {
            this.showToast('Hanya item Pekerjaan Tambah Baru (Vol Awal = 0) yang dapat dihapus dari Rekon Klien.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('project_boq_lines', 'id', line.id);
            }
            this.projectBoqLines = (this.projectBoqLines || []).filter(x => x.id !== line.id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Item kerja tambah "' + line.designator + '" dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus item: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async syncAllClientRekonLines(sourceMode = 'vol_awal') {
        if (!this.selectedClientRekonProject || this.isSubmitting) return;
        const lines = (this.projectBoqLines || []).filter(l => l && l.kodeProject === this.selectedClientRekonProject);
        if (!lines.length) {
            this.showToast('Belum ada item pada BoQ Klien project ini.');
            return;
        }

        const prevSnap = lines.map(l => ({ line: l, volAkhir: l.volAkhir }));
        const updated = [];

        lines.forEach(l => {
            const targetVol = sourceMode === 'field'
                ? (typeof this.getProjectFieldRealisasiForDesignator === 'function'
                    ? this.getProjectFieldRealisasiForDesignator(this.selectedClientRekonProject, l.designator)
                    : Number(l.volAwal) || 0)
                : (Number(l.volAwal) || 0);
            if ((Number(l.volAkhir) || 0) !== targetVol) {
                l.volAkhir = targetVol;
                updated.push(l);
            }
        });

        if (updated.length === 0) {
            this.showToast('Seluruh volume Rekon Klien sudah sesuai dengan acuan.');
            return;
        }

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('project_boq_lines', updated.map(l => this.mapProjectBoqToDb(l)), 'id');
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast(updated.length + ' item Rekon Klien disinkronkan dari ' + (sourceMode === 'field' ? 'Realisasi Lapangan' : 'Volume Awal PO') + '.');
        } catch (err) {
            prevSnap.forEach(s => { s.line.volAkhir = s.volAkhir; });
            this.showToast('Gagal sinkronisasi ke Supabase: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openClientRekonPdfModal() {
        if (!this.selectedClientRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedClientRekonProject);
        if (!prj) return;

        const today = new Date().toISOString().split('T')[0];
        const yymm = today.replace(/-/g, '').slice(2, 6);
        const rows = this.getClientRekonAllRowsUnfiltered();
        const sum = this.getClientRekonSummary();

        this.clientRekonPdfDraft = {
            noBaRekonKlien: 'BAK-' + yymm + '-' + prj.kodeProject,
            kodeProject: prj.kodeProject,
            projectName: prj.projectName,
            noPO: prj.noPO || '-',
            clientName: this.getClientName(prj.clientId),
            region: prj.region || '-',
            tanggal: today,
            picKlien: 'Waspang / PM ' + this.getClientName(prj.clientId),
            picAcm: this.currentUser || 'Project Manager ACM',
            notes: 'Berita Acara Rekonsiliasi Pekerjaan Tambah / Kurang & Penetapan Nilai Akhir Project terhadap Pemberi Kerja.',
            rows,
            summary: sum
        };

        this.modalTitle = 'Berita Acara Rekon Klien • ' + this.clientRekonPdfDraft.noBaRekonKlien;
        this.activeModal = 'client-rekon-preview';
        this.scheduleIconRefresh();
    },

    async executePrintClientRekon() {
        if (typeof this.downloadClientRekonPdf === 'function') {
            await this.downloadClientRekonPdf(this.clientRekonPdfDraft);
            return;
        }
        if (typeof this._runSafePrint === 'function') {
            this._runSafePrint('client-rekon', this.clientRekonPdfDraft?.noBaRekonKlien || 'BA_Rekon_Klien');
        }
    },

    openClientInvoiceFromRekon() {
        const prj = this.getProjectByCode(this.selectedClientRekonProject);
        if (!prj) return;
        const sum = this.getClientRekonSummary();
        const sisaDpp = Math.max(0, Math.round(sum.sisaBelumDitagihDpp));

        this.modalTitle = 'Input Invoice Klien dari Hasil Rekon (' + prj.kodeProject + ')';
        this.formClientInv = {
            area: prj.region || '',
            noPO: prj.noPO || '',
            lokasiPekerjaan: prj.projectName || '',
            termInv: 'Term Final Rekon',
            noInvoice: '',
            tglInvoice: new Date().toISOString().split('T')[0],
            noFakturPajak: '',
            nilaiDpp: sisaDpp,
            statusPembayaran: 'OUTSTANDING',
            tglCb: ''
        };
        this.activeModal = 'client-inv';
        this.scheduleIconRefresh();
    }
};