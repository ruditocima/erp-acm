function tgWaspangApp() {
    const base = acmErpApp();
    const baseLogin = base.login;
    const baseLogout = base.logout;
    const baseHandleFileUpload = base.handleFileUpload;

    return Object.assign(base, {
        tgInTelegram: false,
        tgChecking: true,
        tgLinked: false,
        tgInitData: '',
        tgUserPreview: null,
        tgStatusMessage: 'Menghubungkan dengan Telegram...',
        tgAllowedMutasiTypes: ['MASUK', 'KELUAR_SUBCONT', 'RETURN_SUBCONT'],
        tgPermitSubView: 'projects', // 'projects' | 'logs'
        idleTimeoutMs: 60 * 60 * 1000,
        idleWarningMs: 55 * 60 * 1000,
        tgOfflineQueue: [],
        tgFlushingQueue: false,

        loadTgOfflineQueue() {
            try {
                const raw = window.localStorage?.getItem('acm_tg_offline_outbox');
                const parsed = raw ? JSON.parse(raw) : [];
                this.tgOfflineQueue = Array.isArray(parsed) ? parsed : [];
            } catch (_) {
                this.tgOfflineQueue = [];
            }
        },

        saveTgOfflineQueue() {
            try {
                window.localStorage?.setItem('acm_tg_offline_outbox', JSON.stringify(this.tgOfflineQueue || []));
            } catch (_) {}
        },

        enqueueTgOfflineAction(kind, payload) {
            this.loadTgOfflineQueue();
            this.tgOfflineQueue.push({
                id: 'OUTBOX-' + Date.now(),
                kind,
                payload: JSON.parse(JSON.stringify(payload)),
                savedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
            });
            this.saveTgOfflineQueue();
        },

        async handleFileUpload(event, target) {
            if (navigator.onLine) {
                return await base.handleFileUpload.call(this, event, target);
            }
            const inputEl = event?.target;
            const file = inputEl?.files?.[0];
            if (!file) return;
            try {
                const payloadFile = await this._readFileAsBase64Payload(file);
                const localPreviewUrl = 'data:' + payloadFile.mimeType + ';base64,' + payloadFile.base64;
                if (target === 'waspang') {
                    this.waspangForm._offlineFile = payloadFile;
                    this.waspangForm.attachmentUrl = localPreviewUrl;
                    this.waspangForm.attachmentName = payloadFile.fileName;
                } else if (target === 'permit') {
                    this.permitForm._offlineFile = payloadFile;
                    this.permitForm.attachmentUrl = localPreviewUrl;
                    this.permitForm.attachmentName = payloadFile.fileName;
                }
                this.showToast('Offline: Foto dikompres & disimpan lokal, akan diunggah otomatis saat online.');
            } catch (err) {
                if (inputEl) inputEl.value = '';
                this.showToast('Gagal memproses foto offline: ' + (err.message || err));
            }
        },

        async _uploadQueuedOfflineFile(payload, moduleName) {
            if (!payload?._offlineFile || !supabaseClient) return;
            const pf = payload._offlineFile;
            const datePrefix = new Date().toISOString().split('T')[0];
            const finalName = datePrefix + '_' + pf.fileName;
            const fnName = typeof GDRIVE_EDGE_FUNCTION !== 'undefined' ? GDRIVE_EDGE_FUNCTION : 'gdrive-upload';
            const { data: json, error: fnErr } = await supabaseClient.functions.invoke(fnName, {
                body: {
                    fileName: finalName,
                    mimeType: pf.mimeType,
                    base64: pf.base64,
                    moduleName,
                    kodeProject: payload.kodeProject || ''
                }
            });
            if (fnErr || !json || !json.ok || !json.viewUrl) {
                throw new Error(fnErr?.message || json?.error || 'Gagal upload foto antrian offline.');
            }
            payload.attachmentUrl = json.viewUrl;
            payload.attachmentName = json.fileName || finalName;
            delete payload._offlineFile;
        },

        async handleFileUpload(event, target) {
            if (navigator.onLine) {
                return await baseHandleFileUpload.call(this, event, target);
            }
            const inputEl = event?.target;
            const file = inputEl?.files?.[0];
            if (!file) return;
            try {
                const payloadFile = await this._readFileAsBase64Payload(file);
                const localPreviewUrl = 'data:' + payloadFile.mimeType + ';base64,' + payloadFile.base64;
                if (target === 'waspang') {
                    this.waspangForm._offlineFile = payloadFile;
                    this.waspangForm.attachmentUrl = localPreviewUrl;
                    this.waspangForm.attachmentName = payloadFile.fileName;
                } else if (target === 'permit') {
                    this.permitForm._offlineFile = payloadFile;
                    this.permitForm.attachmentUrl = localPreviewUrl;
                    this.permitForm.attachmentName = payloadFile.fileName;
                }
                this.showToast('Offline: Foto dikompres & disimpan lokal, akan diunggah otomatis saat online.');
            } catch (err) {
                if (inputEl) inputEl.value = '';
                this.showToast('Gagal memproses foto offline: ' + (err.message || err));
            }
        },

        async _uploadQueuedOfflineFile(payload, moduleName) {
            if (!payload?._offlineFile || !supabaseClient) return;
            const pf = payload._offlineFile;
            const datePrefix = new Date().toISOString().split('T')[0];
            const finalName = datePrefix + '_' + pf.fileName;
            const fnName = typeof GDRIVE_EDGE_FUNCTION !== 'undefined' ? GDRIVE_EDGE_FUNCTION : 'gdrive-upload';
            const { data: json, error: fnErr } = await supabaseClient.functions.invoke(fnName, {
                body: {
                    fileName: finalName,
                    mimeType: pf.mimeType,
                    base64: pf.base64,
                    moduleName,
                    kodeProject: payload.kodeProject || ''
                }
            });
            if (fnErr || !json || !json.ok || !json.viewUrl) {
                throw new Error(fnErr?.message || json?.error || 'Gagal upload foto antrian offline.');
            }
            payload.attachmentUrl = json.viewUrl;
            payload.attachmentName = json.fileName || finalName;
            delete payload._offlineFile;
        },

        async flushTgOfflineQueue() {
            if (this.tgFlushingQueue || !navigator.onLine || !this.isLoggedIn) return;
            this.loadTgOfflineQueue();
            if (!this.tgOfflineQueue.length) return;

            this.tgFlushingQueue = true;
            let sent = 0;
            try {
                while (this.tgOfflineQueue.length > 0 && navigator.onLine) {
                    const item = this.tgOfflineQueue[0];
                    if (item.kind === 'waspang') {
                        const draft = { ...item.payload };
                        if (draft._offlineFile) {
                            await this._uploadQueuedOfflineFile(draft, 'Waspang');
                            item.payload = { ...draft };
                            this.saveTgOfflineQueue();
                        }
                        this.waspangForm = draft;
                        const before = (this.waspangLogs || []).length;
                        await this.submitWaspangDaily();
                        if ((this.waspangLogs || []).length <= before) break;
                    } else if (item.kind === 'permit') {
                        const draft = { ...item.payload };
                        if (draft._offlineFile) {
                            await this._uploadQueuedOfflineFile(draft, 'Permit');
                            item.payload = { ...draft };
                            this.saveTgOfflineQueue();
                        }
                        this.permitForm = draft;
                        const before = (this.permitLogs || []).length;
                        await this.savePermitUpdate();
                        if ((this.permitLogs || []).length <= before) break;
                    } else if (item.kind === 'mutasi') {
                        this.formWarehouseTx = { ...item.payload };
                        const before = (this.warehouseTransactions || []).length;
                        await this.saveWarehouseTx(false);
                        if ((this.warehouseTransactions || []).length <= before) break;
                    }
                    this.tgOfflineQueue.shift();
                    this.saveTgOfflineQueue();
                    sent++;
                }
                if (sent > 0) {
                    this.showToast(sent + ' data offline berhasil dikirim ke server!');
                }
            } catch (err) {
                this.showToast('Gagal sinkron antrian offline: ' + (err.message || err));
            } finally {
                this.tgFlushingQueue = false;
                this.scheduleIconRefresh();
            }
        },

        getTgAvailableTabs() {
            const tabs = [];
            if (typeof this.canAccessTab === 'function') {
                if (this.canAccessTab('waspang-daily')) {
                    tabs.push({
                        id: 'waspang-daily',
                        label: 'Waspang',
                        icon: 'clipboard-check',
                        activeCls: 'bg-amber-600 text-white font-semibold'
                    });
                }
                if (this.canAccessTab('prj-permit')) {
                    tabs.push({
                        id: 'prj-permit',
                        label: 'Permit',
                        icon: 'file-signature',
                        activeCls: 'bg-sky-600 text-white font-semibold'
                    });
                }
                if (this.canAccessTab('wh-mutasi')) {
                    tabs.push({
                        id: 'wh-mutasi',
                        label: 'Barang',
                        icon: 'arrow-left-right',
                        activeCls: 'bg-purple-600 text-white font-semibold'
                    });
                }
            }
            return tabs;
        },

        getDefaultTgTab() {
            if (typeof this.canAccessTab === 'function') {
                if (this.canAccessTab('waspang-daily')) return 'waspang-daily';
                if (this.canAccessTab('prj-permit')) return 'prj-permit';
                if (this.canAccessTab('wh-mutasi')) return 'wh-mutasi';
            }
            return 'waspang-daily';
        },

        switchTgTab(tab) {
            if (!['waspang-daily', 'prj-permit', 'wh-mutasi'].includes(tab)) return;
            if (typeof this.canAccessTab === 'function' && !this.canAccessTab(tab)) {
                this.showToast('Akses ditolak: Akun Anda tidak memiliki izin membuka menu ini.');
                return;
            }
            this.currentTab = tab;
            if (tab === 'wh-mutasi') {
                const curType = this.tgAllowedMutasiTypes.includes(this.formWarehouseTx?.jenisTx)
                    ? this.formWarehouseTx.jenisTx
                    : 'MASUK';
                if (!this.formWarehouseTx?.noDokumen) {
                    this.initTgWarehouseTxForm(curType);
                } else if (!this.formWarehouseTx?.gudangId && (this.warehouses || []).length > 0) {
                    this.formWarehouseTx.gudangId = this.warehouses[0].id;
                    this.onWarehouseTxGudangOrModeChange();
                }
            } else if (tab === 'prj-permit') {
                if (this.permitForm && !this.permitForm.tanggal) {
                    this.permitForm.tanggal = new Date().toISOString().split('T')[0];
                }
            }
            this.scheduleIconRefresh();
        },

        initTgWarehouseTxForm(defaultType = 'MASUK') {
            const safeType = this.tgAllowedMutasiTypes.includes(defaultType) ? defaultType : 'MASUK';
            const today = new Date().toISOString().split('T')[0];
            const prevGudang = this.formWarehouseTx?.gudangId || '';
            const validPrevGudang = (this.warehouses || []).some(w => w.id === prevGudang) ? prevGudang : '';
            const defGudang = validPrevGudang || (this.warehouses?.[0]?.id || '');
            const autoNo = this.autoGenerateWarehouseDocNo(safeType, today, null, defGudang);

            this.warehouseFormError = '';
            this.formWarehouseTx = {
                tanggal: today,
                jenisTx: safeType,
                gudangId: defGudang,
                targetGudangId: '',
                kodeProject: '',
                subcontId: '',
                segmen: '',
                noDokumen: autoNo,
                _autoNoDokumen: autoNo,
                keterangan: '',
                searchQuery: '',
                dropdownOpen: false,
                drumReuseEmpty: true,
                items: []
            };
            this.scheduleIconRefresh();
        },

        setTgWarehouseTxType(jenisTx) {
            if (!this.tgAllowedMutasiTypes.includes(jenisTx)) return;
            if (!this.formWarehouseTx?.noDokumen) {
                this.initTgWarehouseTxForm(jenisTx);
                return;
            }
            this.formWarehouseTx.jenisTx = jenisTx;
            this.onWarehouseTxTypeChange();
            if (!this.formWarehouseTx.gudangId && (this.warehouses || []).length > 0) {
                this.formWarehouseTx.gudangId = this.warehouses[0].id;
                this.onWarehouseTxGudangOrModeChange();
            }
            this.scheduleIconRefresh();
        },

        getTgMutasiFilteredAll() {
            const allowedSet = new Set(this.tgAllowedMutasiTypes);
            return this.getFilteredWarehouseTransactions().filter(tx => allowedSet.has(tx.jenisTx));
        },

        getTgMutasiHistoryList() {
            return this.getTgMutasiFilteredAll().slice(0, this.whMutasiDisplayLimit || 20);
        },

        loadMoreTgMutasi() {
            this.whMutasiDisplayLimit = (this.whMutasiDisplayLimit || 20) + 20;
            this.scheduleIconRefresh();
        },

        async init() {
            this.isMobile = true;
            this.whMutasiDisplayLimit = 20;
            this.loadTgOfflineQueue();
            window.addEventListener('online', () => {
                this.flushTgOfflineQueue();
            });
            if (typeof this.$watch === 'function') {
                const refresh = () => this.scheduleIconRefresh();
                this.$watch('isLoggedIn', refresh);
                this.$watch('currentTab', refresh);
                this.$watch('activeModal', refresh);
                this.$watch('waspangLogs', refresh);
                this.$watch('permitLogs', refresh);
                this.$watch('warehouseTransactions', refresh);
                this.$watch('warehouses', (list) => {
                    if (Array.isArray(list) && list.length > 0 && this.formWarehouseTx && !this.formWarehouseTx.gudangId) {
                        this.formWarehouseTx.gudangId = list[0].id;
                        if (typeof this.onWarehouseTxGudangOrModeChange === 'function') {
                            this.onWarehouseTxGudangOrModeChange();
                        }
                    }
                });
            }

            if (!supabaseClient && this.supaConfigForm.url && this.supaConfigForm.anonKey) {
                supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
            }

            const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null;
            if (tg) {
                try {
                    tg.ready();
                    tg.expand();
                    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#0b1120');
                    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#080d1a');
                } catch (_) {}
                this.tgInitData = tg.initData || '';
                this.tgInTelegram = Boolean(this.tgInitData);
            }

            if (!supabaseClient) {
                this.tgChecking = false;
                this.loginError = 'Konfigurasi Supabase belum aktif.';
                return;
            }

            this.supabaseReady = true;

            try {
                // 1. Jika sesi Supabase masih aktif
                const { data: sessData } = await supabaseClient.auth.getSession();
                if (sessData?.session?.user) {
                    if (sessData.session.access_token && supabaseClient.realtime) {
                        supabaseClient.realtime.setAuth(sessData.session.access_token);
                    }
                    const ok = await this.hydrateUserProfileAndRole(sessData.session.user);
                    if (ok) {
                        this.switchTgTab(this.getDefaultTgTab());
                        this.subscribeSupabaseRealtime();
                        this.tgLinked = true;
                        this.tgChecking = false;
                        return;
                    }
                }

                // 2. Auto-login menggunakan initData Telegram
                if (this.tgInitData) {
                    this.tgStatusMessage = 'Memverifikasi akun Telegram Anda...';
                    const { data: fnRes, error: fnErr } = await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'login', initData: this.tgInitData }
                    });

                    if (fnErr || (fnRes && fnRes.ok === false)) {
                        throw new Error(fnErr?.message || fnRes?.error || 'Gagal verifikasi Telegram.');
                    }

                    if (fnRes?.linked && fnRes?.token_hash) {
                        this.tgStatusMessage = 'Membuka sesi ACM-ERP...';
                        const { data: otpData, error: otpErr } = await supabaseClient.auth.verifyOtp({
                            token_hash: fnRes.token_hash,
                            type: 'email'
                        });
                        if (otpErr || !otpData?.user) {
                            throw new Error(otpErr?.message || 'Gagal memverifikasi token sesi.');
                        }
                        if (otpData.session?.access_token && supabaseClient.realtime) {
                            supabaseClient.realtime.setAuth(otpData.session.access_token);
                        }
                        const ok = await this.hydrateUserProfileAndRole(otpData.user);
                        if (ok) {
                            this.switchTgTab(this.getDefaultTgTab());
                            this.subscribeSupabaseRealtime();
                            this.tgLinked = true;
                        }
                    } else {
                        this.tgLinked = false;
                        this.tgUserPreview = fnRes?.tgUser || null;
                    }
                }
            } catch (err) {
                console.warn('Telegram Mini App init error:', err);
                this.loginError = err.message || 'Gagal menghubungkan akun Telegram.';
            } finally {
                this.tgChecking = false;
                if (this.isLoggedIn && navigator.onLine && this.tgOfflineQueue?.length > 0) {
                    this.flushTgOfflineQueue();
                }
                this.scheduleIconRefresh();
            }
        },

        async login() {
            await baseLogin.call(this);
            if (!this.isLoggedIn) return;

            this.switchTgTab(this.getDefaultTgTab());

            if (this.tgInitData && supabaseClient) {
                try {
                    const { data: linkRes, error: linkErr } = await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'link', initData: this.tgInitData }
                    });
                    if (linkErr || (linkRes && linkRes.ok === false)) {
                        throw new Error(linkErr?.message || linkRes?.error || 'Gagal menautkan Telegram.');
                    }
                    this.tgLinked = true;
                    this.showToast('Akun Telegram berhasil ditautkan! Login berikutnya otomatis.');
                } catch (err) {
                    this.showToast('Login berhasil, namun gagal menautkan Telegram: ' + (err.message || err));
                }
            }
        },

        async unlinkTelegramAndLogout() {
            if (this.tgInitData && supabaseClient) {
                try {
                    await supabaseClient.functions.invoke('telegram-miniapp-auth', {
                        body: { mode: 'unlink', initData: this.tgInitData }
                    });
                    this.tgLinked = false;
                } catch (err) {
                    console.warn('Unlink warning:', err);
                }
            }
            await baseLogout.call(this, 'manual');
        },

        async submitWaspangFromTg() {
            if (!navigator.onLine) {
                this.enqueueTgOfflineAction('waspang', this.waspangForm);
                this.waspangForm.volume = '';
                this.waspangForm.keterangan = '';
                this.showToast('Sinyal terputus: Progress disimpan di antrian offline & akan dikirim saat online.');
                return;
            }
            const prevCount = (this.waspangLogs || []).length;
            await this.submitWaspangDaily();
            if ((this.waspangLogs || []).length > prevCount) {
                try {
                    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success');
                } catch (_) {}
            }
        },

        async submitPermitFromTg() {
            if (!navigator.onLine) {
                this.enqueueTgOfflineAction('permit', this.permitForm);
                this.permitForm.keterangan = '';
                this.showToast('Sinyal terputus: Update Permit disimpan di antrian offline.');
                return;
            }
            const prevCount = (this.permitLogs || []).length;
            await this.savePermitUpdate();
            if ((this.permitLogs || []).length > prevCount) {
                if (this.$refs?.permitFileInput) {
                    this.$refs.permitFileInput.value = '';
                }
                try {
                    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success');
                } catch (_) {}
            }
        },

        async submitWhMutasiFromTg(downloadPdfAfter = false) {
            const currentType = this.formWarehouseTx?.jenisTx || 'MASUK';
            if (!navigator.onLine) {
                if (!this.formWarehouseTx?.items?.length) {
                    this.warehouseFormError = 'Pilih minimal 1 Material terlebih dahulu.';
                    return;
                }
                this.enqueueTgOfflineAction('mutasi', this.formWarehouseTx);
                this.initTgWarehouseTxForm(currentType);
                this.showToast('Sinyal terputus: Mutasi disimpan di antrian offline.');
                return;
            }
            const prevCount = (this.warehouseTransactions || []).length;
            await this.saveWarehouseTx(downloadPdfAfter);

            if ((this.warehouseTransactions || []).length > prevCount && !this.warehouseFormError) {
                try {
                    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success');
                } catch (_) {}
                this.initTgWarehouseTxForm(currentType);
            } else if (this.warehouseFormError) {
                try {
                    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('error');
                } catch (_) {}
            }
        },

        closeMiniApp() {
            const tg = window.Telegram?.WebApp;
            if (tg && typeof tg.close === 'function') {
                tg.close();
            }
        }
    });
}