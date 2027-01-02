(() => {
    const _frameMemo = new Map();
    const MAX_MEMO_ENTRIES = 3000;

    window.ACM_Helpers = {
        invalidateMemo() {
            _frameMemo.clear();
            this._dataRevision = (this._dataRevision || 0) + 1;
            if (typeof this.scheduleSheetsAutoSync === 'function') {
                this.scheduleSheetsAutoSync(4500);
            }
        },

        memoizeFrame(key, computeFn) {
            const rev = this._dataRevision || 0;
            const fullKey = rev + '|' + key;
            if (_frameMemo.has(fullKey)) {
                return _frameMemo.get(fullKey);
            }
            const value = computeFn();
            if (_frameMemo.size >= MAX_MEMO_ENTRIES) {
                const oldestKey = _frameMemo.keys().next().value;
                if (oldestKey !== undefined) _frameMemo.delete(oldestKey);
            }
            _frameMemo.set(fullKey, value);
            return value;
        },
        generateUuidFallback() {
            if (window.crypto && typeof window.crypto.randomUUID === 'function') {
                return window.crypto.randomUUID();
            }
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
                const r = Math.random() * 16 | 0;
                const v = c === 'x' ? r : (r & 0x3 | 0x8);
                return v.toString(16);
            });
        },

        // --- NAVIGASI ALUR PROSES ANTAR-MENU & DIVISI ---
        syncBoqToRekonSelection() {
            this.selectedRekonProject = this.selectedBoqProject || '';
            this.selectedRekonSubcont = this.selectedBoqSubcontFilter || 'ALL';
            this.selectedRekonSegmen = this.selectedBoqSegmenFilter || 'ALL';
        },

        jumpToProjectStep(kodeProject, targetTab) {
            if (!targetTab) return;
            if (kodeProject) {
                this.selectedBoqProject = kodeProject;
                this.selectedBoqSubcontFilter = 'ALL';
                this.selectedBoqSegmenFilter = 'ALL';
                this.selectedRekonProject = kodeProject;
                this.selectedRekonSubcont = 'ALL';
                this.selectedRekonSegmen = 'ALL';
                if (targetTab === 'prj-rekon') {
                    this.boqSubTab = 'rekon';
                }
                this.selectedClientRekonProject = kodeProject;
                this.clientRekonSearch = '';
                this.selectedFinanceProject = kodeProject;
                if (targetTab === 'prj-keuangan') {
                    this.keuanganViewMode = this.canAccessTab('prj-keuangan-detail') ? 'detail' : 'summary';
                }
                this.selectedDocProject = kodeProject;
                if (this.docForm) {
                    this.docForm.kodeProject = kodeProject;
                    if (typeof this.onDocFormProjectChange === 'function') this.onDocFormProjectChange();
                }
                const prj = this.getProjectByCode(kodeProject);
                if (prj && this.isPermitProject(prj)) {
                    this.selectedPermitProject = kodeProject;
                    if (this.permitForm) {
                        this.permitForm.kodeProject = kodeProject;
                        if (typeof this.onPermitFormProjectChange === 'function') this.onPermitFormProjectChange();
                    }
                }
                this.selectedSndProject = kodeProject;
                if (this.sndForm) {
                    this.sndForm.kodeProject = kodeProject;
                    if (typeof this.onSndFormProjectChange === 'function') this.onSndFormProjectChange();
                }
                if (prj && !this.isWaspangExcludedProject(prj) && this.waspangForm) {
                    this.waspangForm.kodeProject = kodeProject;
                    this.waspangForm.subcontId = '';
                    this.waspangForm.subcontBoqLineId = '';
                }
                this.subcontInvProjectFilter = kodeProject;
                if (this.whRekapPrjFilter) {
                    this.whRekapPrjFilter.kodeProject = prj && !this.isWarehouseExcludedProject(prj) ? kodeProject : '';
                }
                this.warehouseMutProjectFilter = prj && !this.isWarehouseExcludedProject(prj) ? kodeProject : 'ALL';
            }
            this.switchTab(targetTab);
        },

        getProjectWorkflowSteps(kodeProject) {
            if (!kodeProject) return [];
            const prj = this.getProjectByCode(kodeProject);
            const steps = [
                { tab: 'prj-list', num: '1', label: 'Master' },
                { tab: 'prj-boq', num: '2', label: 'BoQ & SPK' }
            ];
            if (!prj || !this.isWaspangExcludedProject(prj)) {
                steps.push({ tab: 'waspang-daily', num: '3', label: 'Waspang' });
            } else if (this.isPermitProject(prj)) {
                steps.push({ tab: 'prj-permit', num: '3', label: 'Permit' });
            } else {
                steps.push({ tab: 'prj-snd', num: '3', label: 'SND' });
            }
            if (!prj || !this.isWarehouseExcludedProject(prj)) {
                steps.push({ tab: 'wh-rekap-prj', num: '4', label: 'Material' });
            }
            steps.push(
                { tab: 'prj-rekon', num: '5', label: 'Rekon Sub' },
                { tab: 'prj-subcont-inv', num: '6', label: 'Inv Sub' },
                { tab: 'prj-rekon-client', num: '7', label: 'Rekon Klien' },
                { tab: 'prj-keuangan', num: '8', label: 'Keuangan' },
                { tab: 'doccontrol', num: '9', label: 'Dokumen' }
            );
            return steps.filter(s => typeof this.canAccessTab === 'function' ? this.canAccessTab(s.tab) : true);
        },

        getRoleQuickActions() {
            const actions = [];
            if (this.canAccessTab('prj-list') && this.canPerm('project_create', 'C')) {
                actions.push({
                    label: '+ Project Baru',
                    icon: 'folder-plus',
                    cls: 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                    run: () => { this.switchTab('prj-list'); this.openNewProjectModal(); }
                });
            }
            if (this.canAccessTab('prj-boq')) {
                actions.push({
                    label: 'BoQ & SPK Subcont',
                    icon: 'calculator',
                    cls: 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30',
                    run: () => this.switchTab('prj-boq')
                });
            }
            if (this.canAccessTab('waspang-daily')) {
                actions.push({
                    label: 'Update Waspang',
                    icon: 'clipboard-check',
                    cls: 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30',
                    run: () => this.switchTab('waspang-daily')
                });
            }
            if (this.canAccessTab('wh-mutasi') && this.canPerm('warehouse_mutasi', 'C')) {
                actions.push({
                    label: '+ Mutasi / BAST',
                    icon: 'arrow-left-right',
                    cls: 'bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border-purple-500/30',
                    run: () => { this.switchTab('wh-mutasi'); this.openWarehouseTxModal('KELUAR_SUBCONT'); }
                });
            }
            if (this.canAccessTab('acc-subcont-pay')) {
                actions.push({
                    label: 'Bayar Subcont',
                    icon: 'wallet',
                    cls: 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    run: () => this.switchTab('acc-subcont-pay')
                });
            }
            if (this.canAccessTab('acc-client-inv') && this.canPerm('accounting_main', 'C')) {
                actions.push({
                    label: '+ Invoice Klien',
                    icon: 'file-spreadsheet',
                    cls: 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    run: () => { this.switchTab('acc-client-inv'); this.openClientInvoiceModal(); }
                });
            }
            if (this.canAccessTab('acc-transaksi') && this.canPerm('finance_tx', 'C')) {
                actions.push({
                    label: '+ Catat Kas / Biaya',
                    icon: 'trending-up',
                    cls: 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                    run: () => { this.accTransaksiSubTab = 'kas'; this.switchTab('acc-transaksi'); this.openFinanceTxModal(); }
                });
            }
            if (this.canPerm('reimburse_submit', 'C')) {
                actions.push({
                    label: '+ Ajukan Reimburse',
                    icon: 'receipt',
                    cls: 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30',
                    run: () => this.openReimburseModal()
                });
            }
            if (this.canAccessTab('doccontrol')) {
                actions.push({
                    label: 'Update Dokumen',
                    icon: 'folder-check',
                    cls: 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border-sky-500/30',
                    run: () => this.switchTab('doccontrol')
                });
            }
            return actions.slice(0, 5);
        },

        getAccountingWorkflowTabs() {
            const unread = typeof this.unreadNotificationsCount === 'function' ? this.unreadNotificationsCount() : 0;
            const pendingPay = (this.subcontInvoices || []).filter(i => i.status !== 'Paid').length;
            const pendingRmb = (this.reimbursements || []).filter(r => r.status === 'Pending').length;
            const tabs = [
                { tab: 'acc-notif', label: '1. Notif & Antrian', badge: unread > 0 ? unread : '' },
                { tab: 'acc-client-inv', label: '2. Klien: Invoice & CB', badge: '' },
                { tab: 'acc-rekap-bulanan', label: '3. Klien: Rekap Bulanan', badge: '' },
                { tab: 'acc-subcont-pay', label: '4. Subcont: Bayar Tagihan', badge: pendingPay > 0 ? pendingPay : '' },
                { tab: 'acc-transaksi', label: '5. Kas & Reimburse', badge: pendingRmb > 0 ? pendingRmb : '' }
            ];
            return tabs.filter(t => typeof this.canAccessTab === 'function' ? this.canAccessTab(t.tab) : true);
        },

        getWarehouseWorkflowTabs() {
            const pendingBast = typeof this.getPendingWarehouseBastApprovals === 'function'
                ? this.getPendingWarehouseBastApprovals().length
                : 0;
            const tabs = [
                { tab: 'wh-master', label: '1. Gudang & Stok', badge: '' },
                { tab: 'wh-mutasi', label: '2. Mutasi & BAST', badge: pendingBast > 0 ? pendingBast : '' },
                { tab: 'wh-rekap-tx', label: '3. Rekap Transaksi', badge: '' },
                { tab: 'wh-rekap-prj', label: '4. Rekap per Proyek', badge: '' }
            ];
            return tabs.filter(t => typeof this.canAccessTab === 'function' ? this.canAccessTab(t.tab) : true);
        },

        // --- KEAMANAN URL & DIALOG KONFIRMASI ---
        isSafeUrl(url) {
            if (!url || typeof url !== 'string') return false;
            const trimmed = url.trim();
            return /^https?:\/\//i.test(trimmed)
                || /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)
                || /^data:application\/pdf;base64,/i.test(trimmed);
        },

        openConfirmModal(title, message, onConfirm, confirmLabel = 'Ya, Hapus') {
            this.confirmDialog = {
                show: true,
                title: title || 'Konfirmasi Tindakan',
                message: message || 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
                confirmLabel,
                onConfirm
            };
        },

        closeConfirmModal() {
            this.confirmDialog = {
                show: false,
                title: '',
                message: '',
                confirmLabel: 'Ya, Hapus',
                onConfirm: null
            };
        },

        async executeConfirmAction() {
            const fn = this.confirmDialog?.onConfirm;
            this.closeConfirmModal();
            if (typeof fn === 'function') {
                await fn();
            }
        },

        // --- HELPER FORMATTING & TERBILANG ---
        formatRupiah(val) {
            const num = Number(val) || 0;
            const sign = num < 0 ? '-' : '';
            return sign + 'Rp ' + Math.abs(num).toLocaleString('id-ID');
        },

        terbilangRupiah(angka) {
            const rawNum = Number(angka) || 0;
            const isNegative = rawNum < 0;
            const num = Math.floor(Math.abs(rawNum));

            if (num === 0) return 'nol rupiah';

            const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
            const konversi = (n) => {
                if (n < 12) return satuan[n];
                if (n < 20) return konversi(n - 10) + ' belas';
                if (n < 100) return konversi(Math.floor(n / 10)) + ' puluh ' + konversi(n % 10);
                if (n < 200) return 'seratus ' + konversi(n - 100);
                if (n < 1000) return konversi(Math.floor(n / 100)) + ' ratus ' + konversi(n % 100);
                if (n < 2000) return 'seribu ' + konversi(n - 1000);
                if (n < 1000000) return konversi(Math.floor(n / 1000)) + ' ribu ' + konversi(n % 1000);
                if (n < 1000000000) return konversi(Math.floor(n / 1000000)) + ' juta ' + konversi(n % 1000000);
                if (n < 1000000000000) return konversi(Math.floor(n / 1000000000)) + ' miliar ' + konversi(n % 1000000000);
                return konversi(Math.floor(n / 1000000000000)) + ' triliun ' + konversi(n % 1000000000000);
            };

            const hasilTerbilang = konversi(num).replace(/\s+/g, ' ').trim() + ' rupiah';
            return isNegative ? 'minus ' + hasilTerbilang : hasilTerbilang;
        },

        _getClientIndexMap() {
            return this.memoizeFrame('idxClientsById', () => {
                const map = new Map();
                (this.clients || []).forEach(c => { if (c && c.id) map.set(c.id, c); });
                return map;
            });
        },

        _getSubcontIndexMap() {
            return this.memoizeFrame('idxSubcontsById', () => {
                const map = new Map();
                (this.subconts || []).forEach(s => { if (s && s.id) map.set(s.id, s); });
                return map;
            });
        },

        _getProjectIndexMap() {
            return this.memoizeFrame('idxProjectsByCode', () => {
                const map = new Map();
                (this.masterProject || []).forEach(p => { if (p && p.kodeProject) map.set(p.kodeProject, p); });
                return map;
            });
        },

        getClientName(clientId) {
            if (!clientId) return '-';
            const c = this._getClientIndexMap().get(clientId);
            return c ? c.name : clientId;
        },

        getSubcontName(subcontId) {
            if (!subcontId) return '-';
            if (subcontId === 'Other Subcont' || subcontId === 'OTHER_SUBCONT') {
                return 'Other Subcont';
            }
            const s = this._getSubcontIndexMap().get(subcontId);
            return s ? s.name : subcontId;
        },

        sortProjectsNewestFirst(list) {
            if (!Array.isArray(list)) return [];
            return [...list].sort((a, b) => {
                const ma = this.getProjectEffectiveMasa(a);
                const mb = this.getProjectEffectiveMasa(b);
                if (ma && mb && ma !== mb) return mb.localeCompare(ma);
                if (ma && !mb) return -1;
                if (!ma && mb) return 1;
                const ca = String(a?.createdAt || a?.id || '');
                const cb = String(b?.createdAt || b?.id || '');
                return cb.localeCompare(ca);
            });
        },

        _getKhsIdSortKeyMap() {
            return this.memoizeFrame('idxKhsIdMap', () => {
                const byClientVerDes = new Map();
                const byClientDes = new Map();
                const byDes = new Map();

                const sortedKhs = [...(this.khsItems || [])].sort((a, b) => this.compareKhsIds(a?.id, b?.id));
                sortedKhs.forEach(k => {
                    if (!k || !k.designator) return;
                    const des = String(k.designator).trim().toUpperCase();
                    const cid = String(k.clientId || '').trim();
                    const vid = String(k.khsVersionId || '').trim();
                    const idStr = String(k.id || '').trim();
                    if (!idStr) return;

                    const cvdKey = cid + '::' + vid + '::' + des;
                    if (!byClientVerDes.has(cvdKey)) byClientVerDes.set(cvdKey, idStr);

                    const cdKey = cid + '::' + des;
                    if (!byClientDes.has(cdKey)) byClientDes.set(cdKey, idStr);

                    if (!byDes.has(des)) byDes.set(des, idStr);
                });

                return { byClientVerDes, byClientDes, byDes };
            });
        },

        compareKhsIds(idA, idB) {
            const sa = String(idA || '').trim();
            const sb = String(idB || '').trim();
            if (!sa && !sb) return 0;
            if (!sa) return 1;
            if (!sb) return -1;
            return sa.localeCompare(sb, undefined, { numeric: true, sensitivity: 'base' });
        },

        getKhsSortIdForLine(kodeProject, designator) {
            const des = String(designator || '').trim().toUpperCase();
            if (!des) return '';
            const { byClientVerDes, byClientDes, byDes } = this._getKhsIdSortKeyMap();
            const prj = kodeProject ? this.getProjectByCode(kodeProject) : null;
            if (prj) {
                const cid = String(prj.clientId || '').trim();
                const vid = String(prj.khsVersionId || '').trim();
                const v1 = byClientVerDes.get(cid + '::' + vid + '::' + des);
                if (v1) return v1;
                const v2 = byClientDes.get(cid + '::' + des);
                if (v2) return v2;
            }
            return byDes.get(des) || '';
        },

        sortBoqItemsByKhsId(list, kodeProjectFallback = '') {
            if (!Array.isArray(list) || list.length <= 1) return Array.isArray(list) ? list : [];
            return [...list].sort((a, b) => {
                const ka = this.getKhsSortIdForLine(a?.kodeProject || kodeProjectFallback, a?.designator);
                const kb = this.getKhsSortIdForLine(b?.kodeProject || kodeProjectFallback, b?.designator);
                const cmp = this.compareKhsIds(ka, kb);
                if (cmp !== 0) return cmp;
                const da = String(a?.designator || '').trim().toUpperCase();
                const db = String(b?.designator || '').trim().toUpperCase();
                if (da !== db) return da.localeCompare(db, undefined, { numeric: true, sensitivity: 'base' });
                const sa = String(a?.subcontId || '');
                const sb = String(b?.subcontId || '');
                if (sa !== sb) return sa.localeCompare(sb);
                return String(a?.segmen || '').localeCompare(String(b?.segmen || ''));
            });
        },

        getProjectByCode(kodeProject) {
            if (!kodeProject) return undefined;
            return this._getProjectIndexMap().get(kodeProject);
        },

        getProjectEffectiveMasa(prj) {
            if (!prj) return '';
            const start = String(prj.startDate || '').trim();
            if (start) return start.slice(0, 10);
            const masa = String(prj.masa || '').trim();
            return masa ? masa.slice(0, 10) : '';
        },

        // --- HELPER STATUS PERMIT & SND (INDEXED O(1)) ---
        _getPermitLogLatestMap() {
            return this.memoizeFrame('idxPermitLatest', () => {
                const map = new Map();
                (this.permitLogs || []).forEach(l => {
                    if (l && l.kodeProject && l.status && !map.has(l.kodeProject)) {
                        map.set(l.kodeProject, l.status);
                    }
                });
                return map;
            });
        },

        _getSndLogLatestMap() {
            return this.memoizeFrame('idxSndLatest', () => {
                const map = new Map();
                (this.sndLogs || []).forEach(l => {
                    if (l && l.kodeProject && l.status && !map.has(l.kodeProject)) {
                        map.set(l.kodeProject, l.status);
                    }
                });
                return map;
            });
        },

        getProjectStatusPermit(prj) {
            const kode = typeof prj === 'string' ? prj : (prj?.kodeProject || '');
            const direct = typeof prj === 'object' ? (prj?.statusPermit || '').trim() : '';
            if (direct && direct.toUpperCase() !== 'BELUM MULAI') return direct;
            if (kode) {
                const latest = this._getPermitLogLatestMap().get(kode);
                if (latest && latest.toUpperCase() !== 'BELUM MULAI') return latest;
            }
            return '01. TIDAK PERLU PERMIT';
        },

        getProjectStatusSnd(prj) {
            const kode = typeof prj === 'string' ? prj : (prj?.kodeProject || '');
            const direct = typeof prj === 'object' ? (prj?.statusSnd || '').trim() : '';
            const normDirect = direct.toUpperCase().replace(/\s+/g, ' ');
            if (direct && normDirect !== 'BELUM MULAI' && normDirect !== '01.BELUM MULAI' && normDirect !== '01. BELUM MULAI') {
                return direct;
            }
            if (kode) {
                const latest = this._getSndLogLatestMap().get(kode);
                if (latest) {
                    const normLatest = latest.trim().toUpperCase().replace(/\s+/g, ' ');
                    if (normLatest === 'BELUM MULAI' || normLatest === '01.BELUM MULAI' || normLatest === '01. BELUM MULAI') {
                        return '01. BELUM MULAI';
                    }
                    return latest;
                }
            }
            return '01. BELUM MULAI';
        },

        getPermitStatusBadgeClass(status) {
            const st = String(status || '').toUpperCase();
            if (st === '' || st.includes('BELUM MULAI') || st.includes('TIDAK PERLU')) {
                return 'bg-slate-800 text-slate-400 border border-slate-700';
            }
            if (
                st.includes('APPROVE')
                || st.includes('TERBIT')
                || st.includes('DOCUMENT KIRIM')
                || st.includes('CLOSED')
            ) {
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            if (st.includes('REVISI') || st.includes('KENDALA') || st.includes('RENEGO')) {
                return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
            }
            return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
        },

        getSndStatusBadgeClass(status) {
            const st = String(status || '').toUpperCase();
            if (
                st.includes('APPROVE')
                || st.includes('FINAL')
                || st.includes('AS-BUILT')
                || st.includes('CLOSED')
                || st.includes('(ABD)')
            ) {
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            if (st.includes('REVISI')) {
                return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
            }
            if (st === '' || st.includes('BELUM MULAI')) {
                return 'bg-slate-800 text-slate-400 border border-slate-700';
            }
            return 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30';
        },

        // --- HELPER SEARCHABLE DROPDOWN PROJECT ---
        isPermitProject(prj) {
            if (!prj) return false;
            return String(prj.tipe || '').trim().toUpperCase() === 'PERMIT';
        },

        isWaspangExcludedProject(prj) {
            if (!prj) return false;
            const tipe = String(prj.tipe || '').trim().toUpperCase();
            if (tipe === 'PERMIT' || tipe === 'SND' || tipe === 'S&D') return true;
            return this.getProjectStatusDoc(prj.kodeProject) !== 'IMPLEMENTASI';
        },

        isWarehouseExcludedProject(prj) {
            if (!prj) return false;
            const tipe = String(prj.tipe || '').trim().toUpperCase();
            return tipe === 'PERMIT' || tipe === 'SND' || tipe === 'S&D';
        },

        isProgressExcludedDesignator(designator) {
            const norm = String(designator || '').trim().toUpperCase();
            if (!norm) return false;
            return ['SURVEY', 'APD', 'ABD', 'DOC', 'PERMIT'].includes(norm);
        },

        filterProjectsByQuery(query) {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            const q = (query || '').trim().toLowerCase();
            if (!q) return list;
            return list.filter(p => {
                if (!p) return false;
                return (p.kodeProject || '').toLowerCase().includes(q)
                    || (p.projectName || '').toLowerCase().includes(q)
                    || (p.noPO || '').toLowerCase().includes(q)
                    || (p.region || '').toLowerCase().includes(q)
                    || (p.tipe || '').toLowerCase().includes(q);
            });
        },

        filterPermitProjectsByQuery(query) {
            return this.filterProjectsByQuery(query).filter(p => this.isPermitProject(p));
        },

        filterWaspangProjectsByQuery(query) {
            return this.filterProjectsByQuery(query).filter(p => !this.isWaspangExcludedProject(p));
        },

        filterWarehouseProjectsByQuery(query) {
            return this.filterProjectsByQuery(query).filter(p => !this.isWarehouseExcludedProject(p));
        },

        getProjectSelectLabel(kodeProject, fallbackText = 'Pilih Project...') {
            if (!kodeProject) return fallbackText;
            if (kodeProject === 'ALL') return 'Semua Project';
            const p = this.getProjectByCode(kodeProject);
            return p ? (p.kodeProject + ' - ' + p.projectName) : kodeProject;
        },

        // --- HELPER LIST PROJECT & SPK PER SUBCONT ---
        getSubcontAllocatedProjects(subcontId) {
            const sid = subcontId || this.selectedSubcontId;
            if (!sid || !Array.isArray(this.masterProject)) return [];

            return this.memoizeFrame('subAllocPrj:' + sid, () => {
                const spkByProject = new Map();
                (this.subcontBoqLines || []).forEach(s => {
                    if (s.subcontId !== sid) return;
                    let arr = spkByProject.get(s.kodeProject);
                    if (!arr) {
                        arr = [];
                        spkByProject.set(s.kodeProject, arr);
                    }
                    arr.push(s);
                });

                const invByProject = new Map();
                (this.subcontInvoices || []).forEach(inv => {
                    if (inv.subcontId !== sid) return;
                    let stat = invByProject.get(inv.kodeProject);
                    if (!stat) {
                        stat = { paid: 0, pending: 0 };
                        invByProject.set(inv.kodeProject, stat);
                    }
                    const nom = Number(inv.nominal) || 0;
                    if (inv.status === 'Paid') stat.paid += nom;
                    else stat.pending += nom;
                });

                const result = [];
                for (const p of this.masterProject) {
                    const hasSub = (Array.isArray(p.subcontIds) && p.subcontIds.includes(sid)) || spkByProject.has(p.kodeProject);
                    if (!hasSub) continue;

                    const spkLines = this.sortBoqItemsByKhsId(spkByProject.get(p.kodeProject) || [], p.kodeProject);
                    let nilaiSpkAwal = 0;
                    let nilaiSpkAkhir = 0;

                    for (const s of spkLines) {
                        const va = Number(s.volAwal) || 0;
                        const vk = Number(s.volAkhir) || 0;
                        const hs = Number(s.hargaSubcont) || 0;
                        nilaiSpkAwal += va * hs;
                        nilaiSpkAkhir += vk * hs;
                    }

                    const progressFisik = this.calcWeightedProgress(
                        spkLines
                            .filter(s => !this.isProgressExcludedDesignator(s.designator))
                            .map(s => ({
                                designator: s.designator,
                                targetVol: s.volAwal,
                                actualVol: s.volAkhir,
                                unitWeight: s.hargaSubcont
                            }))
                    );
                    const invStat = invByProject.get(p.kodeProject) || { paid: 0, pending: 0 };

                    result.push({
                        project: p,
                        spkLines,
                        itemCount: spkLines.length,
                        nilaiSpkAwal,
                        nilaiSpkAkhir,
                        progressFisik,
                        totalPaid: invStat.paid,
                        totalPending: invStat.pending
                    });
                }
                return result;
            });
        },

        // --- HELPER BIAYA MATERIAL ACM (GUDANG) PER PROJECT ---
        getProjectMaterialAcmCost(kodeProject) {
            if (!kodeProject) return 0;
            return this.memoizeFrame('prjMatAcm:' + kodeProject, () => {
                const barangMap = new Map();
                (this.masterBarang || []).forEach(b => {
                    if (b && b.kodeBarang) barangMap.set(b.kodeBarang, b);
                });

                const qtyByBarang = {};
                (this.warehouseTransactions || []).forEach(tx => {
                    if (!tx || tx.kodeProject !== kodeProject || !tx.kodeBarang) return;
                    if (tx.status && tx.status !== 'Approved') return;
                    if (tx.jenisTx !== 'KELUAR_SUBCONT' && tx.jenisTx !== 'RETURN_SUBCONT') return;
                    if (!qtyByBarang[tx.kodeBarang]) qtyByBarang[tx.kodeBarang] = 0;
                    const q = Number(tx.qty) || 0;
                    if (tx.jenisTx === 'KELUAR_SUBCONT') qtyByBarang[tx.kodeBarang] += q;
                    else if (tx.jenisTx === 'RETURN_SUBCONT') qtyByBarang[tx.kodeBarang] -= q;
                });

                let totalCost = 0;
                Object.keys(qtyByBarang).forEach(kode => {
                    const brg = barangMap.get(kode);
                    if (!brg || brg.isClientSupplied) return;
                    const nettQty = Math.max(0, qtyByBarang[kode]);
                    totalCost += nettQty * (Number(brg.hargaSatuan) || 0);
                });
                return totalCost;
            });
        },

        // --- HELPER FILTER KEUANGAN, DOC CONTROL & WASPANG ---
        getFilteredFinanceProjects() {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            if (!this.selectedFinanceProject) return [];
            if (this.selectedFinanceProject === 'ALL') return list;
            return list.filter(p => p.kodeProject === this.selectedFinanceProject);
        },

        getFinanceOverviewStats() {
            return this.memoizeFrame('finOverview:' + (this.selectedFinanceProject || ''), () => {
                const list = this.getFilteredFinanceProjects();
                const codeSet = new Set(list.map(p => p.kodeProject));
                const isAll = this.selectedFinanceProject === 'ALL';

                let klienAwal = 0;
                let klienAkhir = 0;
                (this.projectBoqLines || []).forEach(l => {
                    if (!codeSet.has(l.kodeProject)) return;
                    const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                    klienAwal += (Number(l.volAwal) || 0) * unit;
                    klienAkhir += (Number(l.volAkhir) || 0) * unit;
                });

                let subAwal = 0;
                let subAkhir = 0;
                (this.subcontBoqLines || []).forEach(s => {
                    if (!codeSet.has(s.kodeProject)) return;
                    const hs = Number(s.hargaSubcont) || 0;
                    subAwal += (Number(s.volAwal) || 0) * hs;
                    subAkhir += (Number(s.volAkhir) || 0) * hs;
                });

                let materialAcmCost = 0;
                if (typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice()) {
                    list.forEach(p => {
                        materialAcmCost += this.getProjectMaterialAcmCost(p.kodeProject);
                    });
                }

                let cashIn = 0;
                let cashOut = 0;
                if (isAll) {
                    cashIn = this.totalClientCashIn();
                    cashOut = this.totalSubcontPaidAll();
                } else {
                    const poSet = new Set(list.map(p => (p.noPO || '').trim().toLowerCase()).filter(Boolean));
                    (this.clientInvoices || []).forEach(i => {
                        if (i.statusPembayaran === 'LUNAS' && poSet.has((i.noPO || '').trim().toLowerCase())) {
                            cashIn += Number(i.nettTerima) || 0;
                        }
                    });
                    (this.subcontInvoices || []).forEach(i => {
                        if (i.status === 'Paid' && codeSet.has(i.kodeProject)) {
                            cashOut += Number(i.nominal) || 0;
                        }
                    });
                }

                return {
                    klienAwal,
                    klienAkhir,
                    subAwal,
                    subAkhir,
                    materialAcmCost,
                    marginAwal: klienAwal - subAwal,
                    marginNett: klienAwal - subAwal - materialAcmCost,
                    cashIn,
                    cashOut
                };
            });
        },

        getFilteredDocProjects() {
            const list = Array.isArray(this.masterProject) ? this.masterProject : [];
            if (!this.selectedDocProject) return [];
            if (this.selectedDocProject === 'ALL') return list;
            return list.filter(p => p.kodeProject === this.selectedDocProject);
        },

        getFilteredWaspangLogs() {
            if (!this.waspangForm || !this.waspangForm.kodeProject) return [];
            return (this.waspangLogs || []).filter(l => l.kodeProject === this.waspangForm.kodeProject);
        },

        getVisibleWaspangLogs() {
            return this.getFilteredWaspangLogs().slice(0, this.waspangDisplayLimit || 40);
        },

        loadMoreWaspangLogs() {
            this.waspangDisplayLimit = (this.waspangDisplayLimit || 40) + 40;
            this.scheduleIconRefresh();
        },

        showAllWaspangLogs() {
            this.waspangDisplayLimit = this.getFilteredWaspangLogs().length || 9999;
            this.scheduleIconRefresh();
        },

        // --- HELPER MULTI-VERSI KHS ---
        getFilteredKhsVersions() {
            return (this.khsVersions || []).filter(v => v.clientId === this.selectedKhsClient);
        },

        getFormProjectKhsVersions() {
            const cid = this.formProject?.clientId || '';
            const seenIds = new Set();
            const seenNames = new Set();
            return (this.khsVersions || []).filter(v => {
                if (!v || v.clientId !== cid) return false;
                const idKey = String(v.id || '').trim();
                const nameKey = String(v.versionName || '').trim().toLowerCase();
                if (!idKey || seenIds.has(idKey)) return false;
                if (nameKey && seenNames.has(nameKey)) return false;
                seenIds.add(idKey);
                if (nameKey) seenNames.add(nameKey);
                return true;
            });
        },

        getProjectKhsVersionsForProject(prj) {
            if (!prj) return [];
            const all = Array.isArray(this.khsVersions) ? this.khsVersions : [];
            const matched = prj.clientId
                ? all.filter(v => v.clientId === prj.clientId || v.id === prj.khsVersionId)
                : all;
            const seen = new Set();
            return matched.filter(v => {
                if (!v || !v.id || seen.has(v.id)) return false;
                seen.add(v.id);
                return true;
            });
        },

        onClientFilterChange() {
            const list = this.getFilteredKhsVersions();
            const def = list.find(v => v.isDefault) || list[0];
            this.selectedKhsVersionId = def ? def.id : '';
            this.khsDisplayLimit = 50;
        },

        getActiveKhsVersionName() {
            const v = (this.khsVersions || []).find(x => x.id === this.selectedKhsVersionId);
            return v ? v.versionName : 'Semua Versi KHS';
        },

        getKhsVersionNameById(vid) {
            const v = (this.khsVersions || []).find(x => x.id === vid);
            return v ? v.versionName : 'KHS Standar';
        },

        getFilteredKhsItems() {
            const q = (this.khsSearch || '').trim().toLowerCase();
            const key = 'khsFilt:' + (this.selectedKhsClient || '') + ':' + (this.selectedKhsVersionId || '') + ':' + q;
            return this.memoizeFrame(key, () => (this.khsItems || []).filter(i => {
                if (i.clientId !== this.selectedKhsClient) return false;
                if (this.selectedKhsVersionId && i.khsVersionId && i.khsVersionId !== this.selectedKhsVersionId) {
                    return false;
                }
                if (q) {
                    const match = (i.designator || '').toLowerCase().includes(q)
                        || (i.namaPekerjaan || '').toLowerCase().includes(q)
                        || (i.satuan || '').toLowerCase().includes(q);
                    if (!match) return false;
                }
                return true;
            }));
        },

        getVisibleKhsItems() {
            return this.getFilteredKhsItems().slice(0, this.khsDisplayLimit || 50);
        },

        loadMoreKhsItems() {
            this.khsDisplayLimit = (this.khsDisplayLimit || 50) + 50;
            this.scheduleIconRefresh();
        },

        showAllKhsItems() {
            this.khsDisplayLimit = this.getFilteredKhsItems().length || 9999;
            this.scheduleIconRefresh();
        },

        getAvailableKhsItemsForBoqProject() {
            const prj = this.getProjectByCode(this.selectedBoqProject);
            if (!prj || !prj.clientId) return this.khsItems || [];
            return (this.khsItems || []).filter(k => {
                if (k.clientId !== prj.clientId) return false;
                if (prj.khsVersionId && k.khsVersionId) return k.khsVersionId === prj.khsVersionId;
                return true;
            });
        },

        getFilteredSubcontRates() {
            const q = (this.subcontRateSearch || '').trim().toLowerCase();
            return (this.subcontRates || []).filter(r => {
                if (r.subcontId !== this.selectedSubcontId) return false;
                if (q) {
                    return (r.designator || '').toLowerCase().includes(q)
                        || (r.namaPekerjaan || '').toLowerCase().includes(q);
                }
                return true;
            });
        },

        // --- HELPER INVOICE KLIEN & STATUS NON-INVOICE (NON FAKTUR & DOC INV) ---
        isClientNonInvoiceStatus(statusOrInv) {
            const raw = (statusOrInv && typeof statusOrInv === 'object')
                ? statusOrInv.statusPembayaran
                : statusOrInv;
            const st = String(raw || '').trim().toUpperCase();
            return st === 'NON FAKTUR' || st === 'DOC INV';
        },

        getClientInvoicesSummaryStats() {
            return this.memoizeFrame('clientInvSumStats', () => {
                const list = Array.isArray(this.clientInvoices) ? this.clientInvoices : [];
                let totalInvoiceCount = 0;
                let totalInvoiceDpp = 0;
                let lunasCount = 0;
                let lunasDpp = 0;
                let lunasNett = 0;
                let outstandingCount = 0;
                let outstandingDpp = 0;
                let outstandingNett = 0;
                let nonFakturCount = 0;
                let nonFakturDpp = 0;
                let docInvCount = 0;
                let docInvDpp = 0;

                list.forEach(inv => {
                    if (!inv) return;
                    const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                    const dpp = Number(inv.nilaiDpp) || 0;
                    const nett = Number(inv.nettTerima) || 0;

                    if (st === 'NON FAKTUR') {
                        nonFakturCount++;
                        nonFakturDpp += dpp;
                        return;
                    }
                    if (st === 'DOC INV') {
                        docInvCount++;
                        docInvDpp += dpp;
                        return;
                    }

                    totalInvoiceCount++;
                    totalInvoiceDpp += dpp;
                    if (st === 'LUNAS') {
                        lunasCount++;
                        lunasDpp += dpp;
                        lunasNett += nett;
                    } else {
                        outstandingCount++;
                        outstandingDpp += dpp;
                        outstandingNett += nett;
                    }
                });

                return {
                    totalAllCount: list.length,
                    totalInvoiceCount,
                    totalInvoiceDpp,
                    lunasCount,
                    lunasDpp,
                    lunasNett,
                    outstandingCount,
                    outstandingDpp,
                    outstandingNett,
                    nonFakturCount,
                    nonFakturDpp,
                    docInvCount,
                    docInvDpp
                };
            });
        },

        getFilteredClientInvoicesList() {
            const q = (this.clientInvSearch || '').trim().toLowerCase();
            const stFilter = (this.clientInvStatusFilter || 'ALL').trim().toUpperCase();
            return this.memoizeFrame('filtClientInvs:' + stFilter + ':' + q, () => {
                const list = Array.isArray(this.clientInvoices) ? this.clientInvoices : [];
                return list.filter(inv => {
                    if (!inv) return false;
                    const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                    if (stFilter === 'INVOICE_ONLY') {
                        if (st === 'NON FAKTUR' || st === 'DOC INV') return false;
                    } else if (stFilter !== 'ALL' && st !== stFilter) {
                        return false;
                    }
                    if (q) {
                        return (inv.area || '').toLowerCase().includes(q)
                            || (inv.noPO || '').toLowerCase().includes(q)
                            || (inv.lokasiPekerjaan || '').toLowerCase().includes(q)
                            || (inv.noInvoice || '').toLowerCase().includes(q)
                            || (inv.statusPembayaran || '').toLowerCase().includes(q);
                    }
                    return true;
                });
            });
        },

        getVisibleClientInvoicesList() {
            return this.getFilteredClientInvoicesList().slice(0, this.clientInvDisplayLimit || 50);
        },

        loadMoreClientInvoices() {
            this.clientInvDisplayLimit = (this.clientInvDisplayLimit || 50) + 50;
            this.scheduleIconRefresh();
        },

        showAllClientInvoices() {
            this.clientInvDisplayLimit = this.getFilteredClientInvoicesList().length || 9999;
            this.scheduleIconRefresh();
        },

        getFilteredSubcontPayList() {
            const q = (this.subcontPaySearch || '').trim().toLowerCase();
            return this.memoizeFrame('filtSubPay:' + q, () => {
                const list = Array.isArray(this.subcontInvoices) ? this.subcontInvoices : [];
                if (!q) return list;
                return list.filter(inv =>
                    (inv.noInvoice || '').toLowerCase().includes(q)
                    || (inv.kodeProject || '').toLowerCase().includes(q)
                    || (inv.projectName || '').toLowerCase().includes(q)
                    || (inv.subcontName || '').toLowerCase().includes(q)
                    || (inv.segmen || '').toLowerCase().includes(q)
                    || (inv.status || '').toLowerCase().includes(q)
                );
            });
        },

        getVisibleSubcontPayList() {
            return this.getFilteredSubcontPayList().slice(0, this.subcontPayDisplayLimit || 50);
        },

        loadMoreSubcontPay() {
            this.subcontPayDisplayLimit = (this.subcontPayDisplayLimit || 50) + 50;
            this.scheduleIconRefresh();
        },

        showAllSubcontPay() {
            this.subcontPayDisplayLimit = this.getFilteredSubcontPayList().length || 9999;
            this.scheduleIconRefresh();
        },

        // --- PERHITUNGAN BOQ KLIEN VS MULTI-SUBCONT ---
        _getProjectBoqByProjectMap() {
            return this.memoizeFrame('idxPrjBoqByPrj', () => {
                const map = new Map();
                (this.projectBoqLines || []).forEach(l => {
                    if (!l || !l.kodeProject) return;
                    let arr = map.get(l.kodeProject);
                    if (!arr) { arr = []; map.set(l.kodeProject, arr); }
                    arr.push(l);
                });
                map.forEach((arr, kode) => map.set(kode, this.sortBoqItemsByKhsId(arr, kode)));
                return map;
            });
        },

        _getSubcontBoqByProjectMap() {
            return this.memoizeFrame('idxSubBoqByPrj', () => {
                const map = new Map();
                (this.subcontBoqLines || []).forEach(s => {
                    if (!s || !s.kodeProject) return;
                    let arr = map.get(s.kodeProject);
                    if (!arr) { arr = []; map.set(s.kodeProject, arr); }
                    arr.push(s);
                });
                map.forEach((arr, kode) => map.set(kode, this.sortBoqItemsByKhsId(arr, kode)));
                return map;
            });
        },

        getProjectBoqLines(kodeProject) {
            if (!kodeProject) return [];
            return this._getProjectBoqByProjectMap().get(kodeProject) || [];
        },

        calcBoqLineClientTotal(line, mode) {
            const vol = mode === 'awal' ? (Number(line.volAwal) || 0) : (Number(line.volAkhir) || 0);
            const mat = line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0);
            const jasa = Number(line.hargaJasa) || 0;
            return vol * (mat + jasa);
        },

        getProjectBoqTotal(kodeProject, mode) {
            return this.memoizeFrame('prjBoqTot:' + kodeProject + ':' + mode, () =>
                this.getProjectBoqLines(kodeProject).reduce((sum, l) => sum + this.calcBoqLineClientTotal(l, mode), 0)
            );
        },

        getSubcontBoqLines(kodeProject, subcontId, segmen = null) {
            if (!kodeProject) return [];
            const base = this._getSubcontBoqByProjectMap().get(kodeProject) || [];
            if (!subcontId && (segmen === null || segmen === 'ALL')) return base;
            const segClean = segmen !== null && segmen !== 'ALL' ? String(segmen).trim() : null;
            return base.filter(s => {
                if (subcontId && s.subcontId !== subcontId) return false;
                if (segClean !== null && (s.segmen || '').trim() !== segClean) return false;
                return true;
            });
        },

        getProjectSegments(kodeProject, subcontId = 'ALL') {
            if (!kodeProject) return [];
            return this.memoizeFrame('prjSegs:' + kodeProject + ':' + (subcontId || 'ALL'), () => {
                const segSet = new Set();
                const filterSub = Boolean(subcontId && subcontId !== 'ALL');

                (this.subcontBoqLines || []).forEach(s => {
                    if (s.kodeProject !== kodeProject) return;
                    if (filterSub && s.subcontId !== subcontId) return;
                    if ((s.segmen || '').trim()) segSet.add(s.segmen.trim());
                });
                (this.spkDocuments || []).forEach(d => {
                    if (d.kodeProject !== kodeProject) return;
                    if (filterSub && d.subcontId !== subcontId) return;
                    if ((d.segmen || '').trim()) segSet.add(d.segmen.trim());
                });
                (this.baRekonDocuments || []).forEach(d => {
                    if (d.kodeProject !== kodeProject) return;
                    if (filterSub && d.subcontId !== subcontId) return;
                    if ((d.segmen || '').trim()) segSet.add(d.segmen.trim());
                });
                return Array.from(segSet).sort();
            });
        },

        getProjectSpkGroups(kodeProject) {
            if (!kodeProject) return [];
            return this.memoizeFrame('prjSpkGrps:' + kodeProject, () => {
                const prj = this.getProjectByCode(kodeProject);
                if (!prj) return [];
                const groups = [];
                const seen = new Set();

                (this.subcontBoqLines || []).forEach(s => {
                    if (s.kodeProject !== kodeProject || !s.subcontId) return;
                    const seg = (s.segmen || '').trim();
                    const key = s.subcontId + '::' + seg;
                    if (!seen.has(key)) {
                        seen.add(key);
                        groups.push({ key, subcontId: s.subcontId, segmen: seg });
                    }
                });

                (this.spkDocuments || []).forEach(d => {
                    if (d.kodeProject !== kodeProject || !d.subcontId) return;
                    const seg = (d.segmen || '').trim();
                    const key = d.subcontId + '::' + seg;
                    if (!seen.has(key)) {
                        seen.add(key);
                        groups.push({ key, subcontId: d.subcontId, segmen: seg });
                    }
                });

                (prj.subcontIds || []).forEach(sid => {
                    if (!groups.some(g => g.subcontId === sid)) {
                        groups.push({ key: sid + '::', subcontId: sid, segmen: '' });
                    }
                });

                return groups;
            });
        },

        getFilteredSubcontBoqLines() {
            if (!this.selectedBoqProject) return [];
            const lines = (this.subcontBoqLines || []).filter(s => {
                if (s.kodeProject !== this.selectedBoqProject) return false;
                if (this.selectedBoqSubcontFilter !== 'ALL' && s.subcontId !== this.selectedBoqSubcontFilter) return false;
                if (this.selectedBoqSegmenFilter && this.selectedBoqSegmenFilter !== 'ALL' && (s.segmen || '').trim() !== this.selectedBoqSegmenFilter) return false;
                return true;
            });
            return this.sortBoqItemsByKhsId(lines, this.selectedBoqProject);
        },

        getSubcontProjectBoqTotal(kodeProject, subcontId, mode, segmen = null) {
            return this.getSubcontBoqLines(kodeProject, subcontId, segmen).reduce((sum, s) => {
                const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                return sum + (vol * (Number(s.hargaSubcont) || 0));
            }, 0);
        },

        getAllSubcontsProjectBoqTotal(kodeProject, mode) {
            if (!kodeProject) return 0;
            return this.memoizeFrame('allSubBoqTot:' + kodeProject + ':' + mode, () =>
                (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === kodeProject)
                    .reduce((sum, s) => {
                        const vol = mode === 'awal' ? (Number(s.volAwal) || 0) : (Number(s.volAkhir) || 0);
                        return sum + (vol * (Number(s.hargaSubcont) || 0));
                    }, 0)
            );
        },

        getAllocatedSubcontVolumeForDesignator(kodeProject, designator) {
            return (this.subcontBoqLines || [])
                .filter(s => s.kodeProject === kodeProject && s.designator === designator)
                .reduce((sum, s) => sum + (Number(s.volAwal) || 0), 0);
        },

        _getFieldRealisasiIndex() {
            return this.memoizeFrame('idxFieldReal', () => {
                const subMap = new Map();
                (this.subcontBoqLines || []).forEach(s => {
                    if (!s || !s.kodeProject || !s.designator) return;
                    const key = s.kodeProject + '::' + String(s.designator).trim().toUpperCase();
                    subMap.set(key, (subMap.get(key) || 0) + (Number(s.volAkhir) || 0));
                });

                const intMap = new Map();
                (this.waspangLogs || []).forEach(w => {
                    if (!w || w.subcontId || !w.kodeProject || !w.designator) return;
                    const key = w.kodeProject + '::' + String(w.designator).trim().toUpperCase();
                    intMap.set(key, (intMap.get(key) || 0) + (Number(w.volume) || 0));
                });

                return { subMap, intMap };
            });
        },

        getProjectFieldRealisasiForDesignator(kodeProject, designator) {
            if (!kodeProject || !designator) return 0;
            const norm = String(designator).trim().toUpperCase();
            const key = kodeProject + '::' + norm;
            const idx = this._getFieldRealisasiIndex();
            const subVol = idx.subMap.get(key) || 0;
            const internalVol = idx.intMap.get(key) || 0;
            return subVol + internalVol;
        },

        getInternalBoqTarget(kodeProject, boqLine) {
            if (!boqLine) return 0;
            const allocatedSub = this.getAllocatedSubcontVolumeForDesignator(kodeProject, boqLine.designator);
            return Math.max(0, (Number(boqLine.volAwal) || 0) - allocatedSub);
        },

        getWaspangKegiatanOptions(designator) {
            const norm = String(designator || '').trim().toUpperCase();
            if (!norm) return [];
            if (norm.startsWith('ADSS') && !norm.includes('ACC')) {
                return [
                    { key: 'PENARIKAN', label: 'Penarikan Kabel (70%)', shortLabel: 'Penarikan 70%', bobot: 70, weight: 0.70 },
                    { key: 'ACCESSORIES', label: 'Pasang Accessories (30%)', shortLabel: 'Accessories 30%', bobot: 30, weight: 0.30 }
                ];
            }
            if (norm.startsWith('PU-S')) {
                return [
                    { key: 'GALI', label: 'Gali Lubang (30%)', shortLabel: 'Gali 30%', bobot: 30, weight: 0.30 },
                    { key: 'TANAM', label: 'Tanam Tiang (25%)', shortLabel: 'Tanam 25%', bobot: 25, weight: 0.25 },
                    { key: 'COR', label: 'Cor Tiang (45%)', shortLabel: 'Cor 45%', bobot: 45, weight: 0.45 }
                ];
            }
            return [];
        },

        getWaspangSplitStatsForItem(kodeProject, pelaksanaKey, designator, targetVol, currentLineVolAkhir = 0, segmen = '') {
            const options = this.getWaspangKegiatanOptions(designator);
            const target = Math.max(0, Number(targetVol) || 0);
            if (!options.length) return null;

            const normDes = String(designator || '').trim().toUpperCase();
            const isInternal = !pelaksanaKey || pelaksanaKey === 'INTERNAL';
            const cleanSeg = String(segmen || '').trim();

            const logs = (this.waspangLogs || []).filter(w => {
                if (!w || w.kodeProject !== kodeProject) return false;
                if (String(w.designator || '').trim().toUpperCase() !== normDes) return false;
                if (isInternal) return !w.subcontId;
                if (w.subcontId !== pelaksanaKey) return false;
                if (cleanSeg && (w.segmen || '').trim() && (w.segmen || '').trim() !== cleanSeg) return false;
                return true;
            });

            const validKeys = new Set(options.map(o => o.key));
            const byKey = {};
            options.forEach(o => { byKey[o.key] = 0; });
            let legacyLogVol = 0;
            let hasTagged = false;

            logs.forEach(w => {
                const v = Math.max(0, Number(w.volume) || 0);
                const k = String(w.kegiatan || '').trim().toUpperCase();
                if (k && validKeys.has(k)) {
                    byKey[k] += v;
                    hasTagged = true;
                } else {
                    legacyLogVol += v;
                }
            });

            // Proteksi data lama sebelum fitur split aktif
            const baseLegacy = !hasTagged
                ? (isInternal ? legacyLogVol : Math.max(legacyLogVol, Number(currentLineVolAkhir) || 0))
                : legacyLogVol;

            let effectiveVol = 0;
            const breakdown = options.map(opt => {
                const done = Math.min(target, Math.round((baseLegacy + (byKey[opt.key] || 0)) * 10000) / 10000);
                const sisa = Math.max(0, Math.round((target - done) * 10000) / 10000);
                effectiveVol += done * opt.weight;
                return { ...opt, done, sisa };
            });

            effectiveVol = Math.min(target, Math.round(effectiveVol * 10000) / 10000);
            const pct = target > 0 ? Math.min(100, Math.round((effectiveVol / target) * 100)) : 0;

            return { target, effectiveVol, pct, breakdown };
        },

        getInternalBoqRealisasi(kodeProject, boqLine) {
            if (!kodeProject || !boqLine) return 0;
            const norm = String(boqLine.designator || '').trim().toUpperCase();
            const splitOpts = this.getWaspangKegiatanOptions(norm);
            if (splitOpts.length > 0) {
                const targetInt = this.getInternalBoqTarget(kodeProject, boqLine);
                const st = this.getWaspangSplitStatsForItem(kodeProject, 'INTERNAL', norm, targetInt, 0, '');
                return st ? st.effectiveVol : 0;
            }
            return (this.waspangLogs || [])
                .filter(w => w.kodeProject === kodeProject && !w.subcontId && String(w.designator || '').trim().toUpperCase() === norm)
                .reduce((sum, w) => sum + (Number(w.volume) || 0), 0);
        },

        // --- RUMUS PROGRES FISIK BERBOBOT NILAI KONTRAK (ABAIKAN SURVEY, APD, ABD, DOC, PERMIT) ---
        calcWeightedProgress(entries) {
            if (!Array.isArray(entries) || entries.length === 0) return 0;

            let totalTargetVal = 0;
            let totalActualVal = 0;
            let totalTargetVol = 0;
            let totalActualVol = 0;

            for (const e of entries) {
                if (e.designator && this.isProgressExcludedDesignator(e.designator)) continue;
                const tv = Math.max(0, Number(e.targetVol) || 0);
                if (tv <= 0) continue;
                const av = Math.min(tv, Math.max(0, Number(e.actualVol) || 0));
                const w = Math.max(0, Number(e.unitWeight) || 0);

                totalTargetVol += tv;
                totalActualVol += av;
                totalTargetVal += tv * w;
                totalActualVal += av * w;
            }

            if (totalTargetVol <= 0) return 0;

            const useWeighted = totalTargetVal > 0;
            const num = useWeighted ? totalActualVal : totalActualVol;
            const den = useWeighted ? totalTargetVal : totalTargetVol;
            if (den <= 0) return 0;
            if (num >= den - 0.0001) return 100;

            const pct = Math.round((num / den) * 100);
            return Math.min(99, Math.max(0, pct));
        },

        getProjectPhysicalProgressDetail(kodeProject) {
            if (!kodeProject) {
                return { percent: 0, totalNilaiAwal: 0, totalNilaiRealisasi: 0, completedItems: 0, totalItems: 0, source: 'EMPTY' };
            }

            const prj = this.getProjectByCode(kodeProject);
            const finishDateStr = String(prj?.finishDate || '').trim();
            const isFinished = Boolean(finishDateStr);

            return this.memoizeFrame('prjProgDet:' + kodeProject + ':' + finishDateStr, () => {
                const lines = this.getProjectBoqLines(kodeProject);
                const byDesig = new Map();

                for (const l of lines) {
                    if (this.isProgressExcludedDesignator(l.designator)) continue;
                    const va = Math.max(0, Number(l.volAwal) || 0);
                    if (va <= 0) continue;
                    const desig = String(l.designator || '').trim().toUpperCase();
                    const unitPrice = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);

                    const cur = byDesig.get(desig) || { volAwal: 0, nilaiAwal: 0 };
                    cur.volAwal += va;
                    cur.nilaiAwal += va * unitPrice;
                    byDesig.set(desig, cur);
                }

                if (byDesig.size > 0) {
                    const entries = [];
                    let totalNilaiAwal = 0;
                    let totalNilaiRealisasi = 0;
                    let completedItems = 0;

                    byDesig.forEach((info, desig) => {
                        const fieldVol = this.getProjectFieldRealisasiForDesignator(kodeProject, desig);
                        const effVol = Math.min(info.volAwal, Math.max(0, fieldVol));
                        const avgUnitPrice = info.volAwal > 0 ? (info.nilaiAwal / info.volAwal) : 0;

                        totalNilaiAwal += info.nilaiAwal;
                        totalNilaiRealisasi += effVol * avgUnitPrice;
                        if (effVol >= info.volAwal - 0.0001) completedItems += 1;

                        entries.push({
                            designator: desig,
                            targetVol: info.volAwal,
                            actualVol: effVol,
                            unitWeight: avgUnitPrice
                        });
                    });

                    return {
                        percent: isFinished ? 100 : this.calcWeightedProgress(entries),
                        totalNilaiAwal,
                        totalNilaiRealisasi: isFinished ? totalNilaiAwal : totalNilaiRealisasi,
                        completedItems: isFinished ? byDesig.size : completedItems,
                        totalItems: byDesig.size,
                        source: isFinished ? 'FINISH_DATE' : 'BOQ_KLIEN'
                    };
                }

                const subLines = (this.subcontBoqLines || []).filter(s =>
                    s.kodeProject === kodeProject
                    && (Number(s.volAwal) || 0) > 0
                    && !this.isProgressExcludedDesignator(s.designator)
                );
                if (subLines.length > 0) {
                    let totalNilaiAwal = 0;
                    let totalNilaiRealisasi = 0;
                    let completedItems = 0;
                    const entries = subLines.map(s => {
                        const va = Math.max(0, Number(s.volAwal) || 0);
                        const vk = Math.min(va, Math.max(0, Number(s.volAkhir) || 0));
                        const hs = Math.max(0, Number(s.hargaSubcont) || 0);
                        totalNilaiAwal += va * hs;
                        totalNilaiRealisasi += vk * hs;
                        if (vk >= va - 0.0001) completedItems += 1;
                        return { designator: s.designator, targetVol: va, actualVol: vk, unitWeight: hs };
                    });

                    return {
                        percent: isFinished ? 100 : this.calcWeightedProgress(entries),
                        totalNilaiAwal,
                        totalNilaiRealisasi: isFinished ? totalNilaiAwal : totalNilaiRealisasi,
                        completedItems: isFinished ? subLines.length : completedItems,
                        totalItems: subLines.length,
                        source: isFinished ? 'FINISH_DATE' : 'SPK_SUBCONT'
                    };
                }

                if (isFinished) {
                    return { percent: 100, totalNilaiAwal: 0, totalNilaiRealisasi: 0, completedItems: 0, totalItems: 0, source: 'FINISH_DATE' };
                }
                return { percent: 0, totalNilaiAwal: 0, totalNilaiRealisasi: 0, completedItems: 0, totalItems: 0, source: 'EMPTY' };
            });
        },

        getProjectPhysicalProgress(kodeProject) {
            return this.getProjectPhysicalProgressDetail(kodeProject).percent;
        },

        getSubcontPhysicalProgress(kodeProject, subcontId, segmen = null) {
            const key = 'subProg:' + (kodeProject || '') + ':' + (subcontId || '') + ':' + (segmen || '');
            return this.memoizeFrame(key, () => {
                const lines = this.getSubcontBoqLines(kodeProject, subcontId, segmen)
                    .filter(l => !this.isProgressExcludedDesignator(l.designator));
                if (!lines.length) return 0;
                return this.calcWeightedProgress(
                    lines.map(l => ({
                        designator: l.designator,
                        targetVol: l.volAwal,
                        actualVol: l.volAkhir,
                        unitWeight: l.hargaSubcont
                    }))
                );
            });
        },

        getProjectClientPaid(noPO) {
            const target = (noPO || '').trim().toLowerCase();
            if (!target) return 0;
            return (this.clientInvoices || [])
                .filter(i => (i.noPO || '').trim().toLowerCase() === target && i.statusPembayaran === 'LUNAS')
                .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
        },

        getProjectClientBilledDpp(noPO) {
            const target = (noPO || '').trim().toLowerCase();
            if (!target) return 0;
            return (this.clientInvoices || [])
                .filter(i => !this.isClientNonInvoiceStatus(i) && (i.noPO || '').trim().toLowerCase() === target)
                .reduce((s, i) => s + (Number(i.nilaiDpp) || 0), 0);
        },

        getProjectSubcontPaid(kodeProject) {
            return (this.subcontInvoices || [])
                .filter(i => i.kodeProject === kodeProject && i.status === 'Paid')
                .reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        },

        getProjectSubcontPaidCount(kodeProject) {
            return (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.status === 'Paid').length;
        },

        _getClientInvLunasLatestMap() {
            return this.memoizeFrame('idxClientInvLunasLatest', () => {
                const map = new Map();
                (this.clientInvoices || []).forEach(i => {
                    if (!i || i.statusPembayaran !== 'LUNAS') return;
                    const po = (i.noPO || '').trim().toLowerCase();
                    if (!po) return;
                    const cur = map.get(po);
                    if (!cur) {
                        map.set(po, i);
                        return;
                    }
                    const da = (cur.tglCb || cur.tglInvoice || '').trim();
                    const db = (i.tglCb || i.tglInvoice || '').trim();
                    if (db > da || (db === da && String(i.id || '') > String(cur.id || ''))) {
                        map.set(po, i);
                    }
                });
                return map;
            });
        },

        getProjectStatusInv(prj) {
            const target = (prj?.noPO || '').trim().toLowerCase();
            if (!target) return 'Belum Ada Invoice';
            const last = this._getClientInvLunasLatestMap().get(target);
            if (!last) return 'Belum Cair';
            return last.termInv + (last.tglCb ? ' • ' + last.tglCb : '');
        },

        _getProjectDocMetaIndex() {
            return this.memoizeFrame('idxDocMeta', () => {
                const statusMap = new Map();
                (this.projectDocStatus || []).forEach(x => {
                    if (x && x.kodeProject) statusMap.set(x.kodeProject, x);
                });
                const latestStatusLog = new Map();
                const latestPoLog = new Map();
                (this.docLogs || []).forEach(l => {
                    if (!l || !l.kodeProject) return;
                    if (l.status && !latestStatusLog.has(l.kodeProject)) latestStatusLog.set(l.kodeProject, l.status);
                    if (l.statusPo && !latestPoLog.has(l.kodeProject)) latestPoLog.set(l.kodeProject, l.statusPo);
                });
                return { statusMap, latestStatusLog, latestPoLog };
            });
        },

        getProjectDocMeta(kodeProject) {
            if (!kodeProject) return {};
            return this._getProjectDocMetaIndex().statusMap.get(kodeProject) || {};
        },

        normalizeDocStatus(rawStatus) {
            const st = String(rawStatus || '').trim().toUpperCase();
            if (!st || st === 'BELUM MULAI' || st === 'BELUM LENGKAP') return 'BELUM MULAI';
            if (st === 'CLOSED DC' || st === 'CLOSED PO' || st === 'CLOSED DOCUMENT') return 'CLOSED DOCUMENT';
            if (st === 'FAC | BAST FINAL' || st === 'FAC |BAST FINAL') return 'FAC |BAST FINAL';
            if (st === 'PAC | BAST I' || st === 'PAC |BAST I') return 'PAC |BAST I';
            if (st === 'RECON ACM-YOFC' || st === 'RECON ACM YOFC') return 'RECON ACM YOFC';
            if (st === 'RFS CERTIFICATE' || st === 'RFSC') return 'RFSC';
            if (st === 'TANDA TANGAN DOC YOFC-EMR' || st === 'TTD KLIEN') return 'TTD KLIEN';
            if (st === 'ONGOING DOCUMENT' || st === 'ONGOING' || st === 'ONGOING DOC PROJECT') return 'ONGOING DOC PROJECT';
            if (st === 'UPLOAD') return 'MENUNGGU FORM OPNAME';
            return st;
        },

        isPlanProjectStatus(statusDoc) {
            const st = this.normalizeDocStatus(statusDoc);
            return ['PERMIT', 'SURVEY', 'DESIGN', 'DRM', 'DELIVERY'].includes(st);
        },

        getPermitDcStage(rawPermitStatus) {
            const norm = String(rawPermitStatus || '').trim().toUpperCase().replace(/\s+/g, ' ');
            if (!norm || norm === 'BELUM MULAI' || norm === '01. TIDAK PERLU PERMIT' || norm === '01.TIDAK PERLU PERMIT' || norm === 'TIDAK PERLU PERMIT') {
                return 'PLAN PERMIT / SND';
            }
            if (norm.startsWith('11.') || norm.includes('BA CLOSED')) {
                return 'CLOSED DOCUMEN SND/PERMIT';
            }
            return 'ONGOING DOC PERMIT / SND';
        },

        getSndDcStage(rawSndStatus) {
            const norm = String(rawSndStatus || '').trim().toUpperCase().replace(/\s+/g, ' ');
            if (!norm || norm === 'BELUM MULAI' || norm === '01.BELUM MULAI' || norm === '01. BELUM MULAI') {
                return 'PLAN PERMIT / SND';
            }
            if (norm.startsWith('12.') || norm === 'CLOSED') {
                return 'CLOSED DOCUMEN SND/PERMIT';
            }
            return 'ONGOING DOC PERMIT / SND';
        },

        isProjectExcludedFromTotalByPlan(prj, statusDoc) {
            const tipe = String(prj?.tipe || '').trim().toUpperCase();
            if (tipe === 'SND' || tipe === 'S&D') {
                return this.getSndDcStage(this.getProjectStatusSnd(prj)) === 'PLAN PERMIT / SND';
            }
            if (tipe === 'PERMIT') {
                return this.getPermitDcStage(this.getProjectStatusPermit(prj)) === 'PLAN PERMIT / SND';
            }
            return this.isPlanProjectStatus(statusDoc);
        },

        getProjectStatusDoc(kodeProject) {
            const idx = this._getProjectDocMetaIndex();
            const d = idx.statusMap.get(kodeProject) || {};
            const raw = d.status || idx.latestStatusLog.get(kodeProject) || '';
            return this.normalizeDocStatus(raw);
        },

        getProjectPoAkhir(kodeProject) {
            if (!kodeProject) return 0;
            return this.memoizeFrame('prjPoAkhir:' + kodeProject, () => {
                const approvedBa = typeof this.getApprovedClientBaRekonDoc === 'function'
                    ? this.getApprovedClientBaRekonDoc(kodeProject)
                    : null;
                if (approvedBa && approvedBa.summary && approvedBa.summary.totalNilaiAkhirKlien !== undefined) {
                    return Number(approvedBa.summary.totalNilaiAkhirKlien) || 0;
                }
                const lines = this.getProjectBoqLines(kodeProject);
                if (!lines.length) return 0;
                const hasRekon = lines.some(l => (Number(l.volAkhir) || 0) > 0);
                return hasRekon
                    ? this.getProjectBoqTotal(kodeProject, 'akhir')
                    : this.getProjectBoqTotal(kodeProject, 'awal');
            });
        },

        getProjectClientInvoicedDpp(prjOrCode) {
            const prj = typeof prjOrCode === 'string' ? this.getProjectByCode(prjOrCode) : prjOrCode;
            if (!prj) return 0;
            const prjPo = (prj.noPO || '').trim().toLowerCase();
            const prjName = (prj.projectName || '').trim().toLowerCase();
            if (!prjPo && !prjName) return 0;

            return (this.clientInvoices || []).reduce((sum, inv) => {
                if (!inv) return sum;
                const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                if (st !== 'LUNAS' && st !== 'OUTSTANDING') return sum;
                const invPo = (inv.noPO || '').trim().toLowerCase();
                const invLok = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                const matched = (prjPo && invPo)
                    ? (invPo === prjPo)
                    : (Boolean(prjName && invLok) && invLok === prjName);
                return matched ? (sum + (Number(inv.nilaiDpp) || 0)) : sum;
            }, 0);
        },

        findProjectCodesForClientInvoice(inv) {
            if (!inv) return [];
            const invPo = (inv.noPO || '').trim().toLowerCase();
            const invLok = (inv.lokasiPekerjaan || '').trim().toLowerCase();
            const codes = [];
            (this.masterProject || []).forEach(p => {
                if (!p || !p.kodeProject) return;
                const prjPo = (p.noPO || '').trim().toLowerCase();
                const prjName = (p.projectName || '').trim().toLowerCase();
                const matched = (prjPo && invPo)
                    ? (invPo === prjPo)
                    : (Boolean(prjName && invLok) && invLok === prjName);
                if (matched) codes.push(p.kodeProject);
            });
            return codes;
        },

        _getAutoClosedPoSet() {
            return this.memoizeFrame('idxAutoClosedPoSet', () => {
                const closedSet = new Set();
                const projects = Array.isArray(this.masterProject) ? this.masterProject : [];
                if (!projects.length) return closedSet;

                const boqByProject = new Map();
                (this.projectBoqLines || []).forEach(l => {
                    if (!l || !l.kodeProject) return;
                    let entry = boqByProject.get(l.kodeProject);
                    if (!entry) {
                        entry = { awal: 0, akhir: 0, hasRekon: false };
                        boqByProject.set(l.kodeProject, entry);
                    }
                    const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                    const va = Number(l.volAwal) || 0;
                    const vk = Number(l.volAkhir) || 0;
                    entry.awal += va * unit;
                    entry.akhir += vk * unit;
                    if (vk > 0) entry.hasRekon = true;
                });

                const approvedBaByProject = new Map();
                (this.clientBaRekonDocuments || []).forEach(d => {
                    if (d && d.kodeProject && d.status === 'Approved') {
                        approvedBaByProject.set(d.kodeProject, d);
                    }
                });

                const invDppByPo = new Map();
                const invDppByNoPoName = new Map();
                const invDppByAllName = new Map();
                (this.clientInvoices || []).forEach(inv => {
                    if (!inv) return;
                    const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                    if (st !== 'LUNAS' && st !== 'OUTSTANDING') return;
                    const dpp = Number(inv.nilaiDpp) || 0;
                    const poKey = (inv.noPO || '').trim().toLowerCase();
                    const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                    if (poKey) {
                        invDppByPo.set(poKey, (invDppByPo.get(poKey) || 0) + dpp);
                    } else if (lokKey) {
                        invDppByNoPoName.set(lokKey, (invDppByNoPoName.get(lokKey) || 0) + dpp);
                    }
                    if (lokKey) {
                        invDppByAllName.set(lokKey, (invDppByAllName.get(lokKey) || 0) + dpp);
                    }
                });

                projects.forEach(p => {
                    if (!p || !p.kodeProject) return;
                    const approvedBa = approvedBaByProject.get(p.kodeProject);
                    const b = boqByProject.get(p.kodeProject);
                    let poAkhir = 0;
                    if (approvedBa && approvedBa.summary && approvedBa.summary.totalNilaiAkhirKlien !== undefined) {
                        poAkhir = Number(approvedBa.summary.totalNilaiAkhirKlien) || 0;
                    } else if (b) {
                        poAkhir = (b.hasRekon || b.akhir > 0) ? b.akhir : b.awal;
                    }
                    if (poAkhir <= 0) return;

                    const prjPo = (p.noPO || '').trim().toLowerCase();
                    const prjName = (p.projectName || '').trim().toLowerCase();
                    let invoicedDpp = 0;
                    if (prjPo) {
                        invoicedDpp = invDppByPo.get(prjPo) || 0;
                        if (prjName) invoicedDpp += (invDppByNoPoName.get(prjName) || 0);
                    } else if (prjName) {
                        invoicedDpp = invDppByAllName.get(prjName) || 0;
                    }

                    if (Math.abs(invoicedDpp - poAkhir) <= 1) {
                        closedSet.add(p.kodeProject);
                    }
                });

                return closedSet;
            });
        },

        isProjectPoAutoClosed(kodeProject) {
            if (!kodeProject) return false;
            return this._getAutoClosedPoSet().has(kodeProject);
        },

        async autoClosePoStatusIfMatched(targetProjectCodes = null) {
            const projects = Array.isArray(this.masterProject) ? this.masterProject : [];
            if (!projects.length) return [];

            const filterSet = Array.isArray(targetProjectCodes) && targetProjectCodes.length > 0
                ? new Set(targetProjectCodes.filter(Boolean))
                : null;

            const autoClosedSet = this._getAutoClosedPoSet();
            const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            const today = new Date().toISOString().split('T')[0];

            const statusRowsToSave = [];
            const logRowsToSave = [];
            const closedProjectCodes = [];

            if (!Array.isArray(this.projectDocStatus)) this.projectDocStatus = [];
            if (!Array.isArray(this.docLogs)) this.docLogs = [];

            projects.forEach(prj => {
                if (!prj || !prj.kodeProject) return;
                if (filterSet && !filterSet.has(prj.kodeProject)) return;
                if (!autoClosedSet.has(prj.kodeProject)) return;

                const existing = this.projectDocStatus.find(x => x.kodeProject === prj.kodeProject);
                const curStoredPo = String(existing?.statusPo || '').trim().toUpperCase();
                if (curStoredPo === 'CLOSED PO') return;

                const curDocStatus = existing?.status || this.getProjectStatusDoc(prj.kodeProject) || 'BELUM LENGKAP';
                const actor = (this.currentUser || 'Sistem') + ' (Auto)';
                const statusRow = existing || {
                    kodeProject: prj.kodeProject,
                    status: curDocStatus,
                    statusPo: 'Closed PO',
                    updatedBy: actor,
                    updatedAt: nowStr
                };
                statusRow.status = curDocStatus;
                statusRow.statusPo = 'Closed PO';
                statusRow.updatedBy = actor;
                statusRow.updatedAt = nowStr;

                if (!existing) {
                    this.projectDocStatus.push(statusRow);
                }
                statusRowsToSave.push(statusRow);

                const poAkhir = this.getProjectPoAkhir(prj.kodeProject);
                const newLog = {
                    id: 'DOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                    tanggal: today,
                    kodeProject: prj.kodeProject,
                    projectName: prj.projectName || prj.kodeProject,
                    status: curDocStatus,
                    statusPo: 'Closed PO',
                    keterangan: '[AUTO] Nilai Invoice Klien (Lunas/Outstanding) sama dengan PO Akhir (' + this.formatRupiah(poAkhir) + ')',
                    attachmentUrl: '',
                    attachmentName: '',
                    updatedBy: actor,
                    updatedAt: nowStr
                };
                this.docLogs.unshift(newLog);
                logRowsToSave.push(newLog);
                closedProjectCodes.push(prj.kodeProject);
            });

            if (closedProjectCodes.length > 0) {
                this.invalidateMemo();
                if (supabaseClient) {
                    try {
                        await this.upsertRows('project_doc_status', statusRowsToSave.map(r => this.mapDocStatusToDb(r)), 'kode_project');
                        await this.upsertRows('project_doc_logs', logRowsToSave.map(l => this.mapDocLogToDb(l)), 'id').catch(() => {});
                    } catch (err) {
                        console.warn('autoClosePoStatusIfMatched Supabase sync warning:', err);
                    }
                }
            }

            return closedProjectCodes;
        },

        getProjectStatusPo(kodeProject) {
            if (this.isProjectPoAutoClosed(kodeProject)) return 'Closed PO';
            const idx = this._getProjectDocMetaIndex();
            const d = idx.statusMap.get(kodeProject) || {};
            if (d.statusPo) return d.statusPo;
            const logPo = idx.latestPoLog.get(kodeProject);
            if (logPo) return logPo;
            const rawDoc = d.status || idx.latestStatusLog.get(kodeProject) || '';
            if (String(rawDoc).trim().toUpperCase() === 'CLOSED PO') return 'Closed PO';
            return '';
        },

        getPoStatusBadgeClass(statusPo) {
            const st = String(statusPo || '').trim().toUpperCase();
            if (st === 'CLOSED PO') {
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            if (st === 'SUDAH PO') {
                return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
            }
            if (st === 'BELUM PO') {
                return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
            }
            return 'bg-slate-800/70 text-slate-400 border border-slate-700/60';
        },

        getDocStatusBadgeClass(status) {
            const st = this.normalizeDocStatus(status);
            if (st === 'CLOSED DOCUMENT' || st === 'FAC |BAST FINAL' || st === 'PAC |BAST I') {
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            if (st === 'VERIF PUSAT' || st === 'RECON ACM YOFC' || st === 'RFSC' || st === 'TTD KLIEN' || st === 'MENUNGGU FORM OPNAME') {
                return 'bg-sky-500/15 text-sky-300 border border-sky-500/30';
            }
            if (['PERMIT', 'SURVEY', 'DESIGN', 'DRM', 'DELIVERY'].includes(st)) {
                return 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30';
            }
            if (st === '' || st === 'BELUM MULAI' || st === 'BELUM LENGKAP') {
                return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
            }
            return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
        },
        async setProjectDocStatus(prj, status) {
            if (!this.canPerm('doc_control', 'U')) {
                this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah status dokumen.');
                return;
            }
            if (!prj || !status) return;
            const existing = (this.projectDocStatus || []).find(x => x.kodeProject === prj.kodeProject);
            const ts = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            let rowObj;
            const prevStatus = existing ? existing.status : '';
            if (existing) {
                existing.status = status;
                existing.updatedBy = this.currentUser;
                existing.updatedAt = ts;
                rowObj = existing;
            } else {
                rowObj = { kodeProject: prj.kodeProject, status, updatedBy: this.currentUser, updatedAt: ts };
                this.projectDocStatus.push(rowObj);
            }
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('project_doc_status', [this.mapDocStatusToDb(rowObj)], 'kode_project');
                }
                this.invalidateMemo();
                this.showToast('Status dokumen ' + prj.kodeProject + ' diperbarui ke: ' + status);
            } catch (err) {
                if (existing) existing.status = prevStatus;
                this.showToast('Gagal simpan status dokumen ke Supabase: ' + (err.message || err));
            } finally {
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        },

        docStatusStats() {
            return this.memoizeFrame('docStats:' + (this.selectedDocProject || ''), () => {
                const stats = {
                    'BELUM LENGKAP': 0,
                    'ONGOING': 0,
                    'LENGKAP (Siap Dibayar)': 0,
                    'TERKIRIM KE KLIEN': 0
                };
                this.getFilteredDocProjects().forEach(p => {
                    const st = this.getProjectStatusDoc(p.kodeProject);
                    if (['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING DOC PROJECT', 'MENUNGGU FORM OPNAME', 'TTD KLIEN', 'RFSC'].includes(st)) {
                        stats['ONGOING'] += 1;
                    } else if (['RECON ACM YOFC', 'VERIF PUSAT', 'PAC |BAST I'].includes(st)) {
                        stats['LENGKAP (Siap Dibayar)'] += 1;
                    } else if (['FAC |BAST FINAL', 'CLOSED DOCUMENT'].includes(st)) {
                        stats['TERKIRIM KE KLIEN'] += 1;
                    } else {
                        stats['BELUM LENGKAP'] += 1;
                    }
                });
                return stats;
            });
        },

        getProjectFinanceStatusText(prj) {
            const target = (prj?.noPO || '').trim().toLowerCase();
            if (!target) return 'Belum Ada Invoice Klien';
            const invs = (this.clientInvoices || []).filter(
                i => !this.isClientNonInvoiceStatus(i) && (i.noPO || '').trim().toLowerCase() === target
            );
            if (!invs.length) return 'Belum Ada Invoice Klien';
            const lunasCount = invs.filter(i => i.statusPembayaran === 'LUNAS').length;
            return lunasCount + '/' + invs.length + ' Term Cair Klien';
        },

        totalProjectContractValue() {
            return this.memoizeFrame('totPrjContract', () => {
                const validCodes = new Set((this.masterProject || []).map(p => p.kodeProject));
                return (this.projectBoqLines || []).reduce((s, l) => {
                    if (!validCodes.has(l.kodeProject)) return s;
                    return s + this.calcBoqLineClientTotal(l, 'awal');
                }, 0);
            });
        },

        totalClientCashIn() {
            return this.memoizeFrame('totClientCashIn', () =>
                (this.clientInvoices || []).filter(i => i.statusPembayaran === 'LUNAS').reduce((s, i) => s + (Number(i.nettTerima) || 0), 0)
            );
        },

        totalSubcontPending() {
            return this.memoizeFrame('totSubPending', () =>
                (this.subcontInvoices || []).filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0)
            );
        },

        totalSubcontPaidAll() {
            return this.memoizeFrame('totSubPaid', () =>
                (this.subcontInvoices || []).filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0)
            );
        },

        resetDashKpiFilter() {
            this.dashKpiFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        },

        getDashboardKpiStats() {
            const f = this.dashKpiFilter || {};
            const regF = (f.region || 'ALL').trim();
            const monF = f.month || 'ALL';
            const yrF = f.year || 'ALL';

            return this.memoizeFrame('dashKpiStats:' + regF + ':' + monF + ':' + yrF, () => {
                const allProjects = Array.isArray(this.masterProject) ? this.masterProject : [];
                const allInvs = Array.isArray(this.clientInvoices) ? this.clientInvoices : [];

                const filteredProjectsAll = allProjects.filter(p => {
                    if (!p) return false;
                    if (regF !== 'ALL' && (p.region || '').trim().toLowerCase() !== regF.toLowerCase()) return false;
                    const masaStr = this.getProjectEffectiveMasa(p);
                    if (yrF !== 'ALL' && masaStr.slice(0, 4) !== yrF) return false;
                    if (monF !== 'ALL' && masaStr.slice(5, 7) !== monF) return false;
                    return true;
                });

                const projects = filteredProjectsAll.filter(
                    p => !this.isProjectExcludedFromTotalByPlan(p, this.getProjectStatusDoc(p.kodeProject))
                );
                const validCodes = new Set(projects.map(p => p.kodeProject).filter(Boolean));
                const filteredPoSet = new Set(filteredProjectsAll.map(p => (p.noPO || '').trim().toLowerCase()).filter(Boolean));
                const filteredNameSet = new Set(filteredProjectsAll.map(p => (p.projectName || '').trim().toLowerCase()).filter(Boolean));

                const invs = allInvs.filter(inv => {
                    if (!inv) return false;
                    const poKey = (inv.noPO || '').trim().toLowerCase();
                    const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                    const matchesPrj = (poKey && filteredPoSet.has(poKey)) || (!poKey && lokKey && filteredNameSet.has(lokKey));
                    if (monF !== 'ALL' || yrF !== 'ALL') {
                        return matchesPrj;
                    }
                    if (regF !== 'ALL') {
                        const areaMatch = (inv.area || '').trim().toLowerCase() === regF.toLowerCase();
                        return areaMatch || matchesPrj;
                    }
                    return true;
                });

                const totalSite = projects.length;
                let sudahPoCount = 0;
                let rekonDoneCount = 0;

                const boqByProject = new Map();
                (this.projectBoqLines || []).forEach(l => {
                    if (!l || !validCodes.has(l.kodeProject)) return;
                    let entry = boqByProject.get(l.kodeProject);
                    if (!entry) {
                        entry = { awal: 0, akhir: 0, hasRekon: false };
                        boqByProject.set(l.kodeProject, entry);
                    }
                    const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                    const va = Number(l.volAwal) || 0;
                    const vk = Number(l.volAkhir) || 0;
                    entry.awal += va * unit;
                    entry.akhir += vk * unit;
                    if (vk > 0) entry.hasRekon = true;
                });

                let totalPoAwal = 0;
                let totalPoAkhir = 0;

                projects.forEach(p => {
                    const stPo = typeof this.getProjectStatusPo === 'function'
                        ? String(this.getProjectStatusPo(p.kodeProject) || '').toUpperCase()
                        : '';
                    if (stPo === 'SUDAH PO' || stPo === 'CLOSED PO') sudahPoCount++;

                    const approvedBa = typeof this.getApprovedClientBaRekonDoc === 'function'
                        ? this.getApprovedClientBaRekonDoc(p.kodeProject)
                        : null;
                    const b = boqByProject.get(p.kodeProject);

                    if (b) {
                        totalPoAwal += b.awal;
                        if (approvedBa && approvedBa.summary && approvedBa.summary.totalNilaiAkhirKlien !== undefined) {
                            totalPoAkhir += Number(approvedBa.summary.totalNilaiAkhirKlien) || 0;
                            rekonDoneCount++;
                        } else if (b.hasRekon || b.akhir > 0) {
                            totalPoAkhir += b.akhir;
                            rekonDoneCount++;
                        } else {
                            totalPoAkhir += b.awal;
                        }
                    } else if (approvedBa && approvedBa.summary && approvedBa.summary.totalNilaiAkhirKlien !== undefined) {
                        totalPoAkhir += Number(approvedBa.summary.totalNilaiAkhirKlien) || 0;
                        rekonDoneCount++;
                    }
                });

                let sudahCair = 0;
                let sudahCairDpp = 0;
                let sudahFaktur = 0;
                let sudahFakturCount = 0;
                let belumFaktur = 0;
                let belumFakturCount = 0;
                let persiapanInv = 0;
                let persiapanInvCount = 0;
                let outstandingNett = 0;

                invs.forEach(inv => {
                    if (!inv) return;
                    const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                    const dpp = Number(inv.nilaiDpp) || 0;
                    const nett = Number(inv.nettTerima) || 0;

                    if (st === 'LUNAS') {
                        sudahCair += nett;
                        sudahCairDpp += dpp;
                    } else if (st === 'OUTSTANDING') {
                        sudahFaktur += dpp;
                        sudahFakturCount++;
                        outstandingNett += nett;
                    } else if (st === 'NON FAKTUR') {
                        belumFaktur += dpp;
                        belumFakturCount++;
                    } else if (st === 'DOC INV') {
                        persiapanInv += dpp;
                        persiapanInvCount++;
                    }
                });

                const sisaPiutang = Math.max(0, totalPoAkhir - sudahCairDpp);
                const persenCair = totalPoAkhir > 0
                    ? Math.min(100, Math.max(0, Math.round((sudahCairDpp / totalPoAkhir) * 1000) / 10))
                    : 0;

                return {
                    totalSite,
                    sudahPoCount,
                    rekonDoneCount,
                    totalPoAwal,
                    totalPoAkhir,
                    sudahCair,
                    sudahCairDpp,
                    sudahFaktur,
                    sudahFakturCount,
                    belumFaktur,
                    belumFakturCount,
                    persiapanInv,
                    persiapanInvCount,
                    sisaPiutang,
                    outstandingNett,
                    persenCair
                };
            });
        },

        // --- II. STATUS DOCUMENT CONTROL (DC): MINGGU LALU (PER JUMAT) VS MINGGU INI ---
        getLastFridayCutoffDateStr(refDate = new Date()) {
            const d = new Date(refDate.getTime());
            const day = d.getDay(); // 0=Min..5=Jum..6=Sab
            // Cutoff ke hari Sabtu minggu sebelumnya (tepat 7 hari lalu saat meeting hari Sabtu)
            const diff = ((day - 6 + 7) % 7) || 7;
            d.setDate(d.getDate() - diff);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${dd}`;
        },

        formatDateShortId(isoDate) {
            if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
            const [y, m, d] = isoDate.split('-');
            return `${parseInt(d, 10)} ${months[parseInt(m, 10) - 1] || m} ${y}`;
        },

        getDcReportFilterRegions() {
            const set = new Set();
            (this.masterProject || []).forEach(p => {
                const r = (p?.region || '').trim();
                if (r) set.add(r);
            });
            return Array.from(set).sort();
        },

        getDcReportFilterYears() {
            const set = new Set([String(new Date().getFullYear())]);
            (this.masterProject || []).forEach(p => {
                const effMasa = this.getProjectEffectiveMasa(p);
                if (effMasa && /^\d{4}/.test(effMasa)) set.add(effMasa.slice(0, 4));
            });
            return Array.from(set).sort((a, b) => b.localeCompare(a));
        },

        resetDcReportFilter() {
            this.dcReportFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        },

        getDashboardDcReport() {
            const f = this.dcReportFilter || {};
            const regF = (f.region || 'ALL').trim();
            const monF = f.month || 'ALL';
            const yrF = f.year || 'ALL';

            return this.memoizeFrame('dashDcReport:' + regF + ':' + monF + ':' + yrF, () => {
                const lastFriday = this.getLastFridayCutoffDateStr();
                const allProjects = Array.isArray(this.masterProject) ? this.masterProject : [];
                const allInvs = Array.isArray(this.clientInvoices) ? this.clientInvoices : [];

                const filteredProjects = allProjects.filter(p => {
                    if (!p) return false;
                    if (regF !== 'ALL' && (p.region || '').trim().toLowerCase() !== regF.toLowerCase()) return false;
                    const masaStr = this.getProjectEffectiveMasa(p);
                    if (yrF !== 'ALL' && masaStr.slice(0, 4) !== yrF) return false;
                    if (monF !== 'ALL' && masaStr.slice(5, 7) !== monF) return false;
                    return true;
                });

                const projectByPo = new Map();
                const projectByName = new Map();
                allProjects.forEach(p => {
                    if (!p) return;
                    const pk = (p.noPO || '').trim().toLowerCase();
                    const nk = (p.projectName || '').trim().toLowerCase();
                    if (pk && !projectByPo.has(pk)) projectByPo.set(pk, p);
                    if (nk && !projectByName.has(nk)) projectByName.set(nk, p);
                });

                const filteredCodeSet = new Set(filteredProjects.map(p => p.kodeProject).filter(Boolean));
                const filteredInvs = allInvs.filter(inv => {
                    if (!inv) return false;
                    const poKey = (inv.noPO || '').trim().toLowerCase();
                    const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                    const matchedPrj = (lokKey && projectByName.get(lokKey)) || (poKey && projectByPo.get(poKey)) || null;

                    if (monF !== 'ALL' || yrF !== 'ALL') {
                        if (matchedPrj) {
                            if (!filteredCodeSet.has(matchedPrj.kodeProject)) return false;
                        } else {
                            const parts = typeof this.parseClientInvDateParts === 'function'
                                ? this.parseClientInvDateParts(inv)
                                : { year: '', month: '' };
                            if (yrF !== 'ALL' && parts.year !== yrF) return false;
                            if (monF !== 'ALL' && parts.month !== monF) return false;
                        }
                    }
                    if (regF !== 'ALL') {
                        const invReg = (matchedPrj?.region || inv.area || '').trim().toLowerCase();
                        if (invReg !== regF.toLowerCase()) return false;
                    }
                    return true;
                });

                const boqByProject = new Map();
                (this.projectBoqLines || []).forEach(l => {
                    if (!l) return;
                    let entry = boqByProject.get(l.kodeProject);
                    if (!entry) {
                        entry = { awal: 0, akhir: 0, hasRekon: false };
                        boqByProject.set(l.kodeProject, entry);
                    }
                    const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                    entry.awal += (Number(l.volAwal) || 0) * unit;
                    const vk = Number(l.volAkhir) || 0;
                    entry.akhir += vk * unit;
                    if (vk > 0) entry.hasRekon = true;
                });

                const buildLogsIndex = (arrList) => {
                    const map = new Map();
                    (arrList || []).forEach(l => {
                        if (!l || !l.kodeProject) return;
                        let arr = map.get(l.kodeProject);
                        if (!arr) {
                            arr = [];
                            map.set(l.kodeProject, arr);
                        }
                        arr.push(l);
                    });
                    map.forEach(arr => {
                        arr.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
                    });
                    return map;
                };

                const logsByProject = buildLogsIndex(this.docLogs);
                const permitLogsByProject = buildLogsIndex(this.permitLogs);
                const sndLogsByProject = buildLogsIndex(this.sndLogs);

                const cwStatuses = [
                    'CLOSED DOCUMENT',
                    'FAC |BAST FINAL',
                    'PAC |BAST I',
                    'VERIF PUSAT',
                    'RECON ACM YOFC',
                    'RFSC',
                    'TTD KLIEN',
                    'MENUNGGU FORM OPNAME',
                    'ONGOING DOC PROJECT',
                    'ATP',
                    'PRA ATP',
                    'IMPLEMENTASI',
                    'BELUM MULAI'
                ];
                const permitSndStatuses = [
                    'CLOSED DOCUMEN SND/PERMIT',
                    'ONGOING DOC PERMIT / SND',
                    'PLAN PERMIT / SND'
                ];
                const planStatuses = ['DELIVERY', 'DRM', 'DESIGN', 'SURVEY', 'PERMIT'];

                const computeAtCutoff = (cutoffStr) => {
                    const makeBucket = (col4Label = 'BOQ Final', col5Label = 'Piutang') => ({ count: 0, boqFinal: 0, piutang: 0, col4Label, col5Label, projects: [] });
                    const invByProjectCode = new Map();
                    const cashBankBucket = makeBucket('DPP Lunas', 'Nett CB');
                    const sudahFakturBucket = makeBucket('DPP Faktur', 'Nett Tagihan');
                    const nonFakturBucket = makeBucket('Nilai BOQ/DPP', 'Piutang');
                    const docInvBucket = makeBucket('Nilai BOQ/DPP', 'Piutang');

                    filteredInvs.forEach(inv => {
                        const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                        const dpp = Number(inv.nilaiDpp) || 0;
                        const poKey = (inv.noPO || '').trim().toLowerCase();
                        const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                        const matchedPrj = (lokKey && projectByName.get(lokKey)) || (poKey && projectByPo.get(poKey)) || null;
                        const tglCb = (inv.tglCb || inv.tglInvoice || '').slice(0, 10);
                        const tglInv = (inv.tglInvoice || inv.tglCb || '').slice(0, 10);

                        if (st === 'NON FAKTUR') {
                            if (!cutoffStr || !tglInv || tglInv <= cutoffStr) {
                                nonFakturBucket.count++;
                                nonFakturBucket.boqFinal += dpp;
                                nonFakturBucket.projects.push({
                                    kodeProject: matchedPrj?.kodeProject || '-',
                                    projectName: inv.lokasiPekerjaan || matchedPrj?.projectName || '-',
                                    region: inv.area || matchedPrj?.region || '-',
                                    noPO: inv.noPO || matchedPrj?.noPO || '-',
                                    boqFinal: dpp,
                                    dppLunas: 0,
                                    piutang: dpp,
                                    statusDoc: matchedPrj ? this.getProjectStatusDoc(matchedPrj.kodeProject) : '-',
                                    statusPo: matchedPrj ? (this.getProjectStatusPo(matchedPrj.kodeProject) || '-') : '-'
                                });
                            }
                            return;
                        }

                        if (st === 'DOC INV') {
                            if (!cutoffStr || !tglInv || tglInv <= cutoffStr) {
                                docInvBucket.count++;
                                docInvBucket.boqFinal += dpp;
                                docInvBucket.projects.push({
                                    kodeProject: matchedPrj?.kodeProject || '-',
                                    projectName: inv.lokasiPekerjaan || matchedPrj?.projectName || '-',
                                    region: inv.area || matchedPrj?.region || '-',
                                    noPO: inv.noPO || matchedPrj?.noPO || '-',
                                    boqFinal: dpp,
                                    dppLunas: 0,
                                    piutang: dpp,
                                    statusDoc: matchedPrj ? this.getProjectStatusDoc(matchedPrj.kodeProject) : '-',
                                    statusPo: matchedPrj ? (this.getProjectStatusPo(matchedPrj.kodeProject) || '-') : '-'
                                });
                            }
                            return;
                        }

                        const isLunasAt = st === 'LUNAS' && (!cutoffStr || !tglCb || tglCb <= cutoffStr);
                        const isOutstandingAt = st === 'OUTSTANDING' && (!cutoffStr || !tglInv || tglInv <= cutoffStr);

                        if (isLunasAt) {
                            const termLabel = (inv.termInv || '').trim() || '-';
                            const noInvLabel = (inv.noInvoice || '').trim();
                            const nettCb = Number(inv.nettTerima) || dpp;
                            const detailParts = [
                                'Term: ' + termLabel,
                                noInvLabel ? ('Inv: ' + noInvLabel) : '',
                                tglCb ? ('CB: ' + tglCb) : ''
                            ].filter(Boolean).join(' • ');

                            cashBankBucket.count++;
                            cashBankBucket.boqFinal += dpp;
                            cashBankBucket.projects.push({
                                kodeProject: matchedPrj?.kodeProject || '-',
                                projectName: (inv.lokasiPekerjaan || matchedPrj?.projectName || '-') + (detailParts ? (' [' + detailParts + ']') : ''),
                                region: inv.area || matchedPrj?.region || '-',
                                noPO: inv.noPO || matchedPrj?.noPO || '-',
                                boqFinal: dpp,
                                dppLunas: dpp,
                                piutang: nettCb,
                                statusDoc: matchedPrj ? this.getProjectStatusDoc(matchedPrj.kodeProject) : '-',
                                statusPo: matchedPrj ? (this.getProjectStatusPo(matchedPrj.kodeProject) || '-') : '-'
                            });

                            if (matchedPrj?.kodeProject) {
                                const cur = invByProjectCode.get(matchedPrj.kodeProject) || { lunas: 0, faktur: 0 };
                                cur.lunas += dpp;
                                invByProjectCode.set(matchedPrj.kodeProject, cur);
                            }
                        }
                        if (isOutstandingAt) {
                            const termLabel = (inv.termInv || '').trim() || '-';
                            const noInvLabel = (inv.noInvoice || '').trim();
                            const nettTagihan = Number(inv.nettTerima) || dpp;
                            const detailParts = [
                                'Term: ' + termLabel,
                                noInvLabel ? ('Inv: ' + noInvLabel) : '',
                                'Tagihan: ' + this.formatRupiah(dpp),
                                (Number(inv.nettTerima) > 0 && Number(inv.nettTerima) !== dpp)
                                    ? ('Nett CB: ' + this.formatRupiah(nettTagihan))
                                    : ''
                            ].filter(Boolean).join(' • ');

                            sudahFakturBucket.count++;
                            sudahFakturBucket.boqFinal += dpp;
                            sudahFakturBucket.projects.push({
                                kodeProject: matchedPrj?.kodeProject || '-',
                                projectName: (inv.lokasiPekerjaan || matchedPrj?.projectName || '-') + ' [' + detailParts + ']',
                                region: inv.area || matchedPrj?.region || '-',
                                noPO: inv.noPO || matchedPrj?.noPO || '-',
                                boqFinal: dpp,
                                dppLunas: 0,
                                piutang: nettTagihan,
                                statusDoc: matchedPrj ? this.getProjectStatusDoc(matchedPrj.kodeProject) : '-',
                                statusPo: matchedPrj ? (this.getProjectStatusPo(matchedPrj.kodeProject) || '-') : '-'
                            });
                            if (matchedPrj?.kodeProject) {
                                const cur = invByProjectCode.get(matchedPrj.kodeProject) || { lunas: 0, faktur: 0 };
                                cur.faktur += dpp;
                                invByProjectCode.set(matchedPrj.kodeProject, cur);
                            }
                        }
                    });

                    const poClosed = makeBucket();
                    const sudahPo = makeBucket();
                    const belumPo = makeBucket();
                    const totalOrder = makeBucket();
                    const piutangBucket = makeBucket();
                    const cwMap = {};
                    cwStatuses.forEach(s => { cwMap[s] = makeBucket(); });
                    const permitSndMap = {};
                    permitSndStatuses.forEach(s => { permitSndMap[s] = makeBucket(); });
                    const planMap = {};
                    planStatuses.forEach(s => { planMap[s] = makeBucket(); });
                    const planTotal = makeBucket();

                    filteredProjects.forEach(p => {
                        const effMasa = this.getProjectEffectiveMasa(p);
                        if (cutoffStr && effMasa && effMasa > cutoffStr) return;

                        const prjLogs = logsByProject.get(p.kodeProject) || [];
                        let statusDoc = 'BELUM MULAI';
                        let statusPo = '';

                        if (!cutoffStr || prjLogs.length === 0) {
                            statusDoc = this.getProjectStatusDoc(p.kodeProject);
                            statusPo = this.getProjectStatusPo(p.kodeProject);
                        } else {
                            const pastLog = prjLogs.find(l => !l.tanggal || l.tanggal <= cutoffStr);
                            if (pastLog) {
                                statusDoc = this.normalizeDocStatus(pastLog.status);
                                statusPo = pastLog.statusPo || '';
                            } else {
                                statusDoc = 'BELUM MULAI';
                                statusPo = '';
                            }
                        }

                        const pPermitLogs = permitLogsByProject.get(p.kodeProject) || [];
                        let statusPermitAt = this.getProjectStatusPermit(p);
                        if (cutoffStr && pPermitLogs.length > 0) {
                            const pastPrm = pPermitLogs.find(l => !l.tanggal || l.tanggal <= cutoffStr);
                            statusPermitAt = pastPrm ? pastPrm.status : '01. TIDAK PERLU PERMIT';
                        }

                        const pSndLogs = sndLogsByProject.get(p.kodeProject) || [];
                        let statusSndAt = this.getProjectStatusSnd(p);
                        if (cutoffStr && pSndLogs.length > 0) {
                            const pastSnd = pSndLogs.find(l => !l.tanggal || l.tanggal <= cutoffStr);
                            statusSndAt = pastSnd ? pastSnd.status : '01. BELUM MULAI';
                        }

                        const approvedBa = typeof this.getApprovedClientBaRekonDoc === 'function'
                            ? this.getApprovedClientBaRekonDoc(p.kodeProject)
                            : null;
                        const b = boqByProject.get(p.kodeProject);
                        let boqFinal = 0;
                        if (approvedBa && approvedBa.summary && approvedBa.summary.totalNilaiAkhirKlien !== undefined) {
                            const appDate = (approvedBa.tanggal || '').slice(0, 10);
                            if (!cutoffStr || !appDate || appDate <= cutoffStr) {
                                boqFinal = Number(approvedBa.summary.totalNilaiAkhirKlien) || 0;
                            } else if (b) {
                                boqFinal = b.awal;
                            }
                        } else if (b) {
                            boqFinal = (b.hasRekon || b.akhir > 0) ? b.akhir : b.awal;
                        }

                        const poInv = invByProjectCode.get(p.kodeProject) || { lunas: 0, faktur: 0 };
                        const piutang = Math.max(0, boqFinal - poInv.lunas);
                        const prjRow = {
                            kodeProject: p.kodeProject,
                            projectName: p.projectName,
                            region: p.region || '-',
                            noPO: p.noPO || '-',
                            boqFinal,
                            dppLunas: poInv.lunas,
                            dppFaktur: poInv.faktur,
                            piutang,
                            statusDoc,
                            statusPo: statusPo || '-'
                        };

                        const tipeUpper = String(p?.tipe || '').trim().toUpperCase();

                        // 1. Tipe PERMIT & SND -> Section C (PERMIT / SND ORDER)
                        if (tipeUpper === 'PERMIT' || tipeUpper === 'SND' || tipeUpper === 'S&D') {
                            const stage = tipeUpper === 'PERMIT'
                                ? this.getPermitDcStage(statusPermitAt)
                                : this.getSndDcStage(statusSndAt);
                            const psBucket = permitSndMap[stage];

                            if (stage === 'PLAN PERMIT / SND') {
                                psBucket.count++;
                                psBucket.boqFinal += boqFinal;
                                psBucket.projects.push(prjRow);
                                return;
                            }

                            // Status Permit 02..11 / Status SND 02..12 masuk ke Project & Total Order
                            totalOrder.count++;
                            totalOrder.boqFinal += boqFinal;
                            totalOrder.piutang += piutang;
                            totalOrder.projects.push(prjRow);

                            if (piutang > 0) {
                                piutangBucket.count++;
                                piutangBucket.boqFinal += piutang;
                                piutangBucket.projects.push(prjRow);
                            }

                            const poUpper = String(statusPo || '').trim().toUpperCase();
                            const targetPoBucket = poUpper === 'CLOSED PO' ? poClosed : (poUpper === 'SUDAH PO' ? sudahPo : belumPo);
                            targetPoBucket.count++;
                            targetPoBucket.boqFinal += boqFinal;
                            targetPoBucket.projects.push(prjRow);

                            if (piutang > 0) {
                                psBucket.count++;
                                psBucket.boqFinal += piutang;
                                psBucket.piutang += piutang;
                                psBucket.projects.push(prjRow);
                            }
                            return;
                        }

                        // 2. Tipe Lainnya: Plan Project (DELIVERY/DRM/DESIGN/SURVEY/PERMIT) -> Section D
                        if (this.isPlanProjectStatus(statusDoc)) {
                            const bucket = planMap[statusDoc] || planMap['PERMIT'];
                            bucket.count++;
                            bucket.boqFinal += boqFinal;
                            bucket.projects.push(prjRow);
                            planTotal.count++;
                            planTotal.boqFinal += boqFinal;
                            planTotal.projects.push(prjRow);
                            return;
                        }

                        // 3. Tipe Lainnya: Project Aktif (Civil Work) -> Section B
                        totalOrder.count++;
                        totalOrder.boqFinal += boqFinal;
                        totalOrder.piutang += piutang;
                        totalOrder.projects.push(prjRow);

                        if (piutang > 0) {
                            piutangBucket.count++;
                            piutangBucket.boqFinal += piutang;
                            piutangBucket.projects.push(prjRow);
                        }

                        const poUpper = String(statusPo || '').trim().toUpperCase();
                        const targetPoBucket = poUpper === 'CLOSED PO' ? poClosed : (poUpper === 'SUDAH PO' ? sudahPo : belumPo);
                        targetPoBucket.count++;
                        targetPoBucket.boqFinal += boqFinal;
                        targetPoBucket.projects.push(prjRow);

                        if (piutang > 0) {
                            const cwBucket = cwMap[statusDoc] || cwMap['BELUM MULAI'];
                            if (cwBucket) {
                                cwBucket.count++;
                                cwBucket.boqFinal += piutang;
                                cwBucket.piutang += piutang;
                                cwBucket.projects.push(prjRow);
                            }
                        }
                    });

                    return {
                        cashBank: cashBankBucket,
                        sudahFaktur: sudahFakturBucket,
                        belumFaktur: nonFakturBucket,
                        persiapanInv: docInvBucket,
                        poClosed,
                        sudahPo,
                        belumPo,
                        totalOrder,
                        piutang: piutangBucket,
                        cwMap,
                        permitSndMap,
                        planMap,
                        planTotal
                    };
                };

                const prev = computeAtCutoff(lastFriday);
                const curr = computeAtCutoff(null);
                const totalPiutangDenom = Number(curr.piutang?.boqFinal) || 0;

                const adminRows = [
                    { no: 'A.1', label: 'CASH & BANK (DPP LUNAS)', prev: prev.cashBank, curr: curr.cashBank },
                    { no: 'A.2', label: 'SUDAH FAKTUR', prev: prev.sudahFaktur, curr: curr.sudahFaktur },
                    { no: 'A.3', label: 'BELUM FAKTUR', prev: prev.belumFaktur, curr: curr.belumFaktur },
                    { no: 'A.4', label: 'PERSIAPAN DOKUMEN INV', prev: prev.persiapanInv, curr: curr.persiapanInv },
                    { no: 'A.5', label: 'PO CLOSED', prev: prev.poClosed, curr: curr.poClosed },
                    { no: 'A.6', label: 'SUDAH PO', prev: prev.sudahPo, curr: curr.sudahPo },
                    { no: 'A.7', label: 'BELUM PO', prev: prev.belumPo, curr: curr.belumPo }
                ];

                const cwRawRows = cwStatuses.map(s => {
                    const c = curr.cwMap[s];
                    const p = prev.cwMap[s];
                    const pct = totalPiutangDenom > 0 ? Math.round((c.piutang / totalPiutangDenom) * 1000) / 10 : 0;
                    return { label: s, prev: p, curr: c, piutang: c.piutang, pctPiutang: pct };
                });

                const permitSndRows = permitSndStatuses.map(s => {
                    const c = curr.permitSndMap[s];
                    const p = prev.permitSndMap[s];
                    const isOrderOnly = s === 'PLAN PERMIT / SND';
                    const piutangVal = isOrderOnly ? 0 : c.piutang;
                    const pct = (!isOrderOnly && totalPiutangDenom > 0)
                        ? Math.round((piutangVal / totalPiutangDenom) * 1000) / 10
                        : 0;
                    return { label: s, prev: p, curr: c, piutang: piutangVal, pctPiutang: pct };
                });

                const sumSectionRows = (rowsList) => {
                    const prevSum = { count: 0, boqFinal: 0 };
                    const currSum = { count: 0, boqFinal: 0, piutang: 0, col4Label: 'BOQ Final', col5Label: 'Piutang', projects: [] };
                    rowsList.forEach(r => {
                        prevSum.count += Number(r.prev?.count) || 0;
                        prevSum.boqFinal += Number(r.prev?.boqFinal) || 0;
                        currSum.count += Number(r.curr?.count) || 0;
                        currSum.boqFinal += Number(r.curr?.boqFinal) || 0;
                        currSum.piutang += Number(r.piutang) || 0;
                        if (Array.isArray(r.curr?.projects)) currSum.projects.push(...r.curr.projects);
                    });
                    const pctPiutang = totalPiutangDenom > 0 ? Math.round((currSum.piutang / totalPiutangDenom) * 1000) / 10 : 0;
                    return { prev: prevSum, curr: currSum, piutang: currSum.piutang, pctPiutang };
                };

                const cwTotals = sumSectionRows(cwRawRows);
                const cwClosedRow = cwRawRows.find(r => r.label === 'CLOSED DOCUMENT');
                const cwUnclosedDetailRows = cwRawRows.filter(r => r.label !== 'CLOSED DOCUMENT');
                const cwUnclosedTotals = sumSectionRows(cwUnclosedDetailRows);

                const cwRows = [
                    ...(cwClosedRow ? [{ ...cwClosedRow, rowKind: 'closed' }] : []),
                    {
                        label: 'BELUM CLOSED (DOC AKTIF)',
                        rowKind: 'unclosed_total',
                        prev: cwUnclosedTotals.prev,
                        curr: cwUnclosedTotals.curr,
                        piutang: cwUnclosedTotals.piutang,
                        pctPiutang: cwUnclosedTotals.pctPiutang
                    },
                    ...cwUnclosedDetailRows.map(r => ({ ...r, rowKind: 'unclosed_detail' }))
                ];

                const permitSndTotals = sumSectionRows(permitSndRows.filter(r => r.label !== 'PLAN PERMIT / SND'));

                const planRows = planStatuses.map(s => ({
                    label: s,
                    prev: prev.planMap[s],
                    curr: curr.planMap[s]
                }));

                return {
                    lastFriday,
                    lastFridayLabel: this.formatDateShortId(lastFriday),
                    adminRows,
                    totalOrderPrev: prev.totalOrder,
                    totalOrderCurr: curr.totalOrder,
                    piutangPrev: prev.piutang,
                    piutangCurr: curr.piutang,
                    cwRows,
                    cwTotalPrev: cwTotals.prev,
                    cwTotalCurr: cwTotals.curr,
                    cwTotalPiutang: cwTotals.piutang,
                    cwTotalPctPiutang: cwTotals.pctPiutang,
                    permitSndRows,
                    permitSndTotalPrev: permitSndTotals.prev,
                    permitSndTotalCurr: permitSndTotals.curr,
                    permitSndTotalPiutang: permitSndTotals.piutang,
                    permitSndTotalPctPiutang: permitSndTotals.pctPiutang,
                    planTotalPrev: prev.planTotal,
                    planTotalCurr: curr.planTotal,
                    planRows
                };
            });
        },

        openDcReportDrilldown(title, bucket) {
            const list = Array.isArray(bucket?.projects) ? bucket.projects : [];
            this.docStatusModal = {
                title: title || 'Daftar Project',
                statusKey: 'DC_REPORT',
                search: '',
                showFinanceCols: true,
                col4Label: bucket?.col4Label || 'BOQ Final',
                col5Label: bucket?.col5Label || 'Piutang',
                projects: list
            };
            this.modalTitle = title + ' (' + list.length + ' Data)';
            this.activeModal = 'doc-status-projects';
            this.scheduleIconRefresh();
        },

        getDocStatusModalTotals() {
            const list = typeof this.getFilteredDocStatusModalProjects === 'function'
                ? this.getFilteredDocStatusModalProjects()
                : (this.docStatusModal?.projects || []);
            return {
                col4: list.reduce((s, p) => s + (Number(p?.boqFinal) || 0), 0),
                col5: list.reduce((s, p) => s + (Number(p?.piutang) || 0), 0)
            };
        },
        getImplementingProjectsTickerItems() {
            return this.memoizeFrame('implTickerItems', () => {
                const list = Array.isArray(this.masterProject) ? this.masterProject : [];
                const results = [];
                for (const p of list) {
                    if (!p || !p.kodeProject) continue;
                    const stDoc = this.getProjectStatusDoc(p.kodeProject);
                    if (stDoc !== 'IMPLEMENTASI') continue;
                    const pct = this.getProjectPhysicalProgress(p.kodeProject);
                    const area = (p.region || '-').trim() || '-';
                    const nama = (p.projectName || p.kodeProject || '-').trim();
                    results.push({
                        kodeProject: p.kodeProject,
                        area,
                        projectName: nama,
                        progress: pct,
                        text: `${area} - ${nama} - ${pct}%`
                    });
                }
                return results;
            });
        },

        unreadNotificationsCount() {
            if (typeof this.getMyNotifications === 'function' && typeof this.isNotificationReadByMe === 'function') {
                return this.getMyNotifications(false).filter(n => !this.isNotificationReadByMe(n)).length;
            }
            return (this.notifications || []).filter(n => !n.isRead).length;
        },

        getProjectAdendumLogs(kodeProject) {
            if (!kodeProject) return [];
            return (this.adendumLogs || []).filter(l => l.kodeProject === kodeProject);
        },

        getMyRoleActionItems() {
            return this.memoizeFrame('myActionItems:' + (this.currentRole || ''), () => {
                const items = [];
                const roleKey = this.getNormalizedRoleKey();

                const spkActionable = (typeof this.getPendingSpkApprovals === 'function' ? this.getPendingSpkApprovals() : [])
                    .filter(d => this.canApproveSpkDoc(d));
                if (spkActionable.length > 0) {
                    items.push({
                        id: 'act-spk',
                        badge: 'SPK SUBCONT',
                        badgeClass: 'bg-rose-500/20 text-rose-300',
                        title: spkActionable.length + ' SPK Menunggu Approval Anda',
                        subtitle: 'Contoh: ' + spkActionable[0].noSpk + ' (' + spkActionable[0].subcontName + ')',
                        actionLabel: 'Review SPK →',
                        onClick: () => this.openApprovalQueueItem('SPK', spkActionable[0])
                    });
                }

                const rekonActionable = (typeof this.getPendingBaRekonApprovals === 'function' ? this.getPendingBaRekonApprovals() : [])
                    .filter(d => this.canApproveBaRekonL1(d) || this.canApproveBaRekonL2(d));
                if (rekonActionable.length > 0) {
                    items.push({
                        id: 'act-rekon',
                        badge: 'BA REKON',
                        badgeClass: 'bg-indigo-500/20 text-indigo-300',
                        title: rekonActionable.length + ' BA Rekon Menunggu Verifikasi',
                        subtitle: 'Contoh: ' + rekonActionable[0].noBaRekon + ' (' + rekonActionable[0].status + ')',
                        actionLabel: 'Review Rekon →',
                        onClick: () => this.openApprovalQueueItem('BA_REKON', rekonActionable[0])
                    });
                }

                const clientRekonActionable = (typeof this.getPendingClientBaRekonApprovals === 'function' ? this.getPendingClientBaRekonApprovals() : [])
                    .filter(d => this.canApproveClientBaRekon(d));
                if (clientRekonActionable.length > 0) {
                    items.push({
                        id: 'act-client-rekon',
                        badge: 'BA REKON KLIEN',
                        badgeClass: 'bg-emerald-500/20 text-emerald-300',
                        title: clientRekonActionable.length + ' BA Rekon Klien Menunggu Persetujuan PM',
                        subtitle: 'Contoh: ' + clientRekonActionable[0].noBaRekonKlien + ' (' + clientRekonActionable[0].kodeProject + ')',
                        actionLabel: 'Review BA Klien →',
                        onClick: () => this.openClientRekonPdfFromQueue(clientRekonActionable[0])
                    });
                }

                const bastActionable = (typeof this.getPendingWarehouseBastApprovals === 'function' ? this.getPendingWarehouseBastApprovals() : [])
                    .filter(d => this.canApproveWarehouseBast(d));
                if (bastActionable.length > 0) {
                    items.push({
                        id: 'act-bast',
                        badge: 'BAST GUDANG',
                        badgeClass: 'bg-purple-500/20 text-purple-300',
                        title: bastActionable.length + ' BAST Gudang Menunggu Approval PM',
                        subtitle: 'Contoh: ' + bastActionable[0].noDokumen + ' (' + bastActionable[0].jenisLabel + ')',
                        actionLabel: 'Review BAST →',
                        onClick: () => this.openWarehouseBastPreviewModal(bastActionable[0].noDokumen)
                    });
                }

                if ((roleKey === 'ACC' || roleKey === 'BOD' || roleKey === 'SUPER_ADMIN') && this.canPerm('accounting_main', 'U')) {
                    const pendingPay = (this.subcontInvoices || []).filter(i => i.status !== 'Paid');
                    if (pendingPay.length > 0) {
                        items.push({
                            id: 'act-acc-pay',
                            badge: 'ACCOUNTING',
                            badgeClass: 'bg-emerald-500/20 text-emerald-300',
                            title: pendingPay.length + ' Tagihan Subcont Belum Lunas',
                            subtitle: 'Total: ' + this.formatRupiah(pendingPay.reduce((s, i) => s + (Number(i.nominal) || 0), 0)),
                            actionLabel: 'Proses Bayar →',
                            onClick: () => this.switchTab('acc-subcont-pay')
                        });
                    }
                    const pendingRmb = (this.reimbursements || []).filter(r => r.status === 'Pending');
                    if (pendingRmb.length > 0) {
                        items.push({
                            id: 'act-acc-rmb',
                            badge: 'REIMBURSEMENT',
                            badgeClass: 'bg-amber-500/20 text-amber-300',
                            title: pendingRmb.length + ' Pengajuan Reimbursement Menunggu Verifikasi',
                            subtitle: 'Total: ' + this.formatRupiah(pendingRmb.reduce((s, r) => s + (Number(r.nominalPengajuan) || 0), 0)),
                            actionLabel: 'Proses Klaim →',
                            onClick: () => { this.accTransaksiSubTab = 'reimburse'; this.switchTab('acc-transaksi'); }
                        });
                    }
                }

                if (roleKey === 'DC' && this.canPerm('doc_control', 'U')) {
                    const notDone = (this.masterProject || []).filter(p => {
                        const st = this.getProjectStatusDoc(p.kodeProject);
                        return st === 'BELUM MULAI' || st === 'BELUM LENGKAP' || st === 'IMPLEMENTASI';
                    });
                    if (notDone.length > 0) {
                        items.push({
                            id: 'act-dc',
                            badge: 'DOC CONTROL',
                            badgeClass: 'bg-sky-500/20 text-sky-300',
                            title: notDone.length + ' Project Perlu Update Dokumen',
                            subtitle: 'Klik untuk memperbarui status dokumen proyek',
                            actionLabel: 'Buka Doc Control →',
                            onClick: () => this.switchTab('doccontrol')
                        });
                    }
                }

                if ((roleKey === 'SPV' || roleKey === 'WSP' || roleKey === 'MITRA') && this.canAccessTab('waspang-daily')) {
                    items.push({
                        id: 'act-wsp',
                        badge: 'LAPANGAN',
                        badgeClass: 'bg-amber-500/20 text-amber-300',
                        title: 'Input Laporan Harian Waspang',
                        subtitle: 'Catat progres volume harian & unggah foto lapangan',
                        actionLabel: 'Update Waspang →',
                        onClick: () => this.switchTab('waspang-daily')
                    });
                }

                return items;
            });
        }
    };
})();
