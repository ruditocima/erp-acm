window.ACM_ModulesProject = {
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

    toggleSubcontSpkExpand(kodeProject) {
        this.expandedSubcontSpkProject = (this.expandedSubcontSpkProject === kodeProject) ? '' : kodeProject;
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    // --- MODAL & FILTER RINCIAN PEMBAYARAN SUBCONT UNTUK DIVISI PROJECT ---
    openProjectSubcontPaymentsModal(prj) {
        this.selectedProjectPayModal = prj;
        this.selectedProjectPaySubcontFilter = 'ALL';
        this.modalTitle = 'Rincian Pembayaran Subcont (Dicairkan Accounting) • ' + prj.kodeProject;
        this.activeModal = 'project-subcont-payments';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    getProjectPayModalInvoices() {
        const kodeProject = this.selectedProjectPayModal?.kodeProject;
        if (!kodeProject || !Array.isArray(this.subcontInvoices)) return [];
        return this.subcontInvoices.filter(inv => {
            if (inv.kodeProject !== kodeProject) return false;
            if (this.selectedProjectPaySubcontFilter !== 'ALL' && inv.subcontId !== this.selectedProjectPaySubcontFilter) return false;
            return true;
        });
    },

    getProjectPayModalSummary() {
        const kodeProject = this.selectedProjectPayModal?.kodeProject;
        if (!kodeProject) {
            return {
                totalBoqSubcont: 0,
                totalCairAccounting: 0,
                totalPendingAccounting: 0,
                sisaBelumCair: 0,
                jumlahTerminCair: 0
            };
        }
        const subFilter = this.selectedProjectPaySubcontFilter;
        const totalBoqSubcont = subFilter === 'ALL'
            ? this.getAllSubcontsProjectBoqTotal(kodeProject, 'awal')
            : this.getSubcontProjectBoqTotal(kodeProject, subFilter, 'awal');

        const invs = this.getProjectPayModalInvoices();
        const paidInvs = invs.filter(i => i.status === 'Paid');
        const pendingInvs = invs.filter(i => i.status !== 'Paid');

        const totalCairAccounting = paidInvs.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const totalPendingAccounting = pendingInvs.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaBelumCair = Math.max(0, totalBoqSubcont - totalCairAccounting);

        return {
            totalBoqSubcont,
            totalCairAccounting,
            totalPendingAccounting,
            sisaBelumCair,
            jumlahTerminCair: paidInvs.length
        };
    },

    getFilteredSubcontInvoicesList() {
        if (!Array.isArray(this.subcontInvoices)) return [];
        if (!this.subcontInvProjectFilter) return [];
        return this.subcontInvoices.filter(inv => {
            if (this.subcontInvProjectFilter !== 'ALL' && inv.kodeProject !== this.subcontInvProjectFilter) return false;
            if (this.subcontInvStatusFilter === 'Paid' && inv.status !== 'Paid') return false;
            if (this.subcontInvStatusFilter === 'UNPAID' && inv.status === 'Paid') return false;
            return true;
        });
    },

    // --- HELPER STATUS BADGE SPK & BA REKON ---
    getSpkStatusBadgeClass(status) {
        if (status === 'Approved') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
        if (status === 'Pending Approval') return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
        if (status === 'Rejected') return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
        if (status === 'Draft') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    },

    getBaRekonStatusBadgeClass(status) {
        if (status === 'Approved') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
        if (status === 'Pending L1 (PM)') return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
        if (status === 'Pending L2 (ACC/BOD)') return 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40';
        if (status === 'Rejected') return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
        if (status === 'Draft') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    },

    // --- ANTI-DUPLIKASI NOMOR & PERSISTENSI APPROVAL: SPK SUBCONT ---
    getActiveSpkForProjectSubcont(kodeProject, subcontId) {
        if (!kodeProject || !subcontId || !Array.isArray(this.spkDocuments)) return null;
        const matches = this.spkDocuments.filter(d => d.kodeProject === kodeProject && d.subcontId === subcontId && d.status !== 'Rejected');
        if (matches.length > 0) return matches[0];
        const anyMatches = this.spkDocuments.filter(d => d.kodeProject === kodeProject && d.subcontId === subcontId);
        return anyMatches[0] || null;
    },

    getSpkDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.spkDocuments)) return [];
        return this.spkDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextSpkNumber(subcontId, dateStr = '', existingList = null) {
        const docs = Array.isArray(existingList) ? existingList : (this.spkDocuments || []);
        const dStr = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = dStr.length >= 6 ? dStr.slice(2, 6) : String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');

        let maxSeq = 0;
        const usedNumbers = new Set();

        docs.forEach(doc => {
            const no = (doc.noSpk || doc.no_spk || '').trim();
            if (no) usedNumbers.add(no.toUpperCase());

            const p = doc.seqPeriod || doc.seq_period || '';
            const n = Number(doc.seqNumber ?? doc.seq_number) || 0;
            if (p === yymm && n > maxSeq) maxSeq = n;

            const m = no.match(/^SPK(\d{4})(\d+)/i);
            if (m && m[1] === yymm) {
                const parsedSeq = parseInt(m[2], 10);
                if (!isNaN(parsedSeq) && parsedSeq > maxSeq) maxSeq = parsedSeq;
            }
        });

        let seqNumber = maxSeq + 1;
        let noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}`;
        while (usedNumbers.has(noSpk.toUpperCase())) {
            seqNumber += 1;
            noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}`;
        }

        return { seqPeriod: yymm, seqNumber, noSpk };
    },

    regenerateSpkAutoNumber() {
        if (!this.spkDraft || (this.spkDraft.status !== 'NEW' && this.spkDraft.status !== 'Draft' && this.spkDraft.status !== 'Rejected')) return;
        const gen = this.generateNextSpkNumber(this.spkDraft.subcontId, this.spkDraft.tanggal);
        this.spkDraft.seqPeriod = gen.seqPeriod;
        this.spkDraft.seqNumber = gen.seqNumber;
        this.spkDraft.noSpk = gen.noSpk;
        this.spkDraft._autoNoSpk = gen.noSpk;
        this.showToast('Nomor SPK unik otomatis diset: ' + gen.noSpk);
    },

    canCreateOrEditSpk() {
        return this.canPerm('spk_create', 'C') || this.canPerm('spk_create', 'U');
    },

    canApproveSpkDoc(doc) {
        if (!doc || doc.status !== 'Pending Approval') return false;
        if (!this.canPerm('spk_approve', 'U')) return false;
        const roleKey = this.getNormalizedRoleKey();
        if (roleKey === 'SUPER_ADMIN') return true;
        if (doc.createdById && this.currentUserId && doc.createdById === this.currentUserId) return false;

        const creatorRole = (doc.createdByRole || '').trim();
        if (creatorRole === 'Project Manager' || creatorRole === 'Project') {
            return roleKey === 'BOD';
        }
        return roleKey === 'PM' || roleKey === 'BOD';
    },

    getSpkApproverLabel(doc) {
        if (!doc) return 'Project Manager / BOD';
        const creatorRole = (doc.createdByRole || '').trim();
        if (creatorRole === 'Project Manager' || creatorRole === 'Project') {
            return 'BOD (Direksi)';
        }
        return 'Project Manager (PM) / BOD';
    },

    triggerSpkExportFromHeader() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const subIds = prj?.subcontIds || [];
        if (subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont.');
            return;
        }
        const targetSubId = (this.selectedBoqSubcontFilter !== 'ALL' && subIds.includes(this.selectedBoqSubcontFilter))
            ? this.selectedBoqSubcontFilter
            : subIds[0];
        this.openSpkPreviewModal(this.selectedBoqProject, targetSubId);
    },

    openSpkPreviewModal(kodeProject, subcontId, forceNew = false) {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const liveItems = this.getSubcontBoqLines(kodeProject, subcontId) || [];
        const liveTotal = liveItems.reduce((s, it) => s + ((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0)), 0);

        this.rejectDocBox = { show: false, type: '', reason: '' };
        const existing = !forceNew ? this.getActiveSpkForProjectSubcont(kodeProject, subcontId) : null;

        if (existing) {
            const useLive = existing.status === 'Draft' || existing.status === 'Rejected';
            const items = useLive && liveItems.length > 0
                ? liveItems
                : ((Array.isArray(existing.items) && existing.items.length > 0) ? existing.items : liveItems);
            const totalNilai = useLive && liveItems.length > 0 ? liveTotal : (Number(existing.totalNilai) || liveTotal);

            this.spkDraft = {
                ...existing,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId: subcontId,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                items,
                totalNilai,
                isForcedNew: false,
                _autoNoSpk: existing.noSpk
            };
        } else {
            const today = new Date().toISOString().split('T')[0];
            const gen = this.generateNextSpkNumber(subcontId, today);
            this.spkDraft = {
                id: '',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId: subcontId,
                subcontName: sub ? sub.name : subcontId,
                subcontArea: sub ? sub.area : prj.region,
                noSpk: gen.noSpk,
                seqPeriod: gen.seqPeriod,
                seqNumber: gen.seqNumber,
                tanggal: today,
                durasiKerja: '30 Hari Kalender',
                items: liveItems,
                totalNilai: liveTotal,
                status: 'NEW',
                isForcedNew: Boolean(forceNew),
                _autoNoSpk: gen.noSpk,
                createdBy: '',
                createdById: '',
                createdByRole: '',
                createdAt: '',
                approvedBy: '',
                approvedById: '',
                approvedByRole: '',
                approvedAt: '',
                rejectedBy: '',
                rejectedReason: '',
                notes: ''
            };
        }

        this.modalTitle = 'Surat Perintah Kerja (SPK) Subcont • ' + this.spkDraft.noSpk;
        this.activeModal = 'spk-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    refreshSpkDraftData() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, false);
    },

    createNewSpkRevision() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, true);
        this.showToast('Draft SPK Baru / Adendum disiapkan dengan nomor urut baru.');
    },

    async saveOrSubmitSpk(targetStatus = 'Draft') {
        if (this.isSavingSpk) return;
        const d = this.spkDraft;
        if (!d || !d.kodeProject || !d.subcontId) return;

        const cleanNoSpk = (d.noSpk || '').trim();
        if (!cleanNoSpk) {
            this.showToast('Nomor SPK tidak boleh kosong.');
            return;
        }
        if (!Array.isArray(d.items) || d.items.length === 0) {
            this.showToast('Belum ada item BoQ untuk subcont ini.');
            return;
        }

        const isNew = !d.id;
        const isCustomNo = cleanNoSpk !== (d._autoNoSpk || '');

        if ((this.spkDocuments || []).some(x => x.noSpk.toLowerCase() === cleanNoSpk.toLowerCase() && x.id !== d.id)) {
            this.showToast('Nomor SPK "' + cleanNoSpk + '" sudah digunakan dokumen lain! Gunakan tombol Auto-Nomor.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const doc = {
            id: d.id || ('SPKDOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            noSpk: cleanNoSpk,
            seqPeriod: d.seqPeriod || cleanNoSpk.slice(3, 7),
            seqNumber: Number(d.seqNumber) || 1,
            kodeProject: d.kodeProject,
            projectName: d.projectName,
            noPO: d.noPO || '-',
            region: d.region || '',
            subcontId: d.subcontId,
            subcontName: d.subcontName,
            subcontArea: d.subcontArea || '',
            tanggal: d.tanggal || new Date().toISOString().split('T')[0],
            durasiKerja: d.durasiKerja || '30 Hari Kalender',
            items: JSON.parse(JSON.stringify(d.items)),
            totalNilai: Number(d.totalNilai) || 0,
            status: targetStatus,
            createdBy: d.createdBy || this.currentUser || 'Project User',
            createdById: d.createdById || this.currentUserId || '',
            createdByRole: d.createdByRole || this.currentRole || 'Project Manager',
            createdAt: d.createdAt || nowStr,
            approvedBy: '',
            approvedById: '',
            approvedByRole: '',
            approvedAt: '',
            rejectedBy: '',
            rejectedReason: '',
            notes: d.notes || ''
        };

        this.isSavingSpk = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;

                // Cek kondisi fresh di Supabase sebelum insert agar tidak terjadi duplikasi lintas user
                const { data: freshRows, error: freshErr } = await supabaseClient
                    .from('spk_documents')
                    .select('id, no_spk, seq_period, seq_number, kode_project, subcont_id, status');

                if (freshErr) {
                    throw new Error('Tabel spk_documents belum siap di Supabase: ' + freshErr.message);
                }

                const dupNo = (freshRows || []).find(r => (r.no_spk || '').toLowerCase() === doc.noSpk.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) {
                        throw new Error('Nomor SPK "' + doc.noSpk + '" sudah terdaftar di Supabase! Gunakan nomor lain atau klik Auto-Nomor.');
                    } else {
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, freshRows);
                        doc.seqPeriod = gen.seqPeriod;
                        doc.seqNumber = gen.seqNumber;
                        doc.noSpk = gen.noSpk;
                    }
                }

                let attempts = 0;
                let savedRow = null;
                while (attempts < 5) {
                    attempts++;
                    const dbRow = this.mapSpkDocToDb(doc);
                    const { data, error } = await supabaseClient
                        .from('spk_documents')
                        .upsert(dbRow, { onConflict: 'id' })
                        .select()
                        .single();

                    if (!error) {
                        savedRow = data;
                        break;
                    }

                    if (error.code === '23505' && !isCustomNo) {
                        const { data: latestDocs } = await supabaseClient
                            .from('spk_documents')
                            .select('id, no_spk, seq_period, seq_number');
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, latestDocs || []);
                        doc.seqPeriod = gen.seqPeriod;
                        doc.seqNumber = gen.seqNumber;
                        doc.noSpk = gen.noSpk;
                        continue;
                    }
                    if (error.code === '23505') {
                        throw new Error('Nomor SPK "' + doc.noSpk + '" terdeteksi duplikat oleh database.');
                    }
                    throw error;
                }

                if (savedRow) {
                    const mapped = this.mapSpkDocFromDb(savedRow);
                    Object.assign(doc, mapped);
                }
            }

            if (!Array.isArray(this.spkDocuments)) this.spkDocuments = [];
            const idx = this.spkDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.spkDocuments[idx] = doc;
            else this.spkDocuments.unshift(doc);

            this.spkDraft = { ...doc, _autoNoSpk: doc.noSpk, isForcedNew: false };
            this.modalTitle = 'Surat Perintah Kerja (SPK) Subcont • ' + doc.noSpk;

            if (targetStatus === 'Pending Approval') {
                const isPmCreator = (doc.createdByRole === 'Project Manager' || doc.createdByRole === 'Project' || this.getNormalizedRoleKey() === 'PM');
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'SPK_SUBMITTED',
                    title: 'Pengajuan Approval SPK: ' + doc.noSpk + ' (' + doc.subcontName + ')',
                    nominal: doc.totalNilai,
                    detail: 'Project: ' + doc.kodeProject + ' • Diajukan oleh: ' + doc.createdBy + ' (' + doc.createdByRole + ') • Menunggu: ' + this.getSpkApproverLabel(doc),
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: isPmCreator ? ['BOD', 'SUPER_ADMIN'] : ['PM', 'BOD', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) {
                    this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                }
                if (!Array.isArray(this.notifications)) this.notifications = [];
                this.notifications.unshift(notif);
                this.showToast('SPK "' + doc.noSpk + '" diajukan untuk Approval (' + this.getSpkApproverLabel(doc) + ')!');
            } else {
                this.showToast((isNew ? 'Draft SPK "' : 'Perubahan SPK "') + doc.noSpk + '" tersimpan di Supabase.');
            }
        } catch (err) {
            console.error('saveOrSubmitSpk error:', err);
            this.showToast('Gagal simpan SPK: ' + (err.message || err));
        } finally {
            this.isSavingSpk = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        }
    },

    async approveSpkDoc() {
        if (this.isSavingSpk) return;
        const d = this.spkDraft;
        if (!this.canApproveSpkDoc(d)) {
            this.showToast('Anda tidak memiliki izin atau tidak memenuhi syarat Segregation of Duties untuk menyetujui SPK ini.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const updated = {
            ...d,
            status: 'Approved',
            approvedBy: this.currentUser || 'Approver',
            approvedById: this.currentUserId || '',
            approvedByRole: this.currentRole || 'Approver',
            approvedAt: nowStr,
            rejectedBy: '',
            rejectedReason: ''
        };

        this.isSavingSpk = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('spk_documents', [this.mapSpkDocToDb(updated)], 'id');
            }
            const idx = (this.spkDocuments || []).findIndex(x => x.id === updated.id);
            if (idx !== -1) this.spkDocuments[idx] = updated;
            this.spkDraft = { ...updated, _autoNoSpk: updated.noSpk };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'SPK_APPROVED',
                title: 'SPK Disetujui (Approved): ' + updated.noSpk,
                nominal: updated.totalNilai,
                detail: 'Project: ' + updated.kodeProject + ' • Disetujui oleh: ' + updated.approvedBy + ' (' + updated.approvedByRole + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['SM', 'PM', 'WH', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) {
                this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            this.notifications.unshift(notif);
            this.showToast('SPK "' + updated.noSpk + '" resmi APPROVED!');
        } catch (err) {
            this.showToast('Gagal approve SPK: ' + (err.message || err));
        } finally {
            this.isSavingSpk = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        }
    },

    openRejectBox(docType) {
        this.rejectDocBox = { show: true, type: docType, reason: '' };
    },

    async confirmRejectDoc() {
        const reason = (this.rejectDocBox.reason || '').trim();
        if (!reason) {
            this.showToast('Alasan penolakan / revisi wajib diisi.');
            return;
        }
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

        if (this.rejectDocBox.type === 'SPK') {
            const d = this.spkDraft;
            const updated = {
                ...d,
                status: 'Rejected',
                rejectedBy: (this.currentUser || 'Approver') + ' (' + (this.currentRole || '') + ')',
                rejectedReason: reason
            };
            this.isSavingSpk = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('spk_documents', [this.mapSpkDocToDb(updated)], 'id');
                }
                const idx = (this.spkDocuments || []).findIndex(x => x.id === updated.id);
                if (idx !== -1) this.spkDocuments[idx] = updated;
                this.spkDraft = { ...updated, _autoNoSpk: updated.noSpk };
                this.rejectDocBox = { show: false, type: '', reason: '' };

                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'SPK_REJECTED',
                    title: 'SPK Ditolak / Perlu Revisi: ' + updated.noSpk,
                    nominal: updated.totalNilai,
                    detail: 'Alasan: ' + reason + ' • Oleh: ' + updated.rejectedBy,
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: ['SM', 'PM', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                this.notifications.unshift(notif);
                this.showToast('SPK dikembalikan untuk revisi.');
            } catch (err) {
                this.showToast('Gagal reject SPK: ' + (err.message || err));
            } finally {
                this.isSavingSpk = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        } else if (this.rejectDocBox.type === 'BA_REKON') {
            const d = this.rekonPdfDraft;
            const updated = {
                ...d,
                status: 'Rejected',
                rejectedBy: (this.currentUser || 'Approver') + ' (' + (this.currentRole || '') + ')',
                rejectedReason: reason
            };
            this.isSavingBaRekon = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('ba_rekon_documents', [this.mapBaRekonDocToDb(updated)], 'id');
                }
                const idx = (this.baRekonDocuments || []).findIndex(x => x.id === updated.id);
                if (idx !== -1) this.baRekonDocuments[idx] = updated;
                this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon };
                this.rejectDocBox = { show: false, type: '', reason: '' };

                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'BAREKON_REJECTED',
                    title: 'BA Rekon Ditolak / Revisi: ' + updated.noBaRekon,
                    nominal: updated.summary?.sisaTagihanSubcont || 0,
                    detail: 'Alasan: ' + reason + ' • Oleh: ' + updated.rejectedBy,
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: ['SPV', 'SM', 'PM', 'WH', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                this.notifications.unshift(notif);
                this.showToast('BA Rekon dikembalikan untuk revisi.');
            } catch (err) {
                this.showToast('Gagal reject BA Rekon: ' + (err.message || err));
            } finally {
                this.isSavingBaRekon = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        }
    },

    executePrintSpk() {
        if (this.spkDraft && this.spkDraft.noSpk) {
            document.title = this.spkDraft.noSpk.replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = 'spk';
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(() => {
                    this.printMode = '';
                    document.title = 'ACM-ERP | Integrated System';
                }, 500);
            }, 150);
        });
    },

    // --- ANTI-DUPLIKASI & APPROVAL 2 TAHAP: BA REKON SUBCONT ---
    getActiveBaRekonForProjectSubcont(kodeProject, subcontId) {
        if (!kodeProject || !subcontId || !Array.isArray(this.baRekonDocuments)) return null;
        const matches = this.baRekonDocuments.filter(d => d.kodeProject === kodeProject && d.subcontId === subcontId && d.status !== 'Rejected');
        if (matches.length > 0) return matches[0];
        const anyMatches = this.baRekonDocuments.filter(d => d.kodeProject === kodeProject && d.subcontId === subcontId);
        return anyMatches[0] || null;
    },

    getBaRekonDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.baRekonDocuments)) return [];
        return this.baRekonDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextBaRekonNumber(subcontId, matchedSpkNo = '', dateStr = '', existingList = null) {
        const docs = Array.isArray(existingList) ? existingList : (this.baRekonDocuments || []);
        const dStr = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = dStr.length >= 6 ? dStr.slice(2, 6) : String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');

        let maxSeq = 0;
        const usedNumbers = new Set();

        docs.forEach(doc => {
            const no = (doc.noBaRekon || doc.no_ba_rekon || '').trim();
            if (no) usedNumbers.add(no.toUpperCase());

            const p = doc.seqPeriod || doc.seq_period || '';
            const n = Number(doc.seqNumber ?? doc.seq_number) || 0;
            if (p === yymm && n > maxSeq) maxSeq = n;

            const m = no.match(/^REKON-?(\d{4})(\d+)/i);
            if (m && m[1] === yymm) {
                const parsedSeq = parseInt(m[2], 10);
                if (!isNaN(parsedSeq) && parsedSeq > maxSeq) maxSeq = parsedSeq;
            }
        });

        let seqNumber = maxSeq + 1;
        let noBaRekon = matchedSpkNo ? ('REKON-' + matchedSpkNo) : `REKON-${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}`;

        while (usedNumbers.has(noBaRekon.toUpperCase())) {
            noBaRekon = `REKON-${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}`;
            if (usedNumbers.has(noBaRekon.toUpperCase())) {
                seqNumber += 1;
            }
        }

        return { seqPeriod: yymm, seqNumber, noBaRekon };
    },

    regenerateBaRekonAutoNumber() {
        if (!this.rekonPdfDraft || !['NEW', 'Draft', 'Rejected'].includes(this.rekonPdfDraft.status)) return;
        const activeSpk = this.getActiveSpkForProjectSubcont(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId);
        const gen = this.generateNextBaRekonNumber(
            this.rekonPdfDraft.subcontId,
            activeSpk ? activeSpk.noSpk : '',
            this.rekonPdfDraft.tanggal
        );
        this.rekonPdfDraft.seqPeriod = gen.seqPeriod;
        this.rekonPdfDraft.seqNumber = gen.seqNumber;
        this.rekonPdfDraft.noBaRekon = gen.noBaRekon;
        this.rekonPdfDraft._autoNoBaRekon = gen.noBaRekon;
        this.showToast('Nomor BA Rekon unik diset: ' + gen.noBaRekon);
    },

    canCreateOrEditBaRekon() {
        return this.canPerm('ba_rekon_create', 'C') || this.canPerm('ba_rekon_create', 'U');
    },

    canApproveBaRekonL1(doc) {
        if (!doc || doc.status !== 'Pending L1 (PM)') return false;
        if (!this.canPerm('ba_rekon_approve_l1', 'U')) return false;
        const roleKey = this.getNormalizedRoleKey();
        if (roleKey === 'SUPER_ADMIN') return true;
        if (doc.createdById && this.currentUserId && doc.createdById === this.currentUserId) return false;
        return roleKey === 'PM' || roleKey === 'BOD';
    },

    canApproveBaRekonL2(doc) {
        if (!doc || doc.status !== 'Pending L2 (ACC/BOD)') return false;
        if (!this.canPerm('ba_rekon_approve_l2', 'U')) return false;
        const roleKey = this.getNormalizedRoleKey();
        if (roleKey === 'SUPER_ADMIN') return true;
        if (doc.createdById && this.currentUserId && doc.createdById === this.currentUserId) return false;
        return roleKey === 'ACC' || roleKey === 'BOD';
    },

    getBaRekonApproverLabel(doc) {
        if (!doc) return 'L1: PM → L2: Accounting / BOD';
        if (doc.status === 'Pending L1 (PM)') return 'Tahap 1: Project Manager (PM) / BOD';
        if (doc.status === 'Pending L2 (ACC/BOD)') return 'Tahap 2 (Final): Accounting / BOD';
        if (doc.status === 'Approved') return 'Sudah Approved Final';
        return 'L1: Project Manager → L2: Accounting / BOD';
    },

    openRekonPdfPreviewModal(forceNew = false) {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        if (!prj) return;
        const subIds = prj.subcontIds || [];
        if (subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont untuk direkon.');
            return;
        }
        const targetSubId = (this.selectedRekonSubcont !== 'ALL' && subIds.includes(this.selectedRekonSubcont))
            ? this.selectedRekonSubcont
            : subIds[0];
        this.rejectDocBox = { show: false, type: '', reason: '' };
        this.buildRekonPdfDraft(this.selectedRekonProject, targetSubId, forceNew);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
        this.activeModal = 'rekon-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    refreshRekonPdfDraft() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, false);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
    },

    createNewBaRekonRevision() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, true);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
        this.showToast('Draft BA Rekon baru disiapkan dengan nomor unik.');
    },

    buildRekonPdfDraft(kodeProject, subcontId, forceNew = false) {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const today = new Date().toISOString().split('T')[0];

        const liveJasaRows = (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject && s.subcontId === subcontId)
            .map(s => {
                const volAwal = Number(s.volAwal) || 0;
                const volRekon = Number(s.volAkhir) || 0;
                const hargaSubcont = Number(s.hargaSubcont) || 0;
                const volTambah = volRekon > volAwal ? (volRekon - volAwal) : 0;
                const volKurang = volRekon < volAwal ? (volAwal - volRekon) : 0;
                const nilaiAwal = volAwal * hargaSubcont;
                const nilaiRekon = volRekon * hargaSubcont;
                return { ...s, volAwal, volRekon, volTambah, volKurang, hargaSubcont, nilaiAwal, nilaiRekon, nilaiSelisih: nilaiRekon - nilaiAwal };
            });

        const liveMaterialRows = (this.rekonMaterials || []).filter(m => m.kodeProject === kodeProject && m.subcontId === subcontId);
        const invRows = (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.subcontId === subcontId);

        const nilaiKontrakAwal = liveJasaRows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = liveJasaRows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = liveJasaRows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const totalJasaRekon = liveJasaRows.reduce((s, r) => s + r.nilaiRekon, 0);
        const potonganMaterial = liveMaterialRows.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDitagih = invRows.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;
        const liveSummary = { nilaiKontrakAwal, nilaiTambah, nilaiKurang, nilaiTambahKurang: nilaiTambah - nilaiKurang, totalJasaRekon, potonganMaterial, totalSudahDitagih, sisaTagihanSubcont };

        const existing = !forceNew ? this.getActiveBaRekonForProjectSubcont(kodeProject, subcontId) : null;
        const activeSpk = this.getActiveSpkForProjectSubcont(kodeProject, subcontId);

        if (existing) {
            const useLive = existing.status === 'Draft' || existing.status === 'Rejected';
            this.rekonPdfDraft = {
                ...existing,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId: subcontId,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                jasaRows: useLive ? liveJasaRows : (existing.jasaRows?.length ? existing.jasaRows : liveJasaRows),
                materialRows: useLive ? liveMaterialRows : (existing.materialRows || liveMaterialRows),
                summary: useLive ? liveSummary : (existing.summary && Object.keys(existing.summary).length ? existing.summary : liveSummary),
                isForcedNew: false,
                _autoNoBaRekon: existing.noBaRekon
            };
        } else {
            const matchedSpkNo = activeSpk ? activeSpk.noSpk : '';
            const gen = this.generateNextBaRekonNumber(subcontId, matchedSpkNo, today);

            this.rekonPdfDraft = {
                id: '',
                spkId: activeSpk ? activeSpk.id : '',
                noSpk: matchedSpkNo || '(Belum ada SPK tersimpan)',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId: subcontId,
                subcontName: sub ? sub.name : subcontId,
                subcontArea: sub ? sub.area : prj.region,
                noBaRekon: gen.noBaRekon,
                seqPeriod: gen.seqPeriod,
                seqNumber: gen.seqNumber,
                tanggal: today,
                waspangName: (this.rekonPdfDraft && this.rekonPdfDraft.waspangName) || this.currentUser || 'Waspang Area',
                jasaRows: liveJasaRows,
                materialRows: liveMaterialRows,
                summary: liveSummary,
                status: 'NEW',
                isForcedNew: Boolean(forceNew),
                _autoNoBaRekon: gen.noBaRekon,
                createdBy: '',
                createdById: '',
                createdByRole: '',
                createdAt: '',
                approvedL1By: '',
                approvedL1Id: '',
                approvedL1Role: '',
                approvedL1At: '',
                approvedL2By: '',
                approvedL2Id: '',
                approvedL2Role: '',
                approvedL2At: '',
                rejectedBy: '',
                rejectedReason: ''
            };
        }
    },

    async saveOrSubmitBaRekon(targetMode = 'Draft') {
        if (this.isSavingBaRekon) return;
        const d = this.rekonPdfDraft;
        if (!d || !d.kodeProject || !d.subcontId) return;

        const cleanNo = (d.noBaRekon || '').trim();
        if (!cleanNo) {
            this.showToast('Nomor BA Rekon tidak boleh kosong.');
            return;
        }

        const isCustomNo = cleanNo !== (d._autoNoBaRekon || '');
        if ((this.baRekonDocuments || []).some(x => x.noBaRekon.toLowerCase() === cleanNo.toLowerCase() && x.id !== d.id)) {
            this.showToast('Nomor BA Rekon "' + cleanNo + '" sudah terdaftar! Gunakan tombol Auto-Nomor.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const roleKey = this.getNormalizedRoleKey();

        let nextStatus = 'Draft';
        let approvedL1By = '';
        let approvedL1Id = '';
        let approvedL1Role = '';
        let approvedL1At = '';

        if (targetMode === 'Submit') {
            if (roleKey === 'PM') {
                // Jika PM membuat & mengajukan langsung, Tahap 1 teknis terverifikasi oleh PM -> lanjut ke Tahap 2 (Accounting / BOD)
                nextStatus = 'Pending L2 (ACC/BOD)';
                approvedL1By = this.currentUser || 'Project Manager';
                approvedL1Id = this.currentUserId || '';
                approvedL1Role = this.currentRole || 'Project Manager';
                approvedL1At = nowStr;
            } else {
                nextStatus = 'Pending L1 (PM)';
            }
        }

        const doc = {
            id: d.id || ('BARDOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            noBaRekon: cleanNo,
            seqPeriod: d.seqPeriod || cleanNo.slice(6, 10) || String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0'),
            seqNumber: Number(d.seqNumber) || 1,
            spkId: d.spkId || '',
            noSpk: d.noSpk || '',
            kodeProject: d.kodeProject,
            projectName: d.projectName,
            noPO: d.noPO || '-',
            region: d.region || '',
            subcontId: d.subcontId,
            subcontName: d.subcontName,
            subcontArea: d.subcontArea || '',
            tanggal: d.tanggal || new Date().toISOString().split('T')[0],
            waspangName: d.waspangName || '',
            jasaRows: JSON.parse(JSON.stringify(d.jasaRows || [])),
            materialRows: JSON.parse(JSON.stringify(d.materialRows || [])),
            summary: JSON.parse(JSON.stringify(d.summary || {})),
            status: nextStatus,
            createdBy: d.createdBy || this.currentUser || 'User',
            createdById: d.createdById || this.currentUserId || '',
            createdByRole: d.createdByRole || this.currentRole || '',
            createdAt: d.createdAt || nowStr,
            approvedL1By,
            approvedL1Id,
            approvedL1Role,
            approvedL1At,
            approvedL2By: '',
            approvedL2Id: '',
            approvedL2Role: '',
            approvedL2At: '',
            rejectedBy: '',
            rejectedReason: ''
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;

                const { data: freshRows, error: freshErr } = await supabaseClient
                    .from('ba_rekon_documents')
                    .select('id, no_ba_rekon, seq_period, seq_number, kode_project, subcont_id, status');

                if (freshErr) {
                    throw new Error('Tabel ba_rekon_documents belum siap di Supabase: ' + freshErr.message);
                }

                const dupNo = (freshRows || []).find(r => (r.no_ba_rekon || '').toLowerCase() === doc.noBaRekon.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) {
                        throw new Error('Nomor BA Rekon "' + doc.noBaRekon + '" sudah terdaftar di Supabase!');
                    } else {
                        const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, freshRows);
                        doc.seqPeriod = gen.seqPeriod;
                        doc.seqNumber = gen.seqNumber;
                        doc.noBaRekon = gen.noBaRekon;
                    }
                }

                let attempts = 0;
                let savedRow = null;
                while (attempts < 5) {
                    attempts++;
                    const dbRow = this.mapBaRekonDocToDb(doc);
                    const { data, error } = await supabaseClient
                        .from('ba_rekon_documents')
                        .upsert(dbRow, { onConflict: 'id' })
                        .select()
                        .single();

                    if (!error) {
                        savedRow = data;
                        break;
                    }

                    if (error.code === '23505' && !isCustomNo) {
                        const { data: latestDocs } = await supabaseClient
                            .from('ba_rekon_documents')
                            .select('id, no_ba_rekon, seq_period, seq_number');
                        const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, latestDocs || []);
                        doc.seqPeriod = gen.seqPeriod;
                        doc.seqNumber = gen.seqNumber;
                        doc.noBaRekon = gen.noBaRekon;
                        continue;
                    }
                    if (error.code === '23505') {
                        throw new Error('Nomor BA Rekon "' + doc.noBaRekon + '" terdeteksi duplikat oleh database.');
                    }
                    throw error;
                }

                if (savedRow) {
                    Object.assign(doc, this.mapBaRekonDocFromDb(savedRow));
                }
            }

            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.baRekonDocuments[idx] = doc;
            else this.baRekonDocuments.unshift(doc);

            this.rekonPdfDraft = { ...doc, _autoNoBaRekon: doc.noBaRekon, isForcedNew: false };
            this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + doc.noBaRekon;

            if (targetMode === 'Submit') {
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'BAREKON_SUBMITTED',
                    title: 'Pengajuan Approval BA Rekon: ' + doc.noBaRekon,
                    nominal: doc.summary?.sisaTagihanSubcont || 0,
                    detail: 'Project: ' + doc.kodeProject + ' • Subcont: ' + doc.subcontName + ' • Tahap: ' + doc.status,
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: doc.status === 'Pending L2 (ACC/BOD)' ? ['ACC', 'BOD', 'SUPER_ADMIN'] : ['PM', 'BOD', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                this.notifications.unshift(notif);
                this.showToast('BA Rekon "' + doc.noBaRekon + '" diajukan ke ' + this.getBaRekonApproverLabel(doc));
            } else {
                this.showToast('Draft BA Rekon "' + doc.noBaRekon + '" tersimpan di Supabase.');
            }
        } catch (err) {
            console.error('saveOrSubmitBaRekon error:', err);
            this.showToast('Gagal simpan BA Rekon: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        }
    },

    async approveBaRekonL1() {
        if (this.isSavingBaRekon) return;
        const d = this.rekonPdfDraft;
        if (!this.canApproveBaRekonL1(d)) {
            this.showToast('Anda tidak berhak menyetujui Tahap 1 BA Rekon ini.');
            return;
        }
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const updated = {
            ...d,
            status: 'Pending L2 (ACC/BOD)',
            approvedL1By: this.currentUser || 'PM',
            approvedL1Id: this.currentUserId || '',
            approvedL1Role: this.currentRole || 'Project Manager',
            approvedL1At: nowStr
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('ba_rekon_documents', [this.mapBaRekonDocToDb(updated)], 'id');
            }
            const idx = (this.baRekonDocuments || []).findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_L1_APPROVED',
                title: 'BA Rekon Lulus Verifikasi PM (Menunggu Accounting/BOD): ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + ' • L1: ' + updated.approvedL1By,
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['ACC', 'BOD', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            this.notifications.unshift(notif);
            this.showToast('BA Rekon Tahap 1 disetujui! Dilanjutkan ke Accounting / BOD.');
        } catch (err) {
            this.showToast('Gagal approve L1 BA Rekon: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async approveBaRekonL2() {
        if (this.isSavingBaRekon) return;
        const d = this.rekonPdfDraft;
        if (!this.canApproveBaRekonL2(d)) {
            this.showToast('Anda tidak berhak menyetujui Tahap Final BA Rekon ini.');
            return;
        }
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const updated = {
            ...d,
            status: 'Approved',
            approvedL2By: this.currentUser || 'Accounting/BOD',
            approvedL2Id: this.currentUserId || '',
            approvedL2Role: this.currentRole || 'Accounting',
            approvedL2At: nowStr
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('ba_rekon_documents', [this.mapBaRekonDocToDb(updated)], 'id');
            }
            const idx = (this.baRekonDocuments || []).findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_APPROVED',
                title: 'BA Rekon APPROVED FINAL: ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + ' • Final Approval: ' + updated.approvedL2By + ' (' + updated.approvedL2Role + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['PM', 'SM', 'SPV', 'WH', 'DC', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            this.notifications.unshift(notif);
            this.showToast('BA Rekon "' + updated.noBaRekon + '" resmi APPROVED FINAL!');
        } catch (err) {
            this.showToast('Gagal approve final BA Rekon: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    executePrintRekon() {
        if (this.rekonPdfDraft && this.rekonPdfDraft.noBaRekon) {
            document.title = this.rekonPdfDraft.noBaRekon.replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = 'rekon';
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(() => {
                    this.printMode = '';
                    document.title = 'ACM-ERP | Integrated System';
                }, 500);
            }, 150);
        });
    },

    // --- ANTRIAN APPROVAL UNTUK DASHBOARD ---
    getPendingSpkApprovals() {
        return (this.spkDocuments || []).filter(d => d.status === 'Pending Approval');
    },

    getPendingBaRekonApprovals() {
        return (this.baRekonDocuments || []).filter(d => d.status === 'Pending L1 (PM)' || d.status === 'Pending L2 (ACC/BOD)');
    },

    openApprovalQueueItem(type, doc) {
        if (!doc) return;
        if (type === 'SPK') {
            if (this.canAccessTab('prj-boq')) {
                this.selectedBoqProject = doc.kodeProject;
                this.selectedBoqSubcontFilter = doc.subcontId;
                this.switchTab('prj-boq');
            }
            this.openSpkPreviewModal(doc.kodeProject, doc.subcontId);
        } else {
            if (this.canAccessTab('prj-rekon')) {
                this.selectedRekonProject = doc.kodeProject;
                this.selectedRekonSubcont = doc.subcontId;
                this.switchTab('prj-rekon');
            } else {
                this.selectedRekonProject = doc.kodeProject;
                this.selectedRekonSubcont = doc.subcontId;
            }
            this.openRekonPdfPreviewModal();
        }
    },

    // --- ACTIONS: DIRECT SAVE & EDIT MASTER PROJECT ---
    async updateProjectDirect(prj, toastMsg = '') {
        if (!prj) return false;
        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (supabaseClient) {
            this.isLocalPushing = true;
            this.isSyncingSupabase = true;
            try {
                const dbPayload = this.mapProjectToDb(prj, false);
                let res;
                if (prj.id) {
                    res = await supabaseClient
                        .from('master_projects')
                        .update(dbPayload)
                        .eq('id', prj.id)
                        .select()
                        .single();
                } else {
                    res = await supabaseClient
                        .from('master_projects')
                        .update(dbPayload)
                        .eq('kode_project', prj.kodeProject)
                        .select()
                        .maybeSingle();

                    if (!res.error && !res.data) {
                        res = await supabaseClient
                            .from('master_projects')
                            .upsert(dbPayload, { onConflict: 'kode_project' })
                            .select()
                            .single();
                    }
                }

                if (res.error) throw res.error;
                if (!res.data) throw new Error('Baris tidak terupdate di database. Periksa RLS policy.');
                if (res.data.id) prj.id = res.data.id;
                prj.clientId = res.data.client_id || '';
                prj.khsVersionId = res.data.khs_version_id || '';
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            } catch (err) {
                console.error('updateProjectDirect error:', err);
                this.showToast('Gagal menyimpan ke Supabase: ' + (err.message || 'Periksa koneksi / RLS'));
                return false;
            } finally {
                this.isSyncingSupabase = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        }
        if (toastMsg) this.showToast(toastMsg);
        return true;
    },

    openEditProjectModal(prj) {
        this.projectFormError = '';
        this.isSavingProject = false;
        this.modalTitle = 'Edit Kode Project & No PO (' + prj.kodeProject + ')';
        this.formEditProject = {
            id: prj.id || '',
            oldKodeProject: prj.kodeProject,
            oldNoPO: prj.noPO || '',
            masa: prj.masa || '',
            kodeProject: prj.kodeProject,
            noPO: prj.noPO || '',
            region: prj.region || '',
            projectName: prj.projectName || ''
        };
        this.activeModal = 'edit-project';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveEditProject() {
        if (this.isSavingProject) return;
        this.projectFormError = '';

        const prjId = this.formEditProject.id || '';
        const oldCode = this.formEditProject.oldKodeProject;
        const newCode = (this.formEditProject.kodeProject || '').trim();
        const oldPO = this.formEditProject.oldNoPO;
        const newPO = (this.formEditProject.noPO || '').trim();
        const newMasa = this.formEditProject.masa || '';
        const newRegion = (this.formEditProject.region || '').trim();
        const newName = (this.formEditProject.projectName || '').trim();

        if (!newCode || !newName) {
            this.projectFormError = 'Kode Project dan Nama Project tidak boleh kosong.';
            this.showToast(this.projectFormError);
            return;
        }

        const prj = (this.masterProject || []).find(p => (prjId && p.id === prjId) || p.kodeProject === oldCode);
        if (!prj) {
            this.projectFormError = 'Data project tidak ditemukan di state.';
            return;
        }

        if (newCode !== oldCode && (this.masterProject || []).some(p => p !== prj && p.kodeProject === newCode)) {
            this.projectFormError = 'Kode Project "' + newCode + '" sudah digunakan project lain!';
            this.showToast(this.projectFormError);
            return;
        }

        this.isSavingProject = true;
        if (supabaseClient) {
            this.isLocalPushing = true;
            this.isSyncingSupabase = true;
            try {
                const dbUpdate = {
                    masa: newMasa || null,
                    kode_project: newCode,
                    no_po: newPO || null,
                    client_id: prj.clientId || null,
                    khs_version_id: prj.khsVersionId || null,
                    region: newRegion || null,
                    project_name: newName,
                    subcont_ids: Array.isArray(prj.subcontIds) ? prj.subcontIds : []
                };

                let res;
                if (prj.id) {
                    res = await supabaseClient
                        .from('master_projects')
                        .update(dbUpdate)
                        .eq('id', prj.id)
                        .select()
                        .single();
                } else {
                    res = await supabaseClient
                        .from('master_projects')
                        .update(dbUpdate)
                        .eq('kode_project', oldCode)
                        .select()
                        .single();
                }

                if (res.error) throw res.error;
                if (!res.data) throw new Error('Baris tidak terupdate di database. Periksa RLS policy.');
                if (res.data.id) prj.id = res.data.id;
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            } catch (err) {
                console.error('saveEditProject Supabase error:', err);
                this.projectFormError = 'Gagal update ke Supabase: ' + (err.message || err);
                this.showToast(this.projectFormError);
                this.isSavingProject = false;
                this.isSyncingSupabase = false;
                this.isLocalPushing = false;
                return;
            } finally {
                this.isSyncingSupabase = false;
                setTimeout(() => { this.isLocalPushing = false; }, 1000);
            }
        }

        prj.masa = newMasa;
        prj.kodeProject = newCode;
        prj.noPO = newPO;
        prj.region = newRegion;
        prj.projectName = newName;

        if (newCode !== oldCode) {
            (this.projectBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.subcontBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.adendumLogs || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.rekonMaterials || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.warehouseTransactions || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
            (this.spkDocuments || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.baRekonDocuments || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.waspangLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.subcontInvoices || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
            (this.projectDocStatus || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });

            if (this.selectedBoqProject === oldCode) this.selectedBoqProject = newCode;
            if (this.selectedRekonProject === oldCode) this.selectedRekonProject = newCode;
            if (this.selectedFinanceProject === oldCode) this.selectedFinanceProject = newCode;
            if (this.selectedDocProject === oldCode) this.selectedDocProject = newCode;
            if (this.subcontInvProjectFilter === oldCode) this.subcontInvProjectFilter = newCode;
            if (this.expandedSubcontSpkProject === oldCode) this.expandedSubcontSpkProject = newCode;
            if (this.waspangForm && this.waspangForm.kodeProject === oldCode) this.waspangForm.kodeProject = newCode;
        }

        if (oldPO && newPO !== oldPO) {
            (this.clientInvoices || []).forEach(inv => {
                if (inv.noPO === oldPO) {
                    inv.noPO = newPO;
                    inv.lokasiPekerjaan = newName;
                    inv.area = newRegion;
                }
            });
            if (supabaseClient) {
                const updatedClientInvs = (this.clientInvoices || []).filter(i => i.noPO === newPO).map(i => this.mapClientInvToDb(i));
                if (updatedClientInvs.length) await this.upsertRows('client_invoices', updatedClientInvs, 'id');
            }
        }

        this.isSavingProject = false;
        this.projectFormError = '';
        this.activeModal = '';
        this.showToast('Data Project & No PO berhasil diperbarui di Supabase!');
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    // --- IMPORT PROJECT DARI CSV ---
    async importProjectsFromCSV(event) {
        const file = event?.target?.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            if (lines.length < 2) {
                this.showToast('File CSV kosong atau tidak memiliki baris data.');
                event.target.value = '';
                return;
            }

            const parseCsvLine = (line) => {
                const cols = [];
                let cur = '';
                let inQuote = false;
                for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (ch === '"') {
                        if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
                        else { inQuote = !inQuote; }
                    } else if ((ch === ',' || ch === ';') && !inQuote) {
                        cols.push(cur.trim());
                        cur = '';
                    } else {
                        cur += ch;
                    }
                }
                cols.push(cur.trim());
                return cols;
            };

            const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
            const findIdx = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));

            const idxKode = findIdx('kodeproject', 'kode', 'projectcode');
            const idxNama = findIdx('namaproject', 'projectname', 'lokasi', 'nama');
            const idxPO = findIdx('nopo', 'po');
            const idxRegion = findIdx('region', 'area');
            const idxMasa = findIdx('masa', 'tanggal', 'date');
            const idxKlien = findIdx('klien', 'client');

            if (idxKode === -1 || idxNama === -1) {
                this.showToast('Header CSV minimal harus memiliki kolom "Kode Project" dan "Nama Project".');
                event.target.value = '';
                return;
            }

            const defClient = this.clients?.[0]?.id || 'CLI-YOFC';
            const defVers = (this.khsVersions || []).find(v => v.clientId === defClient && v.isDefault)?.id || '';
            const importedRows = [];

            for (let i = 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                const kode = (cols[idxKode] || '').trim();
                const nama = (cols[idxNama] || '').trim();
                if (!kode || !nama) continue;

                let clientId = defClient;
                if (idxKlien !== -1 && cols[idxKlien]) {
                    const rawCli = cols[idxKlien].toLowerCase();
                    const foundCli = (this.clients || []).find(c => c.name.toLowerCase().includes(rawCli) || c.code.toLowerCase() === rawCli || c.id.toLowerCase() === rawCli);
                    if (foundCli) clientId = foundCli.id;
                }

                const masaVal = (idxMasa !== -1 && /^\d{4}-\d{2}-\d{2}$/.test(cols[idxMasa])) ? cols[idxMasa] : '';
                importedRows.push({
                    masa: masaVal,
                    kodeProject: kode,
                    noPO: idxPO !== -1 ? (cols[idxPO] || '').replace(/^-$/, '') : '',
                    clientId,
                    khsVersionId: (this.khsVersions || []).find(v => v.clientId === clientId && v.isDefault)?.id || defVers,
                    region: idxRegion !== -1 ? (cols[idxRegion] || 'Palembang') : 'Palembang',
                    projectName: nama,
                    subcontIds: []
                });
            }

            if (importedRows.length === 0) {
                this.showToast('Tidak ada baris project valid ditemukan di CSV.');
                event.target.value = '';
                return;
            }

            if (supabaseClient) {
                this.isLocalPushing = true;
                this.isSyncingSupabase = true;
                try {
                    const dbRows = importedRows.map(r => this.mapProjectToDb(r, false));
                    const saved = await this.upsertRows('master_projects', dbRows, 'kode_project');
                    saved.forEach(dbRow => {
                        const match = importedRows.find(x => x.kodeProject === dbRow.kode_project);
                        if (match && dbRow.id) match.id = dbRow.id;
                    });
                } finally {
                    this.isSyncingSupabase = false;
                    setTimeout(() => { this.isLocalPushing = false; }, 1000);
                }
            }

            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            importedRows.forEach(imp => {
                const existing = this.masterProject.find(p => p.kodeProject === imp.kodeProject);
                if (existing) {
                    Object.assign(existing, { ...imp, id: imp.id || existing.id, subcontIds: existing.subcontIds?.length ? existing.subcontIds : imp.subcontIds });
                } else {
                    this.masterProject.unshift(imp);
                }
            });

            this.lastCsvImport = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' (' + importedRows.length + ' project)';
            this.showToast(importedRows.length + ' Project dari CSV berhasil diimport & disimpan ke Supabase!');
        } catch (err) {
            console.error('importProjectsFromCSV error:', err);
            this.showToast('Gagal import CSV: ' + (err.message || err));
        } finally {
            event.target.value = '';
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        }
    },

    // --- ACTIONS: FILE ATTACHMENT UPLOAD & PREVIEW ---
    handleFileUpload(event, target) {
        const file = event.target?.files?.[0];
        if (!file) return;

        const applyUrl = (url, name) => {
            if (target === 'waspang') {
                this.waspangForm.attachmentUrl = url;
                this.waspangForm.attachmentName = name;
            } else if (target === 'subcont-inv') {
                this.formSubcontInv.attachmentUrl = url;
                this.formSubcontInv.attachmentName = name;
            }
            this.showToast('Lampiran "' + name + '" siap disimpan.');
        };

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxW = 900;
                    const scale = img.width > maxW ? maxW / img.width : 1;
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    applyUrl(canvas.toDataURL('image/jpeg', 0.65), file.name);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            if (file.size > 1.5 * 1024 * 1024) {
                this.showToast('Ukuran PDF/dokumen maksimal 1.5 MB agar tersimpan di Cloud Sync.');
                event.target.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => applyUrl(e.target.result, file.name);
            reader.readAsDataURL(file);
        }
    },

    openAttachmentPreview(title, url, name) {
        this.modalTitle = title;
        this.previewAttachment = { url: url, name: name || 'Lampiran Dokumen' };
        this.activeModal = 'attachment-preview';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    isImageUrl(url) {
        if (!url) return false;
        return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co');
    },

    // --- ACTIONS: PROJECT & MASTER KHS ---
    openClientModal() {
        this.modalTitle = 'Tambah Klien Baru';
        this.formClient = { name: '', code: '' };
        this.activeModal = 'client';
    },

    async saveClient() {
        const name = (this.formClient?.name || '').trim();
        const code = (this.formClient?.code || '').trim().toUpperCase();
        if (!name || !code) {
            this.showToast('Nama dan Kode Klien wajib diisi.');
            return;
        }
        const newClient = { id: 'CLI-' + code, name, code };
        try {
            if (supabaseClient) {
                await this.upsertRows('clients', [this.mapClientToDb(newClient)], 'id');
            }
            if (!Array.isArray(this.clients)) this.clients = [];
            this.clients.push(newClient);
            this.selectedKhsClient = newClient.id;
            this.activeModal = '';
            this.showToast('Klien baru berhasil disimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan klien: ' + (err.message || err));
        }
    },

    openKhsVersionModal() {
        this.modalTitle = 'Buat Versi KHS Baru (Kontrak Tahunan / Adendum)';
        this.formKhsVersion = { clientId: this.selectedKhsClient, versionName: '', isDefault: true };
        this.activeModal = 'khs-version';
    },

    async saveKhsVersion() {
        const versionName = (this.formKhsVersion?.versionName || '').trim();
        const clientId = this.formKhsVersion?.clientId || this.selectedKhsClient;
        if (!versionName || !clientId) {
            this.showToast('Klien dan Nama Versi KHS wajib diisi.');
            return;
        }

        const alreadyExists = (this.khsVersions || []).some(
            v => v.clientId === clientId && (v.versionName || '').trim().toLowerCase() === versionName.toLowerCase()
        );
        if (alreadyExists) {
            this.showToast('Versi KHS "' + versionName + '" sudah ada untuk klien ini.');
            return;
        }

        const newVer = {
            id: 'KHSV-' + Date.now(),
            clientId,
            versionName,
            isDefault: Boolean(this.formKhsVersion.isDefault)
        };

        const prevVersions = (this.khsVersions || []).map(v => ({ ...v }));
        const nextVersions = prevVersions.map(v => ({
            ...v,
            isDefault: (newVer.isDefault && v.clientId === newVer.clientId) ? false : v.isDefault
        }));
        nextVersions.push(newVer);

        try {
            if (supabaseClient) {
                await this.upsertRows('khs_versions', nextVersions.map(v => this.mapKhsVersionToDb(v)), 'id');
            }
            this.khsVersions = nextVersions;
            this.selectedKhsClient = newVer.clientId;
            this.selectedKhsVersionId = newVer.id;
            this.activeModal = '';
            this.showToast('Versi KHS baru "' + versionName + '" berhasil disimpan.');
        } catch (err) {
            this.khsVersions = prevVersions;
            this.showToast('Gagal simpan versi KHS: ' + (err.message || err));
        }
    },

    openKhsItemModal() {
        this.modalTitle = 'Tambah Item Master KHS (' + this.getClientName(this.selectedKhsClient) + ')';
        this.formKhs = {
            khsVersionId: this.selectedKhsVersionId,
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            isClientMaterial: false,
            hargaMaterial: 0,
            hargaJasa: 0
        };
        this.activeModal = 'khs';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveKhsItem() {
        if (this._isSavingKhs) return;
        this._isSavingKhs = true;

        try {
            const clientId = this.selectedKhsClient || null;
            const khsVersionId = (this.formKhs && this.formKhs.khsVersionId) || this.selectedKhsVersionId || null;
            const designator = ((this.formKhs && this.formKhs.designator) || '').trim();
            const namaPekerjaan = ((this.formKhs && this.formKhs.namaPekerjaan) || '').trim();
            const satuan = ((this.formKhs && this.formKhs.satuan) || 'Meter').trim();
            const isClientMaterial = Boolean(this.formKhs && this.formKhs.isClientMaterial);

            const cleanNum = (val) => {
                if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
                const cleaned = String(val ?? '').replace(/[^\d.-]/g, '');
                const num = Number(cleaned);
                return Number.isFinite(num) ? num : 0;
            };

            const hargaMaterial = isClientMaterial ? 0 : cleanNum(this.formKhs && this.formKhs.hargaMaterial);
            const hargaJasa = cleanNum(this.formKhs && this.formKhs.hargaJasa);

            if (!designator || !namaPekerjaan) {
                this.showToast('Designator dan Nama Pekerjaan wajib diisi.');
                return;
            }

            const newItem = {
                id: 'KHS-' + Date.now(),
                clientId: clientId || '',
                khsVersionId: khsVersionId || '',
                designator,
                namaPekerjaan,
                satuan,
                isClientMaterial,
                hargaMaterial,
                hargaJasa
            };

            if (supabaseClient) {
                await this.upsertRows('khs_items', [this.mapKhsItemToDb(newItem)], 'id');
            }

            if (!Array.isArray(this.khsItems)) this.khsItems = [];
            this.khsItems.push(newItem);

            if (this.formKhs && typeof this.formKhs === 'object') {
                this.formKhs.designator = '';
                this.formKhs.namaPekerjaan = '';
                this.formKhs.hargaMaterial = 0;
                this.formKhs.hargaJasa = 0;
                this.formKhs.isClientMaterial = false;
            }

            const versionName = this.getKhsVersionNameById(newItem.khsVersionId);
            this.activeModal = '';
            this.showToast('Item KHS baru disimpan pada versi ' + versionName);

            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            console.error('saveKhsItem unexpected error:', err);
            this.showToast('Gagal menyimpan item KHS: ' + (err.message || err));
        } finally {
            this._isSavingKhs = false;
        }
    },

    openSubcontModal() {
        this.modalTitle = 'Tambah Tim Subcont Baru';
        this.formSubcont = { name: '', area: '' };
        this.activeModal = 'subcont';
    },

    async saveSubcont() {
        const name = (this.formSubcont?.name || '').trim();
        const area = (this.formSubcont?.area || '').trim();
        if (!name) {
            this.showToast('Nama Tim Subcont wajib diisi.');
            return;
        }
        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (!Array.isArray(this.subconts)) this.subconts = [];
        const newSub = {
            id: 'SUB-' + Date.now().toString().slice(-6),
            name,
            area
        };
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('subconts', [this.mapSubcontToDb(newSub)], 'id');
            }
            this.subconts.push(newSub);
            this.selectedSubcontId = newSub.id;
            this.activeModal = '';
            this.showToast('Tim Subcont baru tersimpan ke Supabase.');
            this.$nextTick(() => {
                this.selectedSubcontId = newSub.id;
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            this.showToast('Gagal simpan Subcont: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openSubcontRateModal() {
        this.modalTitle = 'Set Harga Item Subcont (' + this.getSubcontName(this.selectedSubcontId) + ')';
        this.formSubcontRate = { khsItemId: '', hargaSubcont: 0 };
        this.activeModal = 'subcont-rate';
    },

    async saveSubcontRate() {
        const khs = (this.khsItems || []).find(x => x.id === this.formSubcontRate.khsItemId);
        if (!khs) return;
        const newRate = {
            id: 'SR-' + Date.now(),
            subcontId: this.selectedSubcontId,
            khsItemId: khs.id,
            designator: khs.designator,
            namaPekerjaan: khs.namaPekerjaan,
            satuan: khs.satuan,
            hargaSubcont: Number(this.formSubcontRate.hargaSubcont) || 0
        };
        try {
            if (supabaseClient) {
                await this.upsertRows('subcont_rates', [this.mapSubcontRateToDb(newRate)], 'id');
            }
            if (!Array.isArray(this.subcontRates)) this.subcontRates = [];
            this.subcontRates.push(newRate);
            this.activeModal = '';
            this.showToast('Harga satuan Subcont tersimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan rate Subcont: ' + (err.message || err));
        }
    },

    onFormProjectClientChange() {
        const list = typeof this.getFormProjectKhsVersions === 'function'
            ? this.getFormProjectKhsVersions()
            : (this.khsVersions || []).filter(v => v.clientId === this.formProject.clientId);
        const def = list.find(v => v.isDefault) || list[0];
        const nextVer = def ? def.id : '';
        this.formProject.khsVersionId = nextVer;
        this.$nextTick(() => {
            this.formProject.khsVersionId = nextVer;
        });
    },

    openNewProjectModal() {
        this.projectFormError = '';
        this.isSavingProject = false;
        this.modalTitle = 'Input Project Baru (Multi-Subcont & Versi KHS)';
        const defClient = this.clients?.[0]?.id || '';
        const clientVersions = (this.khsVersions || []).filter(v => v.clientId === defClient);
        const defVers = clientVersions.find(v => v.isDefault)?.id || clientVersions[0]?.id || '';
        this.formProject = {
            masa: '',
            kodeProject: '',
            noPO: '',
            clientId: defClient,
            khsVersionId: defVers,
            region: 'Palembang',
            projectName: '',
            subcontIds: []
        };
        this.activeModal = 'project';
        this.$nextTick(() => {
            this.formProject.khsVersionId = defVers;
            if (window.lucide) lucide.createIcons();
        });
    },

    async saveNewProject() {
        if (this.isSavingProject) return;
        this.projectFormError = '';

        const kode = (this.formProject.kodeProject || '').trim();
        const noPO = (this.formProject.noPO || '').trim();
        const region = (this.formProject.region || '').trim();
        const projectName = (this.formProject.projectName || '').trim();

        if (!kode || !noPO || !region || !projectName) {
            this.projectFormError = 'Kode Project, Nomor PO, Area/Region, dan Nama Project wajib diisi.';
            this.showToast(this.projectFormError);
            return;
        }
        if ((this.masterProject || []).some(p => (p.kodeProject || '').trim().toLowerCase() === kode.toLowerCase())) {
            this.projectFormError = 'Kode Project "' + kode + '" sudah terdaftar di Master Project.';
            this.showToast(this.projectFormError);
            return;
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }
        if (!supabaseClient) {
            this.projectFormError = 'Koneksi Supabase belum aktif. Silakan cek pengaturan Supabase.';
            this.showToast(this.projectFormError);
            return;
        }

        let payload = {
            ...this.formProject,
            masa: this.formProject.masa || '',
            kodeProject: kode,
            noPO,
            region,
            projectName,
            subcontIds: [...(this.formProject.subcontIds || [])]
        };

        this.isSavingProject = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            let dbRow = this.mapProjectToDb(payload, false);
            let { data, error } = await supabaseClient
                .from('master_projects')
                .insert(dbRow)
                .select()
                .single();

            if (error && (error.code === '23502' || (error.message && error.message.toLowerCase().includes('null value in column "id"')))) {
                dbRow = { ...dbRow, id: this.generateUuidFallback() };
                const retryRes = await supabaseClient
                    .from('master_projects')
                    .insert(dbRow)
                    .select()
                    .single();
                data = retryRes.data;
                error = retryRes.error;
            }

            if (error) {
                if (error.code === '23505') {
                    throw new Error('Kode Project "' + kode + '" sudah ada di database Supabase.');
                }
                throw error;
            }
            if (!data) {
                throw new Error('Data tidak tersimpan di database. Periksa RLS policy tabel master_projects.');
            }

            payload = this.mapProjectFromDb(data);
            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            this.masterProject.unshift(payload);
            this.selectedBoqProject = kode;

            const subNames = payload.subcontIds.map(id => this.getSubcontName(id)).join(', ') || 'Belum ditentukan';
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'NEW_PROJECT',
                title: 'Project Baru Diinput: ' + payload.projectName,
                nominal: 0,
                detail: 'Kode: ' + kode + ' • PO: ' + (payload.noPO || '-') + ' • Tim Subcont: ' + subNames,
                timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                isRead: false,
                targetRoles: ['ACC', 'BOD', 'DC', 'WH', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };

            let notifSaved = true;
            let notifErrorMsg = '';
            try {
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id');
            } catch (notifErr) {
                const msg = String(notifErr?.message || notifErr || '');
                if (msg.includes('uuid') || msg.includes('22P02') || msg.includes('timestamp') || msg.includes('22007')) {
                    try {
                        const fallbackNotif = {
                            ...notif,
                            id: (msg.includes('uuid') || msg.includes('22P02')) ? this.generateUuidFallback() : notif.id,
                            timestamp: (msg.includes('timestamp') || msg.includes('22007')) ? new Date().toISOString() : notif.timestamp
                        };
                        await this.upsertRows('notifications', [this.mapNotificationToDb(fallbackNotif)], 'id');
                        notif.id = fallbackNotif.id;
                        notif.timestamp = fallbackNotif.timestamp;
                    } catch (retryNotifErr) {
                        notifSaved = false;
                        notifErrorMsg = retryNotifErr?.message || String(retryNotifErr);
                    }
                } else {
                    notifSaved = false;
                    notifErrorMsg = msg;
                }
            }

            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);

            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            this.projectFormError = '';
            this.activeModal = '';

            if (notifSaved) {
                this.showToast('Project "' + kode + '" & notifikasi ke divisi terkait tersimpan di Supabase!');
            } else {
                console.warn('Notif Supabase warning:', notifErrorMsg);
                this.showToast('Project "' + kode + '" tersimpan di Supabase, namun notifikasi gagal masuk ke tabel notifications: ' + notifErrorMsg);
            }

            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            console.error('saveNewProject Supabase error:', err);
            this.projectFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
            this.showToast(this.projectFormError);
        } finally {
            this.isSavingProject = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openManageProjectSubconts(prj) {
        this.modalTitle = 'Kelola Tim Subcont pada Project';
        this.manageSubcontProject = {
            kodeProject: prj.kodeProject,
            projectName: prj.projectName,
            subcontIds: [...(prj.subcontIds || [])]
        };
        this.activeModal = 'manage-prj-subconts';
    },

    async saveManageProjectSubconts() {
        const prj = this.getProjectByCode(this.manageSubcontProject.kodeProject);
        if (!prj) return;
        const prevIds = [...(prj.subcontIds || [])];
        prj.subcontIds = [...(this.manageSubcontProject.subcontIds || [])];
        const ok = await this.updateProjectDirect(prj, 'Daftar Tim Subcont pada project tersimpan ke Supabase.');
        if (!ok) {
            prj.subcontIds = prevIds;
            return;
        }
        this.activeModal = '';
    },

    // --- MULTI-ITEM SEARCHABLE: TAMBAH ITEM BOQ KLIEN DARI MASTER KHS ---
    openAddBoqFromKhsModal() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        this.boqFormError = '';
        this.isSavingBoq = false;
        this.modalTitle = 'Tambah Item BoQ Klien dari Master KHS';
        this.formBoqKhs = { searchQuery: '', dropdownOpen: false, items: [] };
        this.activeModal = 'boq-khs';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    getFilteredKhsItemsForBoqModal() {
        const list = this.getAvailableKhsItemsForBoqProject() || [];
        const q = (this.formBoqKhs?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(k => {
            const verName = (this.getKhsVersionNameById(k.khsVersionId) || '').toLowerCase();
            return (k.designator || '').toLowerCase().includes(q)
                || (k.namaPekerjaan || '').toLowerCase().includes(q)
                || (k.satuan || '').toLowerCase().includes(q)
                || verName.includes(q);
        });
    },

    isKhsItemSelectedInBoqModal(khsId) {
        return Array.isArray(this.formBoqKhs?.items) && this.formBoqKhs.items.some(it => it.khsItemId === khsId);
    },

    toggleKhsItemInBoqModal(khs) {
        if (!khs) return;
        this.boqFormError = '';
        if (!Array.isArray(this.formBoqKhs.items)) this.formBoqKhs.items = [];
        const idx = this.formBoqKhs.items.findIndex(it => it.khsItemId === khs.id);
        if (idx !== -1) {
            this.formBoqKhs.items.splice(idx, 1);
        } else {
            this.formBoqKhs.items.push({
                khsItemId: khs.id,
                designator: khs.designator,
                namaPekerjaan: khs.namaPekerjaan,
                satuan: khs.satuan || 'Unit',
                isClientMaterial: Boolean(khs.isClientMaterial),
                hargaMaterial: khs.isClientMaterial ? 0 : (Number(khs.hargaMaterial) || 0),
                hargaJasa: Number(khs.hargaJasa) || 0,
                volAwal: ''
            });
        }
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    removeKhsItemFromBoqModal(khsId) {
        if (!Array.isArray(this.formBoqKhs?.items)) return;
        this.formBoqKhs.items = this.formBoqKhs.items.filter(it => it.khsItemId !== khsId);
    },

    async saveBoqFromKhs() {
        if (this.isSavingBoq) return;
        this.boqFormError = '';

        if (!this.selectedBoqProject) {
            this.boqFormError = 'Pilih Project terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        const items = Array.isArray(this.formBoqKhs?.items) ? this.formBoqKhs.items : [];
        if (items.length === 0) {
            this.boqFormError = 'Pilih minimal 1 designator dari daftar KHS terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        for (const it of items) {
            const v = Number(String(it.volAwal ?? '').replace(',', '.'));
            if (!Number.isFinite(v) || v <= 0) {
                this.boqFormError = 'Volume Awal untuk designator "' + it.designator + '" wajib diisi lebih besar dari 0.';
                this.showToast(this.boqFormError);
                return;
            }
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        const baseTs = Date.now();
        let newLines = items.map((it, idx) => ({
            id: 'BOQ-' + baseTs + '-' + idx,
            kodeProject: this.selectedBoqProject,
            designator: it.designator,
            namaPekerjaan: it.namaPekerjaan,
            satuan: it.satuan || 'Unit',
            isClientMaterial: Boolean(it.isClientMaterial),
            hargaMaterial: it.isClientMaterial ? 0 : (Number(it.hargaMaterial) || 0),
            hargaJasa: Number(it.hargaJasa) || 0,
            volAwal: Number(String(it.volAwal ?? '').replace(',', '.')) || 0,
            volAkhir: 0
        }));

        this.isSavingBoq = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            if (supabaseClient) {
                let dbRows = newLines.map(row => this.mapProjectBoqToDb(row));
                let saved;
                try {
                    saved = await this.upsertRows('project_boq_lines', dbRows, 'id');
                } catch (firstErr) {
                    const errMsg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (errMsg.includes('uuid') || errMsg.includes('22p02')) {
                        newLines = newLines.map(row => ({ ...row, id: this.generateUuidFallback() }));
                        dbRows = newLines.map(row => this.mapProjectBoqToDb(row));
                        saved = await this.upsertRows('project_boq_lines', dbRows, 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newLines = saved.map(r => this.mapProjectBoqFromDb(r));
                }
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            }

            if (!Array.isArray(this.projectBoqLines)) this.projectBoqLines = [];
            this.projectBoqLines.push(...newLines);
            this.boqFormError = '';
            this.activeModal = '';
            this.showToast(newLines.length + ' Item BoQ Klien berhasil ditambahkan & tersimpan ke Supabase!');
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            console.error('saveBoqFromKhs Supabase error:', err);
            this.boqFormError = 'Gagal simpan ke Supabase: ' + (err.message || err);
            this.showToast(this.boqFormError);
        } finally {
            this.isSavingBoq = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openBoqAdendumModal(line) {
        this.modalTitle = 'Revisi / Adendum Item Kontrak BoQ';
        this.formAdendum = {
            id: line.id,
            designator: line.designator,
            namaPekerjaan: line.namaPekerjaan,
            isClientMaterial: line.isClientMaterial,
            volAwal: Number(line.volAwal) || 0,
            hargaMaterial: line.isClientMaterial ? 0 : (Number(line.hargaMaterial) || 0),
            hargaJasa: Number(line.hargaJasa) || 0,
            alasan: ''
        };
        this.activeModal = 'boq-adendum';
    },

    async saveBoqAdendum() {
        const line = (this.projectBoqLines || []).find(l => l.id === this.formAdendum.id);
        if (!line) return;

        const oldVol = Number(line.volAwal) || 0;
        const oldMat = Number(line.hargaMaterial) || 0;
        const oldJasa = Number(line.hargaJasa) || 0;

        line.volAwal = Number(this.formAdendum.volAwal) || 0;
        line.hargaMaterial = line.isClientMaterial ? 0 : (Number(this.formAdendum.hargaMaterial) || 0);
        line.hargaJasa = Number(this.formAdendum.hargaJasa) || 0;

        const newLog = {
            id: 'REV-' + Date.now(),
            kodeProject: line.kodeProject,
            designator: line.designator,
            oldVolAwal: oldVol,
            newVolAwal: line.volAwal,
            oldHargaMaterial: oldMat,
            newHargaMaterial: line.hargaMaterial,
            oldHargaJasa: oldJasa,
            newHargaJasa: line.hargaJasa,
            alasan: this.formAdendum.alasan,
            timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
            user: this.currentUser || 'Project User'
        };

        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(line)], 'id');
                await this.upsertRows('adendum_logs', [this.mapAdendumToDb(newLog)], 'id');
            }
            if (!Array.isArray(this.adendumLogs)) this.adendumLogs = [];
            this.adendumLogs.unshift(newLog);
            this.activeModal = '';
            this.showToast('Revisi / Adendum BoQ tersimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan Adendum: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- MULTI-ITEM SEARCHABLE: ALOKASI ITEM & VOLUME SPK KE SUBCONT ---
    openAddSubcontBoqModal() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        this.boqFormError = '';
        this.isSavingBoq = false;
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const defaultSub = (prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '';
        this.modalTitle = 'Alokasi Item & Volume SPK ke Subcont';
        this.formSubcontBoq = {
            subcontId: defaultSub,
            searchQuery: '',
            dropdownOpen: false,
            items: []
        };
        this.activeModal = 'boq-subcont';
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    getFilteredBoqLinesForSubcontModal() {
        const list = this.getProjectBoqLines(this.selectedBoqProject) || [];
        const q = (this.formSubcontBoq?.searchQuery || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(line =>
            (line.designator || '').toLowerCase().includes(q)
            || (line.namaPekerjaan || '').toLowerCase().includes(q)
            || (line.satuan || '').toLowerCase().includes(q)
        );
    },

    isBoqLineSelectedInSubcontModal(boqLineId) {
        return Array.isArray(this.formSubcontBoq?.items) && this.formSubcontBoq.items.some(it => it.boqLineId === boqLineId);
    },

    getSubcontRateForDesignator(subcontId, designator, fallbackHargaJasa = 0) {
        const rate = (this.subcontRates || []).find(r => r.subcontId === subcontId && r.designator === designator);
        return rate ? (Number(rate.hargaSubcont) || 0) : Math.round((Number(fallbackHargaJasa) || 0) * 0.5);
    },

    onSubcontChangedInBoqModal() {
        if (!Array.isArray(this.formSubcontBoq?.items)) return;
        const subId = this.formSubcontBoq.subcontId;
        this.formSubcontBoq.items.forEach(it => {
            it.hargaSubcont = this.getSubcontRateForDesignator(subId, it.designator, it.hargaJasa);
        });
    },

    toggleBoqLineInSubcontModal(line) {
        if (!line) return;
        this.boqFormError = '';
        if (!Array.isArray(this.formSubcontBoq.items)) this.formSubcontBoq.items = [];
        const idx = this.formSubcontBoq.items.findIndex(it => it.boqLineId === line.id);
        if (idx !== -1) {
            this.formSubcontBoq.items.splice(idx, 1);
        } else {
            const sisa = Math.max(0, (Number(line.volAwal) || 0) - this.getAllocatedSubcontVolumeForDesignator(this.selectedBoqProject, line.designator));
            const hargaSub = this.getSubcontRateForDesignator(this.formSubcontBoq.subcontId, line.designator, line.hargaJasa);
            this.formSubcontBoq.items.push({
                boqLineId: line.id,
                designator: line.designator,
                namaPekerjaan: line.namaPekerjaan,
                satuan: line.satuan || 'Unit',
                hargaJasa: Number(line.hargaJasa) || 0,
                sisaVol: sisa,
                volAwal: sisa,
                hargaSubcont: hargaSub
            });
        }
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    removeBoqLineFromSubcontModal(boqLineId) {
        if (!Array.isArray(this.formSubcontBoq?.items)) return;
        this.formSubcontBoq.items = this.formSubcontBoq.items.filter(it => it.boqLineId !== boqLineId);
    },

    async saveSubcontBoqAllocation() {
        if (this.isSavingBoq) return;
        this.boqFormError = '';

        if (!this.selectedBoqProject) {
            this.boqFormError = 'Pilih Project terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        if (!this.formSubcontBoq.subcontId) {
            this.boqFormError = 'Pilih Tim Subcont Pelaksana terlebih dahulu.';
            this.showToast(this.boqFormError);
            return;
        }
        const items = Array.isArray(this.formSubcontBoq?.items) ? this.formSubcontBoq.items : [];
        if (items.length === 0) {
            this.boqFormError = 'Pilih minimal 1 item BoQ untuk dialokasikan ke Subcont.';
            this.showToast(this.boqFormError);
            return;
        }
        for (const it of items) {
            const v = Number(String(it.volAwal ?? '').replace(',', '.'));
            if (!Number.isFinite(v) || v <= 0) {
                this.boqFormError = 'Volume alokasi untuk designator "' + it.designator + '" harus lebih besar dari 0.';
                this.showToast(this.boqFormError);
                return;
            }
        }

        if (!supabaseClient && this.supaConfigForm?.url && this.supaConfigForm?.anonKey) {
            supabaseClient = createSupabaseInstance(this.supaConfigForm.url, this.supaConfigForm.anonKey);
        }

        const prj = this.getProjectByCode(this.selectedBoqProject);
        let subAdded = false;
        if (prj) {
            if (!Array.isArray(prj.subcontIds)) prj.subcontIds = [];
            if (!prj.subcontIds.includes(this.formSubcontBoq.subcontId)) {
                prj.subcontIds.push(this.formSubcontBoq.subcontId);
                subAdded = true;
            }
        }

        const baseTs = Date.now();
        let newSboqs = items.map((it, idx) => ({
            id: 'SBOQ-' + baseTs + '-' + idx,
            kodeProject: this.selectedBoqProject,
            subcontId: this.formSubcontBoq.subcontId,
            designator: it.designator,
            namaPekerjaan: it.namaPekerjaan,
            satuan: it.satuan || 'Unit',
            hargaSubcont: Number(it.hargaSubcont) || 0,
            volAwal: Number(String(it.volAwal ?? '').replace(',', '.')) || 0,
            volAkhir: 0
        }));

        this.isSavingBoq = true;
        this.isLocalPushing = true;
        this.isSyncingSupabase = true;

        try {
            if (supabaseClient) {
                if (subAdded && prj) await this.updateProjectDirect(prj);
                let dbRows = newSboqs.map(row => this.mapSubcontBoqToDb(row));
                let saved;
                try {
                    saved = await this.upsertRows('subcont_boq_lines', dbRows, 'id');
                } catch (firstErr) {
                    const errMsg = String(firstErr?.message || firstErr || '').toLowerCase();
                    if (errMsg.includes('uuid') || errMsg.includes('22p02')) {
                        newSboqs = newSboqs.map(row => ({ ...row, id: this.generateUuidFallback() }));
                        dbRows = newSboqs.map(row => this.mapSubcontBoqToDb(row));
                        saved = await this.upsertRows('subcont_boq_lines', dbRows, 'id');
                    } else {
                        throw firstErr;
                    }
                }
                if (Array.isArray(saved) && saved.length > 0) {
                    newSboqs = saved.map(r => this.mapSubcontBoqFromDb(r));
                }
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            }

            if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
            this.subcontBoqLines.push(...newSboqs);
            this.boqFormError = '';
            this.activeModal = '';
            this.showToast(newSboqs.length + ' item pekerjaan berhasil dialokasikan & tersimpan ke Supabase!');
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
        } catch (err) {
            console.error('saveSubcontBoqAllocation error:', err);
            this.boqFormError = 'Gagal simpan alokasi subcont: ' + (err.message || err);
            this.showToast(this.boqFormError);
        } finally {
            this.isSavingBoq = false;
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeSubcontBoqLine(id) {
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('subcont_boq_lines', 'id', id);
            }
            this.subcontBoqLines = (this.subcontBoqLines || []).filter(x => x.id !== id);
            this.showToast('Alokasi item subcont dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus item subcont: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- ACTIONS: REKON SUBCONT & SISA TAGIHAN ---
    openProjectRekonTab(kodeProject) {
        this.selectedRekonProject = kodeProject;
        this.selectedRekonSubcont = 'ALL';
        this.switchTab('prj-rekon');
    },

    onRekonProjectChange() {
        this.selectedRekonSubcont = 'ALL';
    },

    getRekonJasaRows() {
        return (this.subcontBoqLines || [])
            .filter(s => {
                if (s.kodeProject !== this.selectedRekonProject) return false;
                if (this.selectedRekonSubcont !== 'ALL' && s.subcontId !== this.selectedRekonSubcont) return false;
                return true;
            })
            .map(s => {
                const volAwal = Number(s.volAwal) || 0;
                const volRekon = Number(s.volAkhir) || 0;
                const hargaSubcont = Number(s.hargaSubcont) || 0;
                const volTambah = volRekon > volAwal ? (volRekon - volAwal) : 0;
                const volKurang = volRekon < volAwal ? (volAwal - volRekon) : 0;
                const nilaiAwal = volAwal * hargaSubcont;
                const nilaiRekon = volRekon * hargaSubcont;
                const nilaiSelisih = nilaiRekon - nilaiAwal;
                return {
                    ...s,
                    volAwal,
                    volRekon,
                    volTambah,
                    volKurang,
                    hargaSubcont,
                    nilaiAwal,
                    nilaiRekon,
                    nilaiSelisih
                };
            });
    },

    getFilteredRekonMaterials() {
        return (this.rekonMaterials || []).filter(m => {
            if (m.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && m.subcontId !== this.selectedRekonSubcont) return false;
            return true;
        });
    },

    calcMaterialSelisih(m) {
        const ambil = Number(m.qtyAmbil) || 0;
        const terpasang = Number(m.qtyTerpasang) || 0;
        const ret = Number(m.qtyReturn) || 0;
        return Math.max(0, ambil - (terpasang + ret));
    },

    calcMaterialPotongan(m) {
        return this.calcMaterialSelisih(m) * (Number(m.hargaSatuan) || 0);
    },

    getFilteredRekonInvoices() {
        return (this.subcontInvoices || []).filter(inv => {
            if (inv.kodeProject !== this.selectedRekonProject) return false;
            if (this.selectedRekonSubcont !== 'ALL' && inv.subcontId !== this.selectedRekonSubcont) return false;
            return true;
        });
    },

    getRekonSummary() {
        const rows = this.getRekonJasaRows();
        const mats = this.getFilteredRekonMaterials();
        const invs = this.getFilteredRekonInvoices();

        const volAwalTotal = rows.reduce((s, r) => s + r.volAwal, 0);
        const volTambahTotal = rows.reduce((s, r) => s + r.volTambah, 0);
        const volKurangTotal = rows.reduce((s, r) => s + r.volKurang, 0);
        const volRekonTotal = rows.reduce((s, r) => s + r.volRekon, 0);
        const sisaVolumeTotal = rows.reduce((s, r) => s + Math.max(0, r.volAwal - r.volRekon), 0);

        const nilaiKontrakAwal = rows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = rows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = rows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const nilaiTambahKurang = nilaiTambah - nilaiKurang;
        const totalJasaRekon = rows.reduce((s, r) => s + r.nilaiRekon, 0);

        const potonganMaterial = mats.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDicairkan = invs.filter(i => i.status === 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const totalMasihProses = invs.filter(i => i.status !== 'Paid').reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const totalSudahDitagih = totalSudahDicairkan + totalMasihProses;
        const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;

        return {
            volAwalTotal,
            volTambahTotal,
            volKurangTotal,
            volRekonTotal,
            sisaVolumeTotal,
            nilaiKontrakAwal,
            nilaiTambah,
            nilaiKurang,
            nilaiTambahKurang,
            totalJasaRekon,
            potonganMaterial,
            totalSudahDicairkan,
            totalMasihProses,
            totalSudahDitagih,
            sisaTagihanSubcont
        };
    },

    openRekonAdjustModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        this.modalTitle = 'Input Hasil Rekon Jasa & Pekerjaan Tambah / Kurang';
        this.formRekonAdjust = {
            subcontId: defaultSub,
            mode: 'existing',
            subcontBoqLineId: '',
            designator: '',
            namaPekerjaan: '',
            satuan: 'Meter',
            volAwalRef: 0,
            volRekonBaru: 0,
            hargaSubcont: 0
        };
        this.activeModal = 'rekon-adjust';
    },

    openQuickEditRekonVol(row) {
        this.modalTitle = 'Update Volume Hasil Rekon • ' + row.designator;
        this.formRekonAdjust = {
            subcontId: row.subcontId,
            mode: 'existing',
            subcontBoqLineId: row.id,
            designator: row.designator,
            namaPekerjaan: row.namaPekerjaan,
            satuan: row.satuan,
            volAwalRef: row.volAwal,
            volRekonBaru: row.volRekon,
            hargaSubcont: row.hargaSubcont
        };
        this.activeModal = 'rekon-adjust';
    },

    onSelectExistingLineForRekon() {
        const line = (this.subcontBoqLines || []).find(x => x.id === this.formRekonAdjust.subcontBoqLineId);
        if (!line) return;
        this.formRekonAdjust.volAwalRef = Number(line.volAwal) || 0;
        this.formRekonAdjust.volRekonBaru = Number(line.volAkhir) || 0;
    },

    async saveRekonAdjust() {
        try {
            if (this.formRekonAdjust.mode === 'existing') {
                const line = (this.subcontBoqLines || []).find(x => x.id === this.formRekonAdjust.subcontBoqLineId);
                if (!line) return;

                const prevTotalSubVol = (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === this.selectedRekonProject && s.designator === line.designator)
                    .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
                const mainBoq = (this.projectBoqLines || []).find(b => b.kodeProject === this.selectedRekonProject && b.designator === line.designator);
                const existingInternalVol = mainBoq ? Math.max(0, (Number(mainBoq.volAkhir) || 0) - prevTotalSubVol) : 0;

                line.volAkhir = Number(this.formRekonAdjust.volRekonBaru) || 0;

                const newTotalSubVol = (this.subcontBoqLines || [])
                    .filter(s => s.kodeProject === this.selectedRekonProject && s.designator === line.designator)
                    .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
                if (mainBoq) mainBoq.volAkhir = newTotalSubVol + existingInternalVol;
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(line)], 'id');
                    if (mainBoq) await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(mainBoq)], 'id');
                }
                this.showToast('Volume hasil rekon item ' + line.designator + ' tersimpan.');
            } else {
                if (!this.formRekonAdjust.subcontId) return;
                const newExtra = {
                    id: 'SBOQ-' + Date.now(),
                    kodeProject: this.selectedRekonProject,
                    subcontId: this.formRekonAdjust.subcontId,
                    designator: this.formRekonAdjust.designator,
                    namaPekerjaan: this.formRekonAdjust.namaPekerjaan,
                    satuan: this.formRekonAdjust.satuan || 'Meter',
                    hargaSubcont: Number(this.formRekonAdjust.hargaSubcont) || 0,
                    volAwal: 0,
                    volAkhir: Number(this.formRekonAdjust.volRekonBaru) || 0,
                    isExtraWork: true
                };
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(newExtra)], 'id');
                }
                if (!Array.isArray(this.subcontBoqLines)) this.subcontBoqLines = [];
                this.subcontBoqLines.push(newExtra);
                this.showToast('Item pekerjaan tambah baru tersimpan.');
            }
            this.activeModal = '';
        } catch (err) {
            this.showToast('Gagal simpan rekon jasa: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openRekonMaterialModal() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const defaultSub = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        this.modalTitle = 'Input Rekonsiliasi Material & Pemotongan Selisih';
        this.formRekonMat = {
            subcontId: defaultSub,
            kodeBarang: this.masterBarang?.[0]?.kodeBarang || '',
            qtyAmbil: 0,
            qtyTerpasang: 0,
            qtyReturn: 0,
            hargaSatuan: 0,
            keterangan: ''
        };
        this.onRekonMatSelectionChange();
        this.activeModal = 'rekon-material';
    },

    onRekonMatSelectionChange() {
        if (typeof this.getWarehouseSubcontMaterialStats !== 'function') {
            this.rekonMatWarehouseRef = { qtyAmbil: 0, qtyReturn: 0, sisaLapangan: 0, hasData: false };
            return;
        }
        const st = this.getWarehouseSubcontMaterialStats(
            this.selectedRekonProject,
            this.formRekonMat.subcontId,
            this.formRekonMat.kodeBarang
        );
        const hasData = st.qtyAmbil > 0 || st.qtyReturn > 0;
        this.rekonMatWarehouseRef = { ...st, hasData };
        if (hasData) {
            this.formRekonMat.qtyAmbil = st.qtyAmbil;
            this.formRekonMat.qtyReturn = st.qtyReturn;
        }
    },

    pullRekonMatFromWarehouse() {
        if (!this.rekonMatWarehouseRef?.hasData) {
            this.showToast('Belum ada catatan BAST Gudang untuk material & subcont ini.');
            return;
        }
        this.formRekonMat.qtyAmbil = this.rekonMatWarehouseRef.qtyAmbil;
        this.formRekonMat.qtyReturn = this.rekonMatWarehouseRef.qtyReturn;
        this.showToast('Qty Ambil & Return ditarik dari data BAST Warehouse.');
    },

    async saveRekonMaterial() {
        const brg = (this.masterBarang || []).find(b => b.kodeBarang === this.formRekonMat.kodeBarang);
        const newMat = {
            id: 'RMAT-' + Date.now(),
            kodeProject: this.selectedRekonProject,
            subcontId: this.formRekonMat.subcontId,
            kodeBarang: this.formRekonMat.kodeBarang,
            namaBarang: brg ? brg.namaBarang : this.formRekonMat.kodeBarang,
            satuan: brg ? brg.sat : 'Unit',
            qtyAmbil: Number(this.formRekonMat.qtyAmbil) || 0,
            qtyTerpasang: Number(this.formRekonMat.qtyTerpasang) || 0,
            qtyReturn: Number(this.formRekonMat.qtyReturn) || 0,
            hargaSatuan: Number(this.formRekonMat.hargaSatuan) || 0,
            keterangan: this.formRekonMat.keterangan
        };
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('rekon_materials', [this.mapRekonMaterialToDb(newMat)], 'id');
            }
            if (!Array.isArray(this.rekonMaterials)) this.rekonMaterials = [];
            this.rekonMaterials.push(newMat);
            this.activeModal = '';
            this.showToast('Data rekonsiliasi material tersimpan ke Supabase.');
        } catch (err) {
            this.showToast('Gagal simpan rekon material: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async removeRekonMaterial(id) {
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('rekon_materials', 'id', id);
            }
            this.rekonMaterials = (this.rekonMaterials || []).filter(m => m.id !== id);
            this.showToast('Baris rekon material dihapus.');
        } catch (err) {
            this.showToast('Gagal hapus rekon material: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openSubcontInvoiceModalForRekon() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.selectedRekonProject);
        const subId = this.selectedRekonSubcont !== 'ALL'
            ? this.selectedRekonSubcont
            : ((prj && prj.subcontIds && prj.subcontIds.length) ? prj.subcontIds[0] : '');
        const sisa = Math.max(0, this.getRekonSummary().sisaTagihanSubcont);
        this.modalTitle = 'Ajukan Sisa Tagihan Hasil Rekon ke Accounting';
        this.formSubcontInv = {
            kodeProject: this.selectedRekonProject,
            subcontId: subId,
            noInvoice: 'INV-REKON-' + ((this.subcontInvoices?.length || 0) + 1).toString().padStart(3, '0'),
            termin: 'Pelunasan Hasil Rekon Akhir (100%)',
            nominal: sisa,
            attachmentUrl: '',
            attachmentName: ''
        };
        this.activeModal = 'subcont-inv';
    },

    // --- FILTER, SORTING & PAGINATION RINGAN MASTER PROJECT ---
    getMasterProjectYears() {
        const years = new Set();
        (this.masterProject || []).forEach(p => {
            if (p && p.masa && typeof p.masa === 'string' && p.masa.length >= 4) {
                const yr = p.masa.slice(0, 4);
                if (/^\d{4}$/.test(yr)) years.add(yr);
            }
        });
        return Array.from(years).sort((a, b) => b.localeCompare(a));
    },

    resetMasterProjectFilters() {
        this.masterProjectSearchName = '';
        this.masterProjectFilterMonth = 'ALL';
        this.masterProjectFilterYear = 'ALL';
        this.masterProjectSortMasa = 'NONE';
        this.masterProjectDisplayLimit = 30;
    },

    getFilteredMasterProjects() {
        const list = Array.isArray(this.masterProject) ? [...this.masterProject] : [];
        const queryName = (this.masterProjectSearchName || '').trim().toLowerCase();
        const selMonth = this.masterProjectFilterMonth || 'ALL';
        const selYear = this.masterProjectFilterYear || 'ALL';
        const sortMode = this.masterProjectSortMasa || 'NONE';

        const filtered = list.filter(prj => {
            if (!prj) return false;

            if (queryName) {
                const nameMatch = (prj.projectName || '').toLowerCase().includes(queryName)
                    || (prj.kodeProject || '').toLowerCase().includes(queryName)
                    || (prj.noPO || '').toLowerCase().includes(queryName);
                if (!nameMatch) return false;
            }

            const masaStr = typeof prj.masa === 'string' ? prj.masa : '';
            const parts = masaStr.split('-');
            const prjYear = parts[0] || '';
            const prjMonth = parts[1] || '';

            if (selYear !== 'ALL' && prjYear !== selYear) {
                return false;
            }

            if (selMonth !== 'ALL' && prjMonth !== selMonth) {
                return false;
            }

            return true;
        });

        if (sortMode === 'ASC' || sortMode === 'DESC') {
            filtered.sort((a, b) => {
                const ma = a?.masa || '';
                const mb = b?.masa || '';

                if (!ma && !mb) return 0;
                if (!ma) return 1;
                if (!mb) return -1;

                const ymA = ma.slice(0, 7);
                const ymB = mb.slice(0, 7);
                const cmp = ymA !== ymB ? ymA.localeCompare(ymB) : ma.localeCompare(mb);
                return sortMode === 'ASC' ? cmp : -cmp;
            });
        }

        return filtered;
    },

    getVisibleMasterProjects() {
        const all = this.getFilteredMasterProjects();
        return all.slice(0, this.masterProjectDisplayLimit || 30);
    },

    loadMoreMasterProjects() {
        this.masterProjectDisplayLimit = (this.masterProjectDisplayLimit || 30) + 30;
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    },

    showAllMasterProjects() {
        this.masterProjectDisplayLimit = this.getFilteredMasterProjects().length || 9999;
        this.$nextTick(() => {
            if (window.lucide) lucide.createIcons();
        });
    }
};
