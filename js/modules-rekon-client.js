window.ACM_ModulesRekonClient = {
    isClientRekonDocument(doc) {
        if (!doc) return false;
        return doc.subcontId === 'CLIENT_REKON'
            || doc.noSpk === 'CLIENT_REKON'
            || doc.summary?._docKind === 'CLIENT_REKON'
            || String(doc.noBaRekon || '').toUpperCase().startsWith('BAK-');
    },

    getActiveClientRekonDoc(kodeProject) {
        if (!kodeProject || !Array.isArray(this.baRekonDocuments)) return null;
        const docs = this.baRekonDocuments.filter(d => this.isClientRekonDocument(d) && d.kodeProject === kodeProject);
        if (docs.length === 0) return null;
        return docs.find(d => d.status === 'Approved')
            || docs.find(d => d.status === 'Pending Approval')
            || docs.find(d => d.status !== 'Rejected')
            || docs[0];
    },

    getApprovedClientRekonDoc(kodeProject) {
        if (!kodeProject || !Array.isArray(this.baRekonDocuments)) return null;
        return this.baRekonDocuments.find(
            d => this.isClientRekonDocument(d) && d.kodeProject === kodeProject && d.status === 'Approved'
        ) || null;
    },

    isClientRekonApproved(kodeProject) {
        return Boolean(this.getApprovedClientRekonDoc(kodeProject));
    },

    getClientRekonStatusBadgeClass(status) {
        if (status === 'Approved') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
        if (status === 'Pending Approval') return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
        if (status === 'Rejected') return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
        if (status === 'Draft') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    },

    canSubmitClientRekon() {
        return this.canPerm('rekon_client', 'C')
            || this.canPerm('rekon_client', 'U')
            || this.canPerm('pekerjaan_tk_client', 'C')
            || this.canPerm('ba_rekon_create', 'C');
    },

    canApproveClientRekonDoc(doc) {
        if (!doc || doc.status !== 'Pending Approval') return false;
        const roleKey = typeof this.getNormalizedRoleKey === 'function' ? this.getNormalizedRoleKey() : '';
        if (roleKey === 'SUPER_ADMIN') return true;
        if (doc.createdById && this.currentUserId && doc.createdById === this.currentUserId) return false;
        if (roleKey === 'PM') return true;
        if (roleKey === 'BOD' && this.canPerm('ba_rekon_approve_l1', 'U')) return true;
        return false;
    },

    getPendingClientRekonApprovals() {
        return (this.baRekonDocuments || []).filter(d => this.isClientRekonDocument(d) && d.status === 'Pending Approval');
    },

    openClientRekonApprovalItem(doc) {
        if (!doc) return;
        this.selectedClientRekonProject = doc.kodeProject;
        this.clientRekonSearch = '';
        if (typeof this.canAccessTab === 'function' && this.canAccessTab('prj-rekon-client')) {
            this.switchTab('prj-rekon-client');
        }
        this.openClientRekonPdfModal();
    },

    openClientRekonNotificationAction(n) {
        if (!n) return;
        if (typeof this.markNotificationRead === 'function') {
            this.markNotificationRead(n);
        } else {
            n.isRead = true;
        }
        const detail = String(n.detail || '');
        const title = String(n.title || '');
        const mProj = detail.match(/Project:\s*([^\s•]+)/i);
        let kodeProject = mProj ? mProj[1].trim() : '';

        if (!kodeProject) {
            const matchedDoc = (this.baRekonDocuments || []).find(
                d => this.isClientRekonDocument(d) && (title.includes(d.noBaRekon) || detail.includes(d.noBaRekon))
            );
            if (matchedDoc) kodeProject = matchedDoc.kodeProject;
        }

        if (kodeProject) {
            this.selectedClientRekonProject = kodeProject;
            this.clientRekonSearch = '';
            if (typeof this.canAccessTab === 'function' && this.canAccessTab('prj-rekon-client')) {
                this.switchTab('prj-rekon-client');
            }
            this.openClientRekonPdfModal();
            return;
        }
        if (typeof this.canAccessTab === 'function' && this.canAccessTab('prj-rekon-client')) {
            this.switchTab('prj-rekon-client');
        }
    },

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
        const q = (this.formClientRekonAdjust?.extraSearchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(k =>
            (k.designator || '').toLowerCase().includes(q)
            || (k.namaPekerjaan || '').toLowerCase().includes(q)
            || (k.satuan || '').toLowerCase().includes(q)
        );
    },

    // --- MULTI-SELECT SEARCHABLE UNTUK ITEM BOQ KLIEN (MODE EXISTING) ---
    getFilteredBoqLinesForClientRekonModal() {
        const list = (this.projectBoqLines || []).filter(
            l => l && l.kodeProject === this.selectedClientRekonProject
        );
        const q = (this.formClientRekonAdjust?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(l =>
            (l.designator || '').toLowerCase().includes(q)
            || (l.namaPekerjaan || '').toLowerCase().includes(q)
            || (l.satuan || '').toLowerCase().includes(q)
        );
    },

    isBoqLineSelectedInClientRekonModal(boqLineId) {
        return Array.isArray(this.formClientRekonAdjust?.items)
            && this.formClientRekonAdjust.items.some(it => it.boqLineId === boqLineId);
    },

    buildClientRekonExistingItemDraft(line) {
        const fieldRef = typeof this.getProjectFieldRealisasiForDesignator === 'function'
            ? this.getProjectFieldRealisasiForDesignator(this.selectedClientRekonProject, line.designator)
            : 0;
        return {
            boqLineId: line.id,
            designator: line.designator,
            namaPekerjaan: line.namaPekerjaan,
            satuan: line.satuan || 'Meter',
            isClientMaterial: Boolean(line.isClientMaterial),
            volAwalRef: Number(line.volAwal) || 0,
            fieldRealisasiRef: fieldRef,
            volAkhirBaru: Number(line.volAkhir) || 0,
            hargaMaterial: line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0),
            hargaJasa: Number(line.hargaJasa) || 0
        };
    },

    toggleBoqLineInClientRekonModal(line) {
        if (!line || !this.formClientRekonAdjust) return;
        if (!Array.isArray(this.formClientRekonAdjust.items)) this.formClientRekonAdjust.items = [];
        const idx = this.formClientRekonAdjust.items.findIndex(it => it.boqLineId === line.id);
        if (idx !== -1) {
            this.formClientRekonAdjust.items.splice(idx, 1);
        } else {
            this.formClientRekonAdjust.items.push(this.buildClientRekonExistingItemDraft(line));
        }
        this.scheduleIconRefresh();
    },

    selectAllFilteredBoqForClientRekon() {
        const filtered = this.getFilteredBoqLinesForClientRekonModal();
        if (!filtered.length) return;
        if (!Array.isArray(this.formClientRekonAdjust.items)) this.formClientRekonAdjust.items = [];
        const existingIds = new Set(this.formClientRekonAdjust.items.map(it => it.boqLineId));
        let added = 0;
        filtered.forEach(line => {
            if (existingIds.has(line.id)) return;
            this.formClientRekonAdjust.items.push(this.buildClientRekonExistingItemDraft(line));
            existingIds.add(line.id);
            added++;
        });
        if (added > 0) this.showToast(added + ' item BoQ Klien ditambahkan ke daftar.');
        this.scheduleIconRefresh();
    },

    removeBoqLineFromClientRekonModal(boqLineId) {
        if (!Array.isArray(this.formClientRekonAdjust?.items)) return;
        this.formClientRekonAdjust.items = this.formClientRekonAdjust.items.filter(it => it.boqLineId !== boqLineId);
    },

    applyFieldRefToAllClientRekonItems() {
        if (!Array.isArray(this.formClientRekonAdjust?.items)) return;
        this.formClientRekonAdjust.items.forEach(it => {
            it.volAkhirBaru = it.fieldRealisasiRef;
        });
        this.showToast('Seluruh volume akhir disalin dari Referensi Lapangan.');
    },

    // --- MULTI-SELECT SEARCHABLE UNTUK MASTER KHS / KERJA TAMBAH BARU (MODE NEW-EXTRA) ---
    isKhsSelectedInClientRekonExtraModal(khsId) {
        return Array.isArray(this.formClientRekonAdjust?.extraItems)
            && this.formClientRekonAdjust.extraItems.some(it => it.khsItemId === khsId);
    },

    toggleKhsInClientRekonExtraModal(khs) {
        if (!khs || !this.formClientRekonAdjust) return;
        if (!Array.isArray(this.formClientRekonAdjust.extraItems)) this.formClientRekonAdjust.extraItems = [];
        const idx = this.formClientRekonAdjust.extraItems.findIndex(it => it.khsItemId === khs.id);
        if (idx !== -1) {
            this.formClientRekonAdjust.extraItems.splice(idx, 1);
        } else {
            this.formClientRekonAdjust.extraItems.push({
                rowKey: 'KHS-' + khs.id,
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Meter',
                isClientMaterial: Boolean(khs.isClientMaterial),
                volAkhirBaru: '',
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0
            });
        }
        this.scheduleIconRefresh();
    },

    selectAllFilteredKhsForClientRekonExtra() {
        const filtered = this.getAvailableKhsForClientRekon();
        if (!filtered.length) return;
        if (!Array.isArray(this.formClientRekonAdjust.extraItems)) this.formClientRekonAdjust.extraItems = [];
        const existingIds = new Set(this.formClientRekonAdjust.extraItems.map(it => it.khsItemId).filter(Boolean));
        let added = 0;
        filtered.forEach(khs => {
            if (existingIds.has(khs.id)) return;
            this.formClientRekonAdjust.extraItems.push({
                rowKey: 'KHS-' + khs.id,
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Meter',
                isClientMaterial: Boolean(khs.isClientMaterial),
                volAkhirBaru: '',
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0
            });
            existingIds.add(khs.id);
            added++;
        });
        if (added > 0) this.showToast(added + ' item KHS ditambahkan ke daftar Kerja Tambah.');
        this.scheduleIconRefresh();
    },

    addManualExtraItemToClientRekon() {
        if (!this.formClientRekonAdjust) return;
        if (!Array.isArray(this.formClientRekonAdjust.extraItems)) this.formClientRekonAdjust.extraItems = [];
        this.formClientRekonAdjust.extraItems.push({
            rowKey: 'MAN-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            khsItemId: '',
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            isClientMaterial: false,
            volAkhirBaru: '',
            hargaMaterial: 0,
            hargaJasa: 0
        });
        this.scheduleIconRefresh();
    },

    removeExtraItemFromClientRekonModal(rowKey) {
        if (!Array.isArray(this.formClientRekonAdjust?.extraItems)) return;
        this.formClientRekonAdjust.extraItems = this.formClientRekonAdjust.extraItems.filter(it => it.rowKey !== rowKey);
    },

    onClientRekonAdjustModeChange() {
        if (!this.formClientRekonAdjust) return;
        this.formClientRekonAdjust.dropdownOpen = false;
        this.formClientRekonAdjust.extraDropdownOpen = false;
        this.formClientRekonAdjust.searchQuery = '';
        this.formClientRekonAdjust.extraSearchQuery = '';
        this.modalTitle = this.formClientRekonAdjust.mode === 'new-extra'
            ? 'Tambah Item Pekerjaan Tambah Baru (Rekon Klien)'
            : 'Pekerjaan Tambah / Kurang (Rekon Klien)';
        this.scheduleIconRefresh();
    },

    openClientRekonAdjustModal(mode = 'existing', row = null) {
        if (!this.selectedClientRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (this.isClientRekonApproved(this.selectedClientRekonProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah di-approve oleh PM dan hasil rekon tidak dapat diedit lagi.');
            return;
        }
        const safeMode = mode === 'new-extra' ? 'new-extra' : 'existing';
        const initialItems = [];
        if (safeMode === 'existing' && row) {
            initialItems.push(this.buildClientRekonExistingItemDraft(row));
        }

        if (safeMode === 'existing' && row) {
            this.modalTitle = 'Update Volume Rekon Klien • ' + row.designator;
        } else if (safeMode === 'new-extra') {
            this.modalTitle = 'Tambah Item Pekerjaan Tambah Baru (Rekon Klien)';
        } else {
            this.modalTitle = 'Pekerjaan Tambah / Kurang (Rekon Klien)';
        }

        this.formClientRekonAdjust = {
            mode: safeMode,
            searchQuery: '',
            dropdownOpen: false,
            items: initialItems,
            extraSearchQuery: '',
            extraDropdownOpen: false,
            extraItems: [],
            alasan: ''
        };
        this.activeModal = 'client-rekon-adjust';
        this.scheduleIconRefresh();
    },

    async saveClientRekonAdjust() {
        if (this.isSubmitting) return;
        if (!this.canPerm('rekon_client', 'U') && !this.canPerm('pekerjaan_tk_client', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah Rekon Klien.');
            return;
        }
        if (this.isClientRekonApproved(this.selectedClientRekonProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah di-approve oleh PM dan hasil rekon tidak dapat diedit lagi.');
            return;
        }
        const f = this.formClientRekonAdjust;
        const cleanNum = (v) => {
            const n = Number(String(v ?? '').replace(',', '.'));
            return Number.isFinite(n) ? n : 0;
        };
        const alasanClean = (f.alasan || '').trim();
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

        if (f.mode === 'existing') {
            const items = Array.isArray(f.items) ? f.items : [];
            if (items.length === 0) {
                this.showToast('Pilih minimal 1 item BoQ Klien terlebih dahulu.');
                return;
            }

            const prevSnapshots = [];
            const updatedLines = [];
            const newLogs = [];
            const baseTs = Date.now();

            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                const line = (this.projectBoqLines || []).find(x => x.id === it.boqLineId);
                if (!line) continue;

                const rawVol = String(it.volAkhirBaru ?? '').trim();
                const parsedVol = cleanNum(rawVol);
                if (rawVol === '' || parsedVol < 0) {
                    this.showToast('Volume Akhir Rekon Klien untuk "' + it.designator + '" tidak valid (>= 0).');
                    return;
                }

                const prevVolAkhir = Number(line.volAkhir) || 0;
                const prevMat = Number(line.hargaMaterial) || 0;
                const prevJasa = Number(line.hargaJasa) || 0;
                const nextVolAkhir = Math.max(0, parsedVol);
                const nextMat = line.isClientMaterial ? 0 : Math.max(0, cleanNum(it.hargaMaterial));
                const nextJasa = Math.max(0, cleanNum(it.hargaJasa));

                prevSnapshots.push({ line, volAkhir: prevVolAkhir, hargaMaterial: prevMat, hargaJasa: prevJasa });

                line.volAkhir = nextVolAkhir;
                line.hargaMaterial = nextMat;
                line.hargaJasa = nextJasa;
                updatedLines.push(line);

                newLogs.push({
                    id: 'REV-' + baseTs + '-' + i,
                    kodeProject: line.kodeProject,
                    designator: line.designator,
                    oldVolAwal: Number(line.volAwal) || 0,
                    newVolAwal: Number(line.volAwal) || 0,
                    oldHargaMaterial: prevMat,
                    newHargaMaterial: nextMat,
                    oldHargaJasa: prevJasa,
                    newHargaJasa: nextJasa,
                    alasan: '[REKON KLIEN] Vol Akhir: ' + prevVolAkhir + ' → ' + nextVolAkhir + (alasanClean ? (' • ' + alasanClean) : ''),
                    timestamp: nowStr,
                    user: this.currentUser || 'Project'
                });
            }

            if (updatedLines.length === 0) {
                this.showToast('Item BoQ Klien tidak ditemukan.');
                return;
            }

            this.isSubmitting = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    try {
                        await this.upsertRows('project_boq_lines', updatedLines.map(l => this.mapProjectBoqToDb(l)), 'id');
                        await this.upsertRows('adendum_logs', newLogs.map(lg => this.mapAdendumToDb(lg)), 'id').catch(() => {});
                    } catch (dbErr) {
                        prevSnapshots.forEach(s => {
                            s.line.volAkhir = s.volAkhir;
                            s.line.hargaMaterial = s.hargaMaterial;
                            s.line.hargaJasa = s.hargaJasa;
                        });
                        throw dbErr;
                    }
                }
                if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
                for (let i = newLogs.length - 1; i >= 0; i--) {
                    this.adendumLogs.unshift(newLogs[i]);
                }
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.activeModal = '';
                this.showToast(updatedLines.length + ' item Rekon Klien berhasil diperbarui.');
                this.scheduleIconRefresh();
            } catch (err) {
                this.showToast('Gagal simpan Rekon Klien: ' + (err.message || err));
            } finally {
                this.isSubmitting = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
            return;
        }

        // MODE: new-extra (multi-item kerja tambah baru)
        const extraItems = Array.isArray(f.extraItems) ? f.extraItems : [];
        if (extraItems.length === 0) {
            this.showToast('Pilih minimal 1 item dari Master KHS atau klik "+ Tambah Baris Manual".');
            return;
        }

        const baseTs = Date.now();
        let newLines = [];
        const newLogs = [];

        for (let i = 0; i < extraItems.length; i++) {
            const it = extraItems[i];
            const designator = (it.designator || '').trim();
            const namaPekerjaan = (it.namaPekerjaan || '').trim();
            const volAkhirBaru = cleanNum(it.volAkhirBaru);
            if (!designator || !namaPekerjaan || volAkhirBaru <= 0) {
                this.showToast('Baris ke-' + (i + 1) + ': Designator, Uraian Pekerjaan, dan Volume Tambah (> 0) wajib diisi.');
                return;
            }
            const isClientMat = Boolean(it.isClientMaterial);
            const hargaMaterial = isClientMat ? 0 : Math.max(0, cleanNum(it.hargaMaterial));
            const hargaJasa = Math.max(0, cleanNum(it.hargaJasa));

            newLines.push({
                id: 'BOQ-' + baseTs + '-' + i + '-' + Math.random().toString(36).slice(2, 5),
                kodeProject: this.selectedClientRekonProject,
                designator,
                namaPekerjaan,
                satuan: (it.satuan || 'Meter').trim(),
                isClientMaterial: isClientMat,
                hargaMaterial,
                hargaJasa,
                volAwal: 0,
                volAkhir: volAkhirBaru
            });

            newLogs.push({
                id: 'REV-' + baseTs + '-' + i,
                kodeProject: this.selectedClientRekonProject,
                designator,
                oldVolAwal: 0,
                newVolAwal: 0,
                oldHargaMaterial: 0,
                newHargaMaterial: hargaMaterial,
                oldHargaJasa: 0,
                newHargaJasa: hargaJasa,
                alasan: '[REKON KLIEN - KERJA TAMBAH BARU] Vol Akhir: ' + volAkhirBaru + (alasanClean ? (' • ' + alasanClean) : ''),
                timestamp: nowStr,
                user: this.currentUser || 'Project'
            });
        }

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let saved;
                try {
                    saved = await this.upsertRows('project_boq_lines', newLines.map(l => this.mapProjectBoqToDb(l)), 'id');
                } catch (firstErr) {
                    const msg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (msg.includes('uuid') || msg.includes('22p02')) {
                        newLines = newLines.map(l => ({ ...l, id: this.generateUuidFallback() }));
                        saved = await this.upsertRows('project_boq_lines', newLines.map(l => this.mapProjectBoqToDb(l)), 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newLines = saved.map(r => this.mapProjectBoqFromDb(r));
                }
                await this.upsertRows('adendum_logs', newLogs.map(lg => this.mapAdendumToDb(lg)), 'id').catch(() => {});
            }

            if (!Array.isArray(this.projectBoqLines)) this.projectBoqLines = [];
            this.projectBoqLines.push(...newLines);
            if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
            for (let i = newLogs.length - 1; i >= 0; i--) {
                this.adendumLogs.unshift(newLogs[i]);
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast(newLines.length + ' Item Pekerjaan Tambah Baru Klien berhasil disimpan.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan Rekon Klien: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeClientRekonExtraLine(line) {
        if (!this.canPerm('rekon_client', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus item kerja tambah klien.');
            return;
        }
        if (this.isClientRekonApproved(line?.kodeProject || this.selectedClientRekonProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah di-approve oleh PM dan hasil rekon tidak dapat diubah lagi.');
            return;
        }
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
        if (!this.canPerm('rekon_client', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menyinkronkan Rekon Klien.');
            return;
        }
        if (this.isClientRekonApproved(this.selectedClientRekonProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah di-approve oleh PM dan hasil rekon tidak dapat diedit lagi.');
            return;
        }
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
        const liveRows = this.getClientRekonAllRowsUnfiltered();
        const liveSummary = this.getClientRekonSummary();
        const clientName = this.getClientName(prj.clientId);

        this.rejectDocBox = { show: false, type: '', reason: '' };
        const existing = this.getActiveClientRekonDoc(prj.kodeProject);

        if (existing) {
            const isLockedStatus = existing.status === 'Approved' || existing.status === 'Pending Approval';
            const sumMeta = existing.summary || {};
            const useSnapshot = isLockedStatus && Array.isArray(existing.jasaRows) && existing.jasaRows.length > 0;

            this.clientRekonPdfDraft = {
                id: existing.id,
                noBaRekonKlien: existing.noBaRekon || ('BAK-' + yymm + '-' + prj.kodeProject),
                seqPeriod: existing.seqPeriod || yymm,
                seqNumber: Number(existing.seqNumber) || 1,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                clientName,
                region: prj.region || '-',
                tanggal: existing.tanggal || today,
                picKlien: sumMeta._picKlien || existing.waspangName || ('Waspang / PM ' + clientName),
                picAcm: sumMeta._picAcm || existing.createdBy || this.currentUser || 'Project Manager ACM',
                notes: sumMeta._notes || 'Berita Acara Rekonsiliasi Pekerjaan Tambah / Kurang & Penetapan Nilai Akhir Project terhadap Pemberi Kerja.',
                rows: useSnapshot ? existing.jasaRows : liveRows,
                summary: (isLockedStatus && sumMeta && Object.keys(sumMeta).length > 0) ? sumMeta : liveSummary,
                status: existing.status || 'NEW',
                createdBy: existing.createdBy || '',
                createdById: existing.createdById || '',
                createdByRole: existing.createdByRole || '',
                createdByJabatan: existing.createdByJabatan || '',
                createdAt: existing.createdAt || '',
                approvedL1By: existing.approvedL1By || '',
                approvedL1Id: existing.approvedL1Id || '',
                approvedL1Role: existing.approvedL1Role || '',
                approvedL1Jabatan: existing.approvedL1Jabatan || '',
                approvedL1At: existing.approvedL1At || '',
                rejectedBy: existing.rejectedBy || '',
                rejectedReason: existing.rejectedReason || ''
            };
        } else {
            this.clientRekonPdfDraft = {
                id: '',
                noBaRekonKlien: 'BAK-' + yymm + '-' + prj.kodeProject,
                seqPeriod: yymm,
                seqNumber: 1,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                clientName,
                region: prj.region || '-',
                tanggal: today,
                picKlien: 'Waspang / PM ' + clientName,
                picAcm: this.currentUser || 'Project Manager ACM',
                notes: 'Berita Acara Rekonsiliasi Pekerjaan Tambah / Kurang & Penetapan Nilai Akhir Project terhadap Pemberi Kerja.',
                rows: liveRows,
                summary: liveSummary,
                status: 'NEW',
                createdBy: '',
                createdById: '',
                createdByRole: '',
                createdByJabatan: '',
                createdAt: '',
                approvedL1By: '',
                approvedL1Id: '',
                approvedL1Role: '',
                approvedL1Jabatan: '',
                approvedL1At: '',
                rejectedBy: '',
                rejectedReason: ''
            };
        }

        this.modalTitle = 'Berita Acara Rekon Klien • ' + this.clientRekonPdfDraft.noBaRekonKlien;
        this.activeModal = 'client-rekon-preview';
        this.scheduleIconRefresh();
    },

    async _persistClientRekonDocToDb(doc) {
        if (!supabaseClient) return doc;
        this.isLocalPushing = true;

        const runUpsert = async (rowObj) => {
            return await supabaseClient
                .from('ba_rekon_documents')
                .upsert(rowObj, { onConflict: 'id' })
                .select()
                .single();
        };

        let dbRow = this.mapBaRekonDocToDb(doc);
        let { data, error } = await runUpsert(dbRow);

        if (error && String(error.message || '').includes('_jabatan')) {
            const { created_by_jabatan, approved_l1_jabatan, approved_l2_jabatan, ...legacyRow } = dbRow;
            dbRow = legacyRow;
            const retry = await runUpsert(dbRow);
            data = retry.data;
            error = retry.error;
        }

        if (error && error.code === '23503') {
            dbRow = { ...dbRow, subcont_id: null };
            const retryFk = await runUpsert(dbRow);
            data = retryFk.data;
            error = retryFk.error;
        }

        if (error) {
            if (error.code === '23505') {
                throw new Error('Nomor BA Rekon Klien "' + doc.noBaRekon + '" sudah terdaftar di database!');
            }
            throw error;
        }

        if (data && typeof this.mapBaRekonDocFromDb === 'function') {
            const mapped = this.mapBaRekonDocFromDb(data);
            return {
                ...doc,
                ...mapped,
                subcontId: 'CLIENT_REKON',
                noSpk: 'CLIENT_REKON',
                createdByJabatan: mapped.createdByJabatan || doc.createdByJabatan,
                approvedL1Jabatan: mapped.approvedL1Jabatan || doc.approvedL1Jabatan
            };
        }
        return doc;
    },

    async submitClientRekonForApproval() {
        if (!this.canSubmitClientRekon()) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengajukan BA Rekon Klien.');
            return;
        }
        if (this.isSavingBaRekon) return;
        const d = this.clientRekonPdfDraft;
        if (!d || !d.kodeProject) return;

        if (this.isClientRekonApproved(d.kodeProject) || d.status === 'Approved') {
            this.showToast('Terkunci: BA Rekon Klien sudah di-approve oleh PM dan tidak dapat diajukan ulang.');
            return;
        }

        const cleanNo = (d.noBaRekonKlien || '').trim();
        if (!cleanNo) {
            this.showToast('Nomor BA Rekon Klien tidak boleh kosong.');
            return;
        }
        if (!Array.isArray(d.rows) || d.rows.length === 0) {
            this.showToast('Belum ada item pekerjaan pada Rekon Klien untuk diajukan.');
            return;
        }

        const dupNo = (this.baRekonDocuments || []).find(
            x => (x.noBaRekon || '').toLowerCase() === cleanNo.toLowerCase() && x.id !== d.id
        );
        if (dupNo) {
            this.showToast('Nomor BA "' + cleanNo + '" sudah digunakan dokumen lain.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const yymm = (d.tanggal || new Date().toISOString().split('T')[0]).replace(/-/g, '').slice(2, 6);
        const currentJabatan = (this.userJabatan || '').trim() || this.currentRole || '';

        const summaryWithMeta = {
            ...(d.summary || {}),
            _docKind: 'CLIENT_REKON',
            _picKlien: d.picKlien || '',
            _picAcm: d.picAcm || '',
            _notes: d.notes || ''
        };

        let doc = {
            id: d.id || ('BAKD-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            noBaRekon: cleanNo,
            seqPeriod: d.seqPeriod || yymm,
            seqNumber: Number(d.seqNumber) || 1,
            spkId: '',
            noSpk: 'CLIENT_REKON',
            kodeProject: d.kodeProject,
            projectName: d.projectName,
            noPO: d.noPO || '-',
            region: d.region || '',
            subcontId: 'CLIENT_REKON',
            subcontName: d.clientName || 'Klien',
            subcontArea: d.region || '',
            segmen: '',
            tanggal: d.tanggal || new Date().toISOString().split('T')[0],
            waspangName: d.picKlien || '',
            jasaRows: JSON.parse(JSON.stringify(d.rows || [])),
            materialRows: [],
            summary: JSON.parse(JSON.stringify(summaryWithMeta)),
            status: 'Pending Approval',
            createdBy: d.createdBy || this.currentUser || 'Project',
            createdById: d.createdById || this.currentUserId || '',
            createdByRole: d.createdByRole || this.currentRole || '',
            createdByJabatan: d.createdByJabatan || currentJabatan,
            createdAt: nowStr,
            approvedL1By: '',
            approvedL1Id: '',
            approvedL1Role: '',
            approvedL1Jabatan: '',
            approvedL1At: '',
            approvedL2By: '',
            approvedL2Id: '',
            approvedL2Role: '',
            approvedL2Jabatan: '',
            approvedL2At: '',
            rejectedBy: '',
            rejectedReason: ''
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                const { data: freshApproved } = await supabaseClient
                    .from('ba_rekon_documents')
                    .select('id, no_ba_rekon, status')
                    .eq('kode_project', doc.kodeProject)
                    .eq('no_spk', 'CLIENT_REKON')
                    .eq('status', 'Approved')
                    .limit(1);
                if (Array.isArray(freshApproved) && freshApproved.length > 0) {
                    throw new Error('BA Rekon Klien "' + freshApproved[0].no_ba_rekon + '" sudah di-approve oleh PM.');
                }
                doc = await this._persistClientRekonDocToDb(doc);
            }

            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.baRekonDocuments[idx] = doc;
            else this.baRekonDocuments.unshift(doc);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.clientRekonPdfDraft = {
                ...this.clientRekonPdfDraft,
                id: doc.id,
                noBaRekonKlien: doc.noBaRekon,
                status: doc.status,
                createdBy: doc.createdBy,
                createdById: doc.createdById,
                createdByRole: doc.createdByRole,
                createdByJabatan: doc.createdByJabatan,
                createdAt: doc.createdAt,
                approvedL1By: '',
                approvedL1At: '',
                rejectedBy: '',
                rejectedReason: ''
            };
            this.modalTitle = 'Berita Acara Rekon Klien • ' + doc.noBaRekon;

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'CLIENT_REKON_SUBMITTED',
                title: 'Pengajuan BA Rekon Klien: ' + doc.noBaRekon,
                nominal: doc.summary?.totalNilaiAkhirKlien || 0,
                detail: 'Project: ' + doc.kodeProject + ' • Klien: ' + doc.subcontName + ' • Diajukan oleh: ' + doc.createdBy + ' • Menunggu Approval PM',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['PM', 'BOD', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.showToast('BA Rekon Klien "' + doc.noBaRekon + '" berhasil diajukan ke PM!');
        } catch (err) {
            console.error('submitClientRekonForApproval error:', err);
            this.showToast('Gagal mengajukan BA Rekon Klien: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async approveClientRekonDoc() {
        if (this.isSavingBaRekon) return;
        const d = this.clientRekonPdfDraft;
        const existing = this.getActiveClientRekonDoc(d?.kodeProject);
        const docRef = existing || d;
        if (!this.canApproveClientRekonDoc(docRef)) {
            this.showToast('Akses ditolak: Hanya PM (atau Super Admin) yang dapat menyetujui BA Rekon Klien ini.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const approverJabatan = (this.userJabatan || '').trim() || this.currentRole || 'Project Manager';

        let updated = {
            ...docRef,
            noBaRekon: docRef.noBaRekon || d.noBaRekonKlien,
            subcontId: 'CLIENT_REKON',
            noSpk: 'CLIENT_REKON',
            status: 'Approved',
            approvedL1By: this.currentUser || 'Project Manager',
            approvedL1Id: this.currentUserId || '',
            approvedL1Role: this.currentRole || 'Project Manager',
            approvedL1Jabatan: approverJabatan,
            approvedL1At: nowStr,
            rejectedBy: '',
            rejectedReason: ''
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                updated = await this._persistClientRekonDocToDb(updated);
            }
            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            else this.baRekonDocuments.unshift(updated);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.clientRekonPdfDraft = {
                ...this.clientRekonPdfDraft,
                status: 'Approved',
                approvedL1By: updated.approvedL1By,
                approvedL1Id: updated.approvedL1Id,
                approvedL1Role: updated.approvedL1Role,
                approvedL1Jabatan: updated.approvedL1Jabatan,
                approvedL1At: updated.approvedL1At,
                rejectedBy: '',
                rejectedReason: ''
            };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'CLIENT_REKON_APPROVED',
                title: 'BA Rekon Klien APPROVED PM (Terkunci): ' + updated.noBaRekon,
                nominal: updated.summary?.totalNilaiAkhirKlien || 0,
                detail: 'Project: ' + updated.kodeProject + ' • Disetujui oleh: ' + updated.approvedL1By + ' (' + approverJabatan + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['SM', 'SPV', 'ACC', 'BOD', 'DC', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.showToast('BA Rekon Klien "' + updated.noBaRekon + '" APPROVED oleh PM & hasil rekon terkunci!');
        } catch (err) {
            this.showToast('Gagal approve BA Rekon Klien: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    async confirmRejectClientRekonDoc() {
        const reason = (this.rejectDocBox?.reason || '').trim();
        if (!reason) {
            this.showToast('Alasan penolakan / revisi wajib diisi.');
            return;
        }
        if (this.isSavingBaRekon) return;

        const d = this.clientRekonPdfDraft;
        const existing = this.getActiveClientRekonDoc(d?.kodeProject);
        const docRef = existing || d;
        if (!this.canApproveClientRekonDoc(docRef)) {
            this.showToast('Akses ditolak: Anda tidak berhak menolak BA Rekon Klien ini.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const rejecterJabatan = (this.userJabatan || '').trim() || this.currentRole || '';
        const rejecterLabel = (this.currentUser || 'PM') + (rejecterJabatan ? ' (' + rejecterJabatan + ')' : '');

        let updated = {
            ...docRef,
            noBaRekon: docRef.noBaRekon || d.noBaRekonKlien,
            subcontId: 'CLIENT_REKON',
            noSpk: 'CLIENT_REKON',
            status: 'Rejected',
            rejectedBy: rejecterLabel,
            rejectedReason: reason
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                updated = await this._persistClientRekonDocToDb(updated);
            }
            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            else this.baRekonDocuments.unshift(updated);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.clientRekonPdfDraft = {
                ...this.clientRekonPdfDraft,
                status: 'Rejected',
                rejectedBy: updated.rejectedBy,
                rejectedReason: updated.rejectedReason
            };
            this.rejectDocBox = { show: false, type: '', reason: '' };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'CLIENT_REKON_REJECTED',
                title: 'BA Rekon Klien Ditolak / Revisi: ' + updated.noBaRekon,
                nominal: updated.summary?.totalNilaiAkhirKlien || 0,
                detail: 'Project: ' + updated.kodeProject + ' • Alasan: ' + reason + ' • Oleh: ' + rejecterLabel,
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['SM', 'SPV', 'PM', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.showToast('BA Rekon Klien dikembalikan untuk revisi.');
        } catch (err) {
            this.showToast('Gagal menolak BA Rekon Klien: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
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
            kodeProject: prj.kodeProject || '',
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
        if (typeof this.getAvailableClientInvTerms === 'function') {
            const avail = this.getAvailableClientInvTerms();
            if (avail.length > 0 && !avail.includes('Term Final Rekon')) {
                this.formClientInv.termInv = avail[0];
            } else if (avail.length === 0) {
                this.formClientInv.termInv = '';
            }
        }
        this.activeModal = 'client-inv';
        this.scheduleIconRefresh();
    }
};
