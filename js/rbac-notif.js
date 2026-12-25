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
            admin_config:          { SUPER_ADMIN: 'CRUD' },
            dashboard:             { SUPER_ADMIN: 'R', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R', MITRA: 'R' },
            khs:                   { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R' },
            project_list:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            project_create:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_export:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            project_import:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU' },
            project_finance:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', DC: 'R', SPV: 'R', SM: 'R' },
            permit_update:         { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRUD', SM: 'CRUD', SPV: 'CRU', DC: 'CRU', ACC: 'R', WH: 'R' },
            snd_update:            { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRUD', SM: 'CRUD', SPV: 'CRU', DC: 'CRU', ACC: 'R', WH: 'R' },
            subcont_data:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'R' },
            subcont_boq_spk:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            spk_create:            { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU' },
            spk_approve:           { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            subcont_inv_input:     { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CR', ACC: 'CRU', SM: 'CRU' },
            ba_rekon:              { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU', WH: 'R' },
            ba_rekon_create:       { SUPER_ADMIN: 'CRUD', PM: 'CRU', SM: 'CRU', SPV: 'CRU', WH: 'CRU' },
            ba_rekon_approve_l1:   { SUPER_ADMIN: 'CRUD', BOD: 'CRU', PM: 'CRU' },
            ba_rekon_approve_l2:   { SUPER_ADMIN: 'CRUD', BOD: 'CRU', ACC: 'CRU' },
            pekerjaan_tk:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU' },
            rekon_material:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SPV: 'CR', SM: 'CRU', WH: 'CRU' },
            sisa_tagihan_subcont:  { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', SM: 'CRU' },
            waspang_update:        { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', SPV: 'CRUD', SM: 'CRUD', MITRA: 'CR' },
            accounting_main:       { SUPER_ADMIN: 'CRUD', BOD: 'R', ACC: 'CRUD' },
            doc_control:           { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', DC: 'CRUD' },
            warehouse_master:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CR', SM: 'CRU', WH: 'CRUD' },
            warehouse_mutasi:      { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SPV: 'CRU', SM: 'CRU', WH: 'CRUD' },
            warehouse_bast_approve:{ SUPER_ADMIN: 'CRUD', PM: 'CRU' },
            warehouse_rekap:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'R', ACC: 'R', DC: 'R', SPV: 'R', SM: 'R', WH: 'CRUD' },
            warehouse_price:       { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'CRU' },
            rekon_client:          { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SM: 'CRU', SPV: 'R' },
            pekerjaan_tk_client:   { SUPER_ADMIN: 'CRUD', BOD: 'R', PM: 'CRU', ACC: 'R', DC: 'R', SM: 'CRU' }
        };
    },

    canPerm(permKey, action = 'R') {
        const roleKey = this.getNormalizedRoleKey();
        if (!roleKey) return false;
        const allowed = this.getRbacMatrix()[permKey]?.[roleKey] || '';
        return allowed.includes(String(action).toUpperCase());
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
        const tabPermMap = {
            'dashboard': 'dashboard',
            'prj-khs': 'khs',
            'prj-list': 'project_list',
            'prj-keuangan': 'project_finance',
            'prj-permit': 'permit_update',
            'prj-snd': 'snd_update',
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
            'wh-mutasi': 'warehouse_mutasi',
            'wh-rekap-tx': 'warehouse_rekap',
            'wh-rekap-prj': 'warehouse_rekap',
            'prj-rekon-client': ['rekon_client', 'pekerjaan_tk_client']
        };
        const req = tabPermMap[tab];
        if (!req) return false;
        if (Array.isArray(req)) return req.some(k => this.canPerm(k, 'R'));
        return this.canPerm(req, 'R');
    },

    canAccessModule(mod) {
        if (mod === 'project') {
            return ['khs', 'project_list', 'project_finance', 'permit_update', 'snd_update', 'rekon_client', 'pekerjaan_tk_client', 'subcont_data', 'subcont_boq_spk', 'subcont_inv_input', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont']
                .some(k => this.canPerm(k, 'R'));
        }
        if (mod === 'subcont_group') {
            return ['subcont_data', 'subcont_boq_spk', 'subcont_inv_input', 'ba_rekon', 'pekerjaan_tk', 'rekon_material', 'sisa_tagihan_subcont']
                .some(k => this.canPerm(k, 'R'));
        }
        if (mod === 'waspang') return this.canPerm('waspang_update', 'R');
        if (mod === 'accounting') return this.canPerm('accounting_main', 'R');
        if (mod === 'doccontrol') return this.canPerm('doc_control', 'R');
        if (mod === 'warehouse') return ['warehouse_master', 'warehouse_mutasi', 'warehouse_rekap'].some(k => this.canPerm(k, 'R'));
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

    getMobileBottomNavItems() {
        const items = [
            { tab: 'dashboard', label: 'Beranda', icon: 'layout-dashboard', show: true }
        ];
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
        }
        return items.slice(0, 4);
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
        this.scheduleIconRefresh();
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
        if (t === 'BAREKON_APPROVED') return ['PM', 'SM', 'SPV', 'WH', 'DC', 'SUPER_ADMIN'];
        if (t === 'BAREKON_REJECTED') return ['SPV', 'SM', 'PM', 'WH', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_SUBMITTED') return ['PM', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_APPROVED') return ['WH', 'SM', 'SPV', 'PM', 'SUPER_ADMIN'];
        if (t === 'WH_BAST_REJECTED') return ['WH', 'SM', 'SPV', 'SUPER_ADMIN'];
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
        const regionFiltered = list.filter(n => this.isNotificationAllowedByRegion(n));
        if (includeAllForAdmin && (roleKey === 'SUPER_ADMIN' || roleKey === 'BOD')) {
            return regionFiltered;
        }
        return regionFiltered.filter(n => {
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
            this.isLocalPushing = true;
            this.upsertRows('notifications', [this.mapNotificationToDb(n)], 'id')
                .catch(() => {})
                .finally(() => { setTimeout(() => { this.isLocalPushing = false; }, 800); });
        }
    },

    async markAllNotificationsRead() {
        const myId = this.currentUserId || this.userEmail || this.currentRole || 'ANON';
        const myList = this.getMyNotifications(false);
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
            'dashboard': 'Dashboard & Antrian Approval',
            'prj-khs': 'Master KHS & Klien',
            'prj-subcont': 'Master Subcont & Rate Card',
            'prj-list': 'Master Project',
            'prj-keuangan': 'Keuangan Project & Margin',
            'prj-permit': 'Update Status Permit Project',
            'prj-snd': 'Update Status SND (Survey & Design)',
            'prj-boq': 'BoQ & SPK Subcont',
            'prj-subcont-inv': 'Invoice Subcont',
            'prj-rekon': 'Rekon Subcont',
            'waspang-daily': 'Update Waspang Lapangan',
            'acc-notif': 'Notifikasi & Antrian Accounting',
            'acc-client-inv': 'Invoice Klien & Rekap CB',
            'acc-subcont-pay': 'Pembayaran Tagihan Subcont',
            'acc-rekap-bulanan': 'Rekap Bulanan & Cash Flow',
            'doccontrol': 'Document Control Project',
            'wh-master': 'Warehouse • Gudang & Stok',
            'wh-mutasi': 'Warehouse • Mutasi & BAST',
            'wh-rekap-tx': 'Warehouse • Rekap Transaksi',
            'wh-rekap-prj': 'Warehouse • Rekap per Proyek',
            'prj-rekon-client': 'Rekon Klien & Pekerjaan Tambah Kurang'
        };
        return map[this.currentTab] || 'ACM-ERP';
    }
};