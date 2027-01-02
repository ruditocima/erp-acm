window.ACM_Auth = {
    idleTimeoutMs: 10 * 60 * 1000, // 10 menit tanpa aktivitas -> otomatis logout
    idleWarningMs: 9 * 60 * 1000, // Peringatan 1 menit sebelum logout otomatis
    _lastActivityAt: 0,
    _idleInterval: null,
    _idleWarned: false,
    _activityListenersBound: false,
    _isLoggingOut: false,

    scheduleIconRefresh() {
        if (this._iconTimer) clearTimeout(this._iconTimer);
        this._iconTimer = setTimeout(() => {
            this.$nextTick(() => {
                if (!window.lucide) return;
                const run = () => {
                    if (!document.querySelector('i[data-lucide]')) return;
                    window.lucide.createIcons();
                    document.querySelectorAll('svg[data-lucide]').forEach((svg) => {
                        svg.removeAttribute('data-lucide');
                    });
                };
                if (typeof window.requestIdleCallback === 'function') {
                    window.requestIdleCallback(run, { timeout: 120 });
                } else if (typeof window.requestAnimationFrame === 'function') {
                    window.requestAnimationFrame(run);
                } else {
                    run();
                }
            });
        }, 65);
    },

    clearLegacyPersistedAuth() {
        try {
            [window.localStorage, window.sessionStorage].forEach((store) => {
                if (!store) return;
                const keysToRemove = [];
                for (let i = 0; i < store.length; i++) {
                    const k = store.key(i);
                    if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
                        keysToRemove.push(k);
                    }
                }
                keysToRemove.forEach((k) => store.removeItem(k));
            });
        } catch (_) {}
    },

    startIdleMonitor() {
        this._lastActivityAt = Date.now();
        this._idleWarned = false;

        if (!this._activityListenersBound) {
            this._activityListenersBound = true;
            let lastTouch = 0;
            const markActivity = () => {
                if (!this.isLoggedIn) return;
                const now = Date.now();
                if (now - lastTouch < 1000) return;
                lastTouch = now;
                this._lastActivityAt = now;
                if (this._idleWarned) {
                    this._idleWarned = false;
                }
            };

            ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click', 'input'].forEach((evt) => {
                window.addEventListener(evt, markActivity, { passive: true, capture: true });
            });

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && this.isLoggedIn) {
                    this.checkIdleTimeout();
                }
            });
            window.addEventListener('focus', () => {
                if (this.isLoggedIn) {
                    this.checkIdleTimeout();
                }
            });
        }

        if (this._idleInterval) clearInterval(this._idleInterval);
        this._idleInterval = setInterval(() => {
            this.checkIdleTimeout();
        }, 10000);
    },

    stopIdleMonitor() {
        if (this._idleInterval) {
            clearInterval(this._idleInterval);
            this._idleInterval = null;
        }
        this._idleWarned = false;
    },

    async checkIdleTimeout() {
        if (!this.isLoggedIn || this._isLoggingOut) return;
        const elapsed = Date.now() - (this._lastActivityAt || Date.now());
        if (elapsed >= this.idleTimeoutMs) {
            await this.logout('idle');
        } else if (elapsed >= this.idleWarningMs && !this._idleWarned) {
            this._idleWarned = true;
            const sisaDetik = Math.max(10, Math.ceil((this.idleTimeoutMs - elapsed) / 1000));
            this.showToast('Tidak ada aktivitas. Sistem akan logout otomatis dalam ' + sisaDetik + ' detik.');
        }
    },

    async init() {
        const isRecoveryFlow = /type=recovery/i.test((window.location.hash || '') + '&' + (window.location.search || ''));
        let savedTab = '';
        try {
            savedTab = window.sessionStorage ? (window.sessionStorage.getItem('acm_last_tab') || '') : '';
        } catch (_) {}

        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            const mq = window.matchMedia('(max-width: 767px)');
            this.isMobile = mq.matches;
            const onResize = (e) => {
                this.isMobile = e.matches;
                this.scheduleIconRefresh();
            };
            if (typeof mq.addEventListener === 'function') {
                mq.addEventListener('change', onResize);
            } else if (typeof mq.addListener === 'function') {
                mq.addListener(onResize);
            }
        }

        if (typeof this.$watch === 'function') {
            const refresh = () => this.scheduleIconRefresh();
            this.$watch('isLoggedIn', refresh);
            this.$watch('currentTab', (val) => {
                refresh();
                if (this.isLoggedIn && val) {
                    try {
                        if (window.sessionStorage) window.sessionStorage.setItem('acm_last_tab', val);
                    } catch (_) {}
                }
            });
            this.$watch('activeModal', refresh);
            this.$watch('isMobile', refresh);
        }

        window.addEventListener('pagehide', () => {
            this.stopIdleMonitor();
            if (this.supabaseRealtimeChannel && supabaseClient) {
                try {
                    supabaseClient.removeChannel(this.supabaseRealtimeChannel);
                } catch (_) {}
                this.supabaseRealtimeChannel = null;
            }
        });

        window.addEventListener('pageshow', (e) => {
            if (e.persisted && this.isLoggedIn) {
                this.startIdleMonitor();
                if (typeof this.subscribeSupabaseRealtime === 'function') {
                    this.subscribeSupabaseRealtime();
                }
                if (typeof this.pullFromSupabase === 'function') {
                    this.pullFromSupabase(false);
                }
            }
        });

        if (!supabaseClient && this.supaConfigForm.url && this.supaConfigForm.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        if (supabaseClient) {
            this.supabaseReady = true;

            try {
                this.isLoading = true;
                const { data, error } = await supabaseClient.auth.getSession();
                const existingSession = !error ? data?.session : null;
                if (existingSession?.user) {
                    if (existingSession.access_token && supabaseClient.realtime) {
                        supabaseClient.realtime.setAuth(existingSession.access_token);
                    }
                    const ok = await this.hydrateUserProfileAndRole(existingSession.user);
                    if (ok) {
                        if (savedTab && typeof this.canAccessTab === 'function' && this.canAccessTab(savedTab)) {
                            this.switchTab(savedTab);
                            if (typeof this.isSubcontGroupActive === 'function' && this.isSubcontGroupActive()) {
                                this.subcontMenuOpen = true;
                            }
                        }
                        this.subscribeSupabaseRealtime();
                        if (isRecoveryFlow) {
                            try {
                                if (window.history && typeof window.history.replaceState === 'function') {
                                    window.history.replaceState(null, '', window.location.pathname + window.location.search);
                                }
                            } catch (_) {}
                            this.openProfileSettingsModal();
                            this.showToast('Tautan reset valid. Silakan buat password baru Anda.');
                        }
                    }
                }
            } catch (err) {
                console.warn('Gagal memulihkan sesi login:', err);
            } finally {
                this.isLoading = false;
            }

            supabaseClient.auth.onAuthStateChange(async (event, session) => {
                if (this._isLoggingIn) return;
                if (event === 'SIGNED_OUT' || !session?.user) {
                    this.clearSessionState();
                } else if (session?.user) {
                    if (session.access_token && supabaseClient.realtime) {
                        supabaseClient.realtime.setAuth(session.access_token);
                    }
                    if (this._isHydratingAuth) return;
                    if (this.currentUserId !== session.user.id || !this.isLoggedIn) {
                        await this.hydrateUserProfileAndRole(session.user);
                        this.subscribeSupabaseRealtime();
                    }
                    if (event === 'PASSWORD_RECOVERY') {
                        this.openProfileSettingsModal();
                        this.showToast('Tautan reset valid. Silakan buat password baru Anda.');
                    }
                }
            });
        }

        this.scheduleIconRefresh();
    },

    clearSessionState() {
        this.stopIdleMonitor();
        this.isLoggedIn = false;
        if (this._gsheetSyncTimer) clearTimeout(this._gsheetSyncTimer);
        this._gsheetSyncTimer = null;
        this._gsheetLastHash = '';
        this.gsheetLastSync = '';
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
        this.currentUserId = '';
        this.currentUser = '';
        this.userEmail = '';
        this.userUsername = '';
        this.currentRole = '';
        this.userJabatan = '';
        this.userDivisi = '';
        this.userRegionName = 'Sumatera Integrated';
        this.userSubcontId = '';
        this.userAllowedMenus = null;
        this.usersList = [];
        this.usersLoading = false;
        this.usersSavingId = '';
        this.userSearch = '';
        this.userRoleFilter = 'ALL';
        this.notifShowAllAdmin = false;
        this.missingExtensionTables = [];
        this._tableCursors = {};
        this._hasSyncCols = false;
        this._allProjectMetaMap = {};
        this.clients = [];
        this.khsVersions = [];
        this.khsItems = [];
        this.masterBarang = [];
        this.masterProject = [];
        this.projectBoqLines = [];
        this.subcontBoqLines = [];
        this.subconts = [];
        this.subcontRates = [];
        this.adendumLogs = [];
        this.waspangLogs = [];
        this.permitLogs = [];
        this.sndLogs = [];
        this.docLogs = [];
        this.financeTransactions = [];
        this.warehouses = [];
        this.allWarehouses = [];
        this.warehouseTransactions = [];
        this.spkDocuments = [];
        this.baRekonDocuments = [];
        this.clientBaRekonDocuments = [];
        this.rekonMaterials = [];
        this.subcontInvoices = [];
        this.clientInvoices = [];
        this.projectDocStatus = [];
        this.notifications = [];
        this.selectedKhsClient = '';
        this.selectedKhsVersionId = '';
        this.khsSearch = '';
        this.selectedSubcontId = '';
        this.subcontRateSearch = '';
        this.selectedBoqProject = '';
        this.selectedBoqSubcontFilter = 'ALL';
        this.selectedBoqSegmenFilter = 'ALL';
        this.boqSubTab = 'boq';
        this.clientRekonSubTab = 'rekon';
        this.showBoqBagianA = false;
        this.showBoqBagianB = false;
        this.showWhMutasiRekap = false;
        this.showWhMutasiRiwayat = false;
        this.showFinTxBreakdown = false;
        this.whShowLowStockOnly = false;
        this.whMasterDisplayLimit = 50;
        this.whMutasiDisplayLimit = 50;
        this.finTxDisplayLimit = 50;
        this.docDisplayLimit = 40;
        this.selectedRekonProject = '';
        this.selectedRekonSubcont = 'ALL';
        this.selectedRekonSegmen = 'ALL';
        this.selectedClientRekonProject = '';
        this.clientRekonSearch = '';
        this.selectedFinanceProject = '';
        this.keuanganViewMode = 'summary';
        this.finSummaryFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.finMonthlyFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.advisorFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.finReportModal = { title: '', kind: 'SITES', search: '', items: [] };
        this.selectedDocProject = '';
        this.docFilterStatus = 'ALL';
        this.docFilterPoStatus = 'ALL';
        this.dcReportFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.dashKpiFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.selectedPermitProject = '';
        this.permitFilterStatus = 'ALL';
        this.selectedSndProject = '';
        this.sndFilterStatus = 'ALL';
        this.subcontInvProjectFilter = '';
        this.whRekapPrjFilter = { kodeProject: '', region: 'ALL', gudangId: 'ALL', subcontId: 'ALL', search: '' };
        this.accTransaksiSubTab = 'kas';
        this.reimbursements = [];
        this.reimburseFilter = { scope: 'ALL', kategori: 'ALL', wilayah: 'ALL', status: 'ALL', search: '' };
        this.reimburseDisplayLimit = 50;
        this.reimburseEditingId = '';
        this.finTxFilter = { project: 'ALL', jenis: 'ALL', kategori: 'ALL', dateFrom: '', dateTo: '', search: '' };
        this.finTxLedgerSource = 'ALL';
        this.rekapBulananFilter = { area: 'ALL', month: 'ALL', year: 'ALL' };
        this.finTxEditingId = '';
        this.formFinanceTx = {
            tanggal: new Date().toISOString().split('T')[0],
            jenis: 'KELUAR',
            kategori: 'Operasional Lapangan',
            kodeProject: '',
            wilayah: 'PUSAT',
            kewajiban: 'Kantor',
            noReferensi: '',
            metodeBayar: 'Transfer Bank',
            nominal: 0,
            keterangan: ''
        };
        this.docForm = {
            tanggal: new Date().toISOString().split('T')[0],
            kodeProject: '',
            status: 'BELUM LENGKAP',
            statusPo: '',
            keterangan: '',
            attachmentUrl: '',
            attachmentName: ''
        };
        this.permitForm = {
            tanggal: new Date().toISOString().split('T')[0],
            kodeProject: '',
            status: '01. TIDAK PERLU PERMIT',
            keterangan: '',
            attachmentUrl: '',
            attachmentName: ''
        };
        this.sndForm = {
            tanggal: new Date().toISOString().split('T')[0],
            kodeProject: '',
            status: '01.BELUM MULAI',
            keterangan: '',
            attachmentUrl: '',
            attachmentName: ''
        };
        this.waspangForm = {
            tanggal: new Date().toISOString().split('T')[0],
            kodeProject: '',
            subcontId: '',
            subcontBoqLineId: '',
            segmen: '',
            volume: '',
            keterangan: '',
            attachmentUrl: '',
            attachmentName: ''
        };
    },

    async fetchUserProfileFromSupabase(authUser) {
        if (!supabaseClient || !authUser) return null;

        let { data, error } = await supabaseClient
            .from('user_profiles')
            .select('*')
            .eq('id', authUser.id)
            .maybeSingle();

        if (!data && authUser.email) {
            const byEmail = await supabaseClient
                .from('user_profiles')
                .select('*')
                .ilike('email', authUser.email)
                .limit(1)
                .maybeSingle();
            data = byEmail.data;
            error = byEmail.error;
        }

        if (error) throw error;
        return data;
    },

    async hydrateUserProfileAndRole(authUser) {
        if (this._isHydratingAuth) return false;
        this._isHydratingAuth = true;
        try {
            const profile = await this.fetchUserProfileFromSupabase(authUser);

            if (profile && profile.is_active === false) {
                this.loginError = 'Akun Anda dinonaktifkan. Hubungi Super Admin.';
                await supabaseClient.auth.signOut();
                this.clearSessionState();
                return false;
            }

            const matchedRole = (profile?.role || authUser.user_metadata?.role || '').trim();

            if (!matchedRole) {
                this.loginError = 'Role pengguna tidak ditemukan di database Supabase.';
                await supabaseClient.auth.signOut();
                this.clearSessionState();
                return false;
            }

            this.currentUserId = authUser.id;
            this.userEmail = authUser.email || profile?.email || '';
            this.userUsername = '';
            this.currentUser = (profile?.nama || authUser.user_metadata?.nama || authUser.user_metadata?.full_name || this.userEmail.split('@')[0] || 'User').toUpperCase();
            this.currentRole = matchedRole;
            this.userJabatan = profile?.jabatan || '';
            this.userDivisi = profile?.divisi || '';
            this.userRegionName = (profile?.region || authUser.user_metadata?.region || '').trim() || 'Sumatera Integrated';
            this.userSubcontId = (profile?.subcont_id || '').trim();
            this.userAllowedMenus = typeof this.parseUserAllowedMenusField === 'function'
                ? this.parseUserAllowedMenusField(profile?.allowed_menus)
                : (Array.isArray(profile?.allowed_menus) ? [...profile.allowed_menus] : null);
            this.loginError = '';

            this.redirectDefaultTabByRole();
            if (typeof this.loadLocalSnapshot === 'function') {
                await this.loadLocalSnapshot();
            }
            this.isLoggedIn = true;
            this.startIdleMonitor();

            this.pullFromSupabase(false);
            if (this.getNormalizedRoleKey() === 'SUPER_ADMIN' && typeof this.loadUsersList === 'function') {
                this.loadUsersList(false).catch(() => {});
            }
            this.scheduleIconRefresh();
            return true;
        } catch (err) {
            console.error('Gagal memuat role user dari Supabase:', err);
            this.loginError = 'Gagal mencocokkan role dari Supabase: ' + (err.message || '');
            return false;
        } finally {
            this._isHydratingAuth = false;
        }
    },

    async resolveEmailForLogin(rawIdentifier) {
        if (rawIdentifier.includes('@')) return rawIdentifier;

        try {
            const { data: rpcEmail, error: rpcErr } = await supabaseClient.rpc('lookup_email_by_nama', { p_nama: rawIdentifier });
            if (!rpcErr && rpcEmail) return rpcEmail;
        } catch (_) {}

        const { data: rows } = await supabaseClient
            .from('user_profiles')
            .select('email')
            .ilike('nama', rawIdentifier)
            .limit(2);

        if (Array.isArray(rows) && rows.length === 1 && rows[0]?.email) {
            return rows[0].email;
        }
        if (Array.isArray(rows) && rows.length > 1) {
            throw new Error('Ditemukan beberapa akun dengan nama tersebut. Silakan login menggunakan alamat Email.');
        }
        throw new Error('Gunakan alamat Email terdaftar untuk login.');
    },

    async requestPasswordReset() {
        this.loginError = '';
        if (!supabaseClient) {
            this.loginError = 'Koneksi Supabase belum aktif.';
            return;
        }
        const rawIdentifier = (this.loginForm.identifier || '').trim();
        if (!rawIdentifier) {
            this.loginError = 'Isi Email atau Nama terdaftar terlebih dahulu, lalu klik Lupa Password.';
            return;
        }
        this.isLoading = true;
        try {
            const emailToReset = await this.resolveEmailForLogin(rawIdentifier);
            const configuredUrl = (typeof APP_PUBLIC_URL !== 'undefined' ? String(APP_PUBLIC_URL || '').trim() : '').replace(/\/+$/, '');
            const isLocalBrowser = window.location.protocol === 'file:' || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(window.location.origin);
            const browserUrl = window.location.origin + window.location.pathname;
            const redirectTo = configuredUrl
                ? (configuredUrl + '/index.html')
                : (!isLocalBrowser ? browserUrl : undefined);

            const opts = redirectTo ? { redirectTo } : undefined;
            const { error } = await supabaseClient.auth.resetPasswordForEmail(emailToReset, opts);
            if (error) throw error;
            this.showToast('Tautan reset password telah dikirim ke ' + emailToReset + '. Cek Inbox/Spam.');
        } catch (err) {
            this.loginError = err.message || 'Gagal mengirim email reset password.';
        } finally {
            this.isLoading = false;
        }
    },

    async login() {
        this.loginError = '';
        if (!supabaseClient) {
            this.loginError = 'Koneksi Supabase belum aktif. Silakan atur URL & Anon Key Supabase.';
            this.openSupabaseConfigModal();
            return;
        }

        if (this.isLoading) return;
        this.isLoading = true;
        this._isLoggingIn = true;
        try {
            const rawIdentifier = (this.loginForm.identifier || '').trim();
            const password = this.loginForm.password || '';
            if (!rawIdentifier || !password) {
                throw new Error('Email dan Password wajib diisi.');
            }

            const emailToLogin = await this.resolveEmailForLogin(rawIdentifier);

            const { data: authData, error: authErr } = await supabaseClient.auth.signInWithPassword({
                email: emailToLogin,
                password
            });

            if (authErr) {
                throw new Error('Email atau Password tidak valid.');
            }

            if (authData?.session?.access_token && supabaseClient.realtime) {
                supabaseClient.realtime.setAuth(authData.session.access_token);
            }

            const ok = await this.hydrateUserProfileAndRole(authData.user);
            if (!ok) {
                throw new Error(this.loginError || 'Role akun belum terdaftar.');
            }

            this.subscribeSupabaseRealtime();
            this.loginForm.password = '';
            this.showToast('Login berhasil');
        } catch (err) {
            this.loginError = err.message || 'Gagal login ke sistem.';
            this.showToast(this.loginError);
        } finally {
            this._isLoggingOut = false;
            this._isLoggingIn = false;
            this.isLoading = false;
            this.scheduleIconRefresh();
        }
    },

    async logout(reason = 'manual') {
        if (this._isLoggingOut) return;
        this._isLoggingOut = true;
        const isIdleLogout = reason === 'idle';
        try {
            this.stopIdleMonitor();
            if (this.supabaseRealtimeChannel && supabaseClient) {
                supabaseClient.removeChannel(this.supabaseRealtimeChannel);
                this.supabaseRealtimeChannel = null;
            }
            if (supabaseClient) {
                await supabaseClient.auth.signOut();
            }
        } catch (err) {
            console.warn('Logout warning:', err);
        } finally {
            try {
                if (window.sessionStorage) window.sessionStorage.removeItem('acm_last_tab');
            } catch (_) {}
            if (typeof this.clearLocalSnapshot === 'function') {
                this.clearLocalSnapshot().catch(() => {});
            }
            this.clearLegacyPersistedAuth();
            this.clearSessionState();
            this.activeModal = '';
            this.closeConfirmModal();
            this.loginForm.password = '';
            if (isIdleLogout) {
                this.loginError = 'Sesi Anda berakhir otomatis karena tidak ada aktivitas selama 10 menit.';
                this.showToast('Sesi berakhir otomatis karena tidak ada aktivitas.');
            } else {
                this.loginError = '';
                this.showToast('Anda telah keluar dari sistem.');
            }
            this._isLoggingOut = false;
        }
    },

    // --- PROFIL & PENGATURAN ---
    openProfileSettingsModal() {
        this.profileForm.fullName = this.currentUser || '';
        this.profileForm.newPassword = '';
        this.profileForm.confirmPassword = '';
        this.modalTitle = 'Profil & Pengaturan Akun';
        this.activeModal = 'profile-settings';
        this.scheduleIconRefresh();
    },

    async updateOwnName() {
        if (!supabaseClient || !this.currentUserId) {
            this.showToast('Sesi Supabase tidak ditemukan.');
            return;
        }
        const newName = (this.profileForm.fullName || '').trim();
        if (!newName) {
            this.showToast('Nama tidak boleh kosong.');
            return;
        }

        this.profileSaving = true;
        try {
            const { error } = await supabaseClient
                .from('user_profiles')
                .update({ nama: newName, updated_at: new Date().toISOString() })
                .eq('id', this.currentUserId);

            if (error) throw error;

            await supabaseClient.auth.updateUser({
                data: { nama: newName, full_name: newName }
            });

            this.currentUser = newName.toUpperCase();
            this.showToast('Nama profil berhasil diperbarui di Supabase.');
        } catch (err) {
            console.error('Update nama error:', err);
            this.showToast('Gagal mengubah nama: ' + (err.message || 'Error'));
        } finally {
            this.profileSaving = false;
        }
    },

    async updateOwnPassword() {
        if (!supabaseClient) {
            this.showToast('Koneksi Supabase belum aktif.');
            return;
        }
        const pwd = this.profileForm.newPassword || '';
        const confirmPwd = this.profileForm.confirmPassword || '';

        if (pwd.length < 6) {
            this.showToast('Password baru minimal 6 karakter.');
            return;
        }
        if (pwd !== confirmPwd) {
            this.showToast('Konfirmasi password baru tidak cocok.');
            return;
        }

        this.passwordSaving = true;
        try {
            const { error } = await supabaseClient.auth.updateUser({ password: pwd });
            if (error) throw error;

            this.profileForm.newPassword = '';
            this.profileForm.confirmPassword = '';
            this.showToast('Password berhasil diperbarui.');
        } catch (err) {
            console.error('Update password error:', err);
            this.showToast('Gagal mengubah password: ' + (err.message || 'Error'));
        } finally {
            this.passwordSaving = false;
        }
    },

    getActiveWorkspaceId() {
        return (this.supaConfigForm.workspaceId || (typeof SUPABASE_WORKSPACE_ID !== 'undefined' ? SUPABASE_WORKSPACE_ID : 'ACM-YOFC-MAIN')).trim() || 'ACM-YOFC-MAIN';
    }
};
