window.ACM_AuthSync = {
                // --- INITIALIZATION & AUTH ---
                async init() {
    if (typeof this.loadLocalState === 'function') {
        this.loadLocalState();
    }

    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session && session.user) {
            const loaded = await this.syncProfileFromSupabase(session.user);
            if (loaded) {
                this.isLoggedIn = true;
                if (typeof this.redirectDefaultTabByRole === 'function') {
                    this.redirectDefaultTabByRole();
                }
            }
        }
        if (typeof this.pullFromSupabase === 'function') {
            await this.pullFromSupabase(false);
        }
        if (typeof this.subscribeSupabaseRealtime === 'function') {
            this.subscribeSupabaseRealtime();
        }
    }

    this.$nextTick(() => {
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });
},
  async syncProfileFromSupabase(authUser) {
    if (!supabaseClient || !authUser) return false;

    const { data, error } = await supabaseClient
        .from('user_profiles')
        .select('id, nama, email, jabatan, role, divisi, region, is_active')
        .eq('id', authUser.id)
        .maybeSingle();

    if (error || !data) {
        return false;
    }

    if (data.is_active === false) {
        throw new Error('Akun Anda dinonaktifkan. Hubungi Super Admin.');
    }

    this.currentProfile = {
        id: data.id,
        nama: data.nama || authUser.email,
        email: data.email || authUser.email,
        jabatan: data.jabatan || '',
        role: data.role,
        divisi: data.divisi || '',
        region: data.region || 'Sumatera Integrated'
    };
    this.currentUser = this.currentProfile.nama;
    this.currentRole = this.currentProfile.role;

    localStorage.setItem('acm_erp_user', this.currentUser);
    localStorage.setItem('acm_erp_role', this.currentRole);
    return true;
},

async login() {
    const email = (this.loginForm.email || '').trim();
    const password = this.loginForm.password || '';

    if (!email || !password) {
        if (typeof this.showToast === 'function') {
            this.showToast('Email dan Password wajib diisi.');
        }
        return;
    }

    if (typeof supabaseClient === 'undefined' || !supabaseClient) {
        if (typeof this.showToast === 'function') {
            this.showToast('Koneksi Supabase belum aktif. Hubungi Super Admin.');
        }
        return;
    }

    this.isLoading = true;
    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });
        if (error) {
            throw new Error(error.message || 'Email atau password tidak valid.');
        }

        const profileOk = await this.syncProfileFromSupabase(data?.user);
        if (!profileOk) {
            await supabaseClient.auth.signOut();
            throw new Error('Profil user belum terdaftar di sistem. Hubungi Super Admin.');
        }

        this.isLoggedIn = true;
        this.loginForm.password = '';
        if (typeof this.redirectDefaultTabByRole === 'function') {
            this.redirectDefaultTabByRole();
        }
        if (typeof this.showToast === 'function') {
            this.showToast(`Selamat datang, ${this.currentUser} (${this.currentRole})`);
        }
        this.$nextTick(() => {
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });
    } catch (err) {
        this.isLoggedIn = false;
        if (typeof this.showToast === 'function') {
            this.showToast('Gagal login: ' + (err.message || 'Periksa kredensial Anda.'));
        }
    } finally {
        this.isLoading = false;
    }
},
  async logout() {
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
        await supabaseClient.auth.signOut();
    }
    this.isLoggedIn = false;
    this.currentUser = '';
    this.currentRole = '';
    this.currentProfile = { id: '', nama: '', email: '', jabatan: '', role: '', divisi: '', region: '' };
    localStorage.removeItem('acm_erp_role');
    localStorage.removeItem('acm_erp_user');
    localStorage.removeItem('acm_erp_profile');
},

openChangePasswordModal() {
    if (!this.isLoggedIn) return;
    this.changePasswordForm = {
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    };
    this.modalTitle = 'Ubah Password Akun';
    this.activeModal = 'change-password';
    this.$nextTick(() => {
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });
},

async changePassword() {
    if (!this.isLoggedIn) return;
    if (typeof supabaseClient === 'undefined' || !supabaseClient) {
        if (typeof this.showToast === 'function') {
            this.showToast('Koneksi Supabase belum aktif.');
        }
        return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.changePasswordForm;

    if (!currentPassword) {
        if (typeof this.showToast === 'function') {
            this.showToast('Masukkan password saat ini.');
        }
        return;
    }

    if (!newPassword || newPassword.length < 6) {
        if (typeof this.showToast === 'function') {
            this.showToast('Password baru minimal 6 karakter.');
        }
        return;
    }

    if (newPassword !== confirmPassword) {
        if (typeof this.showToast === 'function') {
            this.showToast('Konfirmasi password baru tidak cocok.');
        }
        return;
    }

    this.isLoading = true;
    try {
        const activeEmail = this.currentProfile?.email || (this.loginForm.email || '').trim();
        if (!activeEmail) {
            throw new Error('Email akun aktif tidak ditemukan.');
        }

        // Verifikasi password lama sebelum memperbarui password
        const { error: reauthErr } = await supabaseClient.auth.signInWithPassword({
            email: activeEmail,
            password: currentPassword
        });
        if (reauthErr) {
            throw new Error('Password saat ini salah.');
        }

        const { error: updErr } = await supabaseClient.auth.updateUser({
            password: newPassword
        });
        if (updErr) {
            throw new Error(updErr.message || 'Gagal memperbarui password.');
        }

        this.activeModal = '';
        this.changePasswordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
        if (typeof this.showToast === 'function') {
            this.showToast('Password berhasil diperbarui.');
        }
    } catch (err) {
        if (typeof this.showToast === 'function') {
            this.showToast('Gagal ubah password: ' + (err.message || 'Terjadi kesalahan.'));
        }
    } finally {
        this.isLoading = false;
    }
},

                // --- SUPABASE CLOUD & REALTIME SYNC ENGINE ---
                getActiveWorkspaceId() {
                    return (this.supaConfigForm.workspaceId || localStorage.getItem('acm_supabase_workspace') || SUPABASE_WORKSPACE_ID).trim() || 'ACM-YOFC-MAIN';
                },

                applyStateSnapshot(parsed) {
                    if (!parsed || typeof parsed !== 'object') return;
                    if (parsed.clients) this.clients = parsed.clients;
                    if (parsed.khsVersions) this.khsVersions = parsed.khsVersions;
                    if (parsed.khsItems) this.khsItems = parsed.khsItems;
                    if (parsed.subconts) this.subconts = parsed.subconts;
                    if (parsed.subcontRates) this.subcontRates = parsed.subcontRates;
                    if (parsed.masterProject) this.masterProject = parsed.masterProject;
                    if (parsed.projectBoqLines) this.projectBoqLines = parsed.projectBoqLines;
                    if (parsed.subcontBoqLines) this.subcontBoqLines = parsed.subcontBoqLines;
                    if (parsed.adendumLogs) this.adendumLogs = parsed.adendumLogs;
                    if (parsed.rekonMaterials) this.rekonMaterials = parsed.rekonMaterials;
                    if (parsed.waspangLogs) this.waspangLogs = parsed.waspangLogs;
                    if (parsed.masterBarang) this.masterBarang = parsed.masterBarang;
                    if (parsed.notifications) this.notifications = parsed.notifications;
                    if (parsed.subcontInvoices) this.subcontInvoices = parsed.subcontInvoices;
                    if (parsed.clientInvoices) this.clientInvoices = parsed.clientInvoices;
                    if (parsed.projectDocStatus) this.projectDocStatus = parsed.projectDocStatus;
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
                    this.isSyncingSupabase = true;
                    try {
                        const wsId = this.getActiveWorkspaceId();
                        const { data, error } = await supabaseClient
                            .from('erp_state_snapshots')
                            .select('payload, updated_at, updated_by')
                            .eq('workspace_id', wsId)
                            .maybeSingle();

                        if (error) throw error;

                        if (data && data.payload && Object.keys(data.payload).length > 0) {
                            this.applyStateSnapshot(data.payload);
                            localStorage.setItem('acm_erp_state_v43', JSON.stringify(data.payload));
                            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                            if (showFeedback) {
                                this.showToast('Data terbaru berhasil ditarik dari Supabase!');
                            }
                        } else {
                            await this.pushToSupabaseNow(this.buildStateSnapshot(), false);
                            if (showFeedback) {
                                this.showToast('Inisialisasi data awal ke Supabase berhasil!');
                            }
                        }
                        this.supabaseReady = true;
                        this.supabaseSyncStatus = 'Connected';
                        this.$nextTick(() => lucide.createIcons());
                        return true;
                    } catch (err) {
                        console.error('Supabase pull error:', err);
                        this.supabaseSyncStatus = 'Error';
                        if (showFeedback) {
                            this.showToast('Gagal koneksi Supabase: ' + (err.message || 'Periksa URL, Key, dan SQL Tabel.'));
                        }
                        return false;
                    } finally {
                        this.isSyncingSupabase = false;
                    }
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
                    this.isSyncingSupabase = true;
                    this.isLocalPushing = true;
                    try {
                        const wsId = this.getActiveWorkspaceId();
                        const { error } = await supabaseClient
                            .from('erp_state_snapshots')
                            .upsert({
                                workspace_id: wsId,
                                payload: snapshot,
                                updated_by: this.currentUser || this.currentRole || 'SYSTEM',
                                updated_at: new Date().toISOString()
                            }, { onConflict: 'workspace_id' });

                        if (error) throw error;
                        this.supabaseReady = true;
                        this.supabaseSyncStatus = 'Connected';
                        this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                        if (showFeedback) {
                            this.showToast('Perubahan tersimpan ke Supabase Cloud!');
                        }
                        return true;
                    } catch (err) {
                        console.error('Supabase push error:', err);
                        if (showFeedback) {
                            this.showToast('Gagal menyimpan ke Supabase: ' + (err.message || 'Error'));
                        }
                        return false;
                    } finally {
                        this.isSyncingSupabase = false;
                        setTimeout(() => { this.isLocalPushing = false; }, 1200);
                    }
                },

                subscribeSupabaseRealtime() {
                    if (!supabaseClient) return;
                    try {
                        if (this.supabaseRealtimeChannel) {
                            supabaseClient.removeChannel(this.supabaseRealtimeChannel);
                        }
                        const wsId = this.getActiveWorkspaceId();
                        this.supabaseRealtimeChannel = supabaseClient
                            .channel('acm-erp-realtime-' + wsId)
                            .on(
                                'postgres_changes',
                                {
                                    event: '*',
                                    schema: 'public',
                                    table: 'erp_state_snapshots',
                                    filter: 'workspace_id=eq.' + wsId
                                },
                                (payload) => {
                                    if (this.isLocalPushing) return;
                                    const newRow = payload.new;
                                    if (newRow && newRow.payload && Object.keys(newRow.payload).length > 0) {
                                        this.applyStateSnapshot(newRow.payload);
                                        localStorage.setItem('acm_erp_state_v43', JSON.stringify(newRow.payload));
                                        this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                                        this.$nextTick(() => lucide.createIcons());
                                    }
                                }
                            )
                            .subscribe();
                    } catch (err) {
                        console.warn('Supabase Realtime subscription warning:', err);
                    }
                },

                openSupabaseConfigModal() {
                    this.modalTitle = 'Koneksi & Sinkronisasi Database Supabase';
                    this.activeModal = 'supabase-config';
                    this.$nextTick(() => lucide.createIcons());
                },

                async saveSupabaseConfig() {
                    const url = (this.supaConfigForm.url || '').trim();
                    const key = (this.supaConfigForm.anonKey || '').trim();
                    const wsId = (this.supaConfigForm.workspaceId || 'ACM-YOFC-MAIN').trim();
                    if (!url || !key) {
                        this.showToast('URL dan Anon Key Supabase wajib diisi.');
                        return;
                    }
                    localStorage.setItem('acm_supabase_url', url);
                    localStorage.setItem('acm_supabase_anon_key', key);
                    localStorage.setItem('acm_supabase_workspace', wsId);

                    supabaseClient = window.supabase.createClient(url, key);
                    const ok = await this.pullFromSupabase(true);
                    if (ok) {
                        this.subscribeSupabaseRealtime();
                        this.activeModal = '';
                    }
                },

                disconnectSupabase() {
                    if (supabaseClient && this.supabaseRealtimeChannel) {
                        supabaseClient.removeChannel(this.supabaseRealtimeChannel);
                    }
                    localStorage.removeItem('acm_supabase_url');
                    localStorage.removeItem('acm_supabase_anon_key');
                    supabaseClient = null;
                    this.supabaseReady = false;
                    this.supabaseSyncStatus = 'Local Only';
                    this.activeModal = '';
                    this.showToast('Koneksi Supabase diputus. Kembali ke mode lokal.');
                },

                async manualSyncSupabase() {
                    await this.pullFromSupabase(true);
                },

                copySupabaseSetupSql() {
                    const sql = `create table if not exists public.erp_state_snapshots (
  workspace_id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table public.erp_state_snapshots enable row level security;
create policy "allow_all_anon_snapshots" on public.erp_state_snapshots for all using (true) with check (true);
alter publication supabase_realtime add table public.erp_state_snapshots;`;
                    navigator.clipboard.writeText(sql).then(() => {
                        this.showToast('Skrip SQL berhasil disalin ke clipboard!');
                    }).catch(() => {
                        this.showToast('Silakan blok dan salin skrip SQL secara manual.');
                    });
                },

                onProjectInlineClientChange(prj) {
                    const versions = this.khsVersions.filter(v => v.clientId === prj.clientId);
                    const def = versions.find(v => v.isDefault) || versions[0];
                    prj.khsVersionId = def ? def.id : '';
                    this.saveLocalState();
                    this.showToast('Klien & KHS ' + prj.kodeProject + ' diperbarui');
                },

                importProjectsFromCSV(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const text = e.target.result;
            const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
            if (lines.length < 2) {
                this.showToast('File CSV kosong atau tidak memiliki baris data.');
                return;
            }

            // Deteksi delimiter otomatis (titik koma ';' dari Excel ID atau koma ',')
            const delimiter = lines[0].includes(';') ? ';' : ',';

            const parseCsvLine = (line) => {
                const result = [];
                let current = '';
                let inQuotes = false;
                for (let i = 0; i < line.length; i++) {
                    const char = line[i];
                    if (char === '"') {
                        inQuotes = !inQuotes;
                    } else if (char === delimiter && !inQuotes) {
                        result.push(current.trim());
                        current = '';
                    } else {
                        current += char;
                    }
                }
                result.push(current.trim());
                return result.map(v => v.replace(/^"|"$/g, '').trim());
            };

            const headers = parseCsvLine(lines[0]).map(h => h.toUpperCase());
            
            // Cari indeks kolom berdasarkan nama header (atau fallback ke urutan default CSV export)
            const idxKode = headers.findIndex(h => h.includes('KODE'));
            const idxPo = headers.findIndex(h => h.includes('PO'));
            const idxRegion = headers.findIndex(h => h.includes('REGION') || h.includes('AREA'));
            const idxNama = headers.findIndex(h => h.includes('NAMA') || h.includes('PROJECT'));

            const existingByCode = new Map(this.masterProject.map(p => [String(p.kodeProject).trim(), p]));
            const importedList = [];

            for (let i = 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                if (cols.length < 2) continue;

                // Mendukung format CSV hasil Export aplikasi maupun format kolom D,E,F,G
                const kodeProject = (idxKode !== -1 ? cols[idxKode] : cols[0]) || `PRJ-CSV-${i}`;
                const noPO = (idxPo !== -1 ? cols[idxPo] : cols[1]) || '';
                const region = (idxRegion !== -1 ? cols[idxRegion] : cols[2]) || '-';
                const projectName = (idxNama !== -1 ? cols[idxNama] : cols[3]) || '';

                if (!projectName) continue;

                const prev = existingByCode.get(kodeProject);
                importedList.push({
                    kodeProject: kodeProject,
                    noPO: noPO || (prev ? prev.noPO : ''),
                    region: region || (prev ? prev.region : '-'),
                    projectName: projectName,
                    clientId: prev ? prev.clientId : 'CLI-YOFC',
                    khsVersionId: prev ? prev.khsVersionId : 'KHSV-YOFC-2026',
                    subcontIds: prev && Array.isArray(prev.subcontIds) ? prev.subcontIds : []
                });
            }

            if (importedList.length > 0) {
                this.masterProject = importedList;
                this.lastCsvImport = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                this.saveLocalState();
                this.showToast(`Berhasil mengimport ${importedList.length} project dari file CSV.`);
                this.$nextTick(() => lucide.createIcons());
            } else {
                this.showToast('Tidak ada data valid ditemukan di dalam CSV.');
            }
        } catch (err) {
            console.error('Error parsing CSV:', err);
            this.showToast('Gagal membaca file CSV. Pastikan format kolom sesuai.');
        } finally {
            event.target.value = ''; // Reset input agar file yang sama bisa dipilih ulang
        }
    };
    reader.readAsText(file);
},
                loadLocalState() {
                    try {
                        const raw = localStorage.getItem('acm_erp_state_v43');
                        if (raw) {
                            this.applyStateSnapshot(JSON.parse(raw));
                        }
                    } catch (e) {
                        console.warn('Gagal memuat localStorage state:', e);
                    }
                },

                saveLocalState() {
                    const snapshot = this.buildStateSnapshot();
                    try {
                        localStorage.setItem('acm_erp_state_v43', JSON.stringify(snapshot));
                    } catch (e) {
                        console.warn('Kapasitas penyimpanan browser penuh:', e);
                    }
                    this.schedulePushToSupabase(snapshot);
                },

                login() {
                    this.isLoading = true;
                    setTimeout(() => {
                        this.currentRole = this.loginForm.demoRole;
                        this.currentUser = this.loginForm.email.split('@')[0].replace('.', ' ').toUpperCase();
                        localStorage.setItem('acm_erp_role', this.currentRole);
                        localStorage.setItem('acm_erp_user', this.currentUser);
                        this.isLoggedIn = true;
                        this.isLoading = false;
                        this.redirectDefaultTabByRole();
                        this.showToast('Selamat datang, Divisi ' + this.currentRole);
                        this.$nextTick(() => lucide.createIcons());
                    }, 350);
                },

                logout() {
                    this.isLoggedIn = false;
                    localStorage.removeItem('acm_erp_role');
                    localStorage.removeItem('acm_erp_user');
                },

                canAccessModule(mod) {
                    if (this.currentRole === 'Super Admin') return true;
                    if (mod === 'project' && this.currentRole === 'Project') return true;
                    if (mod === 'accounting' && this.currentRole === 'Accounting') return true;
                    if (mod === 'waspang' && (this.currentRole === 'Waspang' || this.currentRole === 'Project')) return true;
                    if (mod === 'doccontrol' && this.currentRole === 'Document Control') return true;
                    return false;
                },

                redirectDefaultTabByRole() {
                    if (this.currentRole === 'Project') this.currentTab = 'prj-list';
                    else if (this.currentRole === 'Accounting') this.currentTab = 'acc-notif';
                    else if (this.currentRole === 'Waspang') this.currentTab = 'waspang-daily';
                    else if (this.currentRole === 'Document Control') this.currentTab = 'doccontrol';
                    else this.currentTab = 'dashboard';
                },

                switchTab(tab) {
                    this.currentTab = tab;
                    this.mobileMenuOpen = false;
                    if (this.isSubcontGroupActive()) {
                        this.subcontMenuOpen = true;
                    }
                    this.$nextTick(() => lucide.createIcons());
                },

                toggleSubcontMenu() {
                    this.subcontMenuOpen = !this.subcontMenuOpen;
                    this.$nextTick(() => lucide.createIcons());
                },

                isSubcontGroupActive() {
                    return ['prj-subcont', 'prj-boq', 'prj-subcont-inv', 'prj-rekon'].includes(this.currentTab);
                },

                userRegion() {
                    return this.currentProfile?.region || 'Sumatera Integrated';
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
                },

};
