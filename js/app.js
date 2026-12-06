const SUPABASE_URL = 'https://mvdbkmgsywjrspkgccsk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12ZGJrbWdzeXdqcnNwa2djY3NrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTkyMTEsImV4cCI6MjExMjAzNTIxMX0.L6kqmkwWxiXfIkzMhAD3FxKrh6QHpmha8rxOU14M2O4';
const SUPABASE_WORKSPACE_ID = 'ACM-YOFC-MAIN';

function createSupabaseInstance() {
    if (!window.supabase) return null;
    const savedUrl = (localStorage.getItem('acm_supabase_url') || '').trim();
    const savedKey = (localStorage.getItem('acm_supabase_anon_key') || '').trim();
    const finalUrl = (!SUPABASE_URL.includes('YOUR_PROJECT_ID') && SUPABASE_URL) ? SUPABASE_URL : savedUrl;
    const finalKey = (SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' && SUPABASE_ANON_KEY) ? SUPABASE_ANON_KEY : savedKey;
    if (!finalUrl || !finalKey || finalUrl.includes('YOUR_PROJECT_ID')) return null;
    try {
        return window.supabase.createClient(finalUrl, finalKey);
    } catch (e) {
        console.error('Supabase init error:', e);
        return null;
    }
}
let supabaseClient = createSupabaseInstance();

function acmErpApp() {
    return {
        // Menggabungkan helper global & state utama
        ...window.AcmHelpers,
        ...window.AcmDashboardModule,
        ...window.AcmProjectModule, 
        ...window.AcmRekonModule,
        ...window.AcmWaspangModule,
        ...window.AcmAccountingModule,
        ...window.AcmDocumentControlModule,
        ...window.AcmModalsPrintsModule,
        isLoggedIn: false,
        isLoading: false,
        supabaseReady: !!supabaseClient,
        isSyncingSupabase: false,
        lastSupabaseSync: '',
        currentUser: '',
        currentRole: 'Super Admin',
        currentTab: 'dashboard',
        mobileMenuOpen: false,
        subcontMenuOpen: true,
        activeModal: '',
        modalTitle: '',
        printMode: '',
        toast: { show: false, message: '' },
        loginForm: { email: 'admin@acerocetha.co.id', password: 'password123', demoRole: 'Super Admin' },

        // Data Inisialisasi
        clients: window.AcmInitialData.clients,
        khsVersions: window.AcmInitialData.khsVersions,
        subconts: window.AcmInitialData.subconts,
        masterBarang: window.AcmInitialData.masterBarang,
        
        selectedKhsClient: 'CLI-YOFC',
        selectedKhsVersionId: 'KHSV-YOFC-2026',
        khsItems: [],
        subcontRates: [],
        masterProject: [],
        projectBoqLines: [],
        subcontBoqLines: [],
        adendumLogs: [],
        rekonMaterials: [],
        waspangLogs: [],
        notifications: [],
        subcontInvoices: [],
        clientInvoices: [],
        projectDocStatus: [],

        sheetConfig: {
            spreadsheetId: '1jUOm5NNSufYcb4FDqWopaOCurpQr1TdbkXqn6yKElH8',
            sheetName: 'PROJECT01'
        },
        isSyncingSheet: false,
        lastSheetSync: '',

        async init() {
            this.loadLocalState();
            const savedRole = localStorage.getItem('acm_erp_role');
            const savedUser = localStorage.getItem('acm_erp_user');
            if (savedRole && savedUser) {
                this.currentRole = savedRole;
                this.currentUser = savedUser;
                this.isLoggedIn = true;
                this.redirectDefaultTabByRole();
            }
            if (supabaseClient) {
                await this.pullFromSupabase(false);
                this.subscribeSupabaseRealtime();
            }
            this.syncProjectsFromSheet(false);
            this.$nextTick(() => lucide.createIcons());
        },

        loadLocalState() {
            try {
                const raw = localStorage.getItem('acm_erp_state_v43');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    Object.assign(this, parsed);
                }
            } catch (e) {
                console.warn('Gagal memuat local state:', e);
            }
        },

        saveLocalState() {
            const snapshot = this.buildStateSnapshot();
            try {
                localStorage.setItem('acm_erp_state_v43', JSON.stringify(snapshot));
            } catch (e) {
                console.warn('LocalStorage penuh:', e);
            }
            this.schedulePushToSupabase(snapshot);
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
                notifications: this.notifications,
                subcontInvoices: this.subcontInvoices,
                clientInvoices: this.clientInvoices,
                projectDocStatus: this.projectDocStatus
            };
        },

        applyStateSnapshot(parsed) {
            if (!parsed || typeof parsed !== 'object') return;
            Object.assign(this, parsed);
        },

        async pullFromSupabase(showFeedback = false) {
            if (!supabaseClient) return false;
            this.isSyncingSupabase = true;
            try {
                const wsId = SUPABASE_WORKSPACE_ID;
                const { data, error } = await supabaseClient
                    .from('erp_state_snapshots')
                    .select('payload, updated_at')
                    .eq('workspace_id', wsId)
                    .maybeSingle();

                if (error) throw error;
                if (data && data.payload) {
                    this.applyStateSnapshot(data.payload);
                    localStorage.setItem('acm_erp_state_v43', JSON.stringify(data.payload));
                    this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID');
                    if (showFeedback) this.showToast('Data berhasil disinkronkan dari Supabase!');
                }
                this.supabaseReady = true;
                return true;
            } catch (err) {
                console.error('Supabase pull error:', err);
                return false;
            } finally {
                this.isSyncingSupabase = false;
            }
        },

        schedulePushToSupabase(snapshot) {
            if (!supabaseClient) return;
            setTimeout(() => this.pushToSupabaseNow(snapshot, false), 400);
        },

        async pushToSupabaseNow(snapshot) {
            if (!supabaseClient) return;
            try {
                await supabaseClient.from('erp_state_snapshots').upsert({
                    workspace_id: SUPABASE_WORKSPACE_ID,
                    payload: snapshot,
                    updated_by: this.currentUser || 'SYSTEM',
                    updated_at: new Date().toISOString()
                }, { onConflict: 'workspace_id' });
            } catch (e) {
                console.error('Supabase push error:', e);
            }
        },

        subscribeSupabaseRealtime() {
            if (!supabaseClient) return;
            supabaseClient.channel('realtime-erp').on('postgres_changes', {
                event: '*', schema: 'public', table: 'erp_state_snapshots', filter: `workspace_id=eq.${SUPABASE_WORKSPACE_ID}`
            }, (payload) => {
                if (payload.new?.payload) {
                    this.applyStateSnapshot(payload.new.payload);
                    this.$nextTick(() => lucide.createIcons());
                }
            }).subscribe();
        },

        showToast(msg) {
            this.toast.message = msg;
            this.toast.show = true;
            setTimeout(() => { this.toast.show = false; }, 3000);
        },

        login() {
            this.isLoading = true;
            setTimeout(() => {
                this.currentRole = this.loginForm.demoRole;
                this.currentUser = this.loginForm.email.split('@')[0].toUpperCase();
                localStorage.setItem('acm_erp_role', this.currentRole);
                localStorage.setItem('acm_erp_user', this.currentUser);
                this.isLoggedIn = true;
                this.isLoading = false;
                this.redirectDefaultTabByRole();
                this.showToast('Login Berhasil: Divisi ' + this.currentRole);
                this.$nextTick(() => lucide.createIcons());
            }, 300);
        },

        logout() {
            this.isLoggedIn = false;
            localStorage.clear();
        },

        canAccessModule(mod) {
            if (this.currentRole === 'Super Admin') return true;
            if (mod === 'project' && this.currentRole === 'Project') return true;
            if (mod === 'accounting' && this.currentRole === 'Accounting') return true;
            if (mod === 'waspang' && ['Waspang', 'Project'].includes(this.currentRole)) return true;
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
            this.$nextTick(() => lucide.createIcons());
        },

        // Sinkronisasi Tab PROJECT01 dari Google Sheets
        async syncProjectsFromSheet(showFeedback = true) {
            if (this.isSyncingSheet) return;
            this.isSyncingSheet = true;
            try {
                const url = `https://docs.google.com/spreadsheets/d/${this.sheetConfig.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(this.sheetConfig.sheetName)}`;
                const res = await fetch(url);
                const text = await res.text();
                const jsonMatch = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?/);
                if (!jsonMatch) return;
                const data = JSON.parse(jsonMatch[1]);
                const rows = data?.table?.rows || [];
                
                const syncedList = [];
                rows.forEach(row => {
                    const c = row.c || [];
                    const getVal = idx => c[idx]?.v ? String(c[idx].v).trim() : '';
                    const region = getVal(3);
                    const noPO = getVal(4);
                    const kodeProject = getVal(5);
                    const projectName = getVal(6);

                    if (!kodeProject || kodeProject.toUpperCase() === 'SITE') return;
                    syncedList.push({
                        kodeProject, noPO, region,
                        projectName: projectName || kodeProject,
                        clientId: 'CLI-YOFC',
                        khsVersionId: 'KHSV-YOFC-2026',
                        subcontIds: ['SUB-01']
                    });
                });
                if (syncedList.length > 0) {
                    this.masterProject = syncedList;
                    this.saveLocalState();
                    if (showFeedback) this.showToast('Sinkronisasi Google Sheets berhasil!');
                }
            } catch (e) {
                if (showFeedback) this.showToast('Gagal sinkronisasi Sheets.');
            } finally {
                this.isSyncingSheet = false;
            }
        }
    };
}
