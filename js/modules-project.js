window.ACM_ModulesProject = {
    // --- MODAL & FILTER RINCIAN PEMBAYARAN SUBCONT UNTUK DIVISI PROJECT ---
    openProjectSubcontPaymentsModal(prj) {
        this.selectedProjectPayModal = prj;
        this.selectedProjectPaySubcontFilter = 'ALL';
        this.modalTitle = 'Rincian Pembayaran Subcont (Dicairkan Accounting) • ' + prj.kodeProject;
        this.activeModal = 'project-subcont-payments';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    getProjectPayModalInvoices() {
        const kodeProject = this.selectedProjectPayModal?.kodeProject;
        if (!kodeProject || !Array.isArray(this.subcontInvoices)) return [];
        return this.subcontInvoices.filter(inv => {
            if (inv.kodeProject !== kodeProject) return false;
            if (this.selectedProjectPaySubcontFilter !== 'ALL' && inv.subcontId !== this.selectedProjectPaySubcontFilter) return false;
            return true;
        });
    },

    getProjectPayModalSummary() {
        const kodeProject = this.selectedProjectPayModal?.kodeProject;
        if (!kodeProject) {
            return {
                totalBoqSubcont: 0,
                totalCairAccounting: 0,
                totalPendingAccounting: 0,
                sisaBelumCair: 0,
                jumlahTerminCair: 0
            };
        }
        const subFilter = this.selectedProjectPaySubcontFilter;
        const totalBoqSubcont = subFilter === 'ALL'
            ? this.getAllSubcontsProjectBoqTotal(kodeProject, 'awal')
            : this.getSubcontProjectBoqTotal(kodeProject, subFilter, 'awal');

        const invs = this.getProjectPayModalInvoices();
        const paidInvs = invs.filter(i => i.status === 'Paid');
        const pendingInvs = invs.filter(i => i.status !== 'Paid');

        const totalCairAccounting = paidInvs.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const totalPendingAccounting = pendingInvs.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaBelumCair = Math.max(0, totalBoqSubcont - totalCairAccounting);

        return {
            totalBoqSubcont,
            totalCairAccounting,
            totalPendingAccounting,
            sisaBelumCair,
            jumlahTerminCair: paidInvs.length
        };
    },

    getFilteredSubcontInvoicesList() {
        if (!Array.isArray(this.subcontInvoices)) return [];
        return this.subcontInvoices.filter(inv => {
            if (this.subcontInvProjectFilter !== 'ALL' && inv.kodeProject !== this.subcontInvProjectFilter) return false;
            if (this.subcontInvStatusFilter === 'Paid' && inv.status !== 'Paid') return false;
            if (this.subcontInvStatusFilter === 'UNPAID' && inv.status === 'Paid') return false;
            return true;
        });
    },

    // --- ACTIONS: SPK SUBCONT PREVIEW & PDF EXPORT ---
    triggerSpkExportFromHeader() {
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const subIds = prj?.subcontIds || [];
        if (subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont.');
            return;
        }
        const targetSubId = (this.selectedBoqSubcontFilter !== 'ALL' && subIds.includes(this.selectedBoqSubcontFilter))
            ? this.selectedBoqSubcontFilter
            : subIds[0];
        this.openSpkPreviewModal(this.selectedBoqProject, targetSubId);
    },

    openSpkPreviewModal(kodeProject, subcontId) {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const items = this.getSubcontBoqLines(kodeProject, subcontId) || [];
        const totalNilai = items.reduce((s, it) => s + ((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0)), 0);

        const tglObj = new Date();
        const yy = String(tglObj.getFullYear()).slice(-2);
        const mm = String(tglObj.getMonth() + 1).padStart(2, '0');
        const yymm = yy + mm;

        if (!window._acmSpkCounters) window._acmSpkCounters = {};
        const counterKey = `${yymm}-${subcontId}`;
        if (!window._acmSpkCounters[counterKey]) {
            window._acmSpkCounters[counterKey] = 1;
        }
        const noUrut = String(window._acmSpkCounters[counterKey]).padStart(2, '0');
        const autoNoSpk = `SPK${yymm}${noUrut}-${subcontId}`;

        this.spkDraft = {
            kodeProject: prj.kodeProject,
            projectName: prj.projectName,
            noPO: prj.noPO || '-',
            region: prj.region,
            subcontId: subcontId,
            subcontName: sub ? sub.name : subcontId,
            subcontArea: sub ? sub.area : prj.region,
            noSpk: autoNoSpk,
            tanggal: tglObj.toISOString().split('T')[0],
            durasiKerja: '30 Hari Kalender',
            items: items,
            totalNilai: totalNilai
        };

        this.modalTitle = 'Pratinjau & Export PDF Surat Perintah Kerja (SPK) Subcont';
        this.activeModal = 'spk-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    refreshSpkDraftData() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId);
    },

    executePrintSpk() {
        if (this.spkDraft && this.spkDraft.noSpk) {
            document.title = this.spkDraft.noSpk.replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = 'spk';
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(() => {
                    this.printMode = '';
                    document.title = 'ERP ACM - PT Acero Cetha Metalindo';
                }, 500);
            }, 150);
        });
    },

    // --- ACTIONS: BERITA ACARA REKON SUBCONT PREVIEW & PDF EXPORT ---
    openRekonPdfPreviewModal() {
        const prj = this.getProjectByCode(this.selectedRekonProject);
        if (!prj) return;
        const subIds = prj.subcontIds || [];
        if (subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont untuk direkon.');
            return;
        }
        const targetSubId = (this.selectedRekonSubcont !== 'ALL' && subIds.includes(this.selectedRekonSubcont))
            ? this.selectedRekonSubcont
            : subIds[0];
        this.buildRekonPdfDraft(this.selectedRekonProject, targetSubId);
        this.modalTitle = 'Pratinjau & Export PDF Berita Acara Rekonsiliasi (BA Rekon)';
        this.activeModal = 'rekon-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    refreshRekonPdfDraft() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId);
    },

    buildRekonPdfDraft(kodeProject, subcontId) {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const sub = (this.subconts || []).find(s => s.id === subcontId);

        const tglObj = new Date();
        const yy = String(tglObj.getFullYear()).slice(-2);
        const mm = String(tglObj.getMonth() + 1).padStart(2, '0');
        const yymm = yy + mm;
        const defaultSpkNo = `SPK${yymm}01-${subcontId}`;

        const jasaRows = (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject && s.subcontId === subcontId)
            .map(s => {
                const volAwal = Number(s.volAwal) || 0;
                const volRekon = Number(s.volAkhir) || 0;
                const hargaSubcont = Number(s.hargaSubcont) || 0;
                const volTambah = volRekon > volAwal ? (volRekon - volAwal) : 0;
                const volKurang = volRekon < volAwal ? (volAwal - volRekon) : 0;
                const nilaiAwal = volAwal * hargaSubcont;
                const nilaiRekon = volRekon * hargaSubcont;
                return { ...s, volAwal, volRekon, volTambah, volKurang, hargaSubcont, nilaiAwal, nilaiRekon, nilaiSelisih: nilaiRekon - nilaiAwal };
            });

        const materialRows = (this.rekonMaterials || []).filter(m => m.kodeProject === kodeProject && m.subcontId === subcontId);
        const invRows = (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.subcontId === subcontId);

        const nilaiKontrakAwal = jasaRows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = jasaRows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = jasaRows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const totalJasaRekon = jasaRows.reduce((s, r) => s + r.nilaiRekon, 0);
        const potonganMaterial = materialRows.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDitagih = invRows.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;

        const matchedSpkNo = (this.spkDraft && this.spkDraft.subcontId === subcontId && this.spkDraft.noSpk) ? this.spkDraft.noSpk : defaultSpkNo;
        const autoNoBaRekon = `REKON-${matchedSpkNo}`;

        this.rekonPdfDraft = {
            kodeProject: prj.kodeProject,
            projectName: prj.projectName,
            noPO: prj.noPO || '-',
            region: prj.region,
            subcontId: subcontId,
            subcontName: sub ? sub.name : subcontId,
            subcontArea: sub ? sub.area : prj.region,
            noBaRekon: autoNoBaRekon,
            noSpk: matchedSpkNo,
            tanggal: tglObj.toISOString().split('T')[0],
            waspangName: (this.rekonPdfDraft && this.rekonPdfDraft.waspangName) || 'Rudi (Waspang Area)',
            jasaRows: jasaRows,
            materialRows: materialRows,
            summary: { nilaiKontrakAwal, nilaiTambah, nilaiKurang, nilaiTambahKurang: nilaiTambah - nilaiKurang, totalJasaRekon, potonganMaterial, totalSudahDitagih, sisaTagihanSubcont }
        };
    },

    executePrintRekon() {
        if (this.rekonPdfDraft && this.rekonPdfDraft.noBaRekon) {
            document.title = this.rekonPdfDraft.noBaRekon.replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = 'rekon';
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(() => {
                    this.printMode = '';
                    document.title = 'ERP ACM - PT Acero Cetha Metalindo';
                }, 500);
            }, 150);
        });
    },

    // --- ACTIONS: EDIT PROJECT & NO PO ---
    openEditProjectModal(prj) {
        this.modalTitle = 'Edit Kode Project & No PO (' + prj.kodeProject + ')';
        this.formEditProject = {
            oldKodeProject: prj.kodeProject,
            oldNoPO: prj.noPO || '',
            masa: prj.masa || '',
            kodeProject: prj.kodeProject,
            noPO: prj.noPO || '',
            region: prj.region || '',
            projectName: prj.projectName || ''
        };
        this.activeModal = 'edit-project';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    saveEditProject() {
        const oldCode = this.formEditProject.oldKodeProject;
        const newCode = (this.formEditProject.kodeProject || '').trim();
        const oldPO = this.formEditProject.oldNoPO;
        const newPO = (this.formEditProject.noPO || '').trim();
        const newMasa = this.formEditProject.masa || '';
        const newRegion = (this.formEditProject.region || '').trim();
        const newName = (this.formEditProject.projectName || '').trim();

        if (!newCode) {
            this.showToast('Kode Project tidak boleh kosong.');
            return;
        }
        if (newCode !== oldCode && (this.masterProject || []).some(p => p.kodeProject === newCode)) {
            this.showToast('Kode Project "' + newCode + '" sudah digunakan project lain!');
            return;
        }

        const prj = this.getProjectByCode(oldCode);
        if (!prj) return;
        prj.masa = newMasa;
        prj.kodeProject = newCode;
        prj.noPO = newPO;
        prj.region = newRegion;
        prj.projectName = newName;

        if (newCode !== oldCode) {
            (this.projectBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.subcontBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.adendumLogs || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.rekonMaterials || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.waspangLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.subcontInvoices || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.projectDocStatus || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });

            if (this.selectedBoqProject === oldCode) this.selectedBoqProject = newCode;
            if (this.selectedRekonProject === oldCode) this.selectedRekonProject = newCode;
            if (this.waspangForm && this.waspangForm.kodeProject === oldCode) this.waspangForm.kodeProject = newCode;
        }

        if (oldPO && newPO !== oldPO) {
            (this.clientInvoices || []).forEach(inv => {
                if (inv.noPO === oldPO) {
                    inv.noPO = newPO;
                    inv.lokasiPekerjaan = newName;
                    inv.area = newRegion;
                }
            });
        }

        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Data Project & No PO berhasil diperbarui!');
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    // --- ACTIONS: FILE ATTACHMENT UPLOAD & PREVIEW ---
    handleFileUpload(event, target) {
        const file = event.target?.files?.[0];
        if (!file) return;

        const applyUrl = (url, name) => {
            if (target === 'waspang') {
                this.waspangForm.attachmentUrl = url;
                this.waspangForm.attachmentName = name;
            } else if (target === 'subcont-inv') {
                this.formSubcontInv.attachmentUrl = url;
                this.formSubcontInv.attachmentName = name;
            }
            this.showToast('Lampiran "' + name + '" siap disimpan.');
        };

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxW = 900;
                    const scale = img.width > maxW ? maxW / img.width : 1;
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    applyUrl(canvas.toDataURL('image/jpeg', 0.65), file.name);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            if (file.size > 1.5 * 1024 * 1024) {
                this.showToast('Ukuran PDF/dokumen maksimal 1.5 MB agar tersimpan di Cloud Sync.');
                event.target.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => applyUrl(e.target.result, file.name);
            reader.readAsDataURL(file);
        }
    },

    openAttachmentPreview(title, url, name) {
        this.modalTitle = title;
        this.previewAttachment = { url: url, name: name || 'Lampiran Dokumen' };
        this.activeModal = 'attachment-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    isImageUrl(url) {
        if (!url) return false;
        return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co');
    },

    // --- ACTIONS: PROJECT & MASTER KHS ---
    openClientModal() {
        this.modalTitle = 'Tambah Klien Baru';
        this.formClient = { name: '', code: '' };
        this.activeModal = 'client';
    },

    saveClient() {
        const name = (this.formClient?.name || '').trim();
        const code = (this.formClient?.code || '').trim().toUpperCase();
        if (!name || !code) {
            this.showToast('Nama dan Kode Klien wajib diisi.');
            return;
        }
        const newId = 'CLI-' + code;
        if (!Array.isArray(this.clients)) this.clients = [];
        this.clients.push({ id: newId, name, code });
        this.selectedKhsClient = newId;
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Klien baru berhasil ditambahkan.');
    },

    openKhsVersionModal() {
        this.modalTitle = 'Buat Versi KHS Baru (Kontrak Tahunan / Adendum)';
        this.formKhsVersion = { clientId: this.selectedKhsClient, versionName: '', isDefault: true };
        this.activeModal = 'khs-version';
    },

    saveKhsVersion() {
        const versionName = (this.formKhsVersion?.versionName || '').trim();
        if (!versionName) {
            this.showToast('Nama Versi KHS wajib diisi.');
            return;
        }
        const newId = 'KHSV-' + Date.now();
        if (!Array.isArray(this.khsVersions)) this.khsVersions = [];
        if (this.formKhsVersion.isDefault) {
            this.khsVersions.forEach(v => {
                if (v.clientId === this.formKhsVersion.clientId) v.isDefault = false;
            });
        }
        this.khsVersions.push({
            id: newId,
            clientId: this.formKhsVersion.clientId,
            versionName,
            isDefault: Boolean(this.formKhsVersion.isDefault)
        });
        this.selectedKhsClient = this.formKhsVersion.clientId;
        this.selectedKhsVersionId = newId;
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Versi KHS baru "' + versionName + '" berhasil dibuat.');
    },

    openKhsItemModal() {
        this.modalTitle = 'Tambah Item Master KHS (' + this.getClientName(this.selectedKhsClient) + ')';
        this.formKhs = {
            khsVersionId: this.selectedKhsVersionId,
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            isClientMaterial: false,
            hargaMaterial: 0,
            hargaJasa: 0
        };
        this.activeModal = 'khs';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveKhsItem() {
        if (this._isSavingKhs) return;
        this._isSavingKhs = true;

        try {
            const clientId = this.selectedKhsClient || null;
            const khsVersionId = (this.formKhs && this.formKhs.khsVersionId) || this.selectedKhsVersionId || null;
            const designator = ((this.formKhs && this.formKhs.designator) || '').trim();
            const namaPekerjaan = ((this.formKhs && this.formKhs.namaPekerjaan) || '').trim();
            const satuan = ((this.formKhs && this.formKhs.satuan) || 'Meter').trim();
            const isClientMaterial = Boolean(this.formKhs && this.formKhs.isClientMaterial);

            const cleanNum = (val) => {
                if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
                const cleaned = String(val ?? '').replace(/[^\d.-]/g, '');
                const num = Number(cleaned);
                return Number.isFinite(num) ? num : 0;
            };

            const hargaMaterial = isClientMaterial ? 0 : cleanNum(this.formKhs && this.formKhs.hargaMaterial);
            const hargaJasa = cleanNum(this.formKhs && this.formKhs.hargaJasa);

            if (!designator || !namaPekerjaan) {
                if (typeof this.showToast === 'function') {
                    this.showToast('Designator dan Nama Pekerjaan wajib diisi.');
                }
                return;
            }

            const newItem = {
                id: 'KHS-' + Date.now(),
                clientId: clientId || '',
                khsVersionId: khsVersionId || '',
                designator,
                namaPekerjaan,
                satuan,
                isClientMaterial,
                hargaMaterial,
                hargaJasa
            };

            

            if (sb && typeof sb.from === 'function') {
                const dbRow = {
                    id: newItem.id,
                    client_id: clientId,
                    khs_version_id: khsVersionId,
                    designator: newItem.designator,
                    nama_pekerjaan: newItem.namaPekerjaan,
                    satuan: newItem.satuan,
                    is_client_material: newItem.isClientMaterial,
                    harga_material: newItem.hargaMaterial,
                    harga_jasa: newItem.hargaJasa
                };

                const { data, error } = await sb
                    .from('khs_items')
                    .upsert(dbRow, { onConflict: 'id' })
                    .select();

                if (error) {
                    console.error('Supabase upsert khs_items error:', error);
                    if (typeof this.showToast === 'function') {
                        this.showToast('Gagal simpan ke Supabase: ' + error.message);
                    }
                    return;
                }

                if (!data || data.length === 0) {
                    console.warn('Upsert status 200 tetapi data kosong (kemungkinan diblokir RLS / policy).', dbRow);
                    if (typeof this.showToast === 'function') {
                        this.showToast('Respons 200 tapi data tidak tersimpan di DB. Cek RLS policy tabel khs_items.');
                    }
                    return;
                }
            }

            if (!Array.isArray(this.khsItems)) {
                this.khsItems = [];
            }
            this.khsItems.push(newItem);

            if (typeof this.saveLocalState === 'function') {
                this.saveLocalState();
            }

            if (this.formKhs && typeof this.formKhs === 'object') {
                this.formKhs.designator = '';
                this.formKhs.namaPekerjaan = '';
                this.formKhs.hargaMaterial = 0;
                this.formKhs.hargaJasa = 0;
                this.formKhs.isClientMaterial = false;
            }

            const versionName = typeof this.getKhsVersionNameById === 'function'
                ? this.getKhsVersionNameById(newItem.khsVersionId)
                : (newItem.khsVersionId || '-');

            this.activeModal = '';
            if (typeof this.showToast === 'function') {
                this.showToast('Item KHS baru disimpan pada versi ' + versionName);
            }

            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            console.error('saveKhsItem unexpected error:', err);
            if (typeof this.showToast === 'function') {
                this.showToast('Terjadi kesalahan saat menyimpan item KHS: ' + (err.message || err));
            }
        } finally {
            this._isSavingKhs = false;
        }
    },

    openSubcontModal() {
        this.modalTitle = 'Tambah Tim Subcont Baru';
        this.formSubcont = { name: '', area: '' };
        this.activeModal = 'subcont';
    },

    saveSubcont() {
        const name = (this.formSubcont?.name || '').trim();
        const area = (this.formSubcont?.area || '').trim();
        if (!name) {
            this.showToast('Nama Tim Subcont wajib diisi.');
            return;
        }
        if (!Array.isArray(this.subconts)) this.subconts = [];
        const newId = 'SUB-' + (this.subconts.length + 1).toString().padStart(2, '0');
        this.subconts.push({ id: newId, name, area });
        this.selectedSubcontId = newId;
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Tim Subcont baru ditambahkan.');
    },

    openSubcontRateModal() {
        this.modalTitle = 'Set Harga Item Subcont (' + this.getSubcontName(this.selectedSubcontId) + ')';
        this.formSubcontRate = { khsItemId: '', hargaSubcont: 0 };
        this.activeModal = 'subcont-rate';
    },

    saveSubcontRate() {
        const khs = (this.khsItems || []).find(x => x.id === this.formSubcontRate.khsItemId);
        if (!khs) return;
        if (!Array.isArray(this.subcontRates)) this.subcontRates = [];
        this.subcontRates.push({
            id: 'SR-' + Date.now(),
            subcontId: this.selectedSubcontId,
            khsItemId: khs.id,
            designator: khs.designator,
            namaPekerjaan: khs.namaPekerjaan,
            satuan: khs.satuan,
            hargaSubcont: Number(this.formSubcontRate.hargaSubcont) || 0
        });
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Harga satuan Subcont tersimpan.');
    },

    onFormProjectClientChange() {
        const list = (this.khsVersions || []).filter(v => v.clientId === this.formProject.clientId);
        const def = list.find(v => v.isDefault) || list[0];
        this.formProject.khsVersionId = def ? def.id : '';
    },

    openNewProjectModal() {
        this.modalTitle = 'Input Project Baru (Multi-Subcont & Versi KHS)';
        const defClient = this.clients?.[0]?.id || 'CLI-YOFC';
        const defVers = (this.khsVersions || []).find(v => v.clientId === defClient && v.isDefault)?.id || '';
        this.formProject = {
            masa: '',
            kodeProject: '',
            noPO: '',
            clientId: defClient,
            khsVersionId: defVers,
            region: 'Palembang',
            projectName: '',
            subcontIds: []
        };
        this.activeModal = 'project';
    },

    async saveNewProject() {
    if (this._isSavingProject) return;
    this._isSavingProject = true;

    const withTimeout = (promise, ms = 12000) =>
        Promise.race([
            promise,
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Koneksi ke Supabase timeout (lebih dari 12 detik).')), ms)
            )
        ]);

    try {
        const kode = (((this.formProject && this.formProject.kodeProject) || '') + '').trim();
        if (!kode) {
            if (typeof this.showToast === 'function') {
                this.showToast('Kode Project wajib diisi.');
            }
            return;
        }

        if ((this.masterProject || []).some(p => p && p.kodeProject === kode)) {
            if (typeof this.showToast === 'function') {
                this.showToast('Kode Project "' + kode + '" sudah terdaftar.');
            }
            return;
        }

        const srcForm = this.formProject || {};
        const payload = {
            ...srcForm,
            masa: srcForm.masa || '',
            kodeProject: kode,
            noPO: (srcForm.noPO || '').trim(),
            region: (srcForm.region || '').trim(),
            projectName: (srcForm.projectName || '').trim(),
            subcontIds: Array.isArray(srcForm.subcontIds) ? [...srcForm.subcontIds] : []
        };

        const sb =
            (window.supabaseClient && typeof window.supabaseClient.from === 'function' && window.supabaseClient) ||
            (this.supabaseClient && typeof this.supabaseClient.from === 'function' && this.supabaseClient) ||
            (typeof supabaseClient !== 'undefined' && supabaseClient && typeof supabaseClient.from === 'function' && supabaseClient) ||
            null;

        if (!sb || typeof sb.from !== 'function') {
            console.error('Supabase client tidak ditemukan:', sb);
            if (typeof this.showToast === 'function') {
                this.showToast('Koneksi Supabase belum siap.');
            }
            return;
        }

        const dbRow = typeof this.mapProjectToDb === 'function'
            ? this.mapProjectToDb(payload)
            : {
                masa: payload.masa || null,
                kode_project: payload.kodeProject,
                no_po: payload.noPO || '',
                client_id: payload.clientId || null,
                khs_version_id: payload.khsVersionId || null,
                region: payload.region || '',
                project_name: payload.projectName,
                subcont_ids: payload.subcontIds
            };

        console.log('Mengirim upsert master_projects:', dbRow);

        const { data, error } = await withTimeout(
            sb
                .from('master_projects')
                .upsert(dbRow, { onConflict: 'kode_project' })
                .select()
        );

        console.log('Hasil upsert master_projects:', { data, error });

        if (error) {
            console.error('Supabase upsert error:', error);
            if (typeof this.showToast === 'function') {
                this.showToast('Gagal simpan ke Supabase: ' + error.message);
            }
            return;
        }

        if (!data || data.length === 0) {
            if (typeof this.showToast === 'function') {
                this.showToast('Tidak ada baris tersimpan (cek RLS policy tabel master_projects).');
            }
            return;
        }

        if (!Array.isArray(this.masterProject)) this.masterProject = [];
        const existingIdx = this.masterProject.findIndex(p => p.kodeProject === kode);
        if (existingIdx >= 0) {
            this.masterProject[existingIdx] = payload;
        } else {
            this.masterProject.unshift(payload);
        }

        this.selectedBoqProject = kode;

        const subNames = payload.subcontIds
            .map(id => (typeof this.getSubcontName === 'function' ? this.getSubcontName(id) : id))
            .join(', ') || 'Belum ditentukan';

        if (!Array.isArray(this.notifications)) this.notifications = [];
        this.notifications.unshift({
            id: 'NTF-' + Date.now(),
            type: 'NEW_PROJECT',
            title: 'Project Baru Diinput: ' + (payload.projectName || kode),
            nominal: 0,
            detail: 'Kode: ' + kode + ' • PO: ' + (payload.noPO || '-') + ' • Tim Subcont: ' + subNames,
            timestamp: 'Baru saja',
            isRead: false
        });

        this.activeModal = '';

        try {
            if (typeof this.saveLocalState === 'function') {
                this.saveLocalState();
            }
        } catch (e) {
            console.warn('saveLocalState warning:', e);
        }

        if (typeof this.showToast === 'function') {
            this.showToast('Project tersimpan ke Supabase & notifikasi dikirim ke Accounting!');
        }
    } catch (err) {
        console.error('saveNewProject error:', err);
        if (typeof this.showToast === 'function') {
            this.showToast('Gagal menyimpan: ' + (err.message || err));
        }
    } finally {
        this._isSavingProject = false;
    }
},
    openManageProjectSubconts(prj) {
        this.modalTitle = 'Kelola Tim Subcont pada Project';
        this.manageSubcontProject = {
            kodeProject: prj.kodeProject,
            projectName: prj.projectName,
            subcontIds: [...(prj.subcontIds || [])]
        };
        this.activeModal = 'manage-prj-subconts';
    },

    saveManageProjectSubconts() {
        const prj = this.getProjectByCode(this.manageSubcontProject.kodeProject);
        if (prj) {
            prj.subcontIds = [...(this.manageSubcontProject.subcontIds || [])];
        }
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Daftar Tim Subcont pada project berhasil diperbarui.');
    },

    openAddBoqFromKhsModal() {
        this.modalTitle = 'Tambah Item BoQ Klien dari Master KHS';
        this.formBoqKhs = { khsItemId: '', volAwal: 0 };
        this.activeModal = 'boq-khs';
    },

    saveBoqFromKhs() {
        const khs = (this.khsItems || []).find(x => x.id === this.formBoqKhs.khsItemId);
        if (!khs) return;
        const vol = Number(this.formBoqKhs.volAwal) || 0;
        if (!Array.isArray(this.projectBoqLines)) this.projectBoqLines = [];
        this.projectBoqLines.push({
            id: 'BOQ-' + Date.now(),
            kodeProject: this.selectedBoqProject,
            designator: khs.designator,
            namaPekerjaan: khs.namaPekerjaan,
            satuan: khs.satuan,
            isClientMaterial: khs.isClientMaterial,
            hargaMaterial: khs.isClientMaterial ? 0 : khs.hargaMaterial,
            hargaJasa: khs.hargaJasa,
            volAwal: vol,
            volAkhir: 0
        });
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Item BoQ Klien ditambahkan.');
    },

    openBoqAdendumModal(line) {
        this.modalTitle = 'Revisi / Adendum Item Kontrak BoQ';
        this.formAdendum = {
            id: line.id,
            designator: line.designator,
            namaPekerjaan: line.namaPekerjaan,
            isClientMaterial: line.isClientMaterial,
            volAwal: Number(line.volAwal) || 0,
            hargaMaterial: line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0),
            hargaJasa: Number(line.hargaJasa) || 0,
            alasan: ''
        };
        this.activeModal = 'boq-adendum';
    },

    saveBoqAdendum() {
        const line = (this.projectBoqLines || []).find(l => l.id === this.formAdendum.id);
        if (!line) return;

        const oldVol = Number(line.volAwal) || 0;
        const oldMat = Number(line.hargaMaterial) || 0;
        const oldJasa = Number(line.hargaJasa) || 0;

        line.volAwal = Number(this.formAdendum.volAwal) || 0;
        line.hargaMaterial = line.isClientMaterial ? 0 : (Number(this.formAdendum.hargaMaterial) || 0);
        line.hargaJasa = Number(this.formAdendum.hargaJasa) || 0;

        if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
        this.adendumLogs.unshift({
            id: 'REV-' + Date.now(),
            kodeProject: line.kodeProject,
            designator: line.designator,
            oldVolAwal: oldVol,
            newVolAwal: line.volAwal,
            oldHargaMaterial: oldMat,
            newHargaMaterial: line.hargaMaterial,
            oldHargaJasa: oldJasa,
            newHargaJasa: line.hargaJasa,
            alasan: this.formAdendum.alasan,
            timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
            user: this.currentUser || 'Project User'
        });

        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Revisi / Adendum BoQ berhasil disimpan & tercatat di Log Audit.');
    },

    openAddSubcontBoqModal() {
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const defaultSub = (prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '';
        this.modalTitle = 'Alokasi Item & Volume SPK ke Subcont';
        this.formSubcontBoq = { subcontId: defaultSub, boqLineId: '', volAwal: 0, hargaSubcont: 0 };
        this.activeModal = 'boq-subcont';
    },

    onSelectBoqLineForSubcont() {
        const line = (this.projectBoqLines || []).find(x => x.id === this.formSubcontBoq.boqLineId);
        if (!line) return;
        const sisa = Math.max(0, line.volAwal - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, line.designator));
        this.formSubcontBoq.volAwal = sisa;
        const rate = (this.subcontRates || []).find(r => r.subcontId === this.formSubcontBoq.subcontId && r.designator === line.designator);
        this.formSubcontBoq.hargaSubcont = rate ? rate.hargaSubcont : Math.round(line.hargaJasa * 0.5);
    },

    saveSubcontBoqAllocation() {
        const line = (this.projectBoqLines || []).find(x => x.id === this.formSubcontBoq.boqLineId);
        if (!line || !this.formSubcontBoq.subcontId) return;

        const vol = Number(this.formSubcontBoq.volAwal) || 0;
        if (vol <= 0) {
            this.showToast('Volume alokasi subcont harus lebih besar dari 0.');
            return;
        }

        const prj = this.getProjectByCode(this.selectedBoqProject);
        if (prj) {
            if (!Array.isArray(prj.subcontIds)) prj.subcontIds = [];
            if (!prj.subcontIds.includes(this.formSubcontBoq.subcontId)) {
                prj.subcontIds.push(this.formSubcontBoq.subcontId);
            }
        }

        if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
        this.subcontBoqLines.push({
            id: 'SBOQ-' + Date.now(),
            kodeProject: this.selectedBoqProject,
            subcontId: this.formSubcontBoq.subcontId,
            designator: line.designator,
            namaPekerjaan: line.namaPekerjaan,
            satuan: line.satuan || 'Unit',
            hargaSubcont: Number(this.formSubcontBoq.hargaSubcont) || 0,
            volAwal: vol,
            volAkhir: 0
        });

        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Item pekerjaan & volume berhasil dialokasikan ke ' + this.getSubcontName(this.formSubcontBoq.subcontId));
    },

    removeSubcontBoqLine(id) {
        this.subcontBoqLines = (this.subcontBoqLines || []).filter(x => x.id !== id);
        this.saveLocalState();
        this.showToast('Alokasi item subcont dihapus.');
    },

    // --- ACTIONS: REKON SUBCONT & SISA TAGIHAN ---
    openProjectRekonTab(kodeProject) {
        this.selectedRekonProject = kodeProject;
        this.selectedRekonSubcont = 'ALL';
        this.switchTab('prj-rekon');
    },

    onRekonProjectChange() {
        this.selectedRekonSubcont = 'ALL';
    },

    getRekonJasaRows() {
        return (this.subcontBoqLines || [])
            .filter(s => {
                if (s.kodeProject !== this.selectedRekonProject) return false;
                if (this.selectedRekonSubcont !== 'ALL' && s.subcontId !== this.selectedRekonSubcont) return false;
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
            });
    },

    getFilteredRekonMaterials() {
        return (this.rekonMaterials || []).filter(m => {
            if (m.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && m.subcontId !== this.selectedRekonSubcont) return false;
            return true;
        });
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

        const volAwalTotal = rows.reduce((s, r) => s + r.volAwal, 0);
        const volTambahTotal = rows.reduce((s, r) => s + r.volTambah, 0);
        const volKurangTotal = rows.reduce((s, r) => s + r.volKurang, 0);
        const volRekonTotal = rows.reduce((s, r) => s + r.volRekon, 0);
        const sisaVolumeTotal = rows.reduce((s, r) => s + Math.max(0, r.volAwal - r.volRekon), 0);

        const nilaiKontrakAwal = rows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = rows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = rows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const nilaiTambahKurang = nilaiTambah - nilaiKurang;
        const totalJasaRekon = rows.reduce((s, r) => s + r.nilaiRekon, 0);

        const potonganMaterial = mats.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDicairkan = invs.filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const totalMasihProses = invs.filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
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
    },

    openRekonAdjustModal() {
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        this.modalTitle = 'Input Hasil Rekon Jasa & Pekerjaan Tambah / Kurang';
        this.formRekonAdjust = {
            subcontId: defaultSub,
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
        this.modalTitle = 'Update Volume Hasil Rekon • ' + row.designator;
        this.formRekonAdjust = {
            subcontId: row.subcontId,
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
        this.formRekonAdjust.volAwalRef = Number(line.volAwal) || 0;
        this.formRekonAdjust.volRekonBaru = Number(line.volAkhir) || 0;
    },

    saveRekonAdjust() {
        if (this.formRekonAdjust.mode === 'existing') {
            const line = (this.subcontBoqLines || []).find(x => x.id === this.formRekonAdjust.subcontBoqLineId);
            if (!line) return;
            line.volAkhir = Number(this.formRekonAdjust.volRekonBaru) || 0;

            const totalSubVol = (this.subcontBoqLines || [])
                .filter(s => s.kodeProject === this.selectedRekonProject && s.designator === line.designator)
                .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
            const mainBoq = (this.projectBoqLines || []).find(b => b.kodeProject === this.selectedRekonProject && b.designator === line.designator);
            if (mainBoq) mainBoq.volAkhir = totalSubVol;

            this.showToast('Volume hasil rekon item ' + line.designator + ' berhasil diperbarui.');
        } else {
            if (!this.formRekonAdjust.subcontId) return;
            if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
            this.subcontBoqLines.push({
                id: 'SBOQ-' + Date.now(),
                kodeProject: this.selectedRekonProject,
                subcontId: this.formRekonAdjust.subcontId,
                designator: this.formRekonAdjust.designator,
                namaPekerjaan: this.formRekonAdjust.namaPekerjaan,
                satuan: this.formRekonAdjust.satuan || 'Meter',
                hargaSubcont: Number(this.formRekonAdjust.hargaSubcont) || 0,
                volAwal: 0,
                volAkhir: Number(this.formRekonAdjust.volRekonBaru) || 0,
                isExtraWork: true
            });
            this.showToast('Item pekerjaan tambah baru berhasil dicatat dalam rekon.');
        }
        this.saveLocalState();
        this.activeModal = '';
    },

    openRekonMaterialModal() {
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        this.modalTitle = 'Input Rekonsiliasi Material & Pemotongan Selisih';
        this.formRekonMat = {
            subcontId: defaultSub,
            kodeBarang: this.masterBarang?.[0]?.kodeBarang || '',
            qtyAmbil: 0,
            qtyTerpasang: 0,
            qtyReturn: 0,
            hargaSatuan: 0,
            keterangan: ''
        };
        this.activeModal = 'rekon-material';
    },

    saveRekonMaterial() {
        const brg = (this.masterBarang || []).find(b => b.kodeBarang === this.formRekonMat.kodeBarang);
        if (!Array.isArray(this.rekonMaterials)) this.rekonMaterials = [];
        this.rekonMaterials.push({
            id: 'RMAT-' + Date.now(),
            kodeProject: this.selectedRekonProject,
            subcontId: this.formRekonMat.subcontId,
            kodeBarang: this.formRekonMat.kodeBarang,
            namaBarang: brg ? brg.namaBarang : this.formRekonMat.kodeBarang,
            satuan: brg ? brg.sat : 'Unit',
            qtyAmbil: Number(this.formRekonMat.qtyAmbil) || 0,
            qtyTerpasang: Number(this.formRekonMat.qtyTerpasang) || 0,
            qtyReturn: Number(this.formRekonMat.qtyReturn) || 0,
            hargaSatuan: Number(this.formRekonMat.hargaSatuan) || 0,
            keterangan: this.formRekonMat.keterangan
        });
        this.saveLocalState();
        this.activeModal = '';
        this.showToast('Data rekonsiliasi material subcont tersimpan.');
    },

    removeRekonMaterial(id) {
        this.rekonMaterials = (this.rekonMaterials || []).filter(m => m.id !== id);
        this.saveLocalState();
        this.showToast('Baris rekon material dihapus.');
    },

    openSubcontInvoiceModalForRekon() {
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
    },

    // --- FILTER & SORTING MASTER PROJECT (NAMA PROJECT + BULAN & TAHUN MASA) ---
    getMasterProjectYears() {
        const years = new Set();
        (this.masterProject || []).forEach(p => {
            if (p && p.masa && typeof p.masa === 'string' && p.masa.length >= 4) {
                const yr = p.masa.slice(0, 4);
                if (/^\d{4}$/.test(yr)) years.add(yr);
            }
        });
        return Array.from(years).sort((a, b) => b.localeCompare(a));
    },

    resetMasterProjectFilters() {
        this.masterProjectSearchName = '';
        this.masterProjectFilterMonth = 'ALL';
        this.masterProjectFilterYear = 'ALL';
        this.masterProjectSortMasa = 'NONE';
    },

    getFilteredMasterProjects() {
        const list = Array.isArray(this.masterProject) ? [...this.masterProject] : [];
        const queryName = (this.masterProjectSearchName || '').trim().toLowerCase();
        const selMonth = this.masterProjectFilterMonth || 'ALL';
        const selYear = this.masterProjectFilterYear || 'ALL';
        const sortMode = this.masterProjectSortMasa || 'NONE';

        const filtered = list.filter(prj => {
            if (!prj) return false;

            if (queryName) {
                const nameMatch = (prj.projectName || '').toLowerCase().includes(queryName);
                if (!nameMatch) return false;
            }

            const masaStr = typeof prj.masa === 'string' ? prj.masa : '';
            const parts = masaStr.split('-');
            const prjYear = parts[0] || '';
            const prjMonth = parts[1] || '';

            if (selYear !== 'ALL' && prjYear !== selYear) {
                return false;
            }

            if (selMonth !== 'ALL' && prjMonth !== selMonth) {
                return false;
            }

            return true;
        });

        if (sortMode === 'ASC' || sortMode === 'DESC') {
            filtered.sort((a, b) => {
                const ma = a?.masa || '';
                const mb = b?.masa || '';

                if (!ma && !mb) return 0;
                if (!ma) return 1;
                if (!mb) return -1;

                const ymA = ma.slice(0, 7);
                const ymB = mb.slice(0, 7);
                const cmp = ymA !== ymB ? ymA.localeCompare(ymB) : ma.localeCompare(mb);
                return sortMode === 'ASC' ? cmp : -cmp;
            });
        }

        return filtered;
    }
};
