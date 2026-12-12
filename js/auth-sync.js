window.ACM_AuthSync = {
    async init() {
        // Render ikon Lucide otomatis saat tab, modal, atau status login berubah (mendukung lazy x-if)
        if (typeof this.$watch === 'function') {
            const refreshIcons = () => {
                this.$nextTick(() => {
                    if (window.lucide) lucide.createIcons();
                });
            };
            this.$watch('isLoggedIn', refreshIcons);
            this.$watch('currentTab', refreshIcons);
            this.$watch('activeModal', refreshIcons);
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
                    } else if (event === 'TOKEN_REFRESHED') {
                        await this.pullFromSupabase(false);
                    }
                }
            });
        }

        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    clearSessionState() {
        this.isLoggedIn = false;
        this.currentUserId = '';
        this.currentUser = '';
        this.userEmail = '';
        this.userUsername = '';
        this.currentRole = '';
        this.userJabatan = '';
        this.userDivisi = '';
        this.userRegionName = 'Sumatera Integrated';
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
            this.userRegionName = profile?.region || 'Sumatera Integrated';
            this.loginError = '';

            this.redirectDefaultTabByRole();
            this.isLoggedIn = true;

            // Tarik data cloud setelah UI workspace tampil agar terasa instan
            this.pullFromSupabase(false);

            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
            return true;
        } catch (err) {
            console.error('Gagal memuat role user dari Supabase:', err);
            this.loginError = 'Gagal mencocokkan role dari Supabase: ' + (err.message || '');
            return false;
        }
    },

    async login() {
        this.loginError = '';
        if (!supabaseClient) {
            this.loginError = 'Koneksi Supabase belum aktif. Silakan atur URL & Anon Key Supabase.';
            this.openSupabaseConfigModal();
            return;
        }

        this.isLoading = true;
        this._isLoggingIn = true;
        try {
            const rawIdentifier = (this.loginForm.identifier || '').trim();
            const password = this.loginForm.password || '';
            if (!rawIdentifier || !password) {
                throw new Error('Email dan Password wajib diisi.');
            }

            let emailToLogin = rawIdentifier;

            if (!rawIdentifier.includes('@')) {
                const { data: userRow, error: lookupErr } = await supabaseClient
                    .from('user_profiles')
                    .select('email')
                    .ilike('nama', rawIdentifier)
                    .maybeSingle();

                if (lookupErr) throw lookupErr;
                if (!userRow?.email) {
                    throw new Error('Gunakan alamat Email terdaftar untuk login.');
                }
                emailToLogin = userRow.email;
            }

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

            this.subscribeSupabaseRealtime();
            this.loginForm.password = '';
            this.showToast('Login berhasil • Role: ' + this.currentRole);
        } catch (err) {
            this.loginError = err.message || 'Gagal login ke sistem.';
            this.showToast(this.loginError);
        } finally {
            this._isLoggingIn = false;
            this.isLoading = false;
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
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
            this.loginForm.password = '';
            this.showToast('Anda telah keluar dari sistem.');
        }
    },

    // --- PROFIL & PENGATURAN (UBAH NAMA SENDIRI & PASSWORD) ---
    openProfileSettingsModal() {
        this.profileForm.fullName = this.currentUser || '';
        this.profileForm.newPassword = '';
        this.profileForm.confirmPassword = '';
        this.modalTitle = 'Profil & Pengaturan Akun';
        this.activeModal = 'profile-settings';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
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

    // --- SUPABASE CLOUD & REALTIME SYNC ENGINE ---
    getActiveWorkspaceId() {
        return (this.supaConfigForm.workspaceId || (typeof SUPABASE_WORKSPACE_ID !== 'undefined' ? SUPABASE_WORKSPACE_ID : 'ACM-YOFC-MAIN')).trim() || 'ACM-YOFC-MAIN';
    },

    applyStateSnapshot(parsed) {
        if (!parsed || typeof parsed !== 'object') return;
        const keys = [
            'clients', 'khsVersions', 'khsItems', 'subconts', 'subcontRates',
            'masterProject', 'projectBoqLines', 'subcontBoqLines', 'adendumLogs',
            'rekonMaterials', 'waspangLogs', 'masterBarang', 'warehouseTransactions',
            'spkDocuments', 'baRekonDocuments', 'notifications',
            'subcontInvoices', 'clientInvoices', 'projectDocStatus'
        ];
        keys.forEach((k) => {
            if (Array.isArray(parsed[k])) {
                this[k] = parsed[k];
            }
        });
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
            masterBarang: this.masterBarang,
            warehouseTransactions: this.warehouseTransactions,
            spkDocuments: this.spkDocuments,
            baRekonDocuments: this.baRekonDocuments,
            notifications: this.notifications,
            subcontInvoices: this.subcontInvoices,
            clientInvoices: this.clientInvoices,
            projectDocStatus: this.projectDocStatus
        };
    },

    async pullFromSupabase(showFeedback = false) {
        if (!supabaseClient) return false;
        if (typeof this.pullRelationalFromSupabase === 'function') {
            return await this.pullRelationalFromSupabase(showFeedback);
        }
        return false;
    },

    schedulePushToSupabase(snapshot) {
        if (!supabaseClient) return;
        if (this.supabasePushTimer) clearTimeout(this.supabasePushTimer);
        this.supabasePushTimer = setTimeout(() => {
            this.pushToSupabaseNow(snapshot, false);
        }, 400);
    },

    async pushToSupabaseNow(snapshot, showFeedback = false) {
        if (!supabaseClient) return false;
        if (typeof this.pushRelationalToSupabaseNow === 'function') {
            return await this.pushRelationalToSupabaseNow(snapshot, showFeedback);
        }
        return false;
    },

    saveLocalState() {
        return this.schedulePushToSupabase(this.buildStateSnapshot());
    },

    subscribeSupabaseRealtime() {
        if (!supabaseClient) return;
        try {
            if (this.supabaseRealtimeChannel) {
                supabaseClient.removeChannel(this.supabaseRealtimeChannel);
            }
            const watchedTables = [
                'clients',
                'khs_versions',
                'khs_items',
                'subconts',
                'subcont_rates',
                'master_projects',
                'project_boq_lines',
                'subcont_boq_lines',
                'adendum_logs',
                'waspang_logs',
                'master_barang',
                'warehouse_transactions',
                'spk_documents',
                'ba_rekon_documents',
                'rekon_materials',
                'subcont_invoices',
                'client_invoices',
                'project_doc_status',
                'notifications'
            ];

            let channel = supabaseClient.channel('acm-erp-relational-live');
            watchedTables.forEach((tbl) => {
                channel = channel.on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: tbl },
                    () => {
                        if (this.isLocalPushing || !this.isLoggedIn) return;
                        if (this._realtimePullTimer) clearTimeout(this._realtimePullTimer);
                        this._realtimePullTimer = setTimeout(() => {
                            if (!this.isLocalPushing && this.isLoggedIn) {
                                this.pullFromSupabase(false);
                            }
                        }, 800);
                    }
                );
            });

            this.supabaseRealtimeChannel = channel.subscribe();
        } catch (err) {
            console.warn('Supabase Realtime warning:', err);
        }
    },

    openSupabaseConfigModal() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'R')) {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat mengelola konfigurasi.');
            return;
        }
        this.modalTitle = 'Koneksi & Sinkronisasi Database Supabase';
        this.activeModal = 'supabase-config';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveSupabaseConfig() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah konfigurasi.');
            return;
        }
        const url = (this.supaConfigForm.url || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '') || '').trim();
        const key = (this.supaConfigForm.anonKey || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '') || '').trim();
        if (!url || !key) {
            this.showToast('URL dan Anon Key Supabase wajib diisi.');
            return;
        }
        supabaseClient = createSupabaseInstance(url, key);
        const ok = await this.pullFromSupabase(true);
        if (ok) {
            this.subscribeSupabaseRealtime();
            this.activeModal = '';
        }
    },

    disconnectSupabase() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'D')) {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat memutuskan koneksi.');
            return;
        }
        if (this.supabaseRealtimeChannel && supabaseClient) {
            supabaseClient.removeChannel(this.supabaseRealtimeChannel);
            this.supabaseRealtimeChannel = null;
        }
        supabaseClient = null;
        this.supabaseReady = false;
        this.supabaseSyncStatus = 'Disconnected';
        this.lastSupabaseSync = '';
        this.showToast('Koneksi Supabase diputuskan.');
    },

    async manualSyncSupabase() {
        await this.pullFromSupabase(true);
    },

    copySupabaseSetupSql() {
        const el = document.getElementById('supaSetupSqlPre');
        if (!el) return;
        navigator.clipboard.writeText(el.textContent || '')
            .then(() => this.showToast('Skrip SQL berhasil disalin ke clipboard!'))
            .catch(() => this.showToast('Silakan blok & salin manual skrip SQL di kotak.'));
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

    // ==================== RBAC MATRIX ENGINE ====================
    getNormalizedRoleKey() {
        const r = (this.currentRole || '').trim();
        const map = {
            'Super Admin': 'SUPER_ADMIN',
            'BOD': 'BOD',
            'Project Manager': 'PM',
            'Project': 'PM',
            'Accounting': 'ACC',
            'Document Control': 'DC',
            'Supervisor': 'SPV',
            'Waspang': 'SPV',
            'Site Manager': 'SM',
            'Warehouse': 'WH',
            'Logistik': 'WH',
            'Gudang': 'WH',
            'Mitra': 'MITRA'
        };
        return map[r] || '';
    },

    getRbacMatrix() {
        return {
            admin_config:         { SUPER_ADMIN: 'CRUD' },
            dashboard:            { SUPER_ADMIN: 'R', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R', MITRA: 'R' },
            khs:                  { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R' },
            project_list:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            project_create:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_export:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            project_import:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_finance:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', SM: 'R' },
            subcont_data:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            subcont_boq_spk:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            spk_create:           { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU' },
            spk_approve:          { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            subcont_inv_input:    { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', ACC: 'CRU', SM: 'CRU' },
            ba_rekon:             { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU', WH: 'R' },
            ba_rekon_create:      { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU', SPV: 'CRU', WH: 'CRU' },
            ba_rekon_approve_l1:  { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            ba_rekon_approve_l2:  { SUPER_ADMIN: 'CRUD', BOD: 'CRU', ACC: 'CRU' },
            pekerjaan_tk:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU' },
            rekon_material:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU', WH: 'CRU' },
            sisa_tagihan_subcont: { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            waspang_update:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', SPV: 'CRUD', SM: 'CRUD', MITRA: 'CR' },
            accounting_main:      { SUPER_ADMIN: 'CRUD', BOD: 'R', ACC: 'CRUD' },
            doc_control:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', DC: 'CRUD' },
            warehouse_master:     { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CR', SM: 'CRU', WH: 'CRUD' },
            warehouse_mutasi:     { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CRU', SM: 'CRU', WH: 'CRUD' }
        };
    },

    canPerm(permKey, action = 'R') {
        const roleKey = this.getNormalizedRoleKey();
        if (!roleKey) return false;
        const allowed = this.getRbacMatrix()[permKey]?.[roleKey] || '';
        return allowed.includes(String(action).toUpperCase());
    },

    canAccessTab(tab) {
        const tabPermMap = {
            'dashboard': 'dashboard',
            'prj-khs': 'khs',
            'prj-list': 'project_list',
            'prj-keuangan': 'project_finance',
            'prj-subcont': 'subcont_data',
            'prj-boq': 'subcont_boq_spk',
            'prj-subcont-inv': 'subcont_inv_input',
            'prj-rekon': ['ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont'],
            'waspang-daily': 'waspang_update',
            'acc-notif': 'accounting_main',
            'acc-client-inv': 'accounting_main',
            'acc-subcont-pay': 'accounting_main',
            'acc-rekap-bulanan': 'accounting_main',
            'doccontrol': 'doc_control',
            'wh-master': 'warehouse_master',
            'wh-mutasi': 'warehouse_mutasi'
        };
        const req = tabPermMap[tab];
        if (!req) return false;
        if (Array.isArray(req)) return req.some(k => this.canPerm(k, 'R'));
        return this.canPerm(req, 'R');
    },

    canAccessModule(mod) {
        if (mod === 'project') {
            return ['khs', 'project_list', 'project_finance', 'subcont_data', 'subcont_boq_spk', 'subcont_inv_input', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont']
                .some(k => this.canPerm(k, 'R'));
        }
        if (mod === 'subcont_group') {
            return ['subcont_data', 'subcont_boq_spk', 'subcont_inv_input', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont']
                .some(k => this.canPerm(k, 'R'));
        }
        if (mod === 'waspang') return this.canPerm('waspang_update', 'R');
        if (mod === 'accounting') return this.canPerm('accounting_main', 'R');
        if (mod === 'doccontrol') return this.canPerm('doc_control', 'R');
        if (mod === 'warehouse') return ['warehouse_master', 'warehouse_mutasi'].some(k => this.canPerm(k, 'R'));
        if (mod === 'admin') return this.canPerm('admin_config', 'R');
        return false;
    },

    redirectDefaultTabByRole() {
        const roleKey = this.getNormalizedRoleKey();
        if (roleKey === 'PM' || roleKey === 'SM') this.currentTab = 'prj-list';
        else if (roleKey === 'ACC') this.currentTab = 'acc-notif';
        else if (roleKey === 'SPV' || roleKey === 'MITRA') this.currentTab = 'waspang-daily';
        else if (roleKey === 'DC') this.currentTab = 'doccontrol';
        else if (roleKey === 'WH') this.currentTab = 'wh-master';
        else this.currentTab = 'dashboard';
    },

    switchTab(tab) {
        if (!this.canAccessTab(tab)) {
            this.showToast('Akses ditolak: Role "' + this.currentRole + '" tidak memiliki izin membuka menu ini.');
            return;
        }
        this.currentTab = tab;
        this.mobileMenuOpen = false;
        if (this.isSubcontGroupActive()) {
            this.subcontMenuOpen = true;
        }
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    // ==================== NOTIFIKASI KHUSUS ROLE & BACA PER USER ====================
    getNotificationTargetRoles(n) {
        if (Array.isArray(n?.targetRoles) && n.targetRoles.length > 0) {
            return n.targetRoles;
        }
        const t = n?.type || '';
        const detail = (n?.detail || '').toLowerCase();
        if (t === 'NEW_PROJECT') return ['ACC', 'BOD', 'DC', 'WH', 'SUPER_ADMIN'];
        if (t === 'SUBCONT_INV') return ['ACC', 'BOD', 'SUPER_ADMIN'];
        if (t === 'SUBCONT_PAID') return ['PM', 'SM', 'BOD', 'SUPER_ADMIN'];
        if (t === 'CLIENT_PAID') return ['PM', 'BOD', 'DC', 'SUPER_ADMIN'];
        if (t === 'SPK_SUBMITTED') {
            if (detail.includes('(project manager)') || detail.includes('(project)')) {
                return ['BOD', 'SUPER_ADMIN'];
            }
            return ['PM', 'BOD', 'SUPER_ADMIN'];
        }
        if (t === 'SPK_APPROVED') return ['SM', 'PM', 'WH', 'SUPER_ADMIN'];
        if (t === 'SPK_REJECTED') return ['SM', 'PM', 'SUPER_ADMIN'];
        if (t === 'BAREKON_SUBMITTED') {
            if (detail.includes('pending l2')) return ['ACC', 'BOD', 'SUPER_ADMIN'];
            return ['PM', 'BOD', 'SUPER_ADMIN'];
        }
        if (t === 'BAREKON_L1_APPROVED') return ['ACC', 'BOD', 'SUPER_ADMIN'];
        if (t === 'BAREKON_APPROVED') return ['PM', 'SM', 'SPV', 'WH', 'DC', 'SUPER_ADMIN'];
        if (t === 'BAREKON_REJECTED') return ['SPV', 'SM', 'PM', 'WH', 'SUPER_ADMIN'];
        return ['SUPER_ADMIN', 'BOD', 'ACC'];
    },

    isNotificationReadByMe(n) {
        if (!n) return true;
        const myId = this.currentUserId || this.userEmail || this.currentRole || 'ANON';
        if (Array.isArray(n.readBy) && n.readBy.length > 0) {
            return n.readBy.includes(myId);
        }
        return Boolean(n.isRead);
    },

    getMyNotifications(includeAllForAdmin = false) {
        const list = Array.isArray(this.notifications) ? this.notifications : [];
        const roleKey = this.getNormalizedRoleKey();
        if (!roleKey) return [];
        if (includeAllForAdmin && (roleKey === 'SUPER_ADMIN' || roleKey === 'BOD')) {
            return list;
        }
        return list.filter(n => {
            const targets = this.getNotificationTargetRoles(n);
            if (!targets.includes(roleKey)) return false;
            if (roleKey !== 'SUPER_ADMIN' && n.createdById && this.currentUserId && n.createdById === this.currentUserId) {
                return false;
            }
            return true;
        });
    },

    markNotificationReadByMe(n) {
        if (!n) return;
        const myId = this.currentUserId || this.userEmail || this.currentRole || 'ANON';
        if (!Array.isArray(n.readBy)) n.readBy = [];
        if (!n.readBy.includes(myId)) {
            n.readBy.push(myId);
        }
        if (this._notifSupportsReadBy === false) {
            n.isRead = true;
        }
        if (supabaseClient && n.id) {
            this.upsertRows('notifications', [this.mapNotificationToDb(n)], 'id').catch(() => {});
        }
    },

    openNotifCenter() {
        if (this.canAccessTab('acc-notif')) {
            this.switchTab('acc-notif');
            return;
        }
        this.modalTitle = 'Kotak Masuk Notifikasi • Role: ' + (this.currentRole || '-');
        this.activeModal = 'notif-inbox';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    openNotificationAction(n) {
        if (!n) return;
        this.markNotificationReadByMe(n);
        if (this.activeModal === 'notif-inbox') {
            this.activeModal = '';
        }

        const t = n.type || '';
        if (t === 'NEW_PROJECT') {
            if (this.canAccessTab('acc-client-inv')) this.switchTab('acc-client-inv');
            else if (this.canAccessTab('doccontrol')) this.switchTab('doccontrol');
            else if (this.canAccessTab('wh-master')) this.switchTab('wh-master');
            else if (this.canAccessTab('prj-list')) this.switchTab('prj-list');
            else this.switchTab('dashboard');
        } else if (t === 'CLIENT_PAID') {
            if (this.canAccessTab('acc-client-inv')) this.switchTab('acc-client-inv');
            else if (this.canAccessTab('prj-keuangan')) this.switchTab('prj-keuangan');
            else if (this.canAccessTab('doccontrol')) this.switchTab('doccontrol');
            else this.switchTab('dashboard');
        } else if (t === 'SUBCONT_INV') {
            if (this.canAccessTab('acc-subcont-pay')) this.switchTab('acc-subcont-pay');
            else if (this.canAccessTab('prj-subcont-inv')) this.switchTab('prj-subcont-inv');
            else this.switchTab('dashboard');
        } else if (t === 'SUBCONT_PAID') {
            if (this.canAccessTab('prj-subcont-inv')) this.switchTab('prj-subcont-inv');
            else if (this.canAccessTab('acc-subcont-pay')) this.switchTab('acc-subcont-pay');
            else this.switchTab('dashboard');
        } else if (t.startsWith('SPK_')) {
            if (this.canAccessTab('prj-boq')) this.switchTab('prj-boq');
            else if (this.canAccessTab('wh-mutasi')) this.switchTab('wh-mutasi');
            else this.switchTab('dashboard');
        } else if (t.startsWith('BAREKON_')) {
            if (this.canAccessTab('prj-rekon')) this.switchTab('prj-rekon');
            else if (this.canAccessTab('doccontrol')) this.switchTab('doccontrol');
            else this.switchTab('dashboard');
        } else if (t.startsWith('WH_')) {
            if (this.canAccessTab('wh-mutasi')) this.switchTab('wh-mutasi');
            else this.switchTab('dashboard');
        } else {
            this.switchTab('dashboard');
        }
    },

    toggleSubcontMenu() {
        this.subcontMenuOpen = !this.subcontMenuOpen;
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    isSubcontGroupActive() {
        return ['prj-subcont', 'prj-boq', 'prj-subcont-inv', 'prj-rekon'].includes(this.currentTab);
    },

    userRegion() {
        return this.userRegionName || 'Sumatera Integrated';
    },

    getTabTitle() {
        const map = {
            'dashboard': 'Dashboard Eksekutif & Ringkasan Terpadu',
            'prj-khs': 'Project • Master KHS (Multi-Versi) & Klien',
            'prj-subcont': 'Project • Master Subcont > Data Master & Rate Subcont',
            'prj-list': 'Project • Master Project & Tim Subcont Pelaksana',
            'prj-keuangan': 'Project • Keuangan Project, Margin & Realisasi Pembayaran',
            'prj-boq': 'Project • Master Subcont > BoQ & SPK Subcont',
            'prj-subcont-inv': 'Project • Master Subcont > Invoice Subcont',
            'prj-rekon': 'Project • Master Subcont > Rekon Subcont',
            'waspang-daily': 'Waspang • Input Volume Harian per Tim Subcont',
            'acc-notif': 'Accounting • Notifikasi Real-Time dari Divisi Project',
            'acc-client-inv': 'Accounting • Input Invoice Klien & Rekap Cash Bank',
            'acc-subcont-pay': 'Accounting • Pembayaran Tagihan Subcont',
            'acc-rekap-bulanan': 'Accounting • Rekap Bulanan & Cash Flow',
            'doccontrol': 'Document Control • Update Status Dokumen Project',
            'wh-master': 'Warehouse • Master Barang & Stok Gudang',
            'wh-mutasi': 'Warehouse • Mutasi Gudang & BAST Material Subcont'
        };
        return map[this.currentTab] || 'ACM-ERP';
    }
};
