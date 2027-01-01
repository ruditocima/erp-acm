window.ACM_ModulesDocuments = {
    getSpkDisplayDesignator(designator) {
        const raw = (designator || '').trim();
        if (!raw) return '';
        const map = {
            'PU-S7.2-5-I': 'PU-S7.2-5',
            'PU-S7.3-I': 'PU-S7.3',
            'PU-S7.4-I': 'PU-S7.4',
            'PU-S9.4-I': 'PU-S9.4',
            'ADSS-24D': 'ADSS-24',
            'ADSS-36D': 'ADSS-36',
            'ADSS-48D': 'ADSS-48',
            'ADSS-72D': 'ADSS-72',
            'ADSS-96D': 'ADSS-96',
            'ADSS-144D': 'ADSS-144',
            'ADSS-288D': 'ADSS-288'
        };
        return map[raw.toUpperCase()] || raw;
    },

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

    // --- CEK KUNCI BA REKON YANG SUDAH APPROVED (TIDAK BISA REKON ULANG / UBAH DATA) ---
    getApprovedBaRekonDoc(kodeProject, subcontId, segmen = '') {
        if (!kodeProject || !subcontId || !Array.isArray(this.baRekonDocuments)) return null;
        const targetSeg = (segmen || '').trim();
        return this.baRekonDocuments.find(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            (d.segmen || '').trim() === targetSeg &&
            d.status === 'Approved'
        ) || null;
    },

    isBaRekonApproved(kodeProject, subcontId, segmen = '') {
        return Boolean(this.getApprovedBaRekonDoc(kodeProject, subcontId, segmen));
    },

    // --- SPK SUBCONT (TERPISAH PER KODE PROJECT + SUBCONT + SEGMEN/FDT) ---
    getActiveSpkForProjectSubcont(kodeProject, subcontId, segmen = '') {
        if (!kodeProject || !subcontId || !Array.isArray(this.spkDocuments)) return null;
        const targetSeg = (segmen || '').trim();
        const matches = this.spkDocuments.filter(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            (d.segmen || '').trim() === targetSeg &&
            d.status !== 'Rejected'
        );
        if (matches.length > 0) return matches[0];
        const anyMatches = this.spkDocuments.filter(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            (d.segmen || '').trim() === targetSeg
        );
        return anyMatches[0] || null;
    },

    getSpkDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.spkDocuments)) return [];
        return this.spkDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextSpkNumber(subcontId, dateStr = '', existingList = null, segmen = '') {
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

        const cleanSeg = (segmen || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const segSuffix = cleanSeg ? ('-' + cleanSeg) : '';

        let seqNumber = maxSeq + 1;
        let noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}${segSuffix}`;
        while (usedNumbers.has(noSpk.toUpperCase())) {
            seqNumber += 1;
            noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}${segSuffix}`;
        }

        return { seqPeriod: yymm, seqNumber, noSpk };
    },

    regenerateSpkAutoNumber() {
        if (!this.spkDraft || !['NEW', 'Draft', 'Rejected'].includes(this.spkDraft.status)) return;
        const gen = this.generateNextSpkNumber(this.spkDraft.subcontId, this.spkDraft.tanggal, null, this.spkDraft.segmen || '');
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
        const groups = this.getProjectSpkGroups(this.selectedBoqProject);
        const prj = this.getProjectByCode(this.selectedBoqProject);
        const subIds = prj?.subcontIds || [];
        if (groups.length === 0 && subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont.');
            return;
        }

        const selSub = this.selectedBoqSubcontFilter !== 'ALL' ? this.selectedBoqSubcontFilter : '';
        const selSeg = this.selectedBoqSegmenFilter !== 'ALL' ? this.selectedBoqSegmenFilter : '';

        let matched = null;
        if (selSub && selSeg) {
            matched = groups.find(g => g.subcontId === selSub && g.segmen === selSeg);
        } else if (selSub) {
            matched = groups.find(g => g.subcontId === selSub);
        } else if (selSeg) {
            matched = groups.find(g => g.segmen === selSeg);
        }
        if (!matched) matched = groups[0];

        const targetSubId = matched ? matched.subcontId : subIds[0];
        const targetSegmen = matched ? matched.segmen : selSeg;
        this.openSpkPreviewModal(this.selectedBoqProject, targetSubId, false, targetSegmen);
    },

    openSpkPreviewModal(kodeProject, subcontId, forceNew = false, segmen = '') {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const cleanSegmen = (segmen || '').trim();
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const liveItems = this.getSubcontBoqLines(kodeProject, subcontId, cleanSegmen) || [];
        const liveTotal = liveItems.reduce((s, it) => s + ((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0)), 0);

        this.rejectDocBox = { show: false, type: '', reason: '' };
        const existing = !forceNew ? this.getActiveSpkForProjectSubcont(kodeProject, subcontId, cleanSegmen) : null;

        if (existing) {
            const useLive = existing.status === 'Draft' || existing.status === 'Rejected';
            const rawItems = useLive && liveItems.length > 0
                ? liveItems
                : ((Array.isArray(existing.items) && existing.items.length > 0) ? existing.items : liveItems);
            const items = this.sortBoqItemsByKhsId(rawItems, prj.kodeProject);
            const totalNilai = useLive && liveItems.length > 0 ? liveTotal : (Number(existing.totalNilai) || liveTotal);

            this.spkDraft = {
                ...existing,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                segmen: cleanSegmen,
                items,
                totalNilai,
                isForcedNew: false,
                _autoNoSpk: existing.noSpk
            };
        } else {
            const today = new Date().toISOString().split('T')[0];
            const gen = this.generateNextSpkNumber(subcontId, today, null, cleanSegmen);
            this.spkDraft = {
                id: '',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                subcontName: sub ? sub.name : subcontId,
                subcontArea: sub ? sub.area : prj.region,
                segmen: cleanSegmen,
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
                createdByJabatan: '',
                createdAt: '',
                approvedBy: '',
                approvedById: '',
                approvedByRole: '',
                approvedByJabatan: '',
                approvedAt: '',
                rejectedBy: '',
                rejectedReason: '',
                notes: ''
            };
        }

        this.modalTitle = 'Surat Perintah Kerja (SPK) Subcont • ' + this.spkDraft.noSpk + (cleanSegmen ? ' [' + cleanSegmen + ']' : '');
        this.activeModal = 'spk-preview';
        this.scheduleIconRefresh();
    },

    refreshSpkDraftData() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, false, this.spkDraft.segmen || '');
    },

    createNewSpkRevision() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, true, this.spkDraft.segmen || '');
        this.showToast('Draft SPK Baru / Adendum disiapkan dengan nomor urut baru.');
    },

    async saveOrSubmitSpk(targetStatus = 'Draft') {
        if (!this.canCreateOrEditSpk()) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin membuat atau mengubah SPK.');
            return;
        }
        if (this.isSavingSpk) return;
        const d = this.spkDraft;
        if (!d || !d.kodeProject || !d.subcontId) return;

        const cleanNoSpk = (d.noSpk || '').trim();
        const cleanSegmen = (d.segmen || '').trim();
        if (!cleanNoSpk) {
            this.showToast('Nomor SPK tidak boleh kosong.');
            return;
        }
        if (!Array.isArray(d.items) || d.items.length === 0) {
            this.showToast('Belum ada item BoQ untuk subcont' + (cleanSegmen ? ' (' + cleanSegmen + ')' : '') + ' ini.');
            return;
        }

        const isNew = !d.id;
        const isCustomNo = cleanNoSpk !== (d._autoNoSpk || '');

        if ((this.spkDocuments || []).some(x => (x.noSpk || '').toLowerCase() === cleanNoSpk.toLowerCase() && x.id !== d.id)) {
            this.showToast('Nomor SPK "' + cleanNoSpk + '" sudah digunakan dokumen lain! Gunakan tombol Auto.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const fallbackPeriod = String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const isSubmittingForApproval = targetStatus === 'Pending Approval' && d.status !== 'Pending Approval';
        const doc = {
            id: d.id || ('SPKDOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            noSpk: cleanNoSpk,
            seqPeriod: d.seqPeriod || fallbackPeriod,
            seqNumber: Number(d.seqNumber) || 1,
            kodeProject: d.kodeProject,
            projectName: d.projectName,
            noPO: d.noPO || '-',
            region: d.region || '',
            subcontId: d.subcontId,
            subcontName: d.subcontName,
            subcontArea: d.subcontArea || '',
            segmen: cleanSegmen,
            tanggal: d.tanggal || new Date().toISOString().split('T')[0],
            durasiKerja: d.durasiKerja || '30 Hari Kalender',
            items: JSON.parse(JSON.stringify(d.items)),
            totalNilai: Number(d.totalNilai) || 0,
            status: targetStatus,
            createdBy: d.createdBy || this.currentUser || 'Project User',
            createdById: d.createdById || this.currentUserId || '',
            createdByRole: d.createdByRole || this.currentRole || 'Project Manager',
            createdByJabatan: d.createdByJabatan || this.userJabatan || d.createdByRole || this.currentRole || '',
            createdAt: isSubmittingForApproval ? nowStr : (d.createdAt || nowStr),
            approvedBy: '',
            approvedById: '',
            approvedByRole: '',
            approvedByJabatan: '',
            approvedAt: '',
            rejectedBy: '',
            rejectedReason: '',
            notes: d.notes || ''
        };

        this.isSavingSpk = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;

                const { data: freshRows, error: freshErr } = await supabaseClient
                    .from('spk_documents')
                    .select('id, no_spk, seq_period, seq_number, kode_project, subcont_id, segmen, status')
                    .order('seq_period', { ascending: false })
                    .order('seq_number', { ascending: false })
                    .limit(1000);

                if (freshErr) {
                    throw new Error('Tabel spk_documents belum siap di Supabase: ' + freshErr.message);
                }

                const dupNo = (freshRows || []).find(r => (r.no_spk || '').toLowerCase() === doc.noSpk.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) {
                        throw new Error('Nomor SPK "' + doc.noSpk + '" sudah terdaftar di Supabase! Gunakan nomor lain atau klik Auto.');
                    } else {
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, freshRows, doc.segmen);
                        doc.seqPeriod = gen.seqPeriod;
                        doc.seqNumber = gen.seqNumber;
                        doc.noSpk = gen.noSpk;
                    }
                }

                let attempts = 0;
                let savedRow = null;
                while (attempts < 5) {
                    attempts++;
                    let dbRow = this.mapSpkDocToDb(doc);
                    let { data, error } = await supabaseClient
                        .from('spk_documents')
                        .upsert(dbRow, { onConflict: 'id' })
                        .select()
                        .single();

                    if (error && String(error.message || '').includes('_jabatan')) {
                        const { created_by_jabatan, approved_by_jabatan, ...legacyRow } = dbRow;
                        const retry = await supabaseClient
                            .from('spk_documents')
                            .upsert(legacyRow, { onConflict: 'id' })
                            .select()
                            .single();
                        data = retry.data;
                        error = retry.error;
                    }

                    if (!error) {
                        savedRow = data;
                        break;
                    }

                    if (error.code === '23505' && !isCustomNo) {
                        const { data: latestDocs } = await supabaseClient
                            .from('spk_documents')
                            .select('id, no_spk, seq_period, seq_number')
                            .order('seq_period', { ascending: false })
                            .order('seq_number', { ascending: false })
                            .limit(1000);
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, latestDocs || [], doc.segmen);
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
                    if (!mapped.createdByJabatan) mapped.createdByJabatan = doc.createdByJabatan;
                    Object.assign(doc, mapped);
                }
            }

            if (!Array.isArray(this.spkDocuments)) this.spkDocuments = [];
            const idx = this.spkDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.spkDocuments[idx] = doc;
            else this.spkDocuments.unshift(doc);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.spkDraft = { ...doc, _autoNoSpk: doc.noSpk, isForcedNew: false };
            this.modalTitle = 'Surat Perintah Kerja (SPK) Subcont • ' + doc.noSpk + (doc.segmen ? ' [' + doc.segmen + ']' : '');

            if (targetStatus === 'Pending Approval') {
                const isPmCreator = (doc.createdByRole === 'Project Manager' || doc.createdByRole === 'Project' || this.getNormalizedRoleKey() === 'PM');
                const creatorLabel = doc.createdByJabatan || doc.createdByRole;
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'SPK_SUBMITTED',
                    title: 'Pengajuan Approval SPK: ' + doc.noSpk + ' (' + doc.subcontName + (doc.segmen ? ' • ' + doc.segmen : '') + ')',
                    nominal: doc.totalNilai,
                    detail: 'Project: ' + doc.kodeProject + (doc.segmen ? ' [' + doc.segmen + ']' : '') + ' • Diajukan oleh: ' + doc.createdBy + ' (' + creatorLabel + ') • Menunggu: ' + this.getSpkApproverLabel(doc),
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
            this.scheduleIconRefresh();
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
        const approverJabatan = (this.userJabatan || '').trim() || this.currentRole || 'Approver';
        const updated = {
            ...d,
            status: 'Approved',
            approvedBy: this.currentUser || 'Approver',
            approvedById: this.currentUserId || '',
            approvedByRole: this.currentRole || 'Approver',
            approvedByJabatan: approverJabatan,
            approvedAt: nowStr,
            rejectedBy: '',
            rejectedReason: ''
        };

        this.isSavingSpk = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let dbRow = this.mapSpkDocToDb(updated);
                let { data, error } = await supabaseClient
                    .from('spk_documents')
                    .update(dbRow)
                    .eq('id', updated.id)
                    .eq('status', 'Pending Approval')
                    .select()
                    .maybeSingle();

                if (error && String(error.message || '').includes('_jabatan')) {
                    const { created_by_jabatan, approved_by_jabatan, ...legacyRow } = dbRow;
                    const retry = await supabaseClient
                        .from('spk_documents')
                        .update(legacyRow)
                        .eq('id', updated.id)
                        .eq('status', 'Pending Approval')
                        .select()
                        .maybeSingle();
                    data = retry.data;
                    error = retry.error;
                }
                if (error) throw error;
                if (!data) {
                    await this.pullTablesFromSupabase(['spk_documents'], false);
                    throw new Error('SPK ini sudah diproses oleh approver lain.');
                }
            }
            if (!Array.isArray(this.spkDocuments)) this.spkDocuments = [];
            const idx = this.spkDocuments.findIndex(x => x.id === updated.id);
            if (idx !== -1) this.spkDocuments[idx] = updated;
            else this.spkDocuments.unshift(updated);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.spkDraft = { ...updated, _autoNoSpk: updated.noSpk };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'SPK_APPROVED',
                title: 'SPK Disetujui (Approved): ' + updated.noSpk,
                nominal: updated.totalNilai,
                detail: 'Project: ' + updated.kodeProject + (updated.segmen ? ' [' + updated.segmen + ']' : '') + ' • Disetujui oleh: ' + updated.approvedBy + ' (' + approverJabatan + ')',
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
            this.scheduleIconRefresh();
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
        const rejecterJabatan = (this.userJabatan || '').trim() || this.currentRole || '';

        if (this.rejectDocBox.type === 'SPK') {
            if (!this.canApproveSpkDoc(this.spkDraft)) {
                this.showToast('Akses ditolak: Anda tidak berhak menolak SPK ini.');
                return;
            }
            if (this.isSavingSpk) return;
            const d = this.spkDraft;
            const updated = {
                ...d,
                status: 'Rejected',
                rejectedBy: (this.currentUser || 'Approver') + (rejecterJabatan ? ' (' + rejecterJabatan + ')' : ''),
                rejectedReason: reason
            };
            this.isSavingSpk = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('spk_documents', [this.mapSpkDocToDb(updated)], 'id');
                }
                if (!Array.isArray(this.spkDocuments)) this.spkDocuments = [];
                const idx = this.spkDocuments.findIndex(x => x.id === updated.id);
                if (idx !== -1) this.spkDocuments[idx] = updated;
                else this.spkDocuments.unshift(updated);

                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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
            if (!this.canApproveBaRekonL1(this.rekonPdfDraft) && !this.canApproveBaRekonL2(this.rekonPdfDraft)) {
                this.showToast('Akses ditolak: Anda tidak berhak menolak BA Rekon ini.');
                return;
            }
            if (this.isSavingBaRekon) return;
            const d = this.rekonPdfDraft;
            const updated = {
                ...d,
                status: 'Rejected',
                rejectedBy: (this.currentUser || 'Approver') + (rejecterJabatan ? ' (' + rejecterJabatan + ')' : ''),
                rejectedReason: reason
            };
            this.isSavingBaRekon = true;
            try {
                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('ba_rekon_documents', [this.mapBaRekonDocToDb(updated)], 'id');
                }
                if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
                const idx = this.baRekonDocuments.findIndex(x => x.id === updated.id);
                if (idx !== -1) this.baRekonDocuments[idx] = updated;
                else this.baRekonDocuments.unshift(updated);

                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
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

    _runSafePrint(mode, docTitle) {
        if (docTitle) {
            document.title = docTitle.replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = mode;
        const cleanup = () => {
            this.printMode = '';
            document.title = 'ACM-ERP | Integrated System';
            window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(cleanup, 4000);
            }, 180);
        });
    },

    async executePrintSpk() {
        if (typeof this.downloadSpkPdf === 'function') {
            await this.downloadSpkPdf(this.spkDraft);
            return;
        }
        this._runSafePrint('spk', this.spkDraft?.noSpk || 'SPK_Subcont');
    },

    // --- BA REKON SUBCONT (TERPISAH PER KODE PROJECT + SUBCONT + SEGMEN/FDT) ---
    getActiveBaRekonForProjectSubcont(kodeProject, subcontId, segmen = '') {
        if (!kodeProject || !subcontId || !Array.isArray(this.baRekonDocuments)) return null;
        const targetSeg = (segmen || '').trim();
        const matches = this.baRekonDocuments.filter(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            (d.segmen || '').trim() === targetSeg &&
            d.status !== 'Rejected'
        );
        if (matches.length > 0) {
            return matches.find(d => d.status === 'Approved') || matches[0];
        }
        const anyMatches = this.baRekonDocuments.filter(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            (d.segmen || '').trim() === targetSeg
        );
        return anyMatches[0] || null;
    },

    getBaRekonDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.baRekonDocuments)) return [];
        return this.baRekonDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextBaRekonNumber(subcontId, matchedSpkNo = '', dateStr = '', existingList = null, segmen = '') {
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

        const cleanSeg = (segmen || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const segSuffix = cleanSeg ? ('-' + cleanSeg) : '';

        let seqNumber = maxSeq + 1;
        let noBaRekon = matchedSpkNo ? ('REKON-' + matchedSpkNo) : `REKON-${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}${segSuffix}`;

        while (usedNumbers.has(noBaRekon.toUpperCase())) {
            noBaRekon = `REKON-${yymm}${String(seqNumber).padStart(3, '0')}-${subcontId}${segSuffix}`;
            if (usedNumbers.has(noBaRekon.toUpperCase())) {
                seqNumber += 1;
            }
        }

        return { seqPeriod: yymm, seqNumber, noBaRekon };
    },

    regenerateBaRekonAutoNumber() {
        if (!this.rekonPdfDraft || !['NEW', 'Draft', 'Rejected'].includes(this.rekonPdfDraft.status)) return;
        const seg = this.rekonPdfDraft.segmen || '';
        const activeSpk = this.getActiveSpkForProjectSubcont(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, seg);
        const gen = this.generateNextBaRekonNumber(
            this.rekonPdfDraft.subcontId,
            activeSpk ? activeSpk.noSpk : '',
            this.rekonPdfDraft.tanggal,
            null,
            seg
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
        const groups = this.getProjectSpkGroups(this.selectedRekonProject);
        if (groups.length === 0 && subIds.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont untuk direkon.');
            return;
        }

        const selSub = this.selectedRekonSubcont !== 'ALL' ? this.selectedRekonSubcont : '';
        const selSeg = this.selectedRekonSegmen !== 'ALL' ? this.selectedRekonSegmen : '';

        let matched = null;
        if (selSub && selSeg) {
            matched = groups.find(g => g.subcontId === selSub && g.segmen === selSeg);
        } else if (selSub) {
            matched = groups.find(g => g.subcontId === selSub);
        } else if (selSeg) {
            matched = groups.find(g => g.segmen === selSeg);
        }
        if (!matched) matched = groups[0];

        const targetSubId = matched ? matched.subcontId : subIds[0];
        const targetSegmen = selSeg || (matched ? matched.segmen : '');

        if (forceNew && this.isBaRekonApproved(this.selectedRekonProject, targetSubId, targetSegmen)) {
            this.showToast('BA Rekon sudah Approved & terkunci permanen (tidak dapat rekon ulang).');
            forceNew = false;
        }

        this.rejectDocBox = { show: false, type: '', reason: '' };
        this.buildRekonPdfDraft(this.selectedRekonProject, targetSubId, forceNew, targetSegmen);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon + (targetSegmen ? ' [' + targetSegmen + ']' : '');
        this.activeModal = 'rekon-preview';
        this.scheduleIconRefresh();
    },

    refreshRekonPdfDraft() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, false, this.rekonPdfDraft.segmen || '');
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon + (this.rekonPdfDraft.segmen ? ' [' + this.rekonPdfDraft.segmen + ']' : '');
    },

    createNewBaRekonRevision() {
        if (!this.rekonPdfDraft) return;
        if (this.rekonPdfDraft.status === 'Approved' || this.isBaRekonApproved(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, this.rekonPdfDraft.segmen || '')) {
            this.showToast('BA Rekon sudah di-approve dan terkunci permanen (tidak dapat rekon ulang).');
            return;
        }
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, true, this.rekonPdfDraft.segmen || '');
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon + (this.rekonPdfDraft.segmen ? ' [' + this.rekonPdfDraft.segmen + ']' : '');
        this.showToast('Draft BA Rekon baru disiapkan dengan nomor unik.');
    },

    buildRekonPdfDraft(kodeProject, subcontId, forceNew = false, segmen = '') {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const cleanSegmen = (segmen || '').trim();
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const today = new Date().toISOString().split('T')[0];

        const liveJasaRows = this.sortBoqItemsByKhsId(this.subcontBoqLines || [], kodeProject)
            .filter(s => s.kodeProject === kodeProject && s.subcontId === subcontId && (cleanSegmen === '' ? (s.segmen || '').trim() === '' : (s.segmen || '').trim() === cleanSegmen))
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

        const liveMaterialRows = (this.rekonMaterials || []).filter(m =>
            m.kodeProject === kodeProject &&
            m.subcontId === subcontId &&
            (cleanSegmen === '' || (m.segmen || '').trim() === cleanSegmen || !(m.segmen || '').trim())
        );
        const invRows = (this.subcontInvoices || []).filter(i =>
            i.kodeProject === kodeProject &&
            i.subcontId === subcontId &&
            (cleanSegmen === '' || (i.segmen || '').trim() === cleanSegmen || !(i.segmen || '').trim())
        );

        const nilaiKontrakAwal = liveJasaRows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = liveJasaRows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = liveJasaRows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const totalJasaRekon = liveJasaRows.reduce((s, r) => s + r.nilaiRekon, 0);
        const potonganMaterial = liveMaterialRows.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDitagih = invRows.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;
        const liveSummary = { nilaiKontrakAwal, nilaiTambah, nilaiKurang, nilaiTambahKurang: nilaiTambah - nilaiKurang, totalJasaRekon, potonganMaterial, totalSudahDitagih, sisaTagihanSubcont };

        const approvedExisting = this.getApprovedBaRekonDoc(kodeProject, subcontId, cleanSegmen);
        const existing = approvedExisting || (!forceNew ? this.getActiveBaRekonForProjectSubcont(kodeProject, subcontId, cleanSegmen) : null);
        const activeSpk = this.getActiveSpkForProjectSubcont(kodeProject, subcontId, cleanSegmen);

        if (existing) {
            const useLive = existing.status === 'Draft' || existing.status === 'Rejected';
            this.rekonPdfDraft = {
                ...existing,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                segmen: cleanSegmen,
                jasaRows: useLive ? liveJasaRows : (existing.jasaRows?.length ? existing.jasaRows : liveJasaRows),
                materialRows: useLive ? liveMaterialRows : (existing.materialRows || liveMaterialRows),
                summary: useLive ? liveSummary : (existing.summary && Object.keys(existing.summary).length ? existing.summary : liveSummary),
                isForcedNew: false,
                _autoNoBaRekon: existing.noBaRekon
            };
        } else {
            const matchedSpkNo = activeSpk ? activeSpk.noSpk : '';
            const gen = this.generateNextBaRekonNumber(subcontId, matchedSpkNo, today, null, cleanSegmen);

            this.rekonPdfDraft = {
                id: '',
                spkId: activeSpk ? activeSpk.id : '',
                noSpk: matchedSpkNo || '(Belum ada SPK tersimpan)',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                subcontName: sub ? sub.name : subcontId,
                subcontArea: sub ? sub.area : prj.region,
                segmen: cleanSegmen,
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
                createdByJabatan: '',
                createdAt: '',
                approvedL1By: '',
                approvedL1Id: '',
                approvedL1Role: '',
                approvedL1Jabatan: '',
                approvedL1At: '',
                approvedL2By: '',
                approvedL2Id: '',
                approvedL2Role: '',
                approvedL2Jabatan: '',
                approvedL2At: '',
                rejectedBy: '',
                rejectedReason: ''
            };
        }
    },

    async saveOrSubmitBaRekon(targetMode = 'Draft') {
        if (!this.canCreateOrEditBaRekon()) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin membuat atau mengubah BA Rekon.');
            return;
        }
        if (this.isSavingBaRekon) return;
        const d = this.rekonPdfDraft;
        if (!d || !d.kodeProject || !d.subcontId) return;

        const cleanNo = (d.noBaRekon || '').trim();
        const cleanSegmen = (d.segmen || '').trim();

        const lockedDoc = this.getApprovedBaRekonDoc(d.kodeProject, d.subcontId, cleanSegmen);
        if (d.status === 'Approved' || lockedDoc) {
            this.showToast('Terkunci: BA Rekon "' + (lockedDoc?.noBaRekon || cleanNo) + '" sudah Approved dan tidak dapat diubah atau diajukan ulang.');
            return;
        }

        if (!cleanNo) {
            this.showToast('Nomor BA Rekon tidak boleh kosong.');
            return;
        }

        const isCustomNo = cleanNo !== (d._autoNoBaRekon || '');
        if ((this.baRekonDocuments || []).some(x => (x.noBaRekon || '').toLowerCase() === cleanNo.toLowerCase() && x.id !== d.id)) {
            this.showToast('Nomor BA Rekon "' + cleanNo + '" sudah terdaftar! Gunakan tombol Auto.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const roleKey = this.getNormalizedRoleKey();
        const fallbackPeriod = String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const currentJabatan = (this.userJabatan || '').trim() || this.currentRole || '';

        let nextStatus = 'Draft';
        let approvedL1By = '';
        let approvedL1Id = '';
        let approvedL1Role = '';
        let approvedL1Jabatan = '';
        let approvedL1At = '';

        if (targetMode === 'Submit') {
            if (roleKey === 'PM') {
                nextStatus = 'Pending L2 (ACC/BOD)';
                approvedL1By = this.currentUser || 'Project Manager';
                approvedL1Id = this.currentUserId || '';
                approvedL1Role = this.currentRole || 'Project Manager';
                approvedL1Jabatan = currentJabatan || 'Project Manager';
                approvedL1At = nowStr;
            } else {
                nextStatus = 'Pending L1 (PM)';
            }
        }

        const doc = {
            id: d.id || ('BARDOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            noBaRekon: cleanNo,
            seqPeriod: d.seqPeriod || fallbackPeriod,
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
            segmen: cleanSegmen,
            tanggal: d.tanggal || new Date().toISOString().split('T')[0],
            waspangName: d.waspangName || '',
            jasaRows: JSON.parse(JSON.stringify(d.jasaRows || [])),
            materialRows: JSON.parse(JSON.stringify(d.materialRows || [])),
            summary: JSON.parse(JSON.stringify(d.summary || {})),
            status: nextStatus,
            createdBy: d.createdBy || this.currentUser || 'User',
            createdById: d.createdById || this.currentUserId || '',
            createdByRole: d.createdByRole || this.currentRole || '',
            createdByJabatan: d.createdByJabatan || currentJabatan || d.createdByRole || '',
            createdAt: d.createdAt || nowStr,
            approvedL1By,
            approvedL1Id,
            approvedL1Role,
            approvedL1Jabatan,
            approvedL1At,
            approvedL2By: '',
            approvedL2Id: '',
            approvedL2Role: '',
            approvedL2Jabatan: '',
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
                    .select('id, no_ba_rekon, seq_period, seq_number, kode_project, subcont_id, segmen, status')
                    .order('seq_period', { ascending: false })
                    .order('seq_number', { ascending: false })
                    .limit(1000);

                if (freshErr) {
                    throw new Error('Tabel ba_rekon_documents belum siap di Supabase: ' + freshErr.message);
                }

                const remoteApproved = (freshRows || []).find(r =>
                    r.kode_project === doc.kodeProject &&
                    r.subcont_id === doc.subcontId &&
                    (r.segmen || '').trim() === cleanSegmen &&
                    r.status === 'Approved'
                );
                if (remoteApproved) {
                    throw new Error('BA Rekon "' + remoteApproved.no_ba_rekon + '" untuk subcont/segmen ini sudah Approved dan terkunci di database.');
                }

                const dupNo = (freshRows || []).find(r => (r.no_ba_rekon || '').toLowerCase() === doc.noBaRekon.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) {
                        throw new Error('Nomor BA Rekon "' + doc.noBaRekon + '" sudah terdaftar di Supabase!');
                    } else {
                        const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, freshRows, doc.segmen);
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
                    let { data, error } = await supabaseClient
                        .from('ba_rekon_documents')
                        .upsert(dbRow, { onConflict: 'id' })
                        .select()
                        .single();

                    if (error && String(error.message || '').includes('_jabatan')) {
                        const { created_by_jabatan, approved_l1_jabatan, approved_l2_jabatan, ...legacyRow } = dbRow;
                        const retry = await supabaseClient
                            .from('ba_rekon_documents')
                            .upsert(legacyRow, { onConflict: 'id' })
                            .select()
                            .single();
                        data = retry.data;
                        error = retry.error;
                    }

                    if (!error) {
                        savedRow = data;
                        break;
                    }

                    if (error.code === '23505' && !isCustomNo) {
                        const { data: latestDocs } = await supabaseClient
                            .from('ba_rekon_documents')
                            .select('id, no_ba_rekon, seq_period, seq_number')
                            .order('seq_period', { ascending: false })
                            .order('seq_number', { ascending: false })
                            .limit(1000);
                        const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, latestDocs || [], doc.segmen);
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
                    const mapped = this.mapBaRekonDocFromDb(savedRow);
                    if (!mapped.createdByJabatan) mapped.createdByJabatan = doc.createdByJabatan;
                    if (!mapped.approvedL1Jabatan) mapped.approvedL1Jabatan = doc.approvedL1Jabatan;
                    Object.assign(doc, mapped);
                }
            }

            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.baRekonDocuments[idx] = doc;
            else this.baRekonDocuments.unshift(doc);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.rekonPdfDraft = { ...doc, _autoNoBaRekon: doc.noBaRekon, isForcedNew: false };
            this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + doc.noBaRekon + (doc.segmen ? ' [' + doc.segmen + ']' : '');

            if (targetMode === 'Submit') {
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'BAREKON_SUBMITTED',
                    title: 'Pengajuan Approval BA Rekon: ' + doc.noBaRekon,
                    nominal: doc.summary?.sisaTagihanSubcont || 0,
                    detail: 'Project: ' + doc.kodeProject + (doc.segmen ? ' [' + doc.segmen + ']' : '') + ' • Subcont: ' + doc.subcontName + ' • Tahap: ' + doc.status,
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
            this.scheduleIconRefresh();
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
        const approverL1Jabatan = (this.userJabatan || '').trim() || this.currentRole || 'Project Manager';
        const updated = {
            ...d,
            status: 'Pending L2 (ACC/BOD)',
            approvedL1By: this.currentUser || 'PM',
            approvedL1Id: this.currentUserId || '',
            approvedL1Role: this.currentRole || 'Project Manager',
            approvedL1Jabatan: approverL1Jabatan,
            approvedL1At: nowStr
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let dbRow = this.mapBaRekonDocToDb(updated);
                let { data, error } = await supabaseClient
                    .from('ba_rekon_documents')
                    .update(dbRow)
                    .eq('id', updated.id)
                    .eq('status', 'Pending L1 (PM)')
                    .select()
                    .maybeSingle();

                if (error && String(error.message || '').includes('_jabatan')) {
                    const { created_by_jabatan, approved_l1_jabatan, approved_l2_jabatan, ...legacyRow } = dbRow;
                    const retry = await supabaseClient
                        .from('ba_rekon_documents')
                        .update(legacyRow)
                        .eq('id', updated.id)
                        .eq('status', 'Pending L1 (PM)')
                        .select()
                        .maybeSingle();
                    data = retry.data;
                    error = retry.error;
                }
                if (error) throw error;
                if (!data) {
                    await this.pullTablesFromSupabase(['ba_rekon_documents'], false);
                    throw new Error('BA Rekon L1 sudah diproses oleh user lain.');
                }
            }
            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            else this.baRekonDocuments.unshift(updated);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_L1_APPROVED',
                title: 'BA Rekon Lulus Verifikasi PM (Menunggu Accounting/BOD): ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + (updated.segmen ? ' [' + updated.segmen + ']' : '') + ' • L1: ' + updated.approvedL1By + ' (' + approverL1Jabatan + ')',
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
        const existingApproved = this.getApprovedBaRekonDoc(d.kodeProject, d.subcontId, d.segmen || '');
        if (existingApproved && existingApproved.id !== d.id) {
            this.showToast('Sudah ada BA Rekon Approved (' + existingApproved.noBaRekon + ') untuk subcont/segmen ini.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const approverL2Jabatan = (this.userJabatan || '').trim() || this.currentRole || 'Accounting';
        const updated = {
            ...d,
            status: 'Approved',
            approvedL2By: this.currentUser || 'Accounting/BOD',
            approvedL2Id: this.currentUserId || '',
            approvedL2Role: this.currentRole || 'Accounting',
            approvedL2Jabatan: approverL2Jabatan,
            approvedL2At: nowStr
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                let dbRow = this.mapBaRekonDocToDb(updated);
                let { data, error } = await supabaseClient
                    .from('ba_rekon_documents')
                    .update(dbRow)
                    .eq('id', updated.id)
                    .eq('status', 'Pending L2 (ACC/BOD)')
                    .select()
                    .maybeSingle();

                if (error && String(error.message || '').includes('_jabatan')) {
                    const { created_by_jabatan, approved_l1_jabatan, approved_l2_jabatan, ...legacyRow } = dbRow;
                    const retry = await supabaseClient
                        .from('ba_rekon_documents')
                        .update(legacyRow)
                        .eq('id', updated.id)
                        .eq('status', 'Pending L2 (ACC/BOD)')
                        .select()
                        .maybeSingle();
                    data = retry.data;
                    error = retry.error;
                }
                if (error) throw error;
                if (!data) {
                    await this.pullTablesFromSupabase(['ba_rekon_documents'], false);
                    throw new Error('BA Rekon L2 sudah diproses oleh approver lain.');
                }
            }
            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === updated.id);
            if (idx !== -1) this.baRekonDocuments[idx] = updated;
            else this.baRekonDocuments.unshift(updated);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_APPROVED',
                title: 'BA Rekon APPROVED FINAL (Terkunci): ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + (updated.segmen ? ' [' + updated.segmen + ']' : '') + ' • Final Approval: ' + updated.approvedL2By + ' (' + approverL2Jabatan + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['PM', 'SM', 'SPV', 'WH', 'DC', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            this.notifications.unshift(notif);
            this.showToast('BA Rekon "' + updated.noBaRekon + '" resmi APPROVED FINAL & terkunci!');
        } catch (err) {
            this.showToast('Gagal approve final BA Rekon: ' + (err.message || err));
        } finally {
            this.isSavingBaRekon = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async executePrintRekon() {
        if (typeof this.downloadBaRekonPdf === 'function') {
            await this.downloadBaRekonPdf(this.rekonPdfDraft);
            return;
        }
        this._runSafePrint('rekon', this.rekonPdfDraft?.noBaRekon || 'BA_Rekon');
    },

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
                this.selectedBoqSegmenFilter = doc.segmen || 'ALL';
                this.switchTab('prj-boq');
            }
            this.openSpkPreviewModal(doc.kodeProject, doc.subcontId, false, doc.segmen || '');
        } else {
            this.selectedBoqProject = doc.kodeProject;
            this.selectedBoqSubcontFilter = doc.subcontId;
            this.selectedBoqSegmenFilter = doc.segmen || 'ALL';
            this.selectedRekonProject = doc.kodeProject;
            this.selectedRekonSubcont = doc.subcontId;
            this.selectedRekonSegmen = doc.segmen || 'ALL';
            this.boqSubTab = 'rekon';
            if (this.canAccessTab('prj-boq')) {
                this.switchTab('prj-boq');
            }
            this.openRekonPdfPreviewModal();
        }
    }
};
