window.ACM_ModulesProjectBoq = {
    toggleBoqSection(section) {
        if (section === 'A') {
            this.showBoqBagianA = !this.showBoqBagianA;
        } else if (section === 'B') {
            this.showBoqBagianB = !this.showBoqBagianB;
        }
        this.scheduleIconRefresh();
    },

    // --- ATURAN AUTO-BUNDLE DESIGNATOR (BOQ KLIEN & ALOKASI SPK SUBCONT) ---
    getBoqAutoBundleRules() {
        return [
            {
                triggers: ['ADSS-24D', 'ADSS-36D', 'ADSS-48D'],
                targets: ['ADSS-24-48-Acc'],
                defaultSatuan: 'Meter'
            },
            {
                triggers: ['ADSS-72D', 'ADSS-96D'],
                targets: ['ADSS-72-96-Acc'],
                defaultSatuan: 'Meter'
            },
            {
                triggers: ['ADSS-144D'],
                targets: ['ADSS-144-Acc'],
                defaultSatuan: 'Meter'
            },
            {
                triggers: ['ADSS-288D'],
                targets: ['ADSS-288-Acc'],
                defaultSatuan: 'Meter'
            },
            {
                triggers: ['PU-S7.2-5-I', 'PU-S7.3-I', 'PU-S7.4-I', 'PU-S9.4-I'],
                targets: ['Digger', 'Conc-Pole'],
                defaultSatuan: 'Unit'
            }
        ];
    },

    findKhsItemForBoqBundle(targetDesignator, defaultSatuan = 'Unit') {
        const targetUpper = String(targetDesignator || '').trim().toUpperCase();
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const availableKhs = this.getAvailableKhsItemsForBoqProject() || [];
        const allKhs = Array.isArray(this.khsItems) ? this.khsItems : [];

        const matched = availableKhs.find(k => String(k.designator || '').trim().toUpperCase() === targetUpper)
            || (prj?.clientId ? allKhs.find(k => k.clientId === prj.clientId && String(k.designator || '').trim().toUpperCase() === targetUpper) : null)
            || allKhs.find(k => String(k.designator || '').trim().toUpperCase() === targetUpper);

        if (matched) {
            return {
                khsItemId: matched.id,
                designator: matched.designator,
                namaPekerjaan: matched.namaPekerjaan,
                satuan: matched.satuan || defaultSatuan,
                isClientMaterial: Boolean(matched.isClientMaterial),
                hargaMaterial: matched.isClientMaterial ? 0 : (Number(matched.hargaMaterial) || 0),
                hargaJasa: Number(matched.hargaJasa) || 0
            };
        }

        return {
            khsItemId: 'AUTO-' + targetDesignator,
            designator: targetDesignator,
            namaPekerjaan: targetDesignator,
            satuan: defaultSatuan,
            isClientMaterial: false,
            hargaMaterial: 0,
            hargaJasa: 0
        };
    },

    syncAutoBoqKhsBundles(changedItem = null, options = {}) {
        const { autoAdd = false, autoRemove = false } = options;
        if (!Array.isArray(this.formBoqKhs?.items)) return;

        const norm = (d) => String(d || '').trim().toUpperCase();
        const rules = this.getBoqAutoBundleRules();

        if (changedItem && !autoAdd && !autoRemove) {
            const changedDesig = norm(changedItem.designator);
            const isTargetOnly = rules.some(r => r.targets.some(t => norm(t) === changedDesig))
                && !rules.some(r => r.triggers.some(tr => norm(tr) === changedDesig));
            if (isTargetOnly) return;
        }

        const missingNotices = [];

        rules.forEach(rule => {
            const triggerSet = new Set(rule.triggers.map(norm));
            const matchingTriggers = this.formBoqKhs.items.filter(it => triggerSet.has(norm(it.designator)));

            if (matchingTriggers.length > 0) {
                const rawSum = matchingTriggers.reduce((sum, it) => {
                    const v = Number(String(it.volAwal ?? '').replace(',', '.'));
                    return sum + (Number.isFinite(v) && v > 0 ? v : 0);
                }, 0);
                const totalVol = Math.round(rawSum * 10000) / 10000;

                rule.targets.forEach(targetDesig => {
                    const targetUpper = norm(targetDesig);
                    let targetItem = this.formBoqKhs.items.find(it => norm(it.designator) === targetUpper);

                    if (!targetItem && autoAdd) {
                        const khsMeta = this.findKhsItemForBoqBundle(targetDesig, rule.defaultSatuan);
                        targetItem = {
                            ...khsMeta,
                            volAwal: totalVol > 0 ? totalVol : 0,
                            isAutoBundled: true
                        };
                        this.formBoqKhs.items.push(targetItem);
                        if (String(khsMeta.khsItemId).startsWith('AUTO-')) {
                            missingNotices.push(khsMeta.designator);
                        }
                    } else if (targetItem) {
                        targetItem.volAwal = totalVol > 0 ? totalVol : 0;
                    }
                });
            } else if (autoRemove) {
                const targetSet = new Set(rule.targets.map(norm));
                this.formBoqKhs.items = this.formBoqKhs.items.filter(
                    it => !(it.isAutoBundled && targetSet.has(norm(it.designator)))
                );
            }
        });

        if (missingNotices.length > 0) {
            this.showToast('Info: ' + missingNotices.join(', ') + ' ditambahkan otomatis (belum ada di Master KHS, harga Rp 0).');
        }
    },

    findBoqLineForSubcontBundle(targetDesignator, defaultSatuan = 'Unit') {
        const targetUpper = String(targetDesignator || '').trim().toUpperCase();
        const projectLines = this.getProjectBoqLines(this.selectedBoqProject) || [];
        const matchedLine = projectLines.find(l => String(l.designator || '').trim().toUpperCase() === targetUpper);

        if (matchedLine) {
            const sisa = Math.max(0, (Number(matchedLine.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, matchedLine.designator));
            const hargaSub = this.getSubcontRateForDesignator(this.formSubcontBoq.subcontId, matchedLine.designator, matchedLine.hargaJasa);
            return {
                boqLineId: matchedLine.id,
                designator: matchedLine.designator,
                namaPekerjaan: matchedLine.namaPekerjaan,
                satuan: matchedLine.satuan || defaultSatuan,
                hargaJasa: Number(matchedLine.hargaJasa) || 0,
                sisaVol: sisa,
                volAwal: 0,
                hargaSubcont: hargaSub
            };
        }

        const khsMeta = this.findKhsItemForBoqBundle(targetDesignator, defaultSatuan);
        const rate = (this.subcontRates || []).find(
            r => r.subcontId === this.formSubcontBoq.subcontId && String(r.designator || '').trim().toUpperCase() === targetUpper
        );
        const hargaSub = rate ? (Number(rate.hargaSubcont) || 0) : Math.round((Number(khsMeta.hargaJasa) || 0) * 0.5);

        return {
            boqLineId: 'AUTO-' + khsMeta.designator,
            designator: khsMeta.designator,
            namaPekerjaan: khsMeta.namaPekerjaan,
            satuan: khsMeta.satuan || defaultSatuan,
            hargaJasa: Number(khsMeta.hargaJasa) || 0,
            sisaVol: 0,
            volAwal: 0,
            hargaSubcont: hargaSub
        };
    },

    syncAutoSubcontBoqBundles(changedItem = null, options = {}) {
        const { autoAdd = false, autoRemove = false } = options;
        if (!Array.isArray(this.formSubcontBoq?.items)) return;

        const norm = (d) => String(d || '').trim().toUpperCase();
        const rules = this.getBoqAutoBundleRules();

        if (changedItem && !autoAdd && !autoRemove) {
            const changedDesig = norm(changedItem.designator);
            const isTargetOnly = rules.some(r => r.targets.some(t => norm(t) === changedDesig))
                && !rules.some(r => r.triggers.some(tr => norm(tr) === changedDesig));
            if (isTargetOnly) return;
        }

        rules.forEach(rule => {
            const triggerSet = new Set(rule.triggers.map(norm));
            const matchingTriggers = this.formSubcontBoq.items.filter(it => triggerSet.has(norm(it.designator)));

            if (matchingTriggers.length > 0) {
                const rawSum = matchingTriggers.reduce((sum, it) => {
                    const v = Number(String(it.volAwal ?? '').replace(',', '.'));
                    return sum + (Number.isFinite(v) && v > 0 ? v : 0);
                }, 0);
                const totalVol = Math.round(rawSum * 10000) / 10000;

                rule.targets.forEach(targetDesig => {
                    const targetUpper = norm(targetDesig);
                    let targetItem = this.formSubcontBoq.items.find(it => norm(it.designator) === targetUpper);

                    if (!targetItem && autoAdd) {
                        const lineMeta = this.findBoqLineForSubcontBundle(targetDesig, rule.defaultSatuan);
                        targetItem = {
                            ...lineMeta,
                            volAwal: totalVol > 0 ? totalVol : 0,
                            isAutoBundled: true
                        };
                        this.formSubcontBoq.items.push(targetItem);
                    } else if (targetItem) {
                        targetItem.volAwal = totalVol > 0 ? totalVol : 0;
                    }
                });
            } else if (autoRemove) {
                const targetSet = new Set(rule.targets.map(norm));
                this.formSubcontBoq.items = this.formSubcontBoq.items.filter(
                    it => !(it.isAutoBundled && targetSet.has(norm(it.designator)))
                );
            }
        });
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
        if (!Array.isArray(this.subcontInvoices)) return [];
        if (!this.subcontInvProjectFilter) return [];
        return this.subcontInvoices.filter(inv => {
            if (this.subcontInvProjectFilter !== 'ALL' && inv.kodeProject !== this.subcontInvProjectFilter) return false;
            if (this.subcontInvStatusFilter === 'Paid' && inv.status !== 'Paid') return false;
            if (this.subcontInvStatusFilter === 'UNPAID' && inv.status === 'Paid') return false;
            return true;
        });
    },

    // --- MULTI-ITEM SEARCHABLE: TAMBAH ITEM BOQ KLIEN DARI MASTER KHS ---
    openAddBoqFromKhsModal() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        this.boqFormError = '';
        this.isSavingBoq = false;
        this.modalTitle = 'Tambah Item BoQ Klien dari Master KHS';
        this.formBoqKhs = { searchQuery: '', dropdownOpen: false, items: [] };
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
            this.formBoqKhs.items.splice(idx, 1);
            this.syncAutoBoqKhsBundles(null, { autoAdd: false, autoRemove: true });
        } else {
            this.formBoqKhs.items.push({
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Unit',
                isClientMaterial: Boolean(khs.isClientMaterial),
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0,
                volAwal: '',
                isAutoBundled: false
            });
            this.syncAutoBoqKhsBundles(null, { autoAdd: true, autoRemove: false });
        }
        this.scheduleIconRefresh();
    },

    removeKhsItemFromBoqModal(khsId) {
        if (!Array.isArray(this.formBoqKhs?.items)) return;
        this.formBoqKhs.items = this.formBoqKhs.items.filter(it => it.khsItemId !== khsId);
        this.syncAutoBoqKhsBundles(null, { autoAdd: false, autoRemove: true });
    },

    async saveBoqFromKhs() {
        if (this.isSavingBoq) return;
        this.boqFormError = '';

        if (!this.selectedBoqProject) {
            this.boqFormError = 'Pilih Project terlebih dahulu.';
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
        if (this.isSubmitting) return;
        const line = (this.projectBoqLines || []).find(l => l.id === this.formAdendum.id);
        if (!line) return;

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
            items: []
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
        const rate = (this.subcontRates || []).find(r => r.subcontId === subcontId && r.designator === designator);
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
            this.formSubcontBoq.items.splice(idx, 1);
            this.syncAutoSubcontBoqBundles(null, { autoAdd: false, autoRemove: true });
        } else {
            const sisa = Math.max(0, (Number(line.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, line.designator));
            const hargaSub = this.getSubcontRateForDesignator(this.formSubcontBoq.subcontId, line.designator, line.hargaJasa);
            this.formSubcontBoq.items.push({
                boqLineId: line.id,
                designator: line.designator,
                namaPekerjaan: line.namaPekerjaan,
                satuan: line.satuan || 'Unit',
                hargaJasa: Number(line.hargaJasa) || 0,
                sisaVol: sisa,
                volAwal: sisa,
                hargaSubcont: hargaSub,
                isAutoBundled: false
            });
            this.syncAutoSubcontBoqBundles(null, { autoAdd: true, autoRemove: false });
        }
        this.scheduleIconRefresh();
    },

    removeBoqLineFromSubcontModal(boqLineId) {
        if (!Array.isArray(this.formSubcontBoq?.items)) return;
        this.formSubcontBoq.items = this.formSubcontBoq.items.filter(it => it.boqLineId !== boqLineId);
        this.syncAutoSubcontBoqBundles(null, { autoAdd: false, autoRemove: true });
    },

    async saveSubcontBoqAllocation() {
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
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        const cleanSegmen = (this.formSubcontBoq.segmen || '').trim().toUpperCase();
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
            hargaSubcont: Number(it.hargaSubcont) || 0,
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
        const target = (this.subcontBoqLines || []).find(x => x.id === id);
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('subcont_boq_lines', 'id', id);
            }
            this.subcontBoqLines = (this.subcontBoqLines || []).filter(x => x.id !== id);

            // Bersihkan segmen dari master_projects.segments jika tidak lagi dipakai oleh item/SPK/BA Rekon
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
    }
};
