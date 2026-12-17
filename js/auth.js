window.ACM_Auth = {
    scheduleIconRefresh() {
        if (this._iconTimer) clearTimeout(this._iconTimer);
        this._iconTimer = setTimeout(() => {
            this.$nextTick(() => {
                if (window.lucide && typeof window.requestAnimationFrame === 'function') {
                    window.requestAnimationFrame(() => window.lucide.createIcons());
                } else if (window.lucide) {
                    window.lucide.createIcons();
                }
            });
        }, 80);
    },

    async init() {
        if (typeof window !== 'undefined') {
            if (typeof window.matchMedia === 'function') {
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

            window.addEventListener('online', () => {
                this.isOnline = true;
                if (this.isLoggedIn && supabaseClient) {
                    this.showToast('Koneksi internet kembali terhubung. Menyinkronkan data...', 'info');
                    this.pullFromSupabase(false);
                }
            });
            window.addEventListener('offline', () => {
                this.isOnline = false;
                this.showToast('Koneksi internet terputus (Offline).', 'error');
            });
        }

        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && this.isLoggedIn && this.isOnline && supabaseClient && !this.isLocalPushing) {
                    const dirty = Object.keys(this._dirtyTables || {});
                    if (dirty.length > 0) {
                        this._dirtyTables = {};
                        this.pullTablesFromSupabase(dirty, false);
                    }
                }
            });
        }

        if (typeof this.$watch === 'function') {
            const refresh = () => this.scheduleIconRefresh();
            this.$watch('isLoggedIn', refresh);
            this.$watch('currentTab', refresh);
            this.$watch('activeModal', refresh);
            this.$watch('isMobile', refresh);
        }

        if (!supabaseClient && this.supaConfigForm.url && this.supaConfigForm.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        if (supabaseClient) {
            this.supabaseReady = true;

            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session?.user) {
                await this.hydrateUserProfileAndRole(session.user);
                this.subscribeSupabaseRealtime();
            }

            supabaseClient.auth.onAuthStateChange(async (event, session) => {
                if (event === 'SIGNED_OUT' || !session?.user) {
                    this.clearSessionState();
                } else if (session?.user) {
                    if (this._isLoggingIn) return;
                    if (this.currentUserId !== session.user.id || !this.isLoggedIn) {
                        await this.hydrateUserProfileAndRole(session.user);
                        this.subscribeSupabaseRealtime();
                    }
                }
            });
        }

        this.scheduleIconRefresh();
    },

    clearSessionState() {
        this.isLoggedIn = false;
        this.isInitialLoading = false;
        this.currentUserId = '';
        this.currentUser = '';
        this.userEmail = '';
        this.userUsername = '';
        this.currentRole = '';
        this.userJabatan = '';
        this.userDivisi = '';
        this.userRegionName = 'Sumatera Integrated';
        this.showLoginPassword = false;
        this._allProjectMetaMap = {};
        this._dirtyTables = {};
        this._frameMemoCache = null;
        this.masterProject = [];
        this.projectBoqLines = [];
        this.subcontBoqLines = [];
        this.subconts = [];
        this.subcontRates = [];
        this.adendumLogs = [];
        this.waspangLogs = [];
        this.warehouses = [];
        this.allWarehouses = [];
        this.warehouseTransactions = [];
        this.spkDocuments = [];
        this.baRekonDocuments = [];
        this.rekonMaterials = [];
        this.subcontInvoices = [];
        this.clientInvoices = [];
        this.projectDocStatus = [];
        this.notifications = [];
        this.selectedBoqProject = '';
        this.selectedRekonProject = '';
        this.selectedFinanceProject = '';
        this.selectedDocProject = '';
        this.subcontInvProjectFilter = '';
        this.previewAttachment = { url: '', name: '' };
        this.kwitansiPrintData = {};
        this.bastPrintData = {
            noDokumen: '', tanggal: '', jenisTx: '', jenisLabel: '', docTitle: '',
            gudangLabel: '', targetGudangLabel: '', kodeProject: '', projectName: '',
            subcontName: '', keterangan: '', createdBy: '', status: 'Approved',
            approvedBy: '', approvedAt: '', items: [], totalQty: 0
        };
    },

    async fetchUserProfileFromSupabase(authUser) {
        if (!supabaseClient || !authUser) return null;

        let { data, error } = await supabaseClient
            .from('user_profiles')
            .select('id, nama, email, jabatan, role, divisi, region, is_active')
            .eq('id', authUser.id)
            .maybeSingle();

        if (!data && authUser.email) {
            const byEmail = await supabaseClient
                .from('user_profiles')
                .select('id, nama, email, jabatan, role, divisi, region, is_active')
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
        try {
            const profile = await this.fetchUserProfileFromSupabase(authUser);

            if (profile && profile.is_active === false) {
                this.loginError = 'Akun Anda dinonaktifkan. Hubungi Super Admin.';
                await supabaseClient.auth.signOut();
                this.clearSessionState();
                return false;
            }

            // Keamanan: hanya percaya role dari tabel user_profiles atau app_metadata (bukan user_metadata yang bisa diedit user)
            const matchedRole = (profile?.role || authUser.app_metadata?.role || '').trim();

            if (!matchedRole) {
                this.loginError = 'Role pengguna tidak ditemukan di database user_profiles. Hubungi Super Admin.';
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
            this.userRegionName = (profile?.region || authUser.app_metadata?.region || '').trim() || 'Sumatera Integrated';
            this.loginError = '';

            this.redirectDefaultTabByRole();
            this.isLoggedIn = true;
            this.isInitialLoading = true;

            await this.pullFromSupabase(false);
            this.isInitialLoading = false;
            this.scheduleIconRefresh();
            return true;
        } catch (err) {
            console.error('Gagal memuat role user dari Supabase:', err);
            this.isInitialLoading = false;
            this.loginError = 'Gagal mencocokkan role dari Supabase: ' + (err.message || '');
            return false;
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

    async login() {
        this.loginError = '';
        if (!this.isOnline) {
            this.loginError = 'Perangkat sedang Offline. Sambungkan internet untuk masuk.';
            this.showToast(this.loginError, 'error');
            return;
        }
        if (this.loginCooldownUntil && Date.now() < this.loginCooldownUntil) {
            const sisaDetik = Math.ceil((this.loginCooldownUntil - Date.now()) / 1000);
            this.loginError = 'Terlalu banyak percobaan gagal. Silakan coba lagi dalam ' + sisaDetik + ' detik.';
            return;
        }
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

            const ok = await this.hydrateUserProfileAndRole(authData.user);
            if (!ok) {
                throw new Error(this.loginError || 'Role akun belum terdaftar.');
            }

            this.loginFailCount = 0;
            this.loginCooldownUntil = 0;
            this.subscribeSupabaseRealtime();
            this.loginForm.password = '';
            this.showLoginPassword = false;
            this.showToast('Login berhasil • Area: ' + this.userRegion() + ' • Role: ' + this.currentRole, 'success');
        } catch (err) {
            this.loginFailCount = (this.loginFailCount || 0) + 1;
            if (this.loginFailCount >= 5) {
                this.loginCooldownUntil = Date.now() + 15000;
                this.loginFailCount = 0;
                this.loginError = 'Terlalu banyak percobaan login gagal. Tunggu 15 detik.';
            } else {
                this.loginError = err.message || 'Gagal login ke sistem.';
            }
            this.showToast(this.loginError, 'error');
        } finally {
            this._isLoggingIn = false;
            this.isLoading = false;
            this.scheduleIconRefresh();
        }
    },

    async logout() {
        try {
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
            this.clearSessionState();
            this.activeModal = '';
            this.closeConfirmModal();
            this.loginForm.password = '';
            this.showToast('Anda telah keluar dari sistem.', 'info');
        }
    },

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
            this.showToast('Sesi Supabase tidak ditemukan.', 'error');
            return;
        }
        const newName = (this.profileForm.fullName || '').trim();
        if (!newName) {
            this.showToast('Nama tidak boleh kosong.', 'error');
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
            this.showToast('Nama profil berhasil diperbarui di Supabase.', 'success');
        } catch (err) {
            console.error('Update nama error:', err);
            this.showToast('Gagal mengubah nama: ' + (err.message || 'Error'), 'error');
        } finally {
            this.profileSaving = false;
        }
    },

    async updateOwnPassword() {
        if (!supabaseClient) {
            this.showToast('Koneksi Supabase belum aktif.', 'error');
            return;
        }
        const pwd = this.profileForm.newPassword || '';
        const confirmPwd = this.profileForm.confirmPassword || '';

        if (pwd.length < 6) {
            this.showToast('Password baru minimal 6 karakter.', 'error');
            return;
        }
        if (pwd !== confirmPwd) {
            this.showToast('Konfirmasi password baru tidak cocok.', 'error');
            return;
        }

        this.passwordSaving = true;
        try {
            const { error } = await supabaseClient.auth.updateUser({ password: pwd });
            if (error) throw error;

            this.profileForm.newPassword = '';
            this.profileForm.confirmPassword = '';
            this.showToast('Password berhasil diperbarui.', 'success');
        } catch (err) {
            console.error('Update password error:', err);
            this.showToast('Gagal mengubah password: ' + (err.message || 'Error'), 'error');
        } finally {
            this.passwordSaving = false;
        }
    },

    getActiveWorkspaceId() {
        return (this.supaConfigForm.workspaceId || (typeof SUPABASE_WORKSPACE_ID !== 'undefined' ? SUPABASE_WORKSPACE_ID : 'ACM-YOFC-MAIN')).trim() || 'ACM-YOFC-MAIN';
    },

    buildStateSnapshot() {
        return {
            clients: this.clients,
            khsVersions: this.khsVersions,
            khsItems: this.khsItems,
            subconts: this.subconts,
            subcontRates: this.subcontRates,
            masterProject: this.masterProject,
            projectBoqLines: this.projectBoqLines,
            subcontBoqLines: this.subcontBoqLines,
            adendumLogs: this.adendumLogs,
            rekonMaterials: this.rekonMaterials,
            waspangLogs: this.waspangLogs,
            warehouses: this.warehouses,
            masterBarang: this.masterBarang,
            warehouseTransactions: this.warehouseTransactions,
            spkDocuments: this.spkDocuments,
            baRekonDocuments: this.baRekonDocuments,
            notifications: this.notifications,
            subcontInvoices: this.subcontInvoices,
            clientInvoices: this.clientInvoices,
            projectDocStatus: this.projectDocStatus
        };
    }
};