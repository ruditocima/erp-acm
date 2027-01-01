window.ACM_RbacNotif = {
    // --- FILTER AREA / REGION BERDASARKAN USER LOGIN ---
    getUserAllowedRegions() {
        const raw = (this.userRegionName || '').trim();
        if (!raw) return [];
        const upper = raw.toUpperCase();
        const globalAliases = ['ALL', 'ALL AREA', 'SEMUA', 'SEMUA AREA', 'NASIONAL', 'PUSAT', 'SUMATERA', 'SUMATERA INTEGRATED'];
        if (globalAliases.includes(upper)) return [];
        return raw.split(/[,;|]/).map(r => r.trim().toUpperCase()).filter(Boolean);
    },

    isRegionRestricted() {
        return this.getUserAllowedRegions().length > 0;
    },

    getDefaultUserRegion() {
        const allowed = this.getUserAllowedRegions();
        return allowed.length > 0 ? allowed[0] : 'Palembang';
    },

    isRegionAllowed(regionValue) {
        const allowed = this.getUserAllowedRegions();
        if (allowed.length === 0) return true;
        const val = String(regionValue || '').trim().toUpperCase();
        if (!val) return false;
        return allowed.includes(val);
    },

    isNotificationAllowedByRegion(n) {
        if (!this.isRegionRestricted() || !n) return true;
        const metaMap = this._allProjectMetaMap || {};
        const text = ((n.title || '') + ' ' + (n.detail || '')).toUpperCase();
        const knownCodes = Object.keys(metaMap);
        if (knownCodes.length === 0) return true;

        let matchedAnyKnownProject = false;
        let matchedAllowedProject = false;
        for (const code of knownCodes) {
            if (!code) continue;
            if (text.includes(code.toUpperCase())) {
                matchedAnyKnownProject = true;
                if (this.isRegionAllowed(metaMap[code]?.region)) {
                    matchedAllowedProject = true;
                }
            }
        }
        if (matchedAnyKnownProject) return matchedAllowedProject;
        return true;
    },

    getRoleKeyFromName(roleName) {
        const r = (roleName || '').trim().toLowerCase();
        const map = {
            'super admin': 'SUPER_ADMIN',
            'bod': 'BOD',
            'project manager': 'PM',
            'project': 'PM',
            'accounting': 'ACC',
            'document control': 'DC',
            'supervisor': 'SPV',
            'waspang': 'WSP',
            'site manager': 'SM',
            'warehouse': 'WH',
            'logistik': 'WH',
            'gudang': 'WH',
            'mitra': 'MITRA',
            'snd': 'SND',
            's&d': 'SND'
        };
        return map[r] || '';
    },

    getNormalizedRoleKey() {
        return this.getRoleKeyFromName(this.currentRole);
    },

    getRbacMatrix() {
        return {
            admin_config:          { SUPER_ADMIN: 'CRUD' },
            admin_users:           { SUPER_ADMIN: 'CRUD' },
            dashboard:             { SUPER_ADMIN: 'R', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SND: 'R', SM: 'R', WH: 'R', MITRA: 'R' },
            notif_queue:           { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SND: 'R', SM: 'R', WH: 'R', MITRA: 'R' },
            khs:                   { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R' },
            project_list:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SND: 'R', SM: 'R', WH: 'R' },
            project_create:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_export:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SND: 'R', SM: 'R', WH: 'R' },
            project_import:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_finance:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', WSP: 'R', SM: 'R' },
            project_finance_summary: { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', WSP: 'R', SM: 'R' },
            project_finance_detail:  { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', WSP: 'R', SM: 'R' },
            project_finance_monthly: { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', WSP: 'R', SM: 'R' },
            project_finance_advisor: { SUPER_ADMIN: 'R', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SM: 'R' },
            permit_update:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRUD', SM: 'CRUD', SPV: 'CRU', WSP: 'CRU', SND: 'CRU', DC: 'CRU', ACC: 'R', WH: 'R' },
            snd_update:            { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRUD', SM: 'CRUD', SPV: 'CRU', WSP: 'CRU', SND: 'CRUD', DC: 'CRU', ACC: 'R', WH: 'R' },
            subcont_data:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SND: 'R', SM: 'R', WH: 'R' },
            subcont_boq_spk:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            spk_create:            { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU' },
            spk_approve:           { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            subcont_inv_input:     { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', ACC: 'CRU', SM: 'CRU' },
            ba_rekon:              { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', WSP: 'CR', SM: 'CRU', WH: 'R' },
            ba_rekon_create:       { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU', SPV: 'CRU', WSP: 'CRU', WH: 'CRU' },
            ba_rekon_approve_l1:   { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            ba_rekon_approve_l2:   { SUPER_ADMIN: 'CRUD', BOD: 'CRU', ACC: 'CRU' },
            pekerjaan_tk:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', WSP: 'CR', SM: 'CRU' },
            rekon_material:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', WSP: 'CR', SM: 'CRU', WH: 'CRU' },
            sisa_tagihan_subcont:  { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            waspang_update:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', SPV: 'CRUD', WSP: 'CRUD', SND: 'R', SM: 'CRUD', MITRA: 'CR' },
            accounting_main:       { SUPER_ADMIN: 'CRUD', BOD: 'R', ACC: 'CRUD' },
            finance_tx:            { SUPER_ADMIN: 'CRUD', BOD: 'R', ACC: 'CRUD' },
            reimburse_submit:      { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU', ACC: 'CRU' },
            reimburse_process:     { SUPER_ADMIN: 'CRUD', BOD: 'R', ACC: 'CRUD' },
            doc_control:           { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', DC: 'CRUD' },
            doc_control_doc:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', DC: 'CRUD' },
            doc_control_po:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', DC: 'CRUD' },
            warehouse_master:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CR', WSP: 'CR', SM: 'CRU', WH: 'CRUD' },
            warehouse_mutasi:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CRU', WSP: 'CRU', SM: 'CRU', WH: 'CRUD' },
            warehouse_bast_approve:{ SUPER_ADMIN: 'CRUD', PM: 'CRU' },
            warehouse_rekap:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', WSP: 'R', SM: 'R', WH: 'CRUD' },
            warehouse_price:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'CRU' },
            rekon_client:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SM: 'CRU', SPV: 'R', WSP: 'R' },
            pekerjaan_tk_client:   { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SM: 'CRU' },
            ba_rekon_client_approve: { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' }
        };
    },
    getAllMenuDefinitions() {
        return [
            { tab: 'dashboard', label: 'Dashboard', group: 'Umum' },
            { tab: 'acc-notif', label: 'Notifikasi & Antrian', group: 'Umum' },
            { tab: 'prj-list', label: 'Master Project', group: 'Project & Klien' },
            { tab: 'prj-khs', label: 'Master KHS & Klien', group: 'Project & Klien' },
            { tab: 'prj-rekon-client', label: 'BoQ & Rekon Klien', group: 'Project & Klien' },
            { tab: 'prj-keuangan-summary', label: 'Keuangan: Ringkasan & Rekapitulasi', group: 'Project & Klien' },
            { tab: 'prj-keuangan-detail', label: 'Keuangan: Detail per Project', group: 'Project & Klien' },
            { tab: 'prj-keuangan-monthly', label: 'Keuangan: Detail Bulanan', group: 'Project & Klien' },
            { tab: 'prj-analisa-keuangan', label: 'Analisa Keuangan & Solusi', group: 'Project & Klien' },
            { tab: 'reimburse-submit', label: 'Ajukan Reimburse', group: 'Project & Klien' },
            { tab: 'prj-subcont', label: 'Data Subcont', group: 'Subcont' },
            { tab: 'prj-boq', label: 'BoQ | Rekon Subcont', group: 'Subcont' },
            { tab: 'prj-subcont-inv', label: 'Invoice Subcont', group: 'Subcont' },
            { tab: 'doccontrol_doc', label: 'Update Dokumen (Status Dok)', group: 'Menu Update' },
            { tab: 'doccontrol_po', label: 'Update Dokumen (Status PO)', group: 'Menu Update' },
            { tab: 'prj-permit', label: 'Update Permit', group: 'Menu Update' },
            { tab: 'prj-snd', label: 'Update SND', group: 'Menu Update' },
            { tab: 'waspang-daily', label: 'Update Waspang', group: 'Menu Update' },
            { tab: 'acc-client-inv', label: 'Invoice Klien & Rekap CB', group: 'Accounting' },
            { tab: 'acc-subcont-pay', label: 'Bayar Subcont', group: 'Accounting' },
            { tab: 'acc-transaksi', label: 'Transaksi & Reimburse', group: 'Accounting' },
            { tab: 'acc-rekap-bulanan', label: 'Rekap Bulanan', group: 'Accounting' },
            { tab: 'wh-master', label: 'Gudang & Stok', group: 'Warehouse' },
            { tab: 'wh-mutasi', label: 'Mutasi & BAST', group: 'Warehouse' },
            { tab: 'wh-rekap-tx', label: 'Rekap Transaksi', group: 'Warehouse' },
            { tab: 'wh-rekap-prj', label: 'Rekap per Proyek', group: 'Warehouse' }
        ];
    },

    getMenuGroupsForUi() {
        const defs = this.getAllMenuDefinitions();
        const groups = [];
        const map = {};
        defs.forEach(d => {
            if (!map[d.group]) {
                map[d.group] = { group: d.group, items: [] };
                groups.push(map[d.group]);
            }
            map[d.group].items.push(d);
        });
        return groups;
    },

    getTabPermMap() {
        return {
            'dashboard': 'dashboard',
            'prj-khs': 'khs',
            'prj-list': 'project_list',
            'prj-permit': 'permit_update',
            'prj-snd': 'snd_update',
            'prj-keuangan': ['project_finance', 'project_finance_summary', 'project_finance_detail', 'project_finance_monthly'],
            'prj-keuangan-summary': 'project_finance_summary',
            'prj-keuangan-detail': 'project_finance_detail',
            'prj-keuangan-monthly': 'project_finance_monthly',
            'prj-analisa-keuangan': 'project_finance_advisor',
            'reimburse-submit': 'reimburse_submit',
            'prj-subcont': 'subcont_data',
            'prj-boq': ['subcont_boq_spk', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont'],
            'prj-subcont-inv': 'subcont_inv_input',
            'prj-rekon': ['subcont_boq_spk', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont'],
            'waspang-daily': 'waspang_update',
            'acc-notif': 'notif_queue',
            'acc-transaksi': ['finance_tx', 'reimburse_submit', 'reimburse_process'],
            'acc-client-inv': 'accounting_main',
            'acc-subcont-pay': 'accounting_main',
            'acc-rekap-bulanan': 'accounting_main',
            'doccontrol': ['doc_control', 'doc_control_doc', 'doc_control_po'],
            'doccontrol_doc': 'doc_control_doc',
            'doccontrol_po': 'doc_control_po',
            'wh-master': 'warehouse_master',
            'wh-mutasi': 'warehouse_mutasi',
            'wh-rekap-tx': 'warehouse_rekap',
            'wh-rekap-prj': 'warehouse_rekap',
            'prj-rekon-client': ['rekon_client', 'pekerjaan_tk_client'],
            'admin-users': 'admin_users'
        };
    },

    getPermKeyTabOwners() {
        return {
            dashboard: ['dashboard'],
            khs: ['prj-khs'],
            project_list: ['prj-list'],
            project_create: ['prj-list'],
            project_import: ['prj-list'],
            project_export: ['prj-list', 'prj-keuangan', 'prj-keuangan-summary', 'prj-keuangan-detail', 'prj-keuangan-monthly'],
            project_finance: ['prj-keuangan', 'prj-keuangan-summary', 'prj-keuangan-detail', 'prj-keuangan-monthly'],
            project_finance_summary: ['prj-keuangan-summary', 'prj-keuangan'],
            project_finance_detail: ['prj-keuangan-detail', 'prj-keuangan'],
            project_finance_monthly: ['prj-keuangan-monthly', 'prj-keuangan-summary', 'prj-keuangan'],
            project_finance_advisor: ['prj-analisa-keuangan'],
            permit_update: ['prj-permit'],
            snd_update: ['prj-snd'],
            rekon_client: ['prj-rekon-client'],
            pekerjaan_tk_client: ['prj-rekon-client'],
            ba_rekon_client_approve: ['prj-rekon-client'],
            subcont_data: ['prj-subcont'],
            subcont_boq_spk: ['prj-boq', 'prj-rekon'],
            spk_create: ['prj-boq', 'prj-rekon'],
            subcont_inv_input: ['prj-subcont-inv'],
            ba_rekon: ['prj-boq', 'prj-rekon'],
            ba_rekon_create: ['prj-boq', 'prj-rekon'],
            pekerjaan_tk: ['prj-boq', 'prj-rekon'],
            rekon_material: ['prj-boq', 'prj-rekon'],
            sisa_tagihan_subcont: ['prj-boq', 'prj-rekon'],
            waspang_update: ['waspang-daily'],
            notif_queue: ['acc-notif'],
            accounting_main: ['acc-client-inv', 'acc-subcont-pay', 'acc-rekap-bulanan'],
            finance_tx: ['acc-transaksi'],
            reimburse_submit: ['reimburse-submit'],
            reimburse_process: ['acc-transaksi'],
            doc_control: ['doccontrol', 'doccontrol_doc', 'doccontrol_po'],
            doc_control_doc: ['doccontrol_doc', 'doccontrol'],
            doc_control_po: ['doccontrol_po', 'doccontrol'],
            warehouse_master: ['wh-master'],
            warehouse_mutasi: ['wh-mutasi'],
            warehouse_rekap: ['wh-rekap-tx', 'wh-rekap-prj']
        };
    },

    getDefaultMenusForRole(roleName) {
        const roleKey = this.getRoleKeyFromName(roleName);
        if (!roleKey) return [];
        const matrix = this.getRbacMatrix();
        const tabMap = this.getTabPermMap();
        return this.getAllMenuDefinitions()
            .filter(m => {
                const req = tabMap[m.tab];
                if (!req) return false;
                if (Array.isArray(req)) {
                    return req.some(k => (matrix[k]?.[roleKey] || '').includes('R'));
                }
                return (matrix[req]?.[roleKey] || '').includes('R');
            })
            .map(m => m.tab);
    },

    canPerm(permKey, action = 'R') {
        const roleKey = this.getNormalizedRoleKey();
        if (!roleKey) return false;
        const act = String(action).toUpperCase();
        const basePerm = this.getRbacMatrix()[permKey]?.[roleKey] || '';

        if (permKey === 'admin_config' || permKey === 'admin_users') {
            return roleKey === 'SUPER_ADMIN' && basePerm.includes(act);
        }

        if (!Array.isArray(this.userAllowedMenus)) {
            return basePerm.includes(act);
        }

        const owners = this.getPermKeyTabOwners()[permKey];
        if (!owners) {
            return basePerm.includes(act);
        }

        const hasTabAccess = owners.some(tab => this.userAllowedMenus.includes(tab));
        if (!hasTabAccess) return false;

        if (basePerm) return basePerm.includes(act);
        return 'CRU'.includes(act);
    },

    canApproveWarehouseBast(docOrTx = null) {
        if (docOrTx && docOrTx.status && docOrTx.status !== 'Pending Approval') return false;
        return this.canPerm('warehouse_bast_approve', 'U');
    },

    canViewWarehousePrice() {
        return this.canPerm('warehouse_price', 'R');
    },

    canEditWarehousePrice() {
        return this.canPerm('warehouse_price', 'C') || this.canPerm('warehouse_price', 'U');
    },

    canAccessTab(tab) {
        if (tab === 'admin-users') {
            return this.getNormalizedRoleKey() === 'SUPER_ADMIN';
        }
        if (Array.isArray(this.userAllowedMenus)) {
            if (tab === 'doccontrol') {
                return this.userAllowedMenus.includes('doccontrol')
                    || this.userAllowedMenus.includes('doccontrol_doc')
                    || this.userAllowedMenus.includes('doccontrol_po');
            }
            if (tab === 'prj-keuangan') {
                return this.userAllowedMenus.includes('prj-keuangan')
                    || this.userAllowedMenus.includes('prj-keuangan-summary')
                    || this.userAllowedMenus.includes('prj-keuangan-detail')
                    || this.userAllowedMenus.includes('prj-keuangan-monthly');
            }
            if (tab === 'prj-keuangan-summary') {
                return this.userAllowedMenus.includes('prj-keuangan-summary')
                    || this.userAllowedMenus.includes('prj-keuangan');
            }
            if (tab === 'prj-keuangan-detail') {
                return this.userAllowedMenus.includes('prj-keuangan-detail')
                    || this.userAllowedMenus.includes('prj-keuangan');
            }
            if (tab === 'prj-keuangan-monthly') {
                return this.userAllowedMenus.includes('prj-keuangan-monthly')
                    || this.userAllowedMenus.includes('prj-keuangan-summary')
                    || this.userAllowedMenus.includes('prj-keuangan');
            }
            if (tab === 'prj-boq' || tab === 'prj-rekon') {
                return this.userAllowedMenus.includes('prj-boq')
                    || this.userAllowedMenus.includes('prj-rekon');
            }
            return this.userAllowedMenus.includes(tab);
        }
        const req = this.getTabPermMap()[tab];
        if (!req) return false;
        if (Array.isArray(req)) return req.some(k => this.canPerm(k, 'R'));
        return this.canPerm(req, 'R');
    },

    canEditDocStatus() {
        return this.canPerm('doc_control_doc', 'C') || this.canPerm('doc_control_doc', 'U');
    },

    canEditDocPoStatus() {
        return this.canPerm('doc_control_po', 'C') || this.canPerm('doc_control_po', 'U');
    },
    canAccessModule(mod) {
        if (mod === 'admin_users') return this.getNormalizedRoleKey() === 'SUPER_ADMIN';
        if (mod === 'admin') return this.canPerm('admin_config', 'R');

        const moduleTabs = {
            project: ['prj-list', 'prj-khs', 'prj-rekon-client', 'prj-keuangan', 'prj-analisa-keuangan', 'reimburse-submit'],
            subcont_group: ['prj-subcont', 'prj-boq', 'prj-rekon', 'prj-subcont-inv'],
            menu_update: ['doccontrol', 'prj-permit', 'prj-snd', 'waspang-daily'],
            waspang: ['waspang-daily'],
            accounting: ['acc-client-inv', 'acc-subcont-pay', 'acc-transaksi', 'acc-rekap-bulanan'],
            doccontrol: ['doccontrol'],
            warehouse: ['wh-master', 'wh-mutasi', 'wh-rekap-tx', 'wh-rekap-prj']
        };
        const tabs = moduleTabs[mod];
        if (!tabs) return false;
        return tabs.some(t => this.canAccessTab(t));
    },

    redirectDefaultTabByRole() {
        const roleKey = this.getNormalizedRoleKey();
        let preferred = 'dashboard';
        if (roleKey === 'PM' || roleKey === 'SM') preferred = 'prj-list';
        else if (roleKey === 'ACC') preferred = 'acc-notif';
        else if (roleKey === 'SPV' || roleKey === 'WSP' || roleKey === 'MITRA') preferred = 'waspang-daily';
        else if (roleKey === 'SND') preferred = 'prj-snd';
        else if (roleKey === 'DC') preferred = 'doccontrol';
        else if (roleKey === 'WH') preferred = 'wh-master';

        if (this.canAccessTab(preferred)) {
            this.currentTab = preferred;
            return;
        }
        const firstAllowed = this.getAllMenuDefinitions().find(m => this.canAccessTab(m.tab));
        this.currentTab = firstAllowed ? firstAllowed.tab : (roleKey === 'SUPER_ADMIN' ? 'admin-users' : 'dashboard');
    },

    getMobileBottomNavItems() {
        const items = [];
        if (this.canAccessTab('dashboard')) {
            items.push({ tab: 'dashboard', label: 'Beranda', icon: 'layout-dashboard', show: true });
        }
        if (this.canAccessTab('prj-list')) {
            items.push({ tab: 'prj-list', label: 'Project', icon: 'folder-kanban', show: true });
        }
        if (this.canAccessTab('waspang-daily')) {
            items.push({ tab: 'waspang-daily', label: 'Waspang', icon: 'clipboard-check', show: true });
        }
        if (this.canAccessTab('wh-master')) {
            items.push({ tab: 'wh-master', label: 'Gudang', icon: 'package', show: true });
        } else if (this.canAccessTab('acc-subcont-pay')) {
            items.push({ tab: 'acc-subcont-pay', label: 'Bayar', icon: 'wallet', show: true });
        } else if (this.canAccessTab('doccontrol')) {
            items.push({ tab: 'doccontrol', label: 'Dokumen', icon: 'folder-check', show: true });
        } else if (this.canAccessTab('prj-boq')) {
            items.push({ tab: 'prj-boq', label: 'BoQ/SPK', icon: 'calculator', show: true });
        } else if (this.getNormalizedRoleKey() === 'SUPER_ADMIN') {
            items.push({ tab: 'admin-users', label: 'User', icon: 'users', show: true });
        }
        return items.slice(0, 4);
    },

    switchTab(tab) {
        if (!this.canAccessTab(tab)) {
            this.showToast('Akses ditolak: Akun Anda (' + this.currentRole + ') tidak memiliki izin membuka menu ini.');
            return;
        }
        if (tab === 'prj-rekon') {
            this.boqSubTab = 'rekon';
            tab = 'prj-boq';
        }
        this.currentTab = tab;
        if (tab === 'prj-boq' && typeof this.syncBoqToRekonSelection === 'function') {
            this.syncBoqToRekonSelection();
        }
        if (tab === 'prj-analisa-keuangan' && typeof this.syncAdvisorFilterFromActive === 'function') {
            this.syncAdvisorFilterFromActive();
        }
        if (tab === 'acc-transaksi' && !this.canPerm('finance_tx', 'R')) {
            this.accTransaksiSubTab = 'reimburse';
        }
        if (tab === 'prj-keuangan') {
            const allowSum = this.canAccessTab('prj-keuangan-summary');
            const allowDet = this.canAccessTab('prj-keuangan-detail');
            const allowMon = this.canAccessTab('prj-keuangan-monthly');
            if (this.keuanganViewMode === 'summary' && !allowSum) {
                this.keuanganViewMode = allowMon ? 'monthly' : (allowDet ? 'detail' : 'summary');
            } else if (this.keuanganViewMode === 'detail' && !allowDet) {
                this.keuanganViewMode = allowSum ? 'summary' : (allowMon ? 'monthly' : 'detail');
            } else if (this.keuanganViewMode === 'monthly' && !allowMon) {
                this.keuanganViewMode = allowSum ? 'summary' : (allowDet ? 'detail' : 'monthly');
            }
        }
        this.mobileMenuOpen = false;
        if (this.isSubcontGroupActive()) {
            this.subcontMenuOpen = true;
        }
        if (tab === 'admin-users' && (!Array.isArray(this.usersList) || this.usersList.length === 0)) {
            this.loadUsersList(false);
        }
        this.scheduleIconRefresh();
    },

    // --- MANAJEMEN USER & CHECKLIST MENU (KHUSUS SUPER ADMIN) ---
    parseUserAllowedMenusField(rawVal) {
        if (Array.isArray(rawVal)) return rawVal.filter(Boolean);
        if (typeof rawVal === 'string' && rawVal.trim()) {
            try {
                const arr = JSON.parse(rawVal);
                if (Array.isArray(arr)) return arr.filter(Boolean);
            } catch (_) {}
        }
        return null;
    },
    getAvailableRolesList() {
        return [
            'Super Admin',
            'BOD',
            'Project Manager',
            'Site Manager',
            'Supervisor',
            'Waspang',
            'SND',
            'Document Control',
            'Accounting',
            'Warehouse',
            'Mitra'
        ];
    },
    buildUserRowObj(r) {
        const rawParsed = this.parseUserAllowedMenusField(r.allowed_menus);
        const hasCustom = Array.isArray(rawParsed);
        let normalized = hasCustom ? [...rawParsed] : null;
        if (hasCustom && normalized.includes('doccontrol')) {
            normalized = normalized.filter(t => t !== 'doccontrol');
            if (!normalized.includes('doccontrol_doc')) normalized.push('doccontrol_doc');
            if (!normalized.includes('doccontrol_po')) normalized.push('doccontrol_po');
        }
        if (hasCustom && normalized.includes('prj-keuangan')) {
            normalized = normalized.filter(t => t !== 'prj-keuangan');
            if (!normalized.includes('prj-keuangan-summary')) normalized.push('prj-keuangan-summary');
            if (!normalized.includes('prj-keuangan-detail')) normalized.push('prj-keuangan-detail');
            if (!normalized.includes('prj-keuangan-monthly')) normalized.push('prj-keuangan-monthly');
        }
        if (hasCustom && normalized.includes('prj-rekon')) {
            normalized = normalized.filter(t => t !== 'prj-rekon');
            if (!normalized.includes('prj-boq')) normalized.push('prj-boq');
        }
        const effective = hasCustom ? [...normalized] : this.getDefaultMenusForRole(r.role);
        return {
            id: r.id,
            nama: r.nama || '-',
            email: r.email || '-',
            jabatan: r.jabatan || '',
            role: r.role || '-',
            divisi: r.divisi || '',
            region: r.region || '-',
            subcontId: r.subcont_id || '',
            isActive: r.is_active !== false,
            hasCustomMenus: hasCustom,
            allowedMenus: effective,
            _isCustomSaved: hasCustom,
            _savedRole: r.role || '-',
            _savedMetaKey: JSON.stringify([r.jabatan || '', r.divisi || '', r.region || '-', r.subcont_id || '', r.is_active !== false]),
            _savedKey: JSON.stringify(hasCustom ? [...effective].sort() : null)
        };
    },
    onUserRoleSelectChange(u) {
        if (!u || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        if (!u.hasCustomMenus) {
            u.allowedMenus = this.getDefaultMenusForRole(u.role);
        }
    },

    async loadUsersList(showFeedback = false) {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        if (!supabaseClient || this.usersLoading) return;
        this.usersLoading = true;
        try {
            const { data, error } = await supabaseClient
                .from('user_profiles')
                .select('*')
                .order('nama', { ascending: true });
            if (error) throw error;
            this.usersList = (Array.isArray(data) ? data : []).map(r => this.buildUserRowObj(r));
            if (showFeedback) {
                this.showToast('Daftar user (' + this.usersList.length + ' akun) berhasil dimuat.');
            }
        } catch (err) {
            console.error('loadUsersList error:', err);
            if (showFeedback) {
                this.showToast('Gagal memuat daftar user: ' + (err.message || err));
            }
        } finally {
            this.usersLoading = false;
            this.scheduleIconRefresh();
        }
    },

    getUserRolesForFilter() {
        const set = new Set();
        (this.usersList || []).forEach(u => {
            if (u && u.role && u.role !== '-') set.add(u.role);
        });
        return Array.from(set).sort();
    },

    getFilteredUsersList() {
        const list = Array.isArray(this.usersList) ? this.usersList : [];
        const q = (this.userSearch || '').trim().toLowerCase();
        const rf = this.userRoleFilter || 'ALL';
        return list.filter(u => {
            if (!u) return false;
            if (rf !== 'ALL' && u.role !== rf) return false;
            if (q) {
                return (u.nama || '').toLowerCase().includes(q)
                    || (u.email || '').toLowerCase().includes(q)
                    || (u.role || '').toLowerCase().includes(q)
                    || (u.jabatan || '').toLowerCase().includes(q)
                    || (u.divisi || '').toLowerCase().includes(q)
                    || (u.region || '').toLowerCase().includes(q);
            }
            return true;
        });
    },

    isUserMenuChecked(u, tab) {
        return Array.isArray(u?.allowedMenus) && u.allowedMenus.includes(tab);
    },

    isUserMenuDirty(u) {
        if (!u) return false;
        const curKey = JSON.stringify(u.hasCustomMenus ? [...(u.allowedMenus || [])].sort() : null);
        const curMeta = JSON.stringify([u.jabatan || '', u.divisi || '', u.region || '-', u.subcontId || '', u.isActive !== false]);
        return curKey !== u._savedKey || (u.role || '-') !== (u._savedRole || '-') || curMeta !== u._savedMetaKey;
    },

    openAddUserModal() {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        this.formNewUser = {
            nama: '',
            email: '',
            password: '',
            role: 'Waspang',
            jabatan: '',
            divisi: 'Operasional',
            region: 'Sumatera Integrated'
        };
        this.modalTitle = 'Tambah Akun User Baru';
        this.activeModal = 'admin-add-user';
        this.scheduleIconRefresh();
    },

    async createNewUserByAdmin() {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN' || !supabaseClient || this.isCreatingUser) return;
        const f = this.formNewUser;
        const nama = (f.nama || '').trim();
        const email = (f.email || '').trim().toLowerCase();
        const password = f.password || '';
        if (!nama || !email || password.length < 6) {
            this.showToast('Nama, Email valid, dan Password (min 6 karakter) wajib diisi.');
            return;
        }
        this.isCreatingUser = true;
        try {
            const { data, error } = await supabaseClient.functions.invoke('admin-create-user', {
                body: {
                    nama,
                    email,
                    password,
                    role: f.role,
                    jabatan: (f.jabatan || '').trim(),
                    divisi: (f.divisi || '').trim(),
                    region: (f.region || 'Sumatera Integrated').trim()
                }
            });
            if (error || (data && data.ok === false)) {
                throw new Error(error?.message || data?.error || 'Edge Function admin-create-user belum tersedia.');
            }
            this.activeModal = '';
            await this.loadUsersList(false);
            this.showToast('Akun "' + nama + '" berhasil dibuat!');
        } catch (err) {
            this.showToast('Gagal buat user (pastikan Edge Function admin-create-user sudah di-deploy): ' + (err.message || err));
        } finally {
            this.isCreatingUser = false;
        }
    },

    getDirtyUsersCount() {
        return (this.usersList || []).filter(u => this.isUserMenuDirty(u)).length;
    },

    toggleUserMenuCheckbox(u, tab) {
        if (!u || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        if (!Array.isArray(u.allowedMenus)) u.allowedMenus = [];
        const idx = u.allowedMenus.indexOf(tab);
        if (idx !== -1) {
            u.allowedMenus.splice(idx, 1);
        } else {
            u.allowedMenus.push(tab);
        }
        u.hasCustomMenus = true;
    },

    selectAllMenusForUser(u) {
        if (!u || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        u.allowedMenus = this.getAllMenuDefinitions().map(m => m.tab);
        u.hasCustomMenus = true;
    },

    clearAllMenusForUser(u) {
        if (!u || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        u.allowedMenus = [];
        u.hasCustomMenus = true;
    },

    resetUserMenusToDefault(u) {
        if (!u || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        u.allowedMenus = this.getDefaultMenusForRole(u.role);
        u.hasCustomMenus = false;
    },

    async saveUserMenuPermissions(u, silent = false) {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat mengatur role & akses menu user.');
            return false;
        }
        if (!u || !supabaseClient) return false;
        const payloadMenus = u.hasCustomMenus ? [...(u.allowedMenus || [])] : null;
        const payloadRole = (u.role || '').trim();
        if (!payloadRole || payloadRole === '-') {
            this.showToast('Role user wajib dipilih.');
            return false;
        }

        this.usersSavingId = u.id;
        try {
            const payloadUpdate = {
                role: payloadRole,
                jabatan: (u.jabatan || '').trim(),
                divisi: (u.divisi || '').trim(),
                region: (u.region || '').trim() || 'Sumatera Integrated',
                subcont_id: (u.subcontId || '').trim(),
                is_active: u.isActive !== false,
                allowed_menus: payloadMenus,
                updated_at: new Date().toISOString()
            };
            let { error } = await supabaseClient
                .from('user_profiles')
                .update(payloadUpdate)
                .eq('id', u.id);

            if (error && String(error.message || '').includes('subcont_id')) {
                const { subcont_id, ...legacyUpd } = payloadUpdate;
                const retry = await supabaseClient.from('user_profiles').update(legacyUpd).eq('id', u.id);
                error = retry.error;
            }

            if (error) {
                const msg = String(error.message || '');
                if (msg.includes('allowed_menus') || msg.includes('schema cache')) {
                    throw new Error('Kolom allowed_menus belum dibuat di Supabase.');
                }
                if (msg.includes('check constraint') || msg.includes('23514')) {
                    throw new Error('Constraint kolom role di Supabase belum mengizinkan "' + payloadRole + '". Jalankan SQL migrasi user_profiles.');
                }
                throw error;
            }

            u._isCustomSaved = u.hasCustomMenus;
            u._savedRole = payloadRole;
            u._savedMetaKey = JSON.stringify([u.jabatan || '', u.divisi || '', u.region || '-', u.subcontId || '', u.isActive !== false]);
            if (u.id === this.currentUserId) {
                this.userSubcontId = (u.subcontId || '').trim();
            }
            u._savedKey = JSON.stringify(payloadMenus ? [...payloadMenus].sort() : null);

            if (u.id === this.currentUserId) {
                this.currentRole = payloadRole;
                this.userAllowedMenus = payloadMenus ? [...payloadMenus] : null;
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            }

            if (!silent) {
                this.showToast('Role & akses menu untuk "' + u.nama + '" berhasil disimpan ke Supabase!');
            }
            return true;
        } catch (err) {
            console.error('saveUserMenuPermissions error:', err);
            this.showToast('Gagal simpan akses user: ' + (err.message || err));
            return false;
        } finally {
            this.usersSavingId = '';
        }
    },
    async saveAllDirtyUserMenus() {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        const dirtyUsers = (this.usersList || []).filter(u => this.isUserMenuDirty(u));
        if (dirtyUsers.length === 0) {
            this.showToast('Tidak ada perubahan akses user yang perlu disimpan.');
            return;
        }
        let okCount = 0;
        for (const u of dirtyUsers) {
            const ok = await this.saveUserMenuPermissions(u, true);
            if (ok) okCount++;
            else break;
        }
        if (okCount === dirtyUsers.length) {
            this.showToast(okCount + ' perubahan akses menu user berhasil disimpan!');
        }
    },

    async sendUserPasswordResetByAdmin(u) {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN' || !supabaseClient || !u?.email) return;
        try {
            const configuredUrl = (typeof APP_PUBLIC_URL !== 'undefined' ? String(APP_PUBLIC_URL || '').trim() : '').replace(/\/+$/, '');
            const redirectTo = configuredUrl ? (configuredUrl + '/index.html') : (window.location.origin + window.location.pathname);
            const { error } = await supabaseClient.auth.resetPasswordForEmail(u.email, { redirectTo });
            if (error) throw error;
            this.showToast('Email reset password telah dikirim ke ' + u.email);
        } catch (err) {
            this.showToast('Gagal kirim reset password: ' + (err.message || err));
        }
    },

    async openAuditLogsModal() {
        if (!['SUPER_ADMIN', 'BOD'].includes(this.getNormalizedRoleKey())) {
            this.showToast('Akses ditolak: Hanya Super Admin & BOD yang dapat membuka Log Audit.');
            return;
        }
        this.modalTitle = 'Audit Trail Sistem (200 Aktivitas Terbaru)';
        this.activeModal = 'audit-logs';
        await this.loadAuditLogs();
    },

    async loadAuditLogs() {
        if (!supabaseClient) return;
        this.auditLogsLoading = true;
        try {
            const { data, error } = await supabaseClient
                .from('audit_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(200);
            if (error) throw error;
            this.auditLogs = Array.isArray(data) ? data : [];
        } catch (err) {
            this.showToast('Gagal memuat Audit Logs: ' + (err.message || err));
        } finally {
            this.auditLogsLoading = false;
            this.scheduleIconRefresh();
        }
    },

    getFilteredAuditLogs() {
        const f = this.auditLogFilter || {};
        const tbl = f.table || 'ALL';
        const act = f.action || 'ALL';
        const q = (f.search || '').trim().toLowerCase();
        return (this.auditLogs || []).filter(a => {
            if (!a) return false;
            if (tbl !== 'ALL' && a.table_name !== tbl) return false;
            if (act !== 'ALL' && a.action !== act) return false;
            if (q) {
                const hay = ((a.actor_email || '') + ' ' + (a.table_name || '') + ' ' + (a.record_id || '') + ' ' + JSON.stringify(a.new_data || a.old_data || {})).toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    },

    async cleanupOldNotifications(daysOld = 90) {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Hanya Super Admin yang dapat membersihkan notifikasi lama.');
            return;
        }
        const cutoffMs = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
        const oldIds = (this.notifications || [])
            .filter(n => {
                const ms = this.parseNotificationTimeMs(n);
                return ms > 0 && ms < cutoffMs;
            })
            .map(n => n.id)
            .filter(Boolean);

        if (oldIds.length === 0) {
            this.showToast('Tidak ada notifikasi yang lebih lama dari ' + daysOld + ' hari.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                for (let i = 0; i < oldIds.length; i += 200) {
                    const chunk = oldIds.slice(i, i + 200);
                    const { error } = await supabaseClient.from('notifications').delete().in('id', chunk);
                    if (error) throw error;
                }
            }
            const idSet = new Set(oldIds);
            this.notifications = (this.notifications || []).filter(n => !idSet.has(n.id));
            this.showToast(oldIds.length + ' notifikasi lama (> ' + daysOld + ' hari) dibersihkan.');
        } catch (err) {
            this.showToast('Gagal membersihkan notifikasi: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async openTrashModal() {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat memulihkan data terhapus.');
            return;
        }
        this.modalTitle = 'Recycle Bin • Pulihkan Data Terhapus (Soft Delete)';
        this.trashFilterTable = 'ALL';
        this.trashSearch = '';
        this.activeModal = 'admin-trash';
        await this.loadTrashRecords();
    },

    async loadTrashRecords() {
        if (!supabaseClient || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        const targetTables = [
            { table: 'master_projects', pkCol: 'id', labelFn: r => (r.kode_project || '-') + ' — ' + (r.project_name || '') },
            { table: 'project_boq_lines', pkCol: 'id', labelFn: r => (r.kode_project || '-') + ' • ' + (r.designator || '') + ' (' + (r.nama_pekerjaan || '') + ')' },
            { table: 'subcont_boq_lines', pkCol: 'id', labelFn: r => (r.kode_project || '-') + ' • ' + (r.designator || '') + ' (' + (r.subcont_id || '') + ')' },
            { table: 'waspang_logs', pkCol: 'id', labelFn: r => (r.kode_project || '-') + ' • ' + (r.designator || '') + ' (+' + (r.volume || 0) + ')' },
            { table: 'warehouse_transactions', pkCol: 'id', labelFn: r => (r.no_dokumen || '-') + ' • ' + (r.kode_barang || '') + ' (' + (r.qty || 0) + ')' },
            { table: 'client_invoices', pkCol: 'id', labelFn: r => (r.no_invoice || r.no_po || '-') + ' • ' + (r.lokasi_pekerjaan || '') },
            { table: 'subcont_invoices', pkCol: 'id', labelFn: r => (r.no_invoice || '-') + ' • ' + (r.subcont_name || '') },
            { table: 'finance_transactions', pkCol: 'id', labelFn: r => (r.tanggal || '-') + ' • ' + (r.kategori || '') + ' (' + this.formatRupiah(r.nominal) + ')' },
            { table: 'reimbursements', pkCol: 'id', labelFn: r => (r.no_reimburse || '-') + ' • ' + (r.kategori || '') + ' (' + this.formatRupiah(r.nominal_pengajuan) + ')' },
            { table: 'project_doc_logs', pkCol: 'id', labelFn: r => (r.kode_project || '-') + ' • ' + (r.status || '') }
        ];

        this.trashLoading = true;
        try {
            const results = await Promise.all(
                targetTables.map(async (cfg) => {
                    try {
                        const { data, error } = await supabaseClient
                            .from(cfg.table)
                            .select('*')
                            .not('deleted_at', 'is', null)
                            .order('deleted_at', { ascending: false })
                            .limit(40);
                        if (error) return [];
                        return (data || []).map(row => ({
                            key: cfg.table + '::' + row[cfg.pkCol],
                            table: cfg.table,
                            pkCol: cfg.pkCol,
                            pkVal: row[cfg.pkCol],
                            summary: cfg.labelFn(row),
                            deletedAt: row.deleted_at ? String(row.deleted_at).slice(0, 19).replace('T', ' ') : '-',
                            deletedBy: row.deleted_by || '-'
                        }));
                    } catch (_) {
                        return [];
                    }
                })
            );
            this.trashItems = results.flat().sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
        } catch (err) {
            this.showToast('Gagal memuat Recycle Bin: ' + (err.message || err));
        } finally {
            this.trashLoading = false;
            this.scheduleIconRefresh();
        }
    },

    getFilteredTrashItems() {
        const tbl = this.trashFilterTable || 'ALL';
        const q = (this.trashSearch || '').trim().toLowerCase();
        return (this.trashItems || []).filter(it => {
            if (tbl !== 'ALL' && it.table !== tbl) return false;
            if (q) {
                return (it.summary || '').toLowerCase().includes(q)
                    || (it.table || '').toLowerCase().includes(q)
                    || (it.deletedBy || '').toLowerCase().includes(q);
            }
            return true;
        });
    },

    async restoreTrashedRecord(item) {
        if (!supabaseClient || !item || this.getNormalizedRoleKey() !== 'SUPER_ADMIN') return;
        try {
            this.isLocalPushing = true;
            const { error } = await supabaseClient
                .from(item.table)
                .update({ deleted_at: null, deleted_by: '' })
                .eq(item.pkCol, item.pkVal);
            if (error) throw error;

            this.trashItems = (this.trashItems || []).filter(x => x.key !== item.key);
            await this.pullTablesFromSupabase([item.table], false, true);
            this.showToast('Data "' + item.summary + '" berhasil dipulihkan!');
        } catch (err) {
            this.showToast('Gagal memulihkan data: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- NOTIFIKASI: PARSING WAKTU, SORTING TERBARU, & FILTER BELUM DIBACA ---
    parseNotificationTimeMs(n) {
        if (!n) return 0;
        const raw = String(n.timestamp || '').trim();
        if (raw) {
            const idMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[,\s]+(\d{1,2})[.:](\d{1,2})(?:[.:](\d{1,2}))?)?/);
            if (idMatch) {
                const day = parseInt(idMatch[1], 10);
                const month = parseInt(idMatch[2], 10) - 1;
                const year = parseInt(idMatch[3], 10);
                const hour = parseInt(idMatch[4] || '0', 10);
                const min = parseInt(idMatch[5] || '0', 10);
                const sec = parseInt(idMatch[6] || '0', 10);
                const dt = new Date(year, month, day, hour, min, sec);
                if (!isNaN(dt.getTime())) return dt.getTime();
            }
            const parsed = Date.parse(raw);
            if (!isNaN(parsed)) return parsed;
        }
        const idEpoch = String(n.id || '').match(/^NTF-(\d{10,})/);
        if (idEpoch) return parseInt(idEpoch[1], 10) || 0;
        return 0;
    },

    sortNotificationsNewestFirst(list) {
        if (!Array.isArray(list)) return [];
        return [...list].sort((a, b) => {
            const diff = this.parseNotificationTimeMs(b) - this.parseNotificationTimeMs(a);
            if (diff !== 0) return diff;
            return String(b?.id || '').localeCompare(String(a?.id || ''));
        });
    },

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
        if (t === 'BAREKON_APPROVED') return ['PM', 'SM', 'SPV', 'WSP', 'WH', 'DC', 'SUPER_ADMIN'];
        if (t === 'BAREKON_REJECTED') return ['SPV', 'WSP', 'SM', 'PM', 'WH', 'SUPER_ADMIN'];
        if (t === 'CLIENT_BAREKON_SUBMITTED') return ['PM', 'BOD', 'SUPER_ADMIN'];
        if (t === 'CLIENT_BAREKON_APPROVED') return ['SM', 'PM', 'ACC', 'DC', 'BOD', 'SUPER_ADMIN'];
        if (t === 'CLIENT_BAREKON_REJECTED') return ['SM', 'PM', 'SUPER_ADMIN'];
        if (t === 'REIMBURSE_SUBMITTED') return ['ACC', 'BOD', 'SUPER_ADMIN'];
        if (t === 'REIMBURSE_PROCESSED') return ['PM', 'SM', 'SPV', 'WSP', 'DC', 'WH', 'BOD', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_SUBMITTED') return ['PM', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_APPROVED') return ['WH', 'SM', 'SPV', 'WSP', 'PM', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_REJECTED') return ['WH', 'SM', 'SPV', 'WSP', 'SUPER_ADMIN'];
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

        const unreadAndAllowed = list.filter(n => {
            if (!n) return false;
            if (this.isNotificationReadByMe(n)) return false;
            if (!this.isNotificationAllowedByRegion(n)) return false;
            if (includeAllForAdmin && (roleKey === 'SUPER_ADMIN' || roleKey === 'BOD')) {
                return true;
            }
            const targets = this.getNotificationTargetRoles(n);
            if (!targets.includes(roleKey)) return false;
            if (roleKey !== 'SUPER_ADMIN' && n.createdById && this.currentUserId && n.createdById === this.currentUserId) {
                return false;
            }
            return true;
        });

        return this.sortNotificationsNewestFirst(unreadAndAllowed);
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
            this.isLocalPushing = true;
            this.upsertRows('notifications', [this.mapNotificationToDb(n)], 'id')
                .catch(() => {})
                .finally(() => { setTimeout(() => { this.isLocalPushing = false; }, 800); });
        }
    },

    async markAllNotificationsRead() {
        const myId = this.currentUserId || this.userEmail || this.currentRole || 'ANON';
        const myList = this.getMyNotifications(Boolean(this.notifShowAllAdmin));
        const toUpdate = [];
        myList.forEach(n => {
            if (!Array.isArray(n.readBy)) n.readBy = [];
            if (!n.readBy.includes(myId)) {
                n.readBy.push(myId);
                toUpdate.push(n);
            }
            if (this._notifSupportsReadBy === false && !n.isRead) {
                n.isRead = true;
                if (!toUpdate.includes(n)) toUpdate.push(n);
            }
        });
        try {
            if (supabaseClient && toUpdate.length) {
                this.isLocalPushing = true;
                await this.upsertRows('notifications', toUpdate.map(n => this.mapNotificationToDb(n)), 'id');
            }
            this.showToast('Semua notifikasi Anda ditandai sudah dibaca.');
        } catch (err) {
            this.showToast('Gagal update notifikasi: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openNotifCenter() {
        if (this.canAccessTab('acc-notif')) {
            this.switchTab('acc-notif');
            return;
        }
        this.modalTitle = 'Kotak Masuk Notifikasi • Role: ' + (this.currentRole || '-');
        this.activeModal = 'notif-inbox';
        this.scheduleIconRefresh();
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
            if (this.canAccessTab('prj-boq')) {
                this.boqSubTab = 'rekon';
                this.switchTab('prj-boq');
            } else if (this.canAccessTab('doccontrol')) this.switchTab('doccontrol');
            else this.switchTab('dashboard');
         } else if (t.startsWith('CLIENT_BAREKON_')) {
            if (this.canAccessTab('prj-rekon-client')) this.switchTab('prj-rekon-client');
            else if (this.canAccessTab('prj-keuangan')) this.switchTab('prj-keuangan');
            else this.switchTab('dashboard');
        } else if (t.startsWith('REIMBURSE_')) {
            if (this.canAccessTab('acc-transaksi')) {
                this.accTransaksiSubTab = 'reimburse';
                this.switchTab('acc-transaksi');
            } else if (this.canAccessTab('reimburse-submit')) {
                this.switchTab('reimburse-submit');
            } else if (this.canAccessTab('prj-keuangan')) {
                this.switchTab('prj-keuangan');
            } else {
                this.switchTab('dashboard');
            }
        } else if (t.startsWith('WH_')) {
            if (this.canAccessTab('wh-mutasi')) this.switchTab('wh-mutasi');
            else this.switchTab('dashboard');
        } else {
            this.switchTab('dashboard');
        }
    },

    toggleSubcontMenu() {
        this.subcontMenuOpen = !this.subcontMenuOpen;
        this.scheduleIconRefresh();
    },

    isSubcontGroupActive() {
        return ['prj-subcont', 'prj-boq', 'prj-subcont-inv', 'prj-rekon'].includes(this.currentTab);
    },

    userRegion() {
        return this.userRegionName || 'Sumatera Integrated';
    },

    getTabTitle() {
        const map = {
            'dashboard': 'Dashboard',
            'prj-khs': 'Master KHS & Klien',
            'prj-subcont': 'Master Subcont & Rate Card',
            'prj-list': 'Master Project',
            'prj-keuangan': 'Keuangan Project & Margin',
            'prj-analisa-keuangan': 'Analisa Keuangan & Solusi Realtime',
            'reimburse-submit': 'Pengajuan Talangan & Reimbursement Klien',
            'prj-permit': 'Update Status Permit Project',
            'prj-snd': 'Update Status SND (Survey & Design)',
            'prj-boq': 'BoQ | Rekon Subcont',
            'prj-subcont-inv': 'Invoice Subcont',
            'prj-rekon': 'BoQ | Rekon Subcont',
            'waspang-daily': 'Update Waspang Lapangan',
            'acc-notif': 'Notifikasi & Antrian',
            'acc-transaksi': 'Transaksi Keuangan & Reimburse',
            'acc-client-inv': 'Invoice Klien & Rekap CB',
            'acc-subcont-pay': 'Pembayaran Tagihan Subcont',
            'acc-rekap-bulanan': 'Rekap Bulanan & Cash Flow',
            'doccontrol': 'Update Dokumen Project',
            'wh-master': 'Warehouse • Gudang & Stok',
            'wh-mutasi': 'Warehouse • Mutasi & BAST',
            'wh-rekap-tx': 'Warehouse • Rekap Transaksi',
            'wh-rekap-prj': 'Warehouse • Rekap per Proyek',
            'prj-rekon-client': 'BoQ & Rekon Klien',
            'admin-users': 'Manajemen User & Akses Menu'
        };
        return map[this.currentTab] || 'ACM-ERP';
    }
};
