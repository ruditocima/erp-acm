window.ACM_ModulesProjectBoq = {
    toggleBoqSection(section) {
        if (section === 'A') {
            this.showBoqBagianA = !this.showBoqBagianA;
        } else if (section === 'B') {
            this.showBoqBagianB = !this.showBoqBagianB;
        }
        this.scheduleIconRefresh();
    },

    // --- ATURAN OTOMATIS DESIGNATOR & VOLUME BOQ / SPK SUBCONT ---
    normalizeDesignatorCode(code) {
        return String(code || '').trim().toUpperCase();
    },

    isAutoVolOneDesignator(code) {
        const norm = this.normalizeDesignatorCode(code);
        return norm === 'DOC' || norm === 'ABD';
    },

    getBoqAutoDependencyRules() {
        return [
            {
                triggers: ['PU-S7.2-5-I', 'PU-S7.3-I', 'PU-S7.4-I', 'PU-S9.4-I'],
                targets: ['DIGGER', 'CONC-POLE', 'PC-TT-POLE', 'POLE-LAB']
            },
            {
                triggers: ['FAT-A-16'],
                targets: ['FAT-LAB', 'TC-FDT-FAT']
            },
            {
                triggers: ['FDT-C-048', 'FDT-C-072', 'FDT-C-096'],
                targets: ['FDT-LAB']
            }
        ];
    },

    clearDismissedTargetsForTrigger(formObj, triggerDesignator) {
        if (!formObj) return;
        if (!Array.isArray(formObj.dismissedAutoTargets)) formObj.dismissedAutoTargets = [];
        const trigNorm = this.normalizeDesignatorCode(triggerDesignator);
        const rules = this.getBoqAutoDependencyRules();
        const targetsToClear = new Set();
        rules.forEach(rule => {
            if (rule.triggers.includes(trigNorm)) {
                rule.targets.forEach(t => targetsToClear.add(t));
            }
        });
        if (targetsToClear.size > 0) {
            formObj.dismissedAutoTargets = formObj.dismissedAutoTargets.filter(t => !targetsToClear.has(t));
        }
    },

    syncBoqAutoDependenciesForForm(formObj, findSourceByNormCode, buildItemFn, notifyMissing = false) {
        if (!formObj || !Array.isArray(formObj.items)) return;
        if (!Array.isArray(formObj.dismissedAutoTargets)) formObj.dismissedAutoTargets = [];

        const rules = this.getBoqAutoDependencyRules();
        const missingTargets = [];

        rules.forEach(rule => {
            const matchedTriggers = formObj.items.filter(it =>
                rule.triggers.includes(this.normalizeDesignatorCode(it.designator))
            );
            const hasTrigger = matchedTriggers.length > 0;
            const rawSum = matchedTriggers.reduce((sum, it) => {
                const v = Number(String(it.volAwal ?? '').replace(',', '.'));
                return sum + (Number.isFinite(v) && v > 0 ? v : 0);
            }, 0);
            const sumVol = Math.round(rawSum * 10000) / 10000;

            rule.targets.forEach(targetNorm => {
                const existingIdx = formObj.items.findIndex(
                    it => this.normalizeDesignatorCode(it.designator) === targetNorm
                );

                if (hasTrigger) {
                    if (formObj.dismissedAutoTargets.includes(targetNorm)) return;
                    if (existingIdx !== -1) {
                        formObj.items[existingIdx].volAwal = sumVol;
                    } else {
                        const src = findSourceByNormCode(targetNorm);
                        if (src) {
                            formObj.items.push(buildItemFn(src, sumVol));
                        } else if (notifyMissing) {
                            missingTargets.push(targetNorm);
                        }
                    }
                } else {
                    if (existingIdx !== -1 && formObj.items[existingIdx].isAutoLinked) {
                        formObj.items.splice(existingIdx, 1);
                    }
                    formObj.dismissedAutoTargets = formObj.dismissedAutoTargets.filter(t => t !== targetNorm);
                }
            });
        });

        if (notifyMissing && missingTargets.length > 0) {
            this.showToast('Designator otomatis belum ditemukan di daftar sumber: ' + missingTargets.join(', '));
        }
    },

    findKhsSourceForAutoTarget(targetNorm) {
        const available = this.getAvailableKhsItemsForBoqProject() || [];
        let found = available.find(k => this.normalizeDesignatorCode(k.designator) === targetNorm);
        if (found) return found;

        const prj = this.getProjectByCode(this.selectedBoqProject);
        if (prj && prj.clientId) {
            found = (this.khsItems || []).find(
                k => k.clientId === prj.clientId && this.normalizeDesignatorCode(k.designator) === targetNorm
            );
            if (found) return found;
        }
        return (this.khsItems || []).find(k => this.normalizeDesignatorCode(k.designator) === targetNorm) || null;
    },

    syncBoqKhsAutoDependencies(notifyMissing = false) {
        if (!this.formBoqKhs) return;
        this.syncBoqAutoDependenciesForForm(
            this.formBoqKhs,
            (targetNorm) => this.findKhsSourceForAutoTarget(targetNorm),
            (khs, sumVol) => ({
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Unit',
                isClientMaterial: Boolean(khs.isClientMaterial),
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0,
                volAwal: sumVol,
                isAutoLinked: true
            }),
            notifyMissing
        );
    },

    calcBoqKhsDraftItemSubtotal(it) {
        if (!it) return 0;
        const vol = Number(String(it.volAwal ?? '').replace(',', '.'));
        const validVol = Number.isFinite(vol) && vol > 0 ? vol : 0;
        const unitPrice = (it.isClientMaterial ? 0 : (Number(it.hargaMaterial) || 0)) + (Number(it.hargaJasa) || 0);
        return validVol * unitPrice;
    },

    getBoqKhsDraftTotal() {
        const items = Array.isArray(this.formBoqKhs?.items) ? this.formBoqKhs.items : [];
        return items.reduce((sum, it) => sum + this.calcBoqKhsDraftItemSubtotal(it), 0);
    },

    findProjectBoqSourceForAutoTarget(targetNorm) {
        const lines = this.getProjectBoqLines(this.selectedBoqProject) || [];
        const matches = lines.filter(l => this.normalizeDesignatorCode(l.designator) === targetNorm);
        if (!matches.length) return null;
        const withSisa = matches.find(l =>
            (Number(l.volAwal) || 0) > this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, l.designator)
        );
        return withSisa || matches[0];
    },

    syncSubcontBoqAutoDependencies(notifyMissing = false) {
        if (!this.formSubcontBoq) return;
        this.syncBoqAutoDependenciesForForm(
            this.formSubcontBoq,
            (targetNorm) => this.findProjectBoqSourceForAutoTarget(targetNorm),
            (line, sumVol) => {
                const sisa = Math.max(0, (Number(line.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, line.designator));
                const hargaSub = this.getSubcontRateForDesignator(this.formSubcontBoq.subcontId, line.designator, line.hargaJasa);
                return {
                    boqLineId: line.id,
                    designator: line.designator,
                    namaPekerjaan: line.namaPekerjaan,
                    satuan: line.satuan || 'Unit',
                    hargaJasa: Number(line.hargaJasa) || 0,
                    sisaVol: sisa,
                    volAwal: sumVol,
                    hargaSubcont: hargaSub,
                    isAutoLinked: true
                };
            },
            notifyMissing
        );
    },

    // --- MODAL & FILTER RINCIAN PEMBAYARAN SUBCONT ---
    openProjectSubcontPaymentsModal(prj) {
        this.selectedProjectPayModal = prj;
        this.selectedProjectPaySubcontFilter = 'ALL';
        this.modalTitle = 'Rincian Pembayaran Subcont (Dicairkan Accounting) • ' + prj.kodeProject;
        this.activeModal = 'project-subcont-payments';
        this.scheduleIconRefresh();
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
        if (!Array.isArray(this.subcontInvoices) || !this.subcontInvProjectFilter) return [];
        const prjF = this.subcontInvProjectFilter;
        const stF = this.subcontInvStatusFilter || 'ALL';
        const q = (this.subcontInvSearch || '').trim().toLowerCase();
        return this.memoizeFrame('filtSubInvs:' + prjF + ':' + stF + ':' + q, () =>
            this.subcontInvoices.filter(inv => {
                if (prjF !== 'ALL' && inv.kodeProject !== prjF) return false;
                if (stF === 'Paid' && inv.status !== 'Paid') return false;
                if (stF === 'UNPAID' && inv.status === 'Paid') return false;
                if (q) {
                    const matched = (inv.noInvoice || '').toLowerCase().includes(q)
                        || (inv.projectName || '').toLowerCase().includes(q)
                        || (inv.subcontName || '').toLowerCase().includes(q)
                        || (inv.termin || '').toLowerCase().includes(q)
                        || (inv.segmen || '').toLowerCase().includes(q);
                    if (!matched) return false;
                }
                return true;
            })
        );
    },

    getVisibleSubcontInvoicesList() {
        return this.getFilteredSubcontInvoicesList().slice(0, this.subcontInvDisplayLimit || 50);
    },

    loadMoreSubcontInvoices() {
        this.subcontInvDisplayLimit = (this.subcontInvDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllSubcontInvoices() {
        this.subcontInvDisplayLimit = this.getFilteredSubcontInvoicesList().length || 9999;
        this.scheduleIconRefresh();
    },

    // --- MULTI-ITEM SEARCHABLE: TAMBAH ITEM BOQ KLIEN DARI MASTER KHS ---
    openAddBoqFromKhsModal(targetProject = '') {
        const kode = targetProject || this.selectedClientRekonProject || this.selectedBoqProject;
        if (!kode) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        this.selectedBoqProject = kode;
        this.boqFormError = '';
        this.isSavingBoq = false;
        this.modalTitle = 'Tambah Item BoQ Klien dari Master KHS';
        this.formBoqKhs = { searchQuery: '', dropdownOpen: false, items: [], dismissedAutoTargets: [] };
        this.activeModal = 'boq-khs';
        this.scheduleIconRefresh();
    },

    getFilteredKhsItemsForBoqModal() {
        const list = this.getAvailableKhsItemsForBoqProject() || [];
        const q = (this.formBoqKhs?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(k => {
            const verName = (this.getKhsVersionNameById(k.khsVersionId) || '').toLowerCase();
            return (k.designator || '').toLowerCase().includes(q)
                || (k.namaPekerjaan || '').toLowerCase().includes(q)
                || (k.satuan || '').toLowerCase().includes(q)
                || verName.includes(q);
        });
    },

    isKhsItemSelectedInBoqModal(khsId) {
        return Array.isArray(this.formBoqKhs?.items) && this.formBoqKhs.items.some(it => it.khsItemId === khsId);
    },

    toggleKhsItemInBoqModal(khs) {
        if (!khs) return;
        this.boqFormError = '';
        if (!Array.isArray(this.formBoqKhs.items)) this.formBoqKhs.items = [];
        const idx = this.formBoqKhs.items.findIndex(it => it.khsItemId === khs.id);
        if (idx !== -1) {
            this.removeKhsItemFromBoqModal(khs.id);
        } else {
            this.clearDismissedTargetsForTrigger(this.formBoqKhs, khs.designator);
            const autoVol = this.isAutoVolOneDesignator(khs.designator) ? 1 : '';
            this.formBoqKhs.items.push({
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Unit',
                isClientMaterial: Boolean(khs.isClientMaterial),
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0,
                volAwal: autoVol,
                isAutoLinked: false
            });
            this.syncBoqKhsAutoDependencies(true);
        }
        this.scheduleIconRefresh();
    },

    removeKhsItemFromBoqModal(khsId) {
        if (!Array.isArray(this.formBoqKhs?.items)) return;
        const target = this.formBoqKhs.items.find(it => it.khsItemId === khsId);
        this.formBoqKhs.items = this.formBoqKhs.items.filter(it => it.khsItemId !== khsId);
        if (target && target.isAutoLinked) {
            if (!Array.isArray(this.formBoqKhs.dismissedAutoTargets)) this.formBoqKhs.dismissedAutoTargets = [];
            const norm = this.normalizeDesignatorCode(target.designator);
            if (!this.formBoqKhs.dismissedAutoTargets.includes(norm)) {
                this.formBoqKhs.dismissedAutoTargets.push(norm);
            }
        } else {
            this.syncBoqKhsAutoDependencies(false);
        }
    },

    async saveBoqFromKhs() {
        if (!this.canPerm('subcont_boq_spk', 'C') && !this.canPerm('rekon_client', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menambah item BoQ.');
            return;
        }
        if (this.isSavingBoq) return;
        this.boqFormError = '';

        if (!this.selectedBoqProject) {
            this.boqFormError = 'Pilih Project terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        if (typeof this.isClientBaRekonApproved === 'function' && this.isClientBaRekonApproved(this.selectedBoqProject)) {
            this.boqFormError = 'Terkunci: BA Rekon Klien untuk project ini sudah Approved dan tidak dapat ditambah lagi.';
            this.showToast(this.boqFormError);
            return;
        }
        const items = Array.isArray(this.formBoqKhs?.items) ? this.formBoqKhs.items : [];
        if (items.length === 0) {
            this.boqFormError = 'Pilih minimal 1 designator dari daftar KHS terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        for (const it of items) {
            const v = Number(String(it.volAwal ?? '').replace(',', '.'));
            if (!Number.isFinite(v) || v <= 0) {
                this.boqFormError = 'Volume Awal untuk designator "' + it.designator + '" wajib diisi lebih besar dari 0.';
                this.showToast(this.boqFormError);
                return;
            }
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        const baseTs = Date.now();
        let newLines = items.map((it, idx) => ({
            id: 'BOQ-' + baseTs + '-' + idx,
            kodeProject: this.selectedBoqProject,
            designator: it.designator,
            namaPekerjaan: it.namaPekerjaan,
            satuan: it.satuan || 'Unit',
            isClientMaterial: Boolean(it.isClientMaterial),
            hargaMaterial: it.isClientMaterial ? 0 : (Number(it.hargaMaterial) || 0),
            hargaJasa: Number(it.hargaJasa) || 0,
            volAwal: Number(String(it.volAwal ?? '').replace(',', '.')) || 0,
            volAkhir: 0
        }));

        this.isSavingBoq = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            if (supabaseClient) {
                let dbRows = newLines.map(row => this.mapProjectBoqToDb(row));
                let saved;
                try {
                    saved = await this.upsertRows('project_boq_lines', dbRows, 'id');
                } catch (firstErr) {
                    const errMsg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (errMsg.includes('uuid') || errMsg.includes('22p02')) {
                        newLines = newLines.map(row => ({ ...row, id: this.generateUuidFallback() }));
                        dbRows = newLines.map(row => this.mapProjectBoqToDb(row));
                        saved = await this.upsertRows('project_boq_lines', dbRows, 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newLines = saved.map(r => this.mapProjectBoqFromDb(r));
                }
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            }

            if (!Array.isArray(this.projectBoqLines)) this.projectBoqLines = [];
            this.projectBoqLines.push(...newLines);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                await this.autoClosePoStatusIfMatched([this.selectedBoqProject]);
            }
            this.showBoqBagianA = true;
            this.boqFormError = '';
            this.activeModal = '';
            this.showToast(newLines.length + ' Item BoQ Klien berhasil ditambahkan & tersimpan ke Supabase!');
            this.scheduleIconRefresh();
        } catch (err) {
            console.error('saveBoqFromKhs Supabase error:', err);
            this.boqFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
            this.showToast(this.boqFormError);
        } finally {
            this.isSavingBoq = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- REVISI / ADENDUM BOQ ---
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

    async saveBoqAdendum() {
        if (!this.canPerm('subcont_boq_spk', 'U') && !this.canPerm('rekon_client', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin merevisi/adendum BoQ.');
            return;
        }
        if (this.isSubmitting) return;
        const line = (this.projectBoqLines || []).find(l => l.id === this.formAdendum.id);
        if (!line) return;
        if (typeof this.isClientBaRekonApproved === 'function' && this.isClientBaRekonApproved(line.kodeProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah Approved sehingga adendum tidak dapat dilakukan.');
            return;
        }

        const oldVol = Number(line.volAwal) || 0;
        const oldMat = Number(line.hargaMaterial) || 0;
        const oldJasa = Number(line.hargaJasa) || 0;

        line.volAwal = Number(this.formAdendum.volAwal) || 0;
        line.hargaMaterial = line.isClientMaterial ? 0 : (Number(this.formAdendum.hargaMaterial) || 0);
        line.hargaJasa = Number(this.formAdendum.hargaJasa) || 0;

        const newLog = {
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
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(line)], 'id');
                await this.upsertRows('adendum_logs', [this.mapAdendumToDb(newLog)], 'id');
            }
            if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
            this.adendumLogs.unshift(newLog);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                await this.autoClosePoStatusIfMatched([line.kodeProject]);
            }
            this.activeModal = '';
            this.showToast('Revisi / Adendum BoQ tersimpan ke Supabase.');
        } catch (err) {
            line.volAwal = oldVol;
            line.hargaMaterial = oldMat;
            line.hargaJasa = oldJasa;
            this.showToast('Gagal simpan Adendum: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- ALOKASI MULTI-SUBCONT & SEGMEN / TITIK (FDT01, FDT02, DST) ---
    openAddSubcontBoqModal() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        this.boqFormError = '';
        this.isSavingBoq = false;
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const defaultSub = (this.selectedBoqSubcontFilter && this.selectedBoqSubcontFilter !== 'ALL')
            ? this.selectedBoqSubcontFilter
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        const defaultSegmen = (this.selectedBoqSegmenFilter && this.selectedBoqSegmenFilter !== 'ALL')
            ? this.selectedBoqSegmenFilter
            : '';
        this.modalTitle = 'Alokasi Item, Titik/Segmen & Volume SPK ke Subcont';
        this.formSubcontBoq = {
            subcontId: defaultSub,
            segmen: defaultSegmen,
            searchQuery: '',
            dropdownOpen: false,
            items: [],
            dismissedAutoTargets: []
        };
        this.activeModal = 'boq-subcont';
        this.scheduleIconRefresh();
    },

    getFilteredBoqLinesForSubcontModal() {
        const list = this.getProjectBoqLines(this.selectedBoqProject) || [];
        const q = (this.formSubcontBoq?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(line =>
            (line.designator || '').toLowerCase().includes(q)
            || (line.namaPekerjaan || '').toLowerCase().includes(q)
            || (line.satuan || '').toLowerCase().includes(q)
        );
    },

    isBoqLineSelectedInSubcontModal(boqLineId) {
        return Array.isArray(this.formSubcontBoq?.items) && this.formSubcontBoq.items.some(it => it.boqLineId === boqLineId);
    },

    getSubcontRateForDesignator(subcontId, designator, fallbackHargaJasa = 0) {
        const normDes = this.normalizeDesignatorCode(designator);
        const rate = (this.subcontRates || []).find(
            r => r.subcontId === subcontId && this.normalizeDesignatorCode(r.designator) === normDes
        );
        return rate ? (Number(rate.hargaSubcont) || 0) : Math.round((Number(fallbackHargaJasa) || 0) * 0.5);
    },

    onSubcontChangedInBoqModal() {
        if (!Array.isArray(this.formSubcontBoq?.items)) return;
        const subId = this.formSubcontBoq.subcontId;
        this.formSubcontBoq.items.forEach(it => {
            it.hargaSubcont = this.getSubcontRateForDesignator(subId, it.designator, it.hargaJasa);
        });
    },

    toggleBoqLineInSubcontModal(line) {
        if (!line) return;
        this.boqFormError = '';
        if (!Array.isArray(this.formSubcontBoq.items)) this.formSubcontBoq.items = [];
        const idx = this.formSubcontBoq.items.findIndex(it => it.boqLineId === line.id);
        if (idx !== -1) {
            this.removeBoqLineFromSubcontModal(line.id);
        } else {
            this.clearDismissedTargetsForTrigger(this.formSubcontBoq, line.designator);
            const sisa = Math.max(0, (Number(line.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, line.designator));
            const autoVol = this.isAutoVolOneDesignator(line.designator) ? 1 : sisa;
            const hargaSub = this.getSubcontRateForDesignator(this.formSubcontBoq.subcontId, line.designator, line.hargaJasa);
            this.formSubcontBoq.items.push({
                boqLineId: line.id,
                designator: line.designator,
                namaPekerjaan: line.namaPekerjaan,
                satuan: line.satuan || 'Unit',
                hargaJasa: Number(line.hargaJasa) || 0,
                sisaVol: sisa,
                volAwal: autoVol,
                hargaSubcont: hargaSub,
                isAutoLinked: false
            });
            this.syncSubcontBoqAutoDependencies(true);
        }
        this.scheduleIconRefresh();
    },

    removeBoqLineFromSubcontModal(boqLineId) {
        if (!Array.isArray(this.formSubcontBoq?.items)) return;
        const target = this.formSubcontBoq.items.find(it => it.boqLineId === boqLineId);
        this.formSubcontBoq.items = this.formSubcontBoq.items.filter(it => it.boqLineId !== boqLineId);
        if (target && target.isAutoLinked) {
            if (!Array.isArray(this.formSubcontBoq.dismissedAutoTargets)) this.formSubcontBoq.dismissedAutoTargets = [];
            const norm = this.normalizeDesignatorCode(target.designator);
            if (!this.formSubcontBoq.dismissedAutoTargets.includes(norm)) {
                this.formSubcontBoq.dismissedAutoTargets.push(norm);
            }
        } else {
            this.syncSubcontBoqAutoDependencies(false);
        }
    },

    async saveSubcontBoqAllocation() {
        if (!this.canPerm('subcont_boq_spk', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengalokasikan SPK Subcont.');
            return;
        }
        if (this.isSavingBoq) return;
        this.boqFormError = '';

        if (!this.selectedBoqProject) {
            this.boqFormError = 'Pilih Project terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        if (!this.formSubcontBoq.subcontId) {
            this.boqFormError = 'Pilih Tim Subcont Pelaksana terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        const cleanSegmen = (this.formSubcontBoq.segmen || '').trim().toUpperCase();
        if (typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(this.selectedBoqProject, this.formSubcontBoq.subcontId, cleanSegmen)) {
            this.boqFormError = 'Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved sehingga item SPK tidak dapat diubah atau ditambah lagi.';
            this.showToast(this.boqFormError);
            return;
        }

        const items = Array.isArray(this.formSubcontBoq?.items) ? this.formSubcontBoq.items : [];
        if (items.length === 0) {
            this.boqFormError = 'Pilih minimal 1 item BoQ untuk dialokasikan ke Subcont.';
            this.showToast(this.boqFormError);
            return;
        }
        for (const it of items) {
            const v = Number(String(it.volAwal ?? '').replace(',', '.'));
            if (!Number.isFinite(v) || v <= 0) {
                this.boqFormError = 'Volume alokasi untuk designator "' + it.designator + '" harus lebih besar dari 0.';
                this.showToast(this.boqFormError);
                return;
            }
            const hs = Number(String(it.hargaSubcont ?? '').replace(',', '.'));
            if (!Number.isFinite(hs) || hs < 0) {
                this.boqFormError = 'Harga satuan subcont untuk designator "' + it.designator + '" tidak boleh negatif.';
                this.showToast(this.boqFormError);
                return;
            }
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        const prj = this.getProjectByCode(this.selectedBoqProject);
        let projectUpdated = false;
        if (prj) {
            if (!Array.isArray(prj.subcontIds)) prj.subcontIds = [];
            if (!prj.subcontIds.includes(this.formSubcontBoq.subcontId)) {
                prj.subcontIds.push(this.formSubcontBoq.subcontId);
                projectUpdated = true;
            }
            if (cleanSegmen) {
                if (!Array.isArray(prj.segments)) prj.segments = [];
                if (!prj.segments.includes(cleanSegmen)) {
                    prj.segments.push(cleanSegmen);
                    projectUpdated = true;
                }
            }
        }

        const baseTs = Date.now();
        let newSboqs = items.map((it, idx) => ({
            id: 'SBOQ-' + baseTs + '-' + idx,
            kodeProject: this.selectedBoqProject,
            subcontId: this.formSubcontBoq.subcontId,
            segmen: cleanSegmen,
            designator: it.designator,
            namaPekerjaan: it.namaPekerjaan,
            satuan: it.satuan || 'Unit',
            hargaSubcont: Number(String(it.hargaSubcont ?? '').replace(',', '.')) || 0,
            volAwal: Number(String(it.volAwal ?? '').replace(',', '.')) || 0,
            volAkhir: 0
        }));

        this.isSavingBoq = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            if (supabaseClient) {
                if (projectUpdated && prj) await this.updateProjectDirect(prj);
                let dbRows = newSboqs.map(row => this.mapSubcontBoqToDb(row));
                let saved;
                try {
                    saved = await this.upsertRows('subcont_boq_lines', dbRows, 'id');
                } catch (firstErr) {
                    const errMsg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (errMsg.includes('uuid') || errMsg.includes('22p02')) {
                        newSboqs = newSboqs.map(row => ({ ...row, id: this.generateUuidFallback() }));
                        dbRows = newSboqs.map(row => this.mapSubcontBoqToDb(row));
                        saved = await this.upsertRows('subcont_boq_lines', dbRows, 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newSboqs = saved.map(r => this.mapSubcontBoqFromDb(r));
                }
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            }

            if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
            this.subcontBoqLines.push(...newSboqs);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showBoqBagianB = true;
            this.selectedBoqSubcontFilter = this.formSubcontBoq.subcontId;
            this.selectedBoqSegmenFilter = cleanSegmen || 'ALL';
            this.boqFormError = '';
            this.activeModal = '';
            this.showToast(newSboqs.length + ' item pekerjaan' + (cleanSegmen ? ' (' + cleanSegmen + ')' : '') + ' berhasil dialokasikan & tersimpan ke Supabase!');
            this.scheduleIconRefresh();
        } catch (err) {
            console.error('saveSubcontBoqAllocation error:', err);
            this.boqFormError = 'Gagal simpan alokasi subcont: ' + (err.message || err);
            this.showToast(this.boqFormError);
        } finally {
            this.isSavingBoq = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeSubcontBoqLine(id) {
        if (!this.canPerm('subcont_boq_spk', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus item SPK Subcont.');
            return;
        }
        const target = (this.subcontBoqLines || []).find(x => x.id === id);
        if (target && typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(target.kodeProject, target.subcontId, target.segmen || '')) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved sehingga item SPK tidak dapat dihapus.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('subcont_boq_lines', 'id', id);
            }
            this.subcontBoqLines = (this.subcontBoqLines || []).filter(x => x.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

            if (target && target.kodeProject && (target.segmen || '').trim()) {
                const seg = target.segmen.trim();
                const stillUsed = this.getProjectSegments(target.kodeProject).includes(seg);
                const prj = this.getProjectByCode(target.kodeProject);
                if (!stillUsed && prj && Array.isArray(prj.segments) && prj.segments.includes(seg)) {
                    prj.segments = prj.segments.filter(s => s !== seg);
                    await this.updateProjectDirect(prj).catch(() => {});
                }
                if (this.selectedBoqSegmenFilter === seg && !stillUsed) {
                    this.selectedBoqSegmenFilter = 'ALL';
                }
            }

            this.showToast('Alokasi item subcont dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus item subcont: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeProjectBoqLine(line) {
        if (!this.canPerm('subcont_boq_spk', 'D') && !this.canPerm('rekon_client', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus item BoQ Klien.');
            return;
        }
        if (!line || !line.id) return;
        if (typeof this.isClientBaRekonApproved === 'function' && this.isClientBaRekonApproved(line.kodeProject)) {
            this.showToast('Terkunci: BA Rekon Klien sudah Approved sehingga item BoQ tidak dapat dihapus.');
            return;
        }
        const allocatedSub = this.getAllocatedSubcontVolumeForDesignator(line.kodeProject, line.designator);
        if (allocatedSub > 0) {
            this.showToast('Tidak dapat dihapus: Designator "' + line.designator + '" sudah dialokasikan ke SPK Subcont.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('project_boq_lines', 'id', line.id);
            }
            this.projectBoqLines = (this.projectBoqLines || []).filter(x => x.id !== line.id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                await this.autoClosePoStatusIfMatched([line.kodeProject]);
            }
            this.showToast('Item BoQ Klien "' + line.designator + '" berhasil dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus item BoQ Klien: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openEditSubcontBoqModal(sline) {
        if (!this.canPerm('subcont_boq_spk', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengedit item SPK Subcont.');
            return;
        }
        if (!sline) return;
        if (typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(sline.kodeProject, sline.subcontId, sline.segmen || '')) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved.');
            return;
        }
        this.modalTitle = 'Edit Item BoQ / SPK Subcont • ' + sline.designator;
        this.formEditSubcontBoq = {
            id: sline.id,
            kodeProject: sline.kodeProject,
            subcontId: sline.subcontId,
            segmen: sline.segmen || '',
            designator: sline.designator,
            namaPekerjaan: sline.namaPekerjaan,
            satuan: sline.satuan || 'Unit',
            volAwal: Number(sline.volAwal) || 0,
            hargaSubcont: Number(sline.hargaSubcont) || 0
        };
        this.activeModal = 'edit-subcont-boq';
        this.scheduleIconRefresh();
    },

    async saveEditSubcontBoqLine() {
        if (!this.canPerm('subcont_boq_spk', 'U')) {
            this.showToast('Akses ditolak.');
            return;
        }
        if (this.isSubmitting) return;
        const f = this.formEditSubcontBoq;
        const target = (this.subcontBoqLines || []).find(x => x.id === f.id);
        if (!target) return;

        const cleanVol = Number(String(f.volAwal ?? '').replace(',', '.')) || 0;
        const cleanHarga = Number(String(f.hargaSubcont ?? '').replace(',', '.')) || 0;
        const cleanSegmen = (f.segmen || '').trim().toUpperCase();
        if (cleanVol <= 0 || cleanHarga < 0) {
            this.showToast('Volume target harus > 0 dan harga tidak boleh negatif.');
            return;
        }

        const prev = { volAwal: target.volAwal, hargaSubcont: target.hargaSubcont, segmen: target.segmen };
        target.volAwal = cleanVol;
        target.hargaSubcont = cleanHarga;
        target.segmen = cleanSegmen;

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(target)], 'id');
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Item BoQ Subcont "' + target.designator + '" diperbarui.');
        } catch (err) {
            target.volAwal = prev.volAwal;
            target.hargaSubcont = prev.hargaSubcont;
            target.segmen = prev.segmen;
            this.showToast('Gagal update item BoQ Subcont: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    }
};
