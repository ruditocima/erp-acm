window.ACM_AuthSync = {
    async init() {
        if (!supabaseClient && this.supaConfigForm.url && this.supaConfigForm.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        if (supabaseClient) {
            this.supabaseReady = true;
            await this.pullFromSupabase(false);
            this.subscribeSupabaseRealtime();

            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session?.user) {
                await this.hydrateUserProfileAndRole(session.user);
            }

            supabaseClient.auth.onAuthStateChange(async (event, session) => {
                if (event === 'SIGNED_OUT' || !session?.user) {
                    this.clearSessionState();
                } else if (session?.user) {
                    await this.hydrateUserProfileAndRole(session.user);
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
    },

    async fetchUserProfileFromSupabase(authUser) {
        if (!supabaseClient || !authUser) return null;

        let { data, error } = await supabaseClient
            .from('user_profiles')
            .select('id, email, username, full_name, role')
            .eq('id', authUser.id)
            .maybeSingle();

        if (!data && authUser.email) {
            const byEmail = await supabaseClient
                .from('user_profiles')
                .select('id, email, username, full_name, role')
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
            const matchedRole = (profile?.role || authUser.user_metadata?.role || '').trim();

            if (!matchedRole) {
                this.loginError = 'Role pengguna tidak ditemukan di database Supabase.';
                await supabaseClient.auth.signOut();
                this.clearSessionState();
                return false;
            }

            this.currentUserId = authUser.id;
            this.userEmail = authUser.email || profile?.email || '';
            this.userUsername = profile?.username || '';
            this.currentUser = (profile?.full_name || authUser.user_metadata?.full_name || this.userUsername || this.userEmail.split('@')[0] || 'User').toUpperCase();
            this.currentRole = matchedRole;
            this.isLoggedIn = true;
            this.loginError = '';

            this.redirectDefaultTabByRole();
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
        try {
            const rawIdentifier = (this.loginForm.identifier || '').trim();
            const password = this.loginForm.password || '';
            if (!rawIdentifier || !password) {
                throw new Error('Email / Username dan Password wajib diisi.');
            }

            let emailToLogin = rawIdentifier;

            if (!rawIdentifier.includes('@')) {
                const { data: userRow, error: lookupErr } = await supabaseClient
                    .from('user_profiles')
                    .select('email, username')
                    .ilike('username', rawIdentifier)
                    .maybeSingle();

                if (lookupErr) throw lookupErr;
                if (!userRow?.email) {
                    throw new Error('Username tidak ditemukan di database Supabase.');
                }
                emailToLogin = userRow.email;
            }

            const { data: authData, error: authErr } = await supabaseClient.auth.signInWithPassword({
                email: emailToLogin,
                password
            });

            if (authErr) {
                throw new Error('Email/Username atau Password tidak valid.');
            }

            const ok = await this.hydrateUserProfileAndRole(authData.user);
            if (!ok) {
                throw new Error(this.loginError || 'Role akun belum terdaftar.');
            }

            this.loginForm.password = '';
            this.showToast('Login berhasil • Role: ' + this.currentRole);
        } catch (err) {
            this.loginError = err.message || 'Gagal login ke sistem.';
            this.showToast(this.loginError);
        } finally {
            this.isLoading = false;
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        }
    },

    async logout() {
        try {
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
                .update({ full_name: newName, updated_at: new Date().toISOString() })
                .eq('id', this.currentUserId);

            if (error) throw error;

            await supabaseClient.auth.updateUser({
                data: { full_name: newName }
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
            'rekonMaterials', 'waspangLogs', 'masterBarang', 'notifications',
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
            this.supabaseRealtimeChannel = supabaseClient
                .channel('acm-erp-relational-live')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'master_projects' },
                    () => {
                        if (!this.isLocalPushing) this.pullFromSupabase(false);
                    }
                )
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'subcont_invoices' },
                    () => {
                        if (!this.isLocalPushing) this.pullFromSupabase(false);
                    }
                )
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'client_invoices' },
                    () => {
                        if (!this.isLocalPushing) this.pullFromSupabase(false);
                    }
                )
                .subscribe();
        } catch (err) {
            console.warn('Supabase Realtime warning:', err);
        }
    },

    openSupabaseConfigModal() {
        this.modalTitle = 'Koneksi & Sinkronisasi Database Supabase';
        this.activeModal = 'supabase-config';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveSupabaseConfig() {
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

    onProjectInlineClientChange(prj) {
        const versions = this.khsVersions.filter(v => v.clientId === prj.clientId);
        const def = versions.find(v => v.isDefault) || versions[0];
        prj.khsVersionId = def ? def.id : '';
        this.saveLocalState();
        this.showToast('Klien & KHS ' + prj.kodeProject + ' diperbarui');
    },

    canAccessModule(mod) {
        const role = (this.currentRole || '').trim();
        if (role === 'Super Admin') return true;
        if (mod === 'project' && role === 'Project') return true;
        if (mod === 'accounting' && role === 'Accounting') return true;
        if (mod === 'waspang' && (role === 'Waspang' || role === 'Project')) return true;
        if (mod === 'doccontrol' && role === 'Document Control') return true;
        return false;
    },

    redirectDefaultTabByRole() {
        const role = (this.currentRole || '').trim();
        if (role === 'Project') this.currentTab = 'prj-list';
        else if (role === 'Accounting') this.currentTab = 'acc-notif';
        else if (role === 'Waspang') this.currentTab = 'waspang-daily';
        else if (role === 'Document Control') this.currentTab = 'doccontrol';
        else this.currentTab = 'dashboard';
    },

    switchTab(tab) {
        this.currentTab = tab;
        this.mobileMenuOpen = false;
        if (this.isSubcontGroupActive()) {
            this.subcontMenuOpen = true;
        }
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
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
        return 'Sumatera Integrated';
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
            'doccontrol': 'Document Control • Update Status Dokumen Project'
        };
        return map[this.currentTab] || 'ACM-ERP';
    }
};
