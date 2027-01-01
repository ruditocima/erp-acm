window.ACM_ModulesProjectMaster = {
    getProjectTipeOptions() {
        return ['Distribusi', 'Sub-Feeder', 'Hub-Feeder', 'Main-Feeder', 'Uplink', 'Permit', 'SnD', 'Rectifikasi', 'FWA'];
    },

    normalizeProjectTipe(raw) {
        const val = String(raw || '').trim();
        if (!val) return '';
        const found = this.getProjectTipeOptions().find(o => o.toUpperCase() === val.toUpperCase());
        return found || val;
    },

    toggleSubcontSpkExpand(kodeProject) {
        this.expandedSubcontSpkProject = (this.expandedSubcontSpkProject === kodeProject) ? '' : kodeProject;
        this.scheduleIconRefresh();
    },

    // --- KLIEN & MASTER KHS ---
    openClientModal() {
        this.modalTitle = 'Tambah Klien Baru';
        this.formClient = { name: '', code: '' };
        this.activeModal = 'client';
    },

    async saveClient() {
        if (!this.canPerm('khs', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menambah klien.');
            return;
        }
        if (this.isSubmitting) return;
        const name = (this.formClient?.name || '').trim();
        const code = (this.formClient?.code || '').trim().toUpperCase();
        if (!name || !code) {
            this.showToast('Nama dan Kode Klien wajib diisi.');
            return;
        }
        if ((this.clients || []).some(c => c.id === 'CLI-' + code)) {
            this.showToast('Kode Klien "' + code + '" sudah terdaftar.');
            return;
        }

        const newClient = { id: 'CLI-' + code, name, code };
        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('clients', [this.mapClientToDb(newClient)], 'id');
            }
            if (!Array.isArray(this.clients)) this.clients = [];
            this.clients.push(newClient);
            this.selectedKhsClient = newClient.id;
            this.onClientFilterChange();
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Klien baru berhasil disimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan klien: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openKhsVersionModal() {
        this.modalTitle = 'Buat Versi KHS Baru (Kontrak Tahunan / Adendum)';
        this.formKhsVersion = { clientId: this.selectedKhsClient, versionName: '', isDefault: true };
        this.activeModal = 'khs-version';
    },

    async saveKhsVersion() {
        if (!this.canPerm('khs', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menambah versi KHS.');
            return;
        }
        if (this.isSubmitting) return;
        const versionName = (this.formKhsVersion?.versionName || '').trim();
        const clientId = this.formKhsVersion?.clientId || this.selectedKhsClient;
        if (!versionName || !clientId) {
            this.showToast('Klien dan Nama Versi KHS wajib diisi.');
            return;
        }

        const alreadyExists = (this.khsVersions || []).some(
            v => v.clientId === clientId && (v.versionName || '').trim().toLowerCase() === versionName.toLowerCase()
        );
        if (alreadyExists) {
            this.showToast('Versi KHS "' + versionName + '" sudah ada untuk klien ini.');
            return;
        }

        const newVer = {
            id: 'KHSV-' + Date.now(),
            clientId,
            versionName,
            isDefault: Boolean(this.formKhsVersion.isDefault)
        };

        const prevVersions = (this.khsVersions || []).map(v => ({ ...v }));
        const nextVersions = prevVersions.map(v => ({
            ...v,
            isDefault: (newVer.isDefault && v.clientId === newVer.clientId) ? false : v.isDefault
        }));
        nextVersions.push(newVer);

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('khs_versions', nextVersions.map(v => this.mapKhsVersionToDb(v)), 'id');
            }
            this.khsVersions = nextVersions;
            this.selectedKhsClient = newVer.clientId;
            this.selectedKhsVersionId = newVer.id;
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Versi KHS baru "' + versionName + '" berhasil disimpan.');
        } catch (err) {
            this.khsVersions = prevVersions;
            this.showToast('Gagal simpan versi KHS: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openKhsItemModal() {
        this.modalTitle = 'Tambah Item Master KHS (' + this.getClientName(this.selectedKhsClient) + ')';
        this.formKhs = {
            id: '',
            khsVersionId: this.selectedKhsVersionId,
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            isClientMaterial: false,
            hargaMaterial: 0,
            hargaJasa: 0
        };
        this.activeModal = 'khs';
        this.scheduleIconRefresh();
    },

    openEditKhsItemModal(item) {
        if (!this.canPerm('khs', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah item Master KHS.');
            return;
        }
        if (!item) return;
        this.modalTitle = 'Edit Item Master KHS • ' + item.designator;
        this.formKhs = {
            id: item.id,
            khsVersionId: item.khsVersionId || this.selectedKhsVersionId,
            designator: item.designator || '',
            namaPekerjaan: item.namaPekerjaan || '',
            satuan: item.satuan || 'Meter',
            isClientMaterial: Boolean(item.isClientMaterial),
            hargaMaterial: item.isClientMaterial ? 0 : (Number(item.hargaMaterial) || 0),
            hargaJasa: Number(item.hargaJasa) || 0
        };
        this.activeModal = 'khs';
        this.scheduleIconRefresh();
    },

    async saveKhsItem() {
        const isEdit = Boolean(this.formKhs && this.formKhs.id);
        if (!this.canPerm('khs', isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menyimpan item KHS.');
            return;
        }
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
                this.showToast('Designator dan Nama Pekerjaan wajib diisi.');
                return;
            }

            const newItem = {
                id: isEdit ? this.formKhs.id : ('KHS-' + Date.now()),
                clientId: clientId || '',
                khsVersionId: khsVersionId || '',
                designator,
                namaPekerjaan,
                satuan,
                isClientMaterial,
                hargaMaterial,
                hargaJasa
            };

            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('khs_items', [this.mapKhsItemToDb(newItem)], 'id');
            }

            if (!Array.isArray(this.khsItems)) this.khsItems = [];
            const existIdx = this.khsItems.findIndex(k => k.id === newItem.id);
            if (existIdx !== -1) this.khsItems[existIdx] = newItem;
            else this.khsItems.push(newItem);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

            const versionName = this.getKhsVersionNameById(newItem.khsVersionId);
            this.activeModal = '';
            this.showToast('Item KHS baru disimpan pada versi ' + versionName);
            this.scheduleIconRefresh();
        } catch (err) {
            console.error('saveKhsItem error:', err);
            this.showToast('Gagal menyimpan item KHS: ' + (err.message || err));
        } finally {
            this._isSavingKhs = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteKhsItem(id) {
        if (!this.canPerm('khs', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus item Master KHS.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('khs_items', 'id', id);
            }
            this.khsItems = (this.khsItems || []).filter(k => k.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Item Master KHS berhasil dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal menghapus item KHS: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteMasterProject(prj) {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat menghapus Master Project.');
            return;
        }
        if (!prj || !prj.kodeProject) return;
        const kode = prj.kodeProject;
        const hasDeps = (this.projectBoqLines || []).some(x => x.kodeProject === kode)
            || (this.subcontBoqLines || []).some(x => x.kodeProject === kode)
            || (this.subcontInvoices || []).some(x => x.kodeProject === kode)
            || (this.waspangLogs || []).some(x => x.kodeProject === kode)
            || (this.warehouseTransactions || []).some(x => x.kodeProject === kode)
            || (this.financeTransactions || []).some(x => x.kodeProject === kode);
        if (hasDeps) {
            this.showToast('Tidak dapat dihapus: Project "' + kode + '" sudah memiliki data BoQ/SPK/Waspang/Gudang/Keuangan.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                if (prj.id) await this.deleteRowDirect('master_projects', 'id', prj.id);
                else await this.deleteRowDirect('master_projects', 'kode_project', kode);
            }
            this.masterProject = (this.masterProject || []).filter(p => p.kodeProject !== kode);
            if (this._allProjectMetaMap) delete this._allProjectMetaMap[kode];
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Master Project "' + kode + '" berhasil dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus project: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MASTER SUBCONT & MULTI-ITEM RATE CARD ---

    // --- MASTER SUBCONT & MULTI-ITEM RATE CARD ---
    openSubcontModal() {
        this.modalTitle = 'Tambah Tim Subcont Baru';
        this.formSubcont = { name: '', area: this.isRegionRestricted() ? this.getDefaultUserRegion() : '' };
        this.activeModal = 'subcont';
    },

    async saveSubcont() {
        if (!this.canPerm('subcont_data', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menambah data subcont.');
            return;
        }
        if (this.isSubmitting) return;
        const name = (this.formSubcont?.name || '').trim();
        const area = (this.formSubcont?.area || '').trim();
        if (!name) {
            this.showToast('Nama Tim Subcont wajib diisi.');
            return;
        }
        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (!Array.isArray(this.subconts)) this.subconts = [];
        const newSub = {
            id: 'SUB-' + Date.now().toString().slice(-6),
            name,
            area
        };
        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('subconts', [this.mapSubcontToDb(newSub)], 'id');
            }
            this.subconts.push(newSub);
            this.selectedSubcontId = newSub.id;
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Tim Subcont baru tersimpan ke Supabase.');
            this.$nextTick(() => {
                this.selectedSubcontId = newSub.id;
                this.scheduleIconRefresh();
            });
        } catch (err) {
            this.showToast('Gagal simpan Subcont: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openSubcontRateModal() {
        if (!this.selectedSubcontId) {
            this.showToast('Pilih atau tambah Tim Subcont terlebih dahulu.');
            return;
        }
        this.subcontRateFormError = '';
        this.modalTitle = 'Set Harga Item Subcont (' + this.getSubcontName(this.selectedSubcontId) + ')';
        this.formSubcontRate = { searchQuery: '', dropdownOpen: false, items: [] };
        this.activeModal = 'subcont-rate';
        this.scheduleIconRefresh();
    },

    getFilteredKhsItemsForSubcontRateModal() {
        const list = Array.isArray(this.khsItems) ? this.khsItems : [];
        const q = (this.formSubcontRate?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(k => {
            const verName = (this.getKhsVersionNameById(k.khsVersionId) || '').toLowerCase();
            const cliName = (this.getClientName(k.clientId) || '').toLowerCase();
            return (k.designator || '').toLowerCase().includes(q)
                || (k.namaPekerjaan || '').toLowerCase().includes(q)
                || (k.satuan || '').toLowerCase().includes(q)
                || verName.includes(q)
                || cliName.includes(q);
        });
    },

    isKhsItemSelectedInSubcontRateModal(khsId) {
        return Array.isArray(this.formSubcontRate?.items) && this.formSubcontRate.items.some(it => it.khsItemId === khsId);
    },

    toggleKhsItemInSubcontRateModal(khs) {
        if (!khs) return;
        this.subcontRateFormError = '';
        if (!Array.isArray(this.formSubcontRate.items)) this.formSubcontRate.items = [];
        const idx = this.formSubcontRate.items.findIndex(it => it.khsItemId === khs.id);
        if (idx !== -1) {
            this.formSubcontRate.items.splice(idx, 1);
        } else {
            const existingRate = (this.subcontRates || []).find(
                r => r.subcontId === this.selectedSubcontId && (r.khsItemId === khs.id || r.designator === khs.designator)
            );
            this.formSubcontRate.items.push({
                existingId: existingRate ? existingRate.id : '',
                khsItemId: khs.id,
                khsVersionId: khs.khsVersionId || '',
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Unit',
                hargaJasa: Number(khs.hargaJasa) || 0,
                hargaSubcont: existingRate ? Number(existingRate.hargaSubcont) : ''
            });
        }
        this.scheduleIconRefresh();
    },

    selectAllFilteredKhsForSubcontRate() {
        const filtered = this.getFilteredKhsItemsForSubcontRateModal();
        if (!filtered.length) return;
        this.subcontRateFormError = '';
        if (!Array.isArray(this.formSubcontRate.items)) this.formSubcontRate.items = [];
        const existingIds = new Set(this.formSubcontRate.items.map(it => it.khsItemId));
        let added = 0;

        filtered.forEach(k => {
            if (existingIds.has(k.id)) return;
            const existingRate = (this.subcontRates || []).find(
                r => r.subcontId === this.selectedSubcontId && (r.khsItemId === k.id || r.designator === k.designator)
            );
            this.formSubcontRate.items.push({
                existingId: existingRate ? existingRate.id : '',
                khsItemId: k.id,
                khsVersionId: k.khsVersionId || '',
                designator: k.designator,
                namaPekerjaan: k.namaPekerjaan,
                satuan: k.satuan || 'Unit',
                hargaJasa: Number(khs.hargaJasa) || 0,
                hargaSubcont: existingRate ? Number(existingRate.hargaSubcont) : ''
            });
            existingIds.add(k.id);
            added++;
        });

        if (added > 0) this.showToast(added + ' item KHS ditambahkan ke daftar.');
        this.scheduleIconRefresh();
    },

    removeKhsItemFromSubcontRateModal(khsId) {
        if (!Array.isArray(this.formSubcontRate?.items)) return;
        this.formSubcontRate.items = this.formSubcontRate.items.filter(it => it.khsItemId !== khsId);
    },

    async saveSubcontRate() {
        if (!this.canPerm('subcont_data', 'C') && !this.canPerm('subcont_data', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengatur harga subcont.');
            return;
        }
        if (this.isSubmitting) return;
        this.subcontRateFormError = '';

        const items = Array.isArray(this.formSubcontRate?.items) ? this.formSubcontRate.items : [];
        if (items.length === 0) {
            this.subcontRateFormError = 'Pilih minimal 1 item KHS referensi terlebih dahulu.';
            this.showToast(this.subcontRateFormError);
            return;
        }

        for (const it of items) {
            const raw = String(it.hargaSubcont ?? '').trim();
            const val = Number(raw.replace(',', '.'));
            if (raw === '' || !Number.isFinite(val) || val < 0) {
                this.subcontRateFormError = 'Harga Satuan Subcont untuk "' + it.designator + '" wajib diisi (>= 0).';
                this.showToast(this.subcontRateFormError);
                return;
            }
        }

        const baseTs = Date.now();
        let ratesToSave = items.map((it, idx) => ({
            id: it.existingId || ('SR-' + baseTs + '-' + idx),
            subcontId: this.selectedSubcontId,
            khsItemId: it.khsItemId,
            designator: it.designator,
            namaPekerjaan: it.namaPekerjaan,
            satuan: it.satuan,
            hargaSubcont: Number(String(it.hargaSubcont).replace(',', '.')) || 0
        }));

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let dbRows = ratesToSave.map(r => this.mapSubcontRateToDb(r));
                let saved;
                try {
                    saved = await this.upsertRows('subcont_rates', dbRows, 'id');
                } catch (firstErr) {
                    const errMsg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (errMsg.includes('uuid') || errMsg.includes('22p02')) {
                        ratesToSave = ratesToSave.map(row => ({
                            ...row,
                            id: row.id.startsWith('SR-') ? this.generateUuidFallback() : row.id
                        }));
                        dbRows = ratesToSave.map(r => this.mapSubcontRateToDb(r));
                        saved = await this.upsertRows('subcont_rates', dbRows, 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    ratesToSave = saved.map(r => this.mapSubcontRateFromDb(r));
                }
            }

            if (!Array.isArray(this.subcontRates)) this.subcontRates = [];
            ratesToSave.forEach(rate => {
                const idx = this.subcontRates.findIndex(r => r.id === rate.id);
                if (idx !== -1) this.subcontRates[idx] = rate;
                else this.subcontRates.push(rate);
            });

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.subcontRateFormError = '';
            this.activeModal = '';
            this.showToast(ratesToSave.length + ' Harga satuan Subcont tersimpan ke Supabase.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.subcontRateFormError = 'Gagal simpan rate Subcont: ' + (err.message || err);
            this.showToast(this.subcontRateFormError);
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteSubcontRate(id) {
        if (!this.canPerm('subcont_data', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus harga subcont.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('subcont_rates', 'id', id);
            }
            this.subcontRates = (this.subcontRates || []).filter(r => r.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Harga satuan subcont berhasil dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus harga subcont: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MASTER PROJECT CRUD ---
    onFormProjectClientChange() {
        const list = typeof this.getFormProjectKhsVersions === 'function'
            ? this.getFormProjectKhsVersions()
            : (this.khsVersions || []).filter(v => v.clientId === this.formProject.clientId);
        const def = list.find(v => v.isDefault) || list[0];
        const nextVer = def ? def.id : '';
        this.formProject.khsVersionId = nextVer;
        this.$nextTick(() => {
            this.formProject.khsVersionId = nextVer;
        });
    },

    openNewProjectModal() {
        this.projectFormError = '';
        this.isSavingProject = false;
        this.modalTitle = 'Input Project Baru (Multi-Subcont & Versi KHS)';
        const defClient = this.clients?.[0]?.id || '';
        const clientVersions = (this.khsVersions || []).filter(v => v.clientId === defClient);
        const defVers = clientVersions.find(v => v.isDefault)?.id || clientVersions[0]?.id || '';
        this.formProject = {
            masa: '',
            startDate: '',
            finishDate: '',
            tipe: '',
            kodeProject: '',
            noPO: '',
            clientId: defClient,
            khsVersionId: defVers,
            region: this.getDefaultUserRegion(),
            projectName: '',
            subcontIds: [],
            segments: []
        };
        this.activeModal = 'project';
        this.$nextTick(() => {
            this.formProject.khsVersionId = defVers;
            this.scheduleIconRefresh();
        });
    },

    async saveNewProject() {
        if (!this.canPerm('project_create', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menambah project.');
            return;
        }
        if (this.isSavingProject) return;
        this.projectFormError = '';

        const kode = (this.formProject.kodeProject || '').trim();
        const noPO = (this.formProject.noPO || '').trim();
        const region = (this.formProject.region || '').trim();
        const projectName = (this.formProject.projectName || '').trim();
        const tipe = this.normalizeProjectTipe(this.formProject.tipe);

        if (!kode || !noPO || !region || !projectName) {
            this.projectFormError = 'Kode Project, Nomor PO, Area/Region, dan Nama Project wajib diisi.';
            this.showToast(this.projectFormError);
            return;
        }
        if (this.isRegionRestricted() && !this.isRegionAllowed(region)) {
            this.projectFormError = 'Area / Region harus sesuai wilayah akses Anda (' + this.getUserAllowedRegions().join(', ') + ').';
            this.showToast(this.projectFormError);
            return;
        }

        const duplicateInLocal = (this.masterProject || []).some(p => (p.kodeProject || '').trim().toLowerCase() === kode.toLowerCase());
        const duplicateInGlobal = this._allProjectMetaMap && Object.keys(this._allProjectMetaMap).some(k => k.trim().toLowerCase() === kode.toLowerCase());
        if (duplicateInLocal || duplicateInGlobal) {
            this.projectFormError = 'Kode Project "' + kode + '" sudah terdaftar di Master Project.';
            this.showToast(this.projectFormError);
            return;
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (!supabaseClient) {
            this.projectFormError = 'Koneksi Supabase belum aktif. Silakan cek pengaturan Supabase.';
            this.showToast(this.projectFormError);
            return;
        }

        let payload = {
            ...this.formProject,
            masa: this.formProject.masa || '',
            startDate: this.formProject.startDate || '',
            finishDate: this.formProject.finishDate || '',
            tipe,
            kodeProject: kode,
            noPO,
            region,
            projectName,
            subcontIds: [...(this.formProject.subcontIds || [])],
            segments: [...(this.formProject.segments || [])],
            statusPermit: '01. TIDAK PERLU PERMIT',
            statusSnd: '01. BELUM MULAI'
        };

        this.isSavingProject = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            let dbRow = this.mapProjectToDb(payload, false);
            let { data, error } = await supabaseClient
                .from('master_projects')
                .insert(dbRow)
                .select()
                .single();

            if (error && (String(error.message || '').includes('tipe') || String(error.message || '').includes('status_permit') || String(error.message || '').includes('status_snd') || String(error.message || '').includes('start_date') || String(error.message || '').includes('finish_date') || String(error.message || '').includes('schema cache'))) {
                dbRow = this.stripLegacyProjectCols(dbRow);
                const retryCols = await supabaseClient
                    .from('master_projects')
                    .insert(dbRow)
                    .select()
                    .single();
                data = retryCols.data;
                error = retryCols.error;
            }

            if (error && (error.code === '23502' || (error.message && error.message.toLowerCase().includes('null value in column "id"')))) {
                dbRow = { ...dbRow, id: this.generateUuidFallback() };
                const retryRes = await supabaseClient
                    .from('master_projects')
                    .insert(dbRow)
                    .select()
                    .single();
                data = retryRes.data;
                error = retryRes.error;
            }

            if (error) {
                if (error.code === '23505') {
                    throw new Error('Kode Project "' + kode + '" sudah ada di database Supabase.');
                }
                throw error;
            }
            if (!data) {
                throw new Error('Data tidak tersimpan di database. Periksa RLS policy tabel master_projects.');
            }

            const mapped = this.mapProjectFromDb(data);
            payload = {
                ...mapped,
                tipe: this.normalizeProjectTipe(mapped.tipe || tipe),
                statusPermit: mapped.statusPermit || 'BELUM MULAI',
                statusSnd: mapped.statusSnd || 'BELUM MULAI'
            };
            if (!this._allProjectMetaMap) this._allProjectMetaMap = {};
            this._allProjectMetaMap[payload.kodeProject] = { region: payload.region || '', noPO: payload.noPO || '' };

            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            this.masterProject.unshift(payload);
            this.selectedBoqProject = kode;
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

            const subNames = payload.subcontIds.map(id => this.getSubcontName(id)).join(', ') || 'Belum ditentukan';
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'NEW_PROJECT',
                title: 'Project Baru Diinput: ' + payload.projectName,
                nominal: 0,
                detail: 'Kode: ' + kode + ' • Area: ' + payload.region + ' • PO: ' + (payload.noPO || '-') + ' • Tim Subcont: ' + subNames,
                timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                isRead: false,
                targetRoles: ['ACC', 'BOD', 'DC', 'WH', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };

            let notifSaved = true;
            try {
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id');
            } catch (notifErr) {
                const msg = String(notifErr?.message || notifErr || '');
                if (msg.includes('uuid') || msg.includes('22P02') || msg.includes('timestamp') || msg.includes('22007')) {
                    try {
                        const fallbackNotif = {
                            ...notif,
                            id: (msg.includes('uuid') || msg.includes('22P02')) ? this.generateUuidFallback() : notif.id,
                            timestamp: (msg.includes('timestamp') || msg.includes('22007')) ? new Date().toISOString() : notif.timestamp
                        };
                        await this.upsertRows('notifications', [this.mapNotificationToDb(fallbackNotif)], 'id');
                        notif.id = fallbackNotif.id;
                        notif.timestamp = fallbackNotif.timestamp;
                    } catch (_) {
                        notifSaved = false;
                    }
                } else {
                    notifSaved = false;
                }
            }

            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            this.projectFormError = '';
            this.activeModal = '';

            this.showToast(
                notifSaved
                    ? ('Project "' + kode + '" & notifikasi ke divisi terkait tersimpan di Supabase!')
                    : ('Project "' + kode + '" tersimpan di Supabase (notifikasi tertunda).')
            );
            this.scheduleIconRefresh();
        } catch (err) {
            console.error('saveNewProject error:', err);
            this.projectFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
            this.showToast(this.projectFormError);
        } finally {
            this.isSavingProject = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async updateProjectDirect(prj, toastMsg = '') {
        if (!prj) return false;
        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (supabaseClient) {
            this.isLocalPushing = true;
            this.isSyncingSupabase = true;
            try {
                let dbPayload = this.mapProjectToDb(prj, false);
                const runSave = async (payloadObj) => {
                    if (prj.id) {
                        return await supabaseClient
                            .from('master_projects')
                            .update(payloadObj)
                            .eq('id', prj.id)
                            .select()
                            .single();
                    }
                    let res = await supabaseClient
                        .from('master_projects')
                        .update(payloadObj)
                        .eq('kode_project', prj.kodeProject)
                        .select()
                        .maybeSingle();

                    if (!res.error && !res.data) {
                        res = await supabaseClient
                            .from('master_projects')
                            .upsert(payloadObj, { onConflict: 'kode_project' })
                            .select()
                            .single();
                    }
                    return res;
                };

                let res = await runSave(dbPayload);
                if (res.error && (String(res.error.message || '').includes('tipe') || String(res.error.message || '').includes('status_permit') || String(res.error.message || '').includes('status_snd') || String(res.error.message || '').includes('start_date') || String(res.error.message || '').includes('finish_date') || String(res.error.message || '').includes('schema cache'))) {
                    res = await runSave(this.stripLegacyProjectCols(dbPayload));
                }

                if (res.error) throw res.error;
                if (!res.data) throw new Error('Baris tidak terupdate di database. Periksa RLS policy.');
                if (res.data.id) prj.id = res.data.id;
                prj.clientId = res.data.client_id || '';
                prj.khsVersionId = res.data.khs_version_id || '';
                if (Object.prototype.hasOwnProperty.call(res.data, 'tipe')) prj.tipe = this.normalizeProjectTipe(res.data.tipe);
                if (Object.prototype.hasOwnProperty.call(res.data, 'status_permit')) prj.statusPermit = (res.data.status_permit || '').trim();
                if (Object.prototype.hasOwnProperty.call(res.data, 'status_snd')) prj.statusSnd = (res.data.status_snd || '').trim();
                if (Object.prototype.hasOwnProperty.call(res.data, 'start_date')) prj.startDate = res.data.start_date ? String(res.data.start_date).slice(0, 10) : '';
                if (Object.prototype.hasOwnProperty.call(res.data, 'finish_date')) prj.finishDate = res.data.finish_date ? String(res.data.finish_date).slice(0, 10) : '';
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            } catch (err) {
                console.error('updateProjectDirect error:', err);
                this.showToast('Gagal menyimpan ke Supabase: ' + (err.message || 'Periksa koneksi / RLS'));
                return false;
            } finally {
                this.isSyncingSupabase = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        }
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
        if (toastMsg) this.showToast(toastMsg);
        return true;
    },

    async onProjectInlineTipeChange(prj, newTipe) {
        if (!this.canPerm('project_list', 'U')) {
            this.showToast('Akses ditolak: Role Anda hanya memiliki izin baca (Read-Only).');
            return;
        }
        const prevTipe = prj.tipe;
        prj.tipe = this.normalizeProjectTipe(newTipe);
        const ok = await this.updateProjectDirect(prj, 'Tipe ' + prj.kodeProject + ' disimpan ke Supabase');
        if (!ok) {
            prj.tipe = prevTipe;
        }
    },

    async onProjectInlineClientChange(prj, newClientId) {
        if (!this.canPerm('project_list', 'U')) {
            this.showToast('Akses ditolak: Role Anda hanya memiliki izin baca (Read-Only).');
            return;
        }
        const prevClientId = prj.clientId;
        const prevKhsVersionId = prj.khsVersionId;

        if (typeof newClientId === 'string') {
            prj.clientId = newClientId;
        }
        const versions = (this.khsVersions || []).filter(v => v.clientId === prj.clientId);
        const def = versions.find(v => v.isDefault) || versions[0];
        prj.khsVersionId = def ? def.id : '';

        const ok = await this.updateProjectDirect(prj, 'Klien & KHS ' + prj.kodeProject + ' disimpan ke Supabase');
        if (!ok) {
            prj.clientId = prevClientId;
            prj.khsVersionId = prevKhsVersionId;
        }
    },

    async onProjectInlineKhsChange(prj, newKhsVersionId) {
        if (!this.canPerm('project_list', 'U')) {
            this.showToast('Akses ditolak: Role Anda hanya memiliki izin baca (Read-Only).');
            return;
        }
        const prevKhsVersionId = prj.khsVersionId;
        prj.khsVersionId = newKhsVersionId || '';

        const ok = await this.updateProjectDirect(prj, 'Versi KHS ' + prj.kodeProject + ' disimpan ke Supabase');
        if (!ok) {
            prj.khsVersionId = prevKhsVersionId;
        }
    },

    openEditProjectModal(prj) {
        this.projectFormError = '';
        this.isSavingProject = false;
        this.modalTitle = 'Edit Project & No PO (' + prj.kodeProject + ')';
        this.formEditProject = {
            id: prj.id || '',
            oldKodeProject: prj.kodeProject,
            oldNoPO: prj.noPO || '',
            masa: prj.masa || '',
            startDate: prj.startDate || '',
            finishDate: prj.finishDate || '',
            tipe: this.normalizeProjectTipe(prj.tipe),
            kodeProject: prj.kodeProject,
            noPO: prj.noPO || '',
            region: prj.region || '',
            projectName: prj.projectName || ''
        };
        this.activeModal = 'edit-project';
        this.scheduleIconRefresh();
    },

    async saveEditProject() {
        if (!this.canPerm('project_list', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah project.');
            return;
        }
        if (this.isSavingProject) return;
        this.projectFormError = '';

        const prjId = this.formEditProject.id || '';
        const oldCode = this.formEditProject.oldKodeProject;
        const newCode = (this.formEditProject.kodeProject || '').trim();
        const oldPO = this.formEditProject.oldNoPO;
        const newPO = (this.formEditProject.noPO || '').trim();
        const newMasa = this.formEditProject.masa || '';
        const newStart = this.formEditProject.startDate || '';
        const newFinish = this.formEditProject.finishDate || '';
        const newTipe = this.normalizeProjectTipe(this.formEditProject.tipe);
        const newRegion = (this.formEditProject.region || '').trim();
        const newName = (this.formEditProject.projectName || '').trim();

        if (!newCode || !newName) {
            this.projectFormError = 'Kode Project dan Nama Project tidak boleh kosong.';
            this.showToast(this.projectFormError);
            return;
        }
        if (this.isRegionRestricted() && !this.isRegionAllowed(newRegion)) {
            this.projectFormError = 'Anda tidak dapat memindahkan project ke luar wilayah akses Anda (' + this.getUserAllowedRegions().join(', ') + ').';
            this.showToast(this.projectFormError);
            return;
        }

        const prj = (this.masterProject || []).find(p => (prjId && p.id === prjId) || p.kodeProject === oldCode);
        if (!prj) {
            this.projectFormError = 'Data project tidak ditemukan di state.';
            return;
        }

        if (newCode !== oldCode && (this.masterProject || []).some(p => p !== prj && p.kodeProject === newCode)) {
            this.projectFormError = 'Kode Project "' + newCode + '" sudah digunakan project lain!';
            this.showToast(this.projectFormError);
            return;
        }

        this.isSavingProject = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                this.isSyncingSupabase = true;

                const dbUpdate = {
                    masa: newMasa || null,
                    start_date: newStart || null,
                    finish_date: newFinish || null,
                    tipe: newTipe,
                    kode_project: newCode,
                    no_po: newPO || null,
                    client_id: prj.clientId || null,
                    khs_version_id: prj.khsVersionId || null,
                    region: newRegion || null,
                    project_name: newName,
                    subcont_ids: Array.isArray(prj.subcontIds) ? prj.subcontIds : []
                };

                let renamedAtomically = false;
                if (newCode !== oldCode) {
                    const { error: rpcErr } = await supabaseClient.rpc('rename_project_code', {
                        p_old_code: oldCode,
                        p_new_code: newCode,
                        p_new_name: newName
                    });
                    if (!rpcErr) {
                        renamedAtomically = true;
                    } else {
                        const rpcMsg = String(rpcErr.message || '').toLowerCase();
                        if (!rpcMsg.includes('does not exist') && !rpcMsg.includes('could not find the function')) {
                            throw rpcErr;
                        }
                    }
                }

                const lookupKode = renamedAtomically ? newCode : oldCode;
                const runUpdate = async (updObj) => prj.id
                    ? await supabaseClient.from('master_projects').update(updObj).eq('id', prj.id).select().single()
                    : await supabaseClient.from('master_projects').update(updObj).eq('kode_project', lookupKode).select().single();

                let res = await runUpdate(dbUpdate);
                if (res.error && (String(res.error.message || '').includes('tipe') || String(res.error.message || '').includes('start_date') || String(res.error.message || '').includes('finish_date') || String(res.error.message || '').includes('schema cache'))) {
                    const { tipe, start_date, finish_date, ...legacyUpd } = dbUpdate;
                    res = await runUpdate(legacyUpd);
                }

                if (res.error) {
                    if (res.error.code === '23503') {
                        throw new Error('Foreign key memblokir perubahan Kode Project. Jalankan SQL fungsi rename_project_code terlebih dahulu.');
                    }
                    throw res.error;
                }
                if (!res.data) throw new Error('Baris tidak terupdate di database. Periksa RLS policy.');
                if (res.data.id) prj.id = res.data.id;

                if (newCode !== oldCode && !renamedAtomically) {
                    const childUpdates = [
                        { table: 'project_boq_lines', payload: { kode_project: newCode } },
                        { table: 'subcont_boq_lines', payload: { kode_project: newCode } },
                        { table: 'adendum_logs', payload: { kode_project: newCode } },
                        { table: 'rekon_materials', payload: { kode_project: newCode } },
                        { table: 'warehouse_transactions', payload: { kode_project: newCode } },
                        { table: 'spk_documents', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'ba_rekon_documents', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'waspang_logs', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'subcont_invoices', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'project_doc_status', payload: { kode_project: newCode } },
                        { table: 'project_doc_logs', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'project_permit_logs', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'project_snd_logs', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'finance_transactions', payload: { kode_project: newCode } },
                        { table: 'client_ba_rekon_documents', payload: { kode_project: newCode, project_name: newName } },
                        { table: 'reimbursements', payload: { kode_project: newCode, project_name: newName } }
                    ];
                    await Promise.all(
                        childUpdates.map(async (u) => {
                            try {
                                await supabaseClient.from(u.table).update(u.payload).eq('kode_project', oldCode);
                            } catch (_) {}
                        })
                    );
                }

                if (oldPO && newPO !== oldPO) {
                    try {
                        await supabaseClient
                            .from('client_invoices')
                            .update({ no_po: newPO, lokasi_pekerjaan: newName, area: newRegion })
                            .eq('no_po', oldPO);
                    } catch (_) {}
                }

                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            }

            prj.masa = newMasa;
            prj.startDate = newStart;
            prj.finishDate = newFinish;
            prj.tipe = newTipe;
            prj.kodeProject = newCode;
            prj.noPO = newPO;
            prj.region = newRegion;
            prj.projectName = newName;

            if (!this._allProjectMetaMap) this._allProjectMetaMap = {};
            if (newCode !== oldCode) delete this._allProjectMetaMap[oldCode];
            this._allProjectMetaMap[newCode] = { region: newRegion, noPO: newPO };

            if (newCode !== oldCode) {
                (this.projectBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.subcontBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.adendumLogs || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.rekonMaterials || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.warehouseTransactions || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.spkDocuments || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.baRekonDocuments || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.waspangLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.subcontInvoices || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.projectDocStatus || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.docLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.permitLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.sndLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.financeTransactions || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.clientBaRekonDocuments || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.reimbursements || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });

                if (this.selectedBoqProject === oldCode) this.selectedBoqProject = newCode;
                if (this.selectedRekonProject === oldCode) this.selectedRekonProject = newCode;
                if (this.selectedClientRekonProject === oldCode) this.selectedClientRekonProject = newCode;
                if (this.selectedFinanceProject === oldCode) this.selectedFinanceProject = newCode;
                if (this.selectedDocProject === oldCode) this.selectedDocProject = newCode;
                if (this.docForm?.kodeProject === oldCode) this.docForm.kodeProject = newCode;
                if (this.selectedPermitProject === oldCode) this.selectedPermitProject = newCode;
                if (this.selectedSndProject === oldCode) this.selectedSndProject = newCode;
                if (this.permitForm?.kodeProject === oldCode) this.permitForm.kodeProject = newCode;
                if (this.sndForm?.kodeProject === oldCode) this.sndForm.kodeProject = newCode;
                if (this.subcontInvProjectFilter === oldCode) this.subcontInvProjectFilter = newCode;
                if (this.expandedSubcontSpkProject === oldCode) this.expandedSubcontSpkProject = newCode;
                if (this.waspangForm && this.waspangForm.kodeProject === oldCode) this.waspangForm.kodeProject = newCode;
                if (this.finTxFilter && this.finTxFilter.project === oldCode) this.finTxFilter.project = newCode;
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

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                await this.autoClosePoStatusIfMatched([newCode]);
            }
            this.projectFormError = '';
            this.activeModal = '';
            this.showToast('Data Project & No PO berhasil diperbarui di Supabase!');
            this.scheduleIconRefresh();
        } catch (err) {
            console.error('saveEditProject Supabase error:', err);
            this.projectFormError = 'Gagal update ke Supabase: ' + (err.message || err);
            this.showToast(this.projectFormError);
        } finally {
            this.isSavingProject = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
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

    async saveManageProjectSubconts() {
        if (!this.canPerm('project_list', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengelola subcont project.');
            return;
        }
        const prj = this.getProjectByCode(this.manageSubcontProject.kodeProject);
        if (!prj) return;
        const prevIds = [...(prj.subcontIds || [])];
        prj.subcontIds = [...(this.manageSubcontProject.subcontIds || [])];
        const ok = await this.updateProjectDirect(prj, 'Daftar Tim Subcont pada project tersimpan ke Supabase.');
        if (!ok) {
            prj.subcontIds = prevIds;
            return;
        }
        this.activeModal = '';
    },

    // --- IMPORT PROJECT DARI CSV ---
    async importProjectsFromCSV(event) {
        if (!this.canPerm('project_import', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin import CSV project.');
            if (event?.target) event.target.value = '';
            return;
        }
        const file = event?.target?.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            if (lines.length < 2) {
                this.showToast('File CSV kosong atau tidak memiliki baris data.');
                event.target.value = '';
                return;
            }

            const parseCsvLine = (line) => {
                const cols = [];
                let cur = '';
                let inQuote = false;
                for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (ch === '"') {
                        if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
                        else { inQuote = !inQuote; }
                    } else if ((ch === ',' || ch === ';') && !inQuote) {
                        cols.push(cur.trim());
                        cur = '';
                    } else {
                        cur += ch;
                    }
                }
                cols.push(cur.trim());
                return cols;
            };

            const normalizeCsvDate = (raw) => {
                const val = (raw || '').trim();
                if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
                const mSlashYmd = val.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
                if (mSlashYmd) {
                    return `${mSlashYmd[1]}-${mSlashYmd[2].padStart(2, '0')}-${mSlashYmd[3].padStart(2, '0')}`;
                }
                const mDmy = val.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
                if (mDmy) {
                    return `${mDmy[3]}-${mDmy[2].padStart(2, '0')}-${mDmy[1].padStart(2, '0')}`;
                }
                return '';
            };

            const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
            const findIdx = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));

            const idxKode = findIdx('kodeproject', 'kode', 'projectcode');
            const idxNama = findIdx('namaproject', 'projectname', 'lokasi', 'nama');
            const idxPO = findIdx('nopo', 'po');
            const idxRegion = findIdx('region', 'area');
            const idxMasa = findIdx('masa', 'tanggal', 'date');
            const idxStart = findIdx('start', 'startdate', 'mulai');
            const idxFinish = findIdx('finish', 'finishdate', 'selesai');
            const idxTipe = findIdx('tipe', 'type', 'jenisproject');
            const idxKlien = findIdx('klien', 'client');

            if (idxKode === -1 || idxNama === -1) {
                this.showToast('Header CSV minimal harus memiliki kolom "Kode Project" dan "Nama Project".');
                event.target.value = '';
                return;
            }

            const defClient = this.clients?.[0]?.id || 'CLI-YOFC';
            const defVers = (this.khsVersions || []).find(v => v.clientId === defClient && v.isDefault)?.id || '';
            const importedRows = [];
            let skippedOtherRegion = 0;

            for (let i = 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                const kode = (cols[idxKode] || '').trim();
                const nama = (cols[idxNama] || '').trim();
                if (!kode || !nama) continue;

                const rowRegion = idxRegion !== -1 && (cols[idxRegion] || '').trim()
                    ? cols[idxRegion].trim()
                    : this.getDefaultUserRegion();

                if (this.isRegionRestricted() && !this.isRegionAllowed(rowRegion)) {
                    skippedOtherRegion++;
                    continue;
                }

                let clientId = defClient;
                if (idxKlien !== -1 && cols[idxKlien]) {
                    const rawCli = cols[idxKlien].toLowerCase();
                    const foundCli = (this.clients || []).find(c => c.name.toLowerCase().includes(rawCli) || c.code.toLowerCase() === rawCli || c.id.toLowerCase() === rawCli);
                    if (foundCli) clientId = foundCli.id;
                }

                const existingPrj = (this.masterProject || []).find(p => p.kodeProject === kode);
                const masaVal = idxMasa !== -1 ? normalizeCsvDate(cols[idxMasa]) : '';
                const tipeVal = idxTipe !== -1
                    ? this.normalizeProjectTipe((cols[idxTipe] || '').replace(/^-$/, ''))
                    : this.normalizeProjectTipe(existingPrj?.tipe || '');
                const startVal = idxStart !== -1 ? normalizeCsvDate(cols[idxStart]) : (existingPrj?.startDate || '');
                const finishVal = idxFinish !== -1 ? normalizeCsvDate(cols[idxFinish]) : (existingPrj?.finishDate || '');
                importedRows.push({
                    masa: masaVal,
                    startDate: startVal,
                    finishDate: finishVal,
                    tipe: tipeVal,
                    kodeProject: kode,
                    noPO: idxPO !== -1 ? (cols[idxPO] || '').replace(/^-$/, '') : '',
                    clientId,
                    khsVersionId: (this.khsVersions || []).find(v => v.clientId === clientId && v.isDefault)?.id || defVers,
                    region: rowRegion,
                    projectName: nama,
                    subcontIds: existingPrj?.subcontIds?.length ? [...existingPrj.subcontIds] : [],
                    segments: existingPrj?.segments?.length ? [...existingPrj.segments] : [],
                    statusPermit: existingPrj?.statusPermit || '01. TIDAK PERLU PERMIT',
                    statusSnd: existingPrj?.statusSnd || '01. BELUM MULAI'
                });
            }

            if (importedRows.length === 0) {
                this.showToast(skippedOtherRegion > 0
                    ? ('Tidak ada project sesuai area Anda (' + this.userRegion() + '). ' + skippedOtherRegion + ' baris area lain dilewati.')
                    : 'Tidak ada baris project valid ditemukan di CSV.');
                event.target.value = '';
                return;
            }

            if (supabaseClient) {
                this.isLocalPushing = true;
                this.isSyncingSupabase = true;
                try {
                    const dbRows = importedRows.map(r => this.mapProjectToDb(r, false));
                    const saved = await this.upsertRows('master_projects', dbRows, 'kode_project');
                    saved.forEach(dbRow => {
                        const match = importedRows.find(x => x.kodeProject === dbRow.kode_project);
                        if (match && dbRow.id) match.id = dbRow.id;
                    });
                } finally {
                    this.isSyncingSupabase = false;
                    setTimeout(() => { this.isLocalPushing = false; }, 1000);
                }
            }

            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            if (!this._allProjectMetaMap) this._allProjectMetaMap = {};
            importedRows.forEach(imp => {
                this._allProjectMetaMap[imp.kodeProject] = { region: imp.region || '', noPO: imp.noPO || '' };
                const existing = this.masterProject.find(p => p.kodeProject === imp.kodeProject);
                if (existing) {
                    Object.assign(existing, {
                        ...imp,
                        id: imp.id || existing.id,
                        subcontIds: existing.subcontIds?.length ? existing.subcontIds : imp.subcontIds,
                        segments: existing.segments?.length ? existing.segments : imp.segments
                    });
                } else {
                    this.masterProject.unshift(imp);
                }
            });

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.lastCsvImport = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' (' + importedRows.length + ' project)';
            this.showToast(
                importedRows.length + ' Project (' + this.userRegion() + ') berhasil diimport!'
                + (skippedOtherRegion > 0 ? (' (' + skippedOtherRegion + ' baris area lain dilewati)') : '')
            );
        } catch (err) {
            console.error('importProjectsFromCSV error:', err);
            this.showToast('Gagal import CSV: ' + (err.message || err));
        } finally {
            event.target.value = '';
            this.scheduleIconRefresh();
        }
    },

    // --- FILTER, SORTING & PAGINATION MASTER PROJECT ---
    getMasterProjectYears() {
        const years = new Set();
        (this.masterProject || []).forEach(p => {
            const effMasa = this.getProjectEffectiveMasa(p);
            if (effMasa && effMasa.length >= 4) {
                const yr = effMasa.slice(0, 4);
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
        this.masterProjectDisplayLimit = 30;
    },

    getFilteredMasterProjects() {
        const queryName = (this.masterProjectSearchName || '').trim().toLowerCase();
        const selMonth = this.masterProjectFilterMonth || 'ALL';
        const selYear = this.masterProjectFilterYear || 'ALL';
        const sortMode = this.masterProjectSortMasa || 'NONE';
        const regKey = this.userRegionName || '';
        const cacheKey = 'filtMPrj:' + queryName + ':' + selMonth + ':' + selYear + ':' + sortMode + ':' + regKey;

        return this.memoizeFrame(cacheKey, () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            const restricted = this.isRegionRestricted();

            const filtered = list.filter(prj => {
                if (!prj) return false;
                if (restricted && !this.isRegionAllowed(prj.region)) return false;

                if (queryName) {
                    const nameMatch = (prj.projectName || '').toLowerCase().includes(queryName)
                        || (prj.kodeProject || '').toLowerCase().includes(queryName)
                        || (prj.noPO || '').toLowerCase().includes(queryName)
                        || (prj.tipe || '').toLowerCase().includes(queryName);
                    if (!nameMatch) return false;
                }

                if (selYear !== 'ALL' || selMonth !== 'ALL') {
                    const masaStr = this.getProjectEffectiveMasa(prj);
                    const prjYear = masaStr.slice(0, 4);
                    const prjMonth = masaStr.slice(5, 7);
                    if (selYear !== 'ALL' && prjYear !== selYear) return false;
                    if (selMonth !== 'ALL' && prjMonth !== selMonth) return false;
                }
                return true;
            });

            if (sortMode === 'ASC' || sortMode === 'DESC') {
                return [...filtered].sort((a, b) => {
                    const ma = this.getProjectEffectiveMasa(a);
                    const mb = this.getProjectEffectiveMasa(b);
                    if (!ma && !mb) return 0;
                    if (!ma) return 1;
                    if (!mb) return -1;

                    const ymA = ma.slice(0, 7);
                    const ymB = mb.slice(0, 7);
                    const cmp = ymA !== ymB ? ymA.localeCompare(ymB) : ma.localeCompare(mb);
                    return sortMode === 'ASC' ? cmp : -cmp;
                });
            }

            return this.sortProjectsNewestFirst(filtered);
        });
    },

    getVisibleMasterProjects() {
        return this.getFilteredMasterProjects().slice(0, this.masterProjectDisplayLimit || 30);
    },

    loadMoreMasterProjects() {
        this.masterProjectDisplayLimit = (this.masterProjectDisplayLimit || 30) + 30;
        this.scheduleIconRefresh();
    },

    showAllMasterProjects() {
        this.masterProjectDisplayLimit = this.getFilteredMasterProjects().length || 9999;
        this.scheduleIconRefresh();
    },

    // --- MENU: UPDATE PERMIT (KHUSUS PROJECT BERTIPE PERMIT) ---
    getFilteredPermitProjects() {
        const selPrj = this.selectedPermitProject || '';
        const selSt = this.permitFilterStatus || 'ALL';
        return this.memoizeFrame('filtPrmPrj:' + selPrj + ':' + selSt, () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            return list.filter(p => {
                if (!p || !this.isPermitProject(p)) return false;
                if (selPrj && selPrj !== 'ALL' && p.kodeProject !== selPrj) return false;
                const st = this.getProjectStatusPermit(p);
                if (selSt !== 'ALL' && st !== selSt) return false;
                return true;
            });
        });
    },

    getVisiblePermitProjects() {
        return this.getFilteredPermitProjects().slice(0, this.permitProjectDisplayLimit || 30);
    },

    loadMorePermitProjects() {
        this.permitProjectDisplayLimit = (this.permitProjectDisplayLimit || 30) + 30;
        this.scheduleIconRefresh();
    },

    showAllPermitProjects() {
        this.permitProjectDisplayLimit = this.getFilteredPermitProjects().length || 9999;
        this.scheduleIconRefresh();
    },

    getPermitSummaryStats() {
        return this.memoizeFrame('permitStats', () => {
            const list = (Array.isArray(this.masterProject) ? this.masterProject : []).filter(p => this.isPermitProject(p));
            let belumMulai = 0;
            let onProgress = 0;
            let kendala = 0;
            let approved = 0;
            list.forEach(p => {
                const st = String(this.getProjectStatusPermit(p) || '').toUpperCase();
                if (st === '' || st.includes('BELUM MULAI') || st.includes('TIDAK PERLU')) {
                    belumMulai++;
                } else if (
                    st.includes('APPROVE')
                    || st.includes('TERBIT')
                    || st.includes('DOCUMENT KIRIM')
                    || st.includes('CLOSED')
                ) {
                    approved++;
                } else if (st.includes('REVISI') || st.includes('KENDALA') || st.includes('RENEGO')) {
                    kendala++;
                } else {
                    onProgress++;
                }
            });
            return { total: list.length, belumMulai, onProgress, kendala, approved };
        });
    },

    mapLegacyPermitStatus(raw) {
        const st = String(raw || '').trim();
        if (!st || st === 'BELUM MULAI') return '02. BA OPEN';
        if ((this.permitStatusOptions || []).includes(st)) return st;
        const legacyMap = {
            'SURVEY PERIZINAN': '02. BA OPEN',
            'PENGAJUAN PERMIT': '05. PENGAJUAN DONASI',
            'PROSES VERIFIKASI / REKOM': '03. PROSES VERIFIKASI',
            'REVISI / KENDALA': '06. RENEGO DONASI',
            'PERMIT APPROVED / TERBIT': '09. PERMIT APPROVE',
            'TIDAK PERLU PERMIT': '01. TIDAK PERLU PERMIT'
        };
        return legacyMap[st.toUpperCase()] || '02. BA OPEN';
    },

    onPermitFormProjectChange() {
        const kode = this.permitForm?.kodeProject || '';
        if (!kode) return;
        const cur = this.getProjectStatusPermit(this.getProjectByCode(kode) || kode);
        this.permitForm.status = this.mapLegacyPermitStatus(cur);
        this.selectedPermitProject = kode;
        this.permitDisplayLimit = 40;
    },

    selectProjectForPermit(prj) {
        if (!prj) return;
        this.permitForm.kodeProject = prj.kodeProject;
        this.onPermitFormProjectChange();
        this.scheduleIconRefresh();
    },

    getPermitLatestLogForProject(kodeProject) {
        if (!kodeProject) return null;
        return (this.permitLogs || []).find(l => l && l.kodeProject === kodeProject) || null;
    },

    getFilteredPermitLogs() {
        const filterCode = (this.selectedPermitProject && this.selectedPermitProject !== 'ALL')
            ? this.selectedPermitProject
            : '';
        const selSt = this.permitFilterStatus || 'ALL';
        return this.memoizeFrame('filtPrmLogs:' + filterCode + ':' + selSt, () => {
            const list = Array.isArray(this.permitLogs) ? this.permitLogs : [];
            return list.filter(l => {
                if (!l) return false;
                const p = this.getProjectByCode(l.kodeProject);
                if (p && !this.isPermitProject(p)) return false;
                if (filterCode && l.kodeProject !== filterCode) return false;
                if (selSt !== 'ALL' && l.status !== selSt) return false;
                return true;
            });
        });
    },

    getVisiblePermitLogs() {
        return this.getFilteredPermitLogs().slice(0, this.permitDisplayLimit || 40);
    },

    loadMorePermitLogs() {
        this.permitDisplayLimit = (this.permitDisplayLimit || 40) + 40;
        this.scheduleIconRefresh();
    },

    showAllPermitLogs() {
        this.permitDisplayLimit = this.getFilteredPermitLogs().length || 9999;
        this.scheduleIconRefresh();
    },

    async savePermitUpdate() {
        if (!this.canPerm('permit_update', 'C') && !this.canPerm('permit_update', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin memperbarui Status Permit.');
            return;
        }
        if (this.isSubmitting) return;
        const kodeProject = (this.permitForm?.kodeProject || '').trim();
        const status = (this.permitForm?.status || '').trim();
        const prj = this.getProjectByCode(kodeProject);
        if (!kodeProject || !prj) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (!this.isPermitProject(prj)) {
            this.showToast('Menu Update Permit hanya diperuntukkan bagi project bertipe Permit.');
            return;
        }
        if (!status) {
            this.showToast('Pilih Status Permit terlebih dahulu.');
            return;
        }

        const prevStatus = prj.statusPermit || '';
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const newLog = {
            id: 'PRM-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            tanggal: this.permitForm.tanggal || new Date().toISOString().split('T')[0],
            kodeProject,
            projectName: prj.projectName || kodeProject,
            status,
            keterangan: (this.permitForm.keterangan || '').trim(),
            attachmentUrl: this.permitForm.attachmentUrl || '',
            attachmentName: this.permitForm.attachmentName || '',
            updatedBy: this.currentUser || 'Project User',
            updatedAt: nowStr
        };

        this.isSubmitting = true;
        try {
            prj.statusPermit = status;
            if (supabaseClient) {
                this.isLocalPushing = true;
                try {
                    await this.upsertRows('project_permit_logs', [this.mapPermitLogToDb(newLog)], 'id');
                } catch (logErr) {
                    const msg = String(logErr?.message || logErr || '');
                    if (!msg.includes('does not exist') && !msg.includes('schema cache')) {
                        throw logErr;
                    }
                }
                await this.updateProjectDirect(prj);
            }
            if (!Array.isArray(this.permitLogs)) this.permitLogs = [];
            this.permitLogs.unshift(newLog);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.permitForm.keterangan = '';
            this.permitForm.attachmentUrl = '';
            this.permitForm.attachmentName = '';
            this.showToast('Status Permit ' + kodeProject + ' diperbarui ke: ' + status);
            this.scheduleIconRefresh();
        } catch (err) {
            prj.statusPermit = prevStatus;
            this.showToast('Gagal simpan Update Permit: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deletePermitLog(logId) {
        if (!this.canPerm('permit_update', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus log Permit.');
            return;
        }
        const target = (this.permitLogs || []).find(l => l && l.id === logId);
        if (!target) return;

        try {
            this.permitLogs = (this.permitLogs || []).filter(l => l && l.id !== logId);
            const prj = this.getProjectByCode(target.kodeProject);
            if (prj) {
                const nextLatest = this.getPermitLatestLogForProject(target.kodeProject);
                prj.statusPermit = nextLatest ? nextLatest.status : '01. TIDAK PERLU PERMIT';
            }
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('project_permit_logs', 'id', logId);
                if (prj) await this.updateProjectDirect(prj);
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Log Permit berhasil dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal menghapus log Permit: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MENU: UPDATE SND ---
    getFilteredSndProjects() {
        const selPrj = this.selectedSndProject || '';
        const selSt = this.sndFilterStatus || 'ALL';
        return this.memoizeFrame('filtSndPrj:' + selPrj + ':' + selSt, () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            return list.filter(p => {
                if (!p) return false;
                if (selPrj && selPrj !== 'ALL' && p.kodeProject !== selPrj) return false;
                const st = this.getProjectStatusSnd(p);
                if (selSt !== 'ALL' && st !== selSt) return false;
                return true;
            });
        });
    },

    getVisibleSndProjects() {
        return this.getFilteredSndProjects().slice(0, this.sndProjectDisplayLimit || 30);
    },

    loadMoreSndProjects() {
        this.sndProjectDisplayLimit = (this.sndProjectDisplayLimit || 30) + 30;
        this.scheduleIconRefresh();
    },

    showAllSndProjects() {
        this.sndProjectDisplayLimit = this.getFilteredSndProjects().length || 9999;
        this.scheduleIconRefresh();
    },

    getSndSummaryStats() {
        return this.memoizeFrame('sndStats', () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            let belumMulai = 0;
            let onProgress = 0;
            let revisi = 0;
            let approved = 0;
            list.forEach(p => {
                const st = String(this.getProjectStatusSnd(p) || '').toUpperCase();
                if (
                    st.includes('APPROVE')
                    || st.includes('FINAL')
                    || st.includes('AS-BUILT')
                    || st.includes('CLOSED')
                    || st.includes('(ABD)')
                ) {
                    approved++;
                } else if (st.includes('REVISI')) {
                    revisi++;
                } else if (!st || st.includes('BELUM MULAI')) {
                    belumMulai++;
                } else {
                    onProgress++;
                }
            });
            return { total: list.length, belumMulai, onProgress, revisi, approved };
        });
    },

    mapLegacySndStatus(raw) {
        const st = String(raw || '').trim();
        if (!st || st === 'BELUM MULAI' || st === '01.BELUM MULAI' || st === '01. BELUM MULAI') return '02.SURVEY LAPANGAN';
        if ((this.sndStatusOptions || []).includes(st)) return st;
        const legacyMap = {
            'SURVEY LAPANGAN': '02.SURVEY LAPANGAN',
            'DRAFTING / DESIGN': '03.SND KASAR',
            'REVIEW KLIEN': '05.REVIEW DESIGN',
            'REVISI DESIGN': '06.REVISI DESIGN',
            'SND APPROVED / FINAL': '07.SND APPROVE (APD)',
            'AS-BUILT DRAWING (ABD)': '11.AS-BUILT DRAWING'
        };
        return legacyMap[st.toUpperCase()] || '02.SURVEY LAPANGAN';
    },

    onSndFormProjectChange() {
        const kode = this.sndForm?.kodeProject || '';
        if (!kode) return;
        const cur = this.getProjectStatusSnd(this.getProjectByCode(kode) || kode);
        this.sndForm.status = this.mapLegacySndStatus(cur);
        this.selectedSndProject = kode;
        this.sndDisplayLimit = 40;
    },

    selectProjectForSnd(prj) {
        if (!prj) return;
        this.sndForm.kodeProject = prj.kodeProject;
        this.onSndFormProjectChange();
        this.scheduleIconRefresh();
    },

    getSndLatestLogForProject(kodeProject) {
        if (!kodeProject) return null;
        return (this.sndLogs || []).find(l => l && l.kodeProject === kodeProject) || null;
    },

    getFilteredSndLogs() {
        const filterCode = (this.selectedSndProject && this.selectedSndProject !== 'ALL')
            ? this.selectedSndProject
            : '';
        const selSt = this.sndFilterStatus || 'ALL';
        return this.memoizeFrame('filtSndLogs:' + filterCode + ':' + selSt, () => {
            const list = Array.isArray(this.sndLogs) ? this.sndLogs : [];
            return list.filter(l => {
                if (!l) return false;
                if (filterCode && l.kodeProject !== filterCode) return false;
                if (selSt !== 'ALL' && l.status !== selSt) return false;
                return true;
            });
        });
    },

    getVisibleSndLogs() {
        return this.getFilteredSndLogs().slice(0, this.sndDisplayLimit || 40);
    },

    loadMoreSndLogs() {
        this.sndDisplayLimit = (this.sndDisplayLimit || 40) + 40;
        this.scheduleIconRefresh();
    },

    showAllSndLogs() {
        this.sndDisplayLimit = this.getFilteredSndLogs().length || 9999;
        this.scheduleIconRefresh();
    },

    async saveSndUpdate() {
        if (!this.canPerm('snd_update', 'C') && !this.canPerm('snd_update', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin memperbarui Status SND.');
            return;
        }
        if (this.isSubmitting) return;
        const kodeProject = (this.sndForm?.kodeProject || '').trim();
        const status = (this.sndForm?.status || '').trim();
        const prj = this.getProjectByCode(kodeProject);
        if (!kodeProject || !prj) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (!status) {
            this.showToast('Pilih Status SND terlebih dahulu.');
            return;
        }

        const prevStatus = prj.statusSnd || '';
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const newLog = {
            id: 'SND-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            tanggal: this.sndForm.tanggal || new Date().toISOString().split('T')[0],
            kodeProject,
            projectName: prj.projectName || kodeProject,
            status,
            keterangan: (this.sndForm.keterangan || '').trim(),
            attachmentUrl: this.sndForm.attachmentUrl || '',
            attachmentName: this.sndForm.attachmentName || '',
            updatedBy: this.currentUser || 'Project User',
            updatedAt: nowStr
        };

        this.isSubmitting = true;
        try {
            prj.statusSnd = status;
            if (supabaseClient) {
                this.isLocalPushing = true;
                try {
                    await this.upsertRows('project_snd_logs', [this.mapSndLogToDb(newLog)], 'id');
                } catch (logErr) {
                    const msg = String(logErr?.message || logErr || '');
                    if (!msg.includes('does not exist') && !msg.includes('schema cache')) {
                        throw logErr;
                    }
                }
                await this.updateProjectDirect(prj);
            }
            if (!Array.isArray(this.sndLogs)) this.sndLogs = [];
            this.sndLogs.unshift(newLog);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.sndForm.keterangan = '';
            this.sndForm.attachmentUrl = '';
            this.sndForm.attachmentName = '';
            this.showToast('Status SND ' + kodeProject + ' diperbarui ke: ' + status);
            this.scheduleIconRefresh();
        } catch (err) {
            prj.statusSnd = prevStatus;
            this.showToast('Gagal simpan Update SND: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteSndLog(logId) {
        if (!this.canPerm('snd_update', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus log SND.');
            return;
        }
        const target = (this.sndLogs || []).find(l => l && l.id === logId);
        if (!target) return;

        try {
            this.sndLogs = (this.sndLogs || []).filter(l => l && l.id !== logId);
            const prj = this.getProjectByCode(target.kodeProject);
            if (prj) {
                const nextLatest = this.getSndLatestLogForProject(target.kodeProject);
                prj.statusSnd = nextLatest ? nextLatest.status : '01. BELUM MULAI';
            }
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('project_snd_logs', 'id', logId);
                if (prj) await this.updateProjectDirect(prj);
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Log SND berhasil dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal menghapus log SND: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MENU: UPDATE DOKUMEN PROJECT (DOCUMENT CONTROL TRACKER) ---
    getFilteredDocControlProjects() {
        const selPrj = this.selectedDocProject || '';
        const selSt = this.docFilterStatus || 'ALL';
        const selPo = this.docFilterPoStatus || 'ALL';
        return this.memoizeFrame('filtDocPrj:' + selPrj + ':' + selSt + ':' + selPo, () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            return list.filter(p => {
                if (!p) return false;
                if (selPrj && selPrj !== 'ALL' && p.kodeProject !== selPrj) return false;
                const st = this.getProjectStatusDoc(p.kodeProject);
                if (selSt !== 'ALL' && st !== selSt) return false;
                const po = this.getProjectStatusPo(p.kodeProject);
                if (selPo === 'EMPTY' && po) return false;
                else if (selPo !== 'ALL' && selPo !== 'EMPTY' && po !== selPo) return false;
                return true;
            });
        });
    },

    getVisibleDocControlProjects() {
        return this.getFilteredDocControlProjects().slice(0, this.docProjectDisplayLimit || 30);
    },

    loadMoreDocControlProjects() {
        this.docProjectDisplayLimit = (this.docProjectDisplayLimit || 30) + 30;
        this.scheduleIconRefresh();
    },

    showAllDocControlProjects() {
        this.docProjectDisplayLimit = this.getFilteredDocControlProjects().length || 9999;
        this.scheduleIconRefresh();
    },

    getDocStatusBucketKey(status) {
        const norm = typeof this.normalizeDocStatus === 'function'
            ? this.normalizeDocStatus(status)
            : String(status || '').trim().toUpperCase();
        if (['PERMIT', 'SURVEY', 'DESIGN', 'DRM', 'DELIVERY'].includes(norm)) return 'plan';
        if (norm === 'FAC |BAST FINAL') return 'fac';
        if (norm === 'CLOSED DOCUMENT') return 'closedDc';
        if (norm === 'RECON ACM YOFC') return 'recon';
        if (norm === 'VERIF PUSAT') return 'verif';
        if (norm === 'PAC |BAST I') return 'pac';
        if (norm === 'ONGOING DOC PROJECT' || norm === 'ONGOING') return 'ongoing';
        if (norm === 'MENUNGGU FORM OPNAME') return 'opname';
        if (norm === 'TTD KLIEN') return 'ttd';
        if (norm === 'RFSC') return 'rfsc';
        if (norm === 'PRA ATP') return 'praAtp';
        if (norm === 'ATP') return 'atp';
        if (norm === 'IMPLEMENTASI') return 'impl';
        return 'belum';
    },

    getDocPoStatusBucketKey(statusPo) {
        const raw = String(statusPo || '').trim().toUpperCase();
        if (raw === 'CLOSED PO') return 'closedPo';
        if (raw === 'SUDAH PO') return 'sudahPo';
        if (raw === 'BELUM PO') return 'belumPo';
        return 'emptyPo';
    },

    getDocSummaryStats() {
        return this.memoizeFrame('docTrackerStats', () => {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            const stats = {
                total: 0,
                plan: 0,
                belum: 0,
                impl: 0,
                praAtp: 0,
                atp: 0,
                ongoing: 0,
                opname: 0,
                ttd: 0,
                rfsc: 0,
                recon: 0,
                verif: 0,
                pac: 0,
                fac: 0,
                closedDc: 0,
                poBelum: 0,
                poSudah: 0,
                poClosed: 0
            };

            list.forEach(p => {
                if (!p) return;
                const stDoc = this.getProjectStatusDoc(p.kodeProject);
                const isPlanExcluded = typeof this.isProjectExcludedFromTotalByPlan === 'function'
                    && this.isProjectExcludedFromTotalByPlan(p, stDoc);
                if (isPlanExcluded) {
                    stats.plan += 1;
                    return;
                }
                stats.total += 1;
                const key = this.getDocStatusBucketKey(stDoc);
                if (Object.prototype.hasOwnProperty.call(stats, key)) {
                    stats[key] += 1;
                }
                const poKey = this.getDocPoStatusBucketKey(this.getProjectStatusPo(p.kodeProject));
                if (poKey === 'closedPo') stats.poClosed += 1;
                else if (poKey === 'sudahPo') stats.poSudah += 1;
                else if (poKey === 'belumPo') stats.poBelum += 1;
            });

            return stats;
        });
    },
    openDocStatusProjectsModal(bucketKey, statusLabel) {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        const matched = list.filter(p => {
            if (!p) return false;
            const stDoc = this.getProjectStatusDoc(p.kodeProject);
            const isPlanExcl = typeof this.isProjectExcludedFromTotalByPlan === 'function'
                && this.isProjectExcludedFromTotalByPlan(p, stDoc);
            if (bucketKey === 'plan') return isPlanExcl;
            if (isPlanExcl) return false;
            if (bucketKey === 'ALL') return true;
            return this.getDocStatusBucketKey(stDoc) === bucketKey;
        });

        this.docStatusModal = {
            title: statusLabel || 'Semua Status',
            statusKey: bucketKey,
            search: '',
            showFinanceCols: false,
            projects: matched.map(p => ({
                kodeProject: p.kodeProject || '',
                projectName: p.projectName || '-',
                region: p.region || '-',
                statusDoc: this.getProjectStatusDoc(p.kodeProject)
            }))
        };
        this.modalTitle = 'Daftar Project • ' + (statusLabel || 'Semua') + ' (' + matched.length + ')';
        this.activeModal = 'doc-status-projects';
        this.scheduleIconRefresh();
    },

    openDocPoProjectsModal(poBucketKey, poLabel) {
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        const matched = list.filter(p => {
            if (!p) return false;
            const stDoc = this.getProjectStatusDoc(p.kodeProject);
            if (typeof this.isProjectExcludedFromTotalByPlan === 'function' && this.isProjectExcludedFromTotalByPlan(p, stDoc)) {
                return false;
            }
            return this.getDocPoStatusBucketKey(this.getProjectStatusPo(p.kodeProject)) === poBucketKey;
        });

        this.docStatusModal = {
            title: 'Status PO: ' + (poLabel || ''),
            statusKey: poBucketKey,
            search: '',
            showFinanceCols: false,
            projects: matched.map(p => ({
                kodeProject: p.kodeProject || '',
                projectName: p.projectName || '-',
                region: p.region || '-',
                statusDoc: this.getProjectStatusPo(p.kodeProject)
            }))
        };
        this.modalTitle = 'Daftar Project • Status PO: ' + (poLabel || '') + ' (' + matched.length + ')';
        this.activeModal = 'doc-status-projects';
        this.scheduleIconRefresh();
    },
    getFilteredDocStatusModalProjects() {
        const list = Array.isArray(this.docStatusModal?.projects) ? this.docStatusModal.projects : [];
        const q = (this.docStatusModal?.search || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(p =>
            (p.region || '').toLowerCase().includes(q)
            || (p.kodeProject || '').toLowerCase().includes(q)
            || (p.projectName || '').toLowerCase().includes(q)
        );
    },

    onDocFormProjectChange() {
        const kode = this.docForm?.kodeProject || '';
        if (!kode) return;
        const cur = this.getProjectStatusDoc(kode);
        if ((this.docStatusOptions || []).includes(cur)) {
            this.docForm.status = cur;
        } else {
            this.docForm.status = 'BELUM MULAI';
        }
        const curPo = this.getProjectStatusPo(kode);
        this.docForm.statusPo = (this.docPoStatusOptions || []).includes(curPo) ? curPo : '';
        this.selectedDocProject = kode;
        this.docDisplayLimit = 40;
    },

    selectProjectForDoc(prj) {
        if (!prj) return;
        this.docForm.kodeProject = prj.kodeProject;
        this.onDocFormProjectChange();
        this.scheduleIconRefresh();
    },

    getDocLatestLogForProject(kodeProject) {
        if (!kodeProject) return null;
        return (this.docLogs || []).find(l => l && l.kodeProject === kodeProject) || null;
    },

    getFilteredDocLogs() {
        const filterCode = (this.selectedDocProject && this.selectedDocProject !== 'ALL')
            ? this.selectedDocProject
            : '';
        const selSt = this.docFilterStatus || 'ALL';
        const selPo = this.docFilterPoStatus || 'ALL';
        return this.memoizeFrame('filtDocLogs:' + filterCode + ':' + selSt + ':' + selPo, () => {
            const list = Array.isArray(this.docLogs) ? this.docLogs : [];
            return list.filter(l => {
                if (!l) return false;
                if (filterCode && l.kodeProject !== filterCode) return false;
                if (selSt !== 'ALL' && l.status !== selSt) return false;
                if (selPo === 'EMPTY' && (l.statusPo || '')) return false;
                else if (selPo !== 'ALL' && selPo !== 'EMPTY' && (l.statusPo || '') !== selPo) return false;
                return true;
            });
        });
    },
    getVisibleDocLogs() {
        return this.getFilteredDocLogs().slice(0, this.docDisplayLimit || 40);
    },

    loadMoreDocLogs() {
        this.docDisplayLimit = (this.docDisplayLimit || 40) + 40;
        this.scheduleIconRefresh();
    },

    showAllDocLogs() {
        this.docDisplayLimit = this.getFilteredDocLogs().length || 9999;
        this.scheduleIconRefresh();
    },

    async saveDocUpdate() {
        const canDoc = typeof this.canEditDocStatus === 'function' ? this.canEditDocStatus() : (this.canPerm('doc_control', 'C') || this.canPerm('doc_control', 'U'));
        const canPo = typeof this.canEditDocPoStatus === 'function' ? this.canEditDocPoStatus() : (this.canPerm('doc_control', 'C') || this.canPerm('doc_control', 'U'));
        if (!canDoc && !canPo) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin memperbarui Status Dokumen maupun Status PO.');
            return;
        }
        if (this.isSubmitting) return;
        const kodeProject = (this.docForm?.kodeProject || '').trim();
        const prj = this.getProjectByCode(kodeProject);
        if (!kodeProject || !prj) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }

        const existingStatus = (this.projectDocStatus || []).find(x => x.kodeProject === kodeProject);
        const status = canDoc
            ? ((this.docForm?.status || '').trim() || 'BELUM MULAI')
            : (existingStatus?.status || this.getProjectStatusDoc(kodeProject) || 'BELUM MULAI');
        const inputPo = (this.docForm?.statusPo || '').trim();
        const isAutoClosed = typeof this.isProjectPoAutoClosed === 'function' && this.isProjectPoAutoClosed(kodeProject);
        const statusPo = isAutoClosed
            ? 'Closed PO'
            : (canPo ? inputPo : (existingStatus?.statusPo || this.getProjectStatusPo(kodeProject) || ''));

        if (canPo && !canDoc && !statusPo) {
            this.showToast('Pilih Status PO terlebih dahulu.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const newLog = {
            id: 'DOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            tanggal: this.docForm.tanggal || new Date().toISOString().split('T')[0],
            kodeProject,
            projectName: prj.projectName || kodeProject,
            status,
            statusPo,
            keterangan: (this.docForm.keterangan || '').trim(),
            attachmentUrl: this.docForm.attachmentUrl || '',
            attachmentName: this.docForm.attachmentName || '',
            updatedBy: this.currentUser || 'Document Control',
            updatedAt: nowStr
        };

        const prevStatus = existingStatus ? existingStatus.status : '';
        const prevStatusPo = existingStatus ? existingStatus.statusPo : '';
        const statusRow = existingStatus || { kodeProject, status, statusPo, updatedBy: '', updatedAt: '' };
        statusRow.status = status;
        statusRow.statusPo = statusPo;
        statusRow.updatedBy = newLog.updatedBy;
        statusRow.updatedAt = nowStr;

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(statusRow)], 'kode_project');
                try {
                    await this.upsertRows('project_doc_logs', [this.mapDocLogToDb(newLog)], 'id');
                } catch (logErr) {
                    const msg = String(logErr?.message || logErr || '');
                    if (!msg.includes('does not exist') && !msg.includes('schema cache')) {
                        throw logErr;
                    }
                }
            }
            if (!existingStatus) {
                if (!Array.isArray(this.projectDocStatus)) this.projectDocStatus = [];
                this.projectDocStatus.push(statusRow);
            }
            if (!Array.isArray(this.docLogs)) this.docLogs = [];
            this.docLogs.unshift(newLog);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

            this.docForm.keterangan = '';
            this.docForm.attachmentUrl = '';
            this.docForm.attachmentName = '';
            this.showToast('Status Dokumen (' + status + ') & PO (' + statusPo + ') pada ' + kodeProject + ' disimpan!');
            this.scheduleIconRefresh();
        } catch (err) {
            if (existingStatus) {
                existingStatus.status = prevStatus;
                existingStatus.statusPo = prevStatusPo;
            }
            this.showToast('Gagal simpan Update Dokumen: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteDocLog(logId) {
        if (!this.canPerm('doc_control', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus log Dokumen.');
            return;
        }
        const target = (this.docLogs || []).find(l => l && l.id === logId);
        if (!target) return;

        try {
            this.docLogs = (this.docLogs || []).filter(l => l && l.id !== logId);
            const nextLatest = this.getDocLatestLogForProject(target.kodeProject);
            const statusRow = (this.projectDocStatus || []).find(x => x.kodeProject === target.kodeProject);
            if (statusRow) {
                statusRow.status = nextLatest ? nextLatest.status : 'BELUM MULAI';
                if (nextLatest) {
                    statusRow.statusPo = nextLatest.statusPo || '';
                } else {
                    statusRow.statusPo = '';
                }
            }
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('project_doc_logs', 'id', logId);
                if (statusRow) {
                    await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(statusRow)], 'kode_project');
                }
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Log Dokumen berhasil dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal menghapus log Dokumen: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    }
};
