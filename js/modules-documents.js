window.ACM_ModulesDocuments = {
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

    // --- SPK SUBCONT (PER SUBCONT + SEGMEN/FDT) ---
    getActiveSpkForProjectSubcont(kodeProject, subcontId, segmenArea = '') {
        if (!kodeProject || !subcontId || !Array.isArray(this.spkDocuments)) return null;
        const targetSeg = (segmenArea || '').trim();
        const matches = this.spkDocuments.filter(
            d => d.kodeProject === kodeProject
                && d.subcontId === subcontId
                && (d.segmenArea || '').trim() === targetSeg
                && d.status !== 'Rejected'
        );
        if (matches.length > 0) return matches[0];
        const anyMatches = this.spkDocuments.filter(
            d => d.kodeProject === kodeProject
                && d.subcontId === subcontId
                && (d.segmenArea || '').trim() === targetSeg
        );
        return anyMatches[0] || null;
    },

    getSpkDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.spkDocuments)) return [];
        return this.spkDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextSpkNumber(subcontId, dateStr = '', existingList = null, segmenArea = '') {
        const docs = Array.isArray(existingList) ? existingList : (this.spkDocuments || []);
        const dStr = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = dStr.length >= 6 ? dStr.slice(2, 6) : String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const segClean = (segmenArea || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
        const suffix = segClean ? `-${subcontId}-${segClean}` : `-${subcontId}`;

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
        let noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}${suffix}`;
        while (usedNumbers.has(noSpk.toUpperCase())) {
            seqNumber += 1;
            noSpk = `SPK${yymm}${String(seqNumber).padStart(3, '0')}${suffix}`;
        }

        return { seqPeriod: yymm, seqNumber, noSpk };
    },

    regenerateSpkAutoNumber() {
        if (!this.spkDraft || !['NEW', 'Draft', 'Rejected'].includes(this.spkDraft.status)) return;
        const gen = this.generateNextSpkNumber(this.spkDraft.subcontId, this.spkDraft.tanggal, null, this.spkDraft.segmenArea);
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
        const groups = this.getProjectBoqSegmenGroups(this.selectedBoqProject);
        if (groups.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont.');
            return;
        }

        let target = groups[0];
        if (this.selectedBoqSubcontFilter !== 'ALL') {
            const matched = groups.find(g => {
                if (g.subcontId !== this.selectedBoqSubcontFilter) return false;
                if (this.selectedBoqSegmenFilter === 'ALL') return true;
                if (this.selectedBoqSegmenFilter === '__EMPTY__') return g.segmenArea === '';
                return g.segmenArea === this.selectedBoqSegmenFilter;
            });
            if (matched) target = matched;
        }
        this.openSpkPreviewModal(this.selectedBoqProject, target.subcontId, false, target.segmenArea);
    },

    openSpkPreviewModal(kodeProject, subcontId, forceNew = false, segmenArea = '') {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const cleanSeg = (segmenArea || '').trim();
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const liveItems = this.getSubcontBoqLines(kodeProject, subcontId, cleanSeg) || [];
        const liveTotal = liveItems.reduce((s, it) => s + ((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0)), 0);

        this.rejectDocBox = { show: false, type: '', reason: '' };
        const existing = !forceNew ? this.getActiveSpkForProjectSubcont(kodeProject, subcontId, cleanSeg) : null;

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
                subcontId,
                segmenArea: cleanSeg,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                items,
                totalNilai,
                isForcedNew: false,
                _autoNoSpk: existing.noSpk,
                _selectedGroupKey: subcontId + '::' + cleanSeg
            };
        } else {
            const today = new Date().toISOString().split('T')[0];
            const gen = this.generateNextSpkNumber(subcontId, today, null, cleanSeg);
            this.spkDraft = {
                id: '',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                segmenArea: cleanSeg,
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
                _selectedGroupKey: subcontId + '::' + cleanSeg,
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
        this.scheduleIconRefresh();
    },

    onSpkGroupSelectChange(groupKey) {
        if (!this.spkDraft || !groupKey) return;
        const [subId, ...rest] = String(groupKey).split('::');
        const seg = rest.join('::');
        this.openSpkPreviewModal(this.spkDraft.kodeProject, subId, false, seg);
    },

    refreshSpkDraftData() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, false, this.spkDraft.segmenArea || '');
    },

    createNewSpkRevision() {
        if (!this.spkDraft) return;
        this.openSpkPreviewModal(this.spkDraft.kodeProject, this.spkDraft.subcontId, true, this.spkDraft.segmenArea || '');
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
            this.showToast('Belum ada item BoQ untuk subcont & segmen ini.');
            return;
        }

        const isNew = !d.id;
        const isCustomNo = cleanNoSpk !== (d._autoNoSpk || '');

        if ((this.spkDocuments || []).some(x => x.noSpk.toLowerCase() === cleanNoSpk.toLowerCase() && x.id !== d.id)) {
            this.showToast('Nomor SPK "' + cleanNoSpk + '" sudah digunakan dokumen lain! Gunakan tombol Auto.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const fallbackPeriod = String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const cleanSeg = (d.segmenArea || '').trim();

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
            segmenArea: cleanSeg,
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

                const { data: freshRows, error: freshErr } = await supabaseClient
                    .from('spk_documents')
                    .select('id, no_spk, seq_period, seq_number, kode_project, subcont_id, segmen_area, status');

                if (freshErr) {
                    throw new Error('Tabel spk_documents / kolom segmen_area belum siap di Supabase: ' + freshErr.message);
                }

                const dupNo = (freshRows || []).find(r => (r.no_spk || '').toLowerCase() === doc.noSpk.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) {
                        throw new Error('Nomor SPK "' + doc.noSpk + '" sudah terdaftar di Supabase! Gunakan nomor lain atau klik Auto.');
                    } else {
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, freshRows, cleanSeg);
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
                        const gen = this.generateNextSpkNumber(doc.subcontId, doc.tanggal, latestDocs || [], cleanSeg);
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
                    Object.assign(doc, this.mapSpkDocFromDb(savedRow));
                }
            }

            if (!Array.isArray(this.spkDocuments)) this.spkDocuments = [];
            const idx = this.spkDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.spkDocuments[idx] = doc;
            else this.spkDocuments.unshift(doc);

            this.spkDraft = { ...doc, _autoNoSpk: doc.noSpk, _selectedGroupKey: doc.subcontId + '::' + (doc.segmenArea || ''), isForcedNew: false };
            this.modalTitle = 'Surat Perintah Kerja (SPK) Subcont • ' + doc.noSpk;

            if (targetStatus === 'Pending Approval') {
                const isPmCreator = (doc.createdByRole === 'Project Manager' || doc.createdByRole === 'Project' || this.getNormalizedRoleKey() === 'PM');
                const segInfo = doc.segmenArea ? (' [' + doc.segmenArea + ']') : '';
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'SPK_SUBMITTED',
                    title: 'Pengajuan Approval SPK: ' + doc.noSpk + ' (' + doc.subcontName + segInfo + ')',
                    nominal: doc.totalNilai,
                    detail: 'Project: ' + doc.kodeProject + segInfo + ' • Diajukan oleh: ' + doc.createdBy + ' (' + doc.createdByRole + ') • Menunggu: ' + this.getSpkApproverLabel(doc),
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: isPmCreator ? ['BOD', 'SUPER_ADMIN'] : ['PM', 'BOD', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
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
            this.spkDraft = { ...updated, _autoNoSpk: updated.noSpk, _selectedGroupKey: updated.subcontId + '::' + (updated.segmenArea || '') };

            const segInfo = updated.segmenArea ? (' [' + updated.segmenArea + ']') : '';
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'SPK_APPROVED',
                title: 'SPK Disetujui (Approved): ' + updated.noSpk,
                nominal: updated.totalNilai,
                detail: 'Project: ' + updated.kodeProject + segInfo + ' • Disetujui oleh: ' + updated.approvedBy + ' (' + updated.approvedByRole + ')',
                timestamp: nowStr,
                isRead: false,
                targetRoles: ['SM', 'PM', 'WH', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };
            if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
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

        if (this.rejectDocBox.type === 'SPK') {
            if (this.isSavingSpk) return;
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
                this.spkDraft = { ...updated, _autoNoSpk: updated.noSpk, _selectedGroupKey: updated.subcontId + '::' + (updated.segmenArea || '') };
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
            if (this.isSavingBaRekon) return;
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

    // --- BA REKON SUBCONT (PER SUBCONT + SEGMEN/FDT) ---
    getActiveBaRekonForProjectSubcont(kodeProject, subcontId, segmenArea = '') {
        if (!kodeProject || !subcontId || !Array.isArray(this.baRekonDocuments)) return null;
        const targetSeg = (segmenArea || '').trim();
        const matches = this.baRekonDocuments.filter(
            d => d.kodeProject === kodeProject
                && d.subcontId === subcontId
                && (d.segmenArea || '').trim() === targetSeg
                && d.status !== 'Rejected'
        );
        if (matches.length > 0) return matches[0];
        const anyMatches = this.baRekonDocuments.filter(
            d => d.kodeProject === kodeProject
                && d.subcontId === subcontId
                && (d.segmenArea || '').trim() === targetSeg
        );
        return anyMatches[0] || null;
    },

    getBaRekonDocsForProject(kodeProject) {
        if (!kodeProject || !Array.isArray(this.baRekonDocuments)) return [];
        return this.baRekonDocuments.filter(d => d.kodeProject === kodeProject);
    },

    generateNextBaRekonNumber(subcontId, matchedSpkNo = '', dateStr = '', existingList = null, segmenArea = '') {
        const docs = Array.isArray(existingList) ? existingList : (this.baRekonDocuments || []);
        const dStr = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = dStr.length >= 6 ? dStr.slice(2, 6) : String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const segClean = (segmenArea || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
        const suffix = segClean ? `-${subcontId}-${segClean}` : `-${subcontId}`;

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
        let noBaRekon = matchedSpkNo ? ('REKON-' + matchedSpkNo) : `REKON-${yymm}${String(seqNumber).padStart(3, '0')}${suffix}`;

        while (usedNumbers.has(noBaRekon.toUpperCase())) {
            noBaRekon = `REKON-${yymm}${String(seqNumber).padStart(3, '0')}${suffix}`;
            if (usedNumbers.has(noBaRekon.toUpperCase())) seqNumber += 1;
        }

        return { seqPeriod: yymm, seqNumber, noBaRekon };
    },

    regenerateBaRekonAutoNumber() {
        if (!this.rekonPdfDraft || !['NEW', 'Draft', 'Rejected'].includes(this.rekonPdfDraft.status)) return;
        const activeSpk = this.getActiveSpkForProjectSubcont(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, this.rekonPdfDraft.segmenArea || '');
        const gen = this.generateNextBaRekonNumber(
            this.rekonPdfDraft.subcontId,
            activeSpk ? activeSpk.noSpk : '',
            this.rekonPdfDraft.tanggal,
            null,
            this.rekonPdfDraft.segmenArea || ''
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
        const groups = this.getProjectBoqSegmenGroups(this.selectedRekonProject);
        if (groups.length === 0) {
            this.showToast('Project ini belum memiliki Tim Subcont untuk direkon.');
            return;
        }
        let target = groups[0];
        if (this.selectedRekonSubcont !== 'ALL') {
            const matched = groups.find(g => {
                if (g.subcontId !== this.selectedRekonSubcont) return false;
                if (this.selectedRekonSegmen === 'ALL') return true;
                if (this.selectedRekonSegmen === '__EMPTY__') return g.segmenArea === '';
                return g.segmenArea === this.selectedRekonSegmen;
            });
            if (matched) target = matched;
        } else if (this.selectedRekonSegmen !== 'ALL') {
            const matched = groups.find(g => this.selectedRekonSegmen === '__EMPTY__' ? g.segmenArea === '' : g.segmenArea === this.selectedRekonSegmen);
            if (matched) target = matched;
        }

        this.rejectDocBox = { show: false, type: '', reason: '' };
        this.buildRekonPdfDraft(this.selectedRekonProject, target.subcontId, forceNew, target.segmenArea);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
        this.activeModal = 'rekon-preview';
        this.scheduleIconRefresh();
    },

    onRekonGroupSelectChange(groupKey) {
        if (!this.rekonPdfDraft || !groupKey) return;
        const [subId, ...rest] = String(groupKey).split('::');
        const seg = rest.join('::');
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, subId, false, seg);
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
    },

    refreshRekonPdfDraft() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, false, this.rekonPdfDraft.segmenArea || '');
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
    },

    createNewBaRekonRevision() {
        if (!this.rekonPdfDraft) return;
        this.buildRekonPdfDraft(this.rekonPdfDraft.kodeProject, this.rekonPdfDraft.subcontId, true, this.rekonPdfDraft.segmenArea || '');
        this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + this.rekonPdfDraft.noBaRekon;
        this.showToast('Draft BA Rekon baru disiapkan dengan nomor unik.');
    },

    buildRekonPdfDraft(kodeProject, subcontId, forceNew = false, segmenArea = '') {
        const prj = this.getProjectByCode(kodeProject);
        if (!prj) return;
        const cleanSeg = (segmenArea || '').trim();
        const sub = (this.subconts || []).find(s => s.id === subcontId);
        const today = new Date().toISOString().split('T')[0];

        const liveJasaRows = (this.subcontBoqLines || [])
            .filter(s => s.kodeProject === kodeProject && s.subcontId === subcontId && (s.segmenArea || '').trim() === cleanSeg)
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

        const liveMaterialRows = (this.rekonMaterials || []).filter(
            m => m.kodeProject === kodeProject && m.subcontId === subcontId && (m.segmenArea || '').trim() === cleanSeg
        );
        const invRows = (this.subcontInvoices || []).filter(i => i.kodeProject === kodeProject && i.subcontId === subcontId);

        const nilaiKontrakAwal = liveJasaRows.reduce((s, r) => s + r.nilaiAwal, 0);
        const nilaiTambah = liveJasaRows.reduce((s, r) => s + (r.volTambah * r.hargaSubcont), 0);
        const nilaiKurang = liveJasaRows.reduce((s, r) => s + (r.volKurang * r.hargaSubcont), 0);
        const totalJasaRekon = liveJasaRows.reduce((s, r) => s + r.nilaiRekon, 0);
        const potonganMaterial = liveMaterialRows.reduce((s, m) => s + this.calcMaterialPotongan(m), 0);
        const totalSudahDitagih = invRows.reduce((s, i) => s + (Number(i.nominal) || 0), 0);
        const sisaTagihanSubcont = totalJasaRekon - potonganMaterial - totalSudahDitagih;
        const liveSummary = { nilaiKontrakAwal, nilaiTambah, nilaiKurang, nilaiTambahKurang: nilaiTambah - nilaiKurang, totalJasaRekon, potonganMaterial, totalSudahDitagih, sisaTagihanSubcont };

        const existing = !forceNew ? this.getActiveBaRekonForProjectSubcont(kodeProject, subcontId, cleanSeg) : null;
        const activeSpk = this.getActiveSpkForProjectSubcont(kodeProject, subcontId, cleanSeg);

        if (existing) {
            const useLive = existing.status === 'Draft' || existing.status === 'Rejected';
            this.rekonPdfDraft = {
                ...existing,
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                segmenArea: cleanSeg,
                subcontName: sub ? sub.name : (existing.subcontName || subcontId),
                subcontArea: sub ? sub.area : (existing.subcontArea || prj.region),
                jasaRows: useLive ? liveJasaRows : (existing.jasaRows?.length ? existing.jasaRows : liveJasaRows),
                materialRows: useLive ? liveMaterialRows : (existing.materialRows || liveMaterialRows),
                summary: useLive ? liveSummary : (existing.summary && Object.keys(existing.summary).length ? existing.summary : liveSummary),
                isForcedNew: false,
                _autoNoBaRekon: existing.noBaRekon,
                _selectedGroupKey: subcontId + '::' + cleanSeg
            };
        } else {
            const matchedSpkNo = activeSpk ? activeSpk.noSpk : '';
            const gen = this.generateNextBaRekonNumber(subcontId, matchedSpkNo, today, null, cleanSeg);

            this.rekonPdfDraft = {
                id: '',
                spkId: activeSpk ? activeSpk.id : '',
                noSpk: matchedSpkNo || '(Belum ada SPK tersimpan)',
                kodeProject: prj.kodeProject,
                projectName: prj.projectName,
                noPO: prj.noPO || '-',
                region: prj.region,
                subcontId,
                segmenArea: cleanSeg,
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
                _selectedGroupKey: subcontId + '::' + cleanSeg,
                createdBy: '', createdById: '', createdByRole: '', createdAt: '',
                approvedL1By: '', approvedL1Id: '', approvedL1Role: '', approvedL1At: '',
                approvedL2By: '', approvedL2Id: '', approvedL2Role: '', approvedL2At: '',
                rejectedBy: '', rejectedReason: ''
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
            this.showToast('Nomor BA Rekon "' + cleanNo + '" sudah terdaftar! Gunakan tombol Auto.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const roleKey = this.getNormalizedRoleKey();
        const fallbackPeriod = String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0');
        const cleanSeg = (d.segmenArea || '').trim();

        let nextStatus = 'Draft';
        let approvedL1By = '', approvedL1Id = '', approvedL1Role = '', approvedL1At = '';

        if (targetMode === 'Submit') {
            if (roleKey === 'PM') {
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
            segmenArea: cleanSeg,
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
            approvedL1By, approvedL1Id, approvedL1Role, approvedL1At,
            approvedL2By: '', approvedL2Id: '', approvedL2Role: '', approvedL2At: '',
            rejectedBy: '', rejectedReason: ''
        };

        this.isSavingBaRekon = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;

                const { data: freshRows, error: freshErr } = await supabaseClient
                    .from('ba_rekon_documents')
                    .select('id, no_ba_rekon, seq_period, seq_number, kode_project, subcont_id, segmen_area, status');

                if (freshErr) {
                    throw new Error('Tabel ba_rekon_documents / kolom segmen_area belum siap: ' + freshErr.message);
                }

                const dupNo = (freshRows || []).find(r => (r.no_ba_rekon || '').toLowerCase() === doc.noBaRekon.toLowerCase() && r.id !== doc.id);
                if (dupNo) {
                    if (isCustomNo) throw new Error('Nomor BA Rekon "' + doc.noBaRekon + '" sudah terdaftar di Supabase!');
                    const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, freshRows, cleanSeg);
                    doc.seqPeriod = gen.seqPeriod; doc.seqNumber = gen.seqNumber; doc.noBaRekon = gen.noBaRekon;
                }

                let attempts = 0, savedRow = null;
                while (attempts < 5) {
                    attempts++;
                    const dbRow = this.mapBaRekonDocToDb(doc);
                    const { data, error } = await supabaseClient.from('ba_rekon_documents').upsert(dbRow, { onConflict: 'id' }).select().single();
                    if (!error) { savedRow = data; break; }
                    if (error.code === '23505' && !isCustomNo) {
                        const { data: latestDocs } = await supabaseClient.from('ba_rekon_documents').select('id, no_ba_rekon, seq_period, seq_number');
                        const gen = this.generateNextBaRekonNumber(doc.subcontId, '', doc.tanggal, latestDocs || [], cleanSeg);
                        doc.seqPeriod = gen.seqPeriod; doc.seqNumber = gen.seqNumber; doc.noBaRekon = gen.noBaRekon;
                        continue;
                    }
                    if (error.code === '23505') throw new Error('Nomor BA Rekon "' + doc.noBaRekon + '" terdeteksi duplikat oleh database.');
                    throw error;
                }

                if (savedRow) Object.assign(doc, this.mapBaRekonDocFromDb(savedRow));
            }

            if (!Array.isArray(this.baRekonDocuments)) this.baRekonDocuments = [];
            const idx = this.baRekonDocuments.findIndex(x => x.id === doc.id);
            if (idx !== -1) this.baRekonDocuments[idx] = doc;
            else this.baRekonDocuments.unshift(doc);

            this.rekonPdfDraft = { ...doc, _autoNoBaRekon: doc.noBaRekon, _selectedGroupKey: doc.subcontId + '::' + (doc.segmenArea || ''), isForcedNew: false };
            this.modalTitle = 'Berita Acara Rekonsiliasi (BA Rekon) • ' + doc.noBaRekon;

            if (targetMode === 'Submit') {
                const segInfo = doc.segmenArea ? (' [' + doc.segmenArea + ']') : '';
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'BAREKON_SUBMITTED',
                    title: 'Pengajuan Approval BA Rekon: ' + doc.noBaRekon,
                    nominal: doc.summary?.sisaTagihanSubcont || 0,
                    detail: 'Project: ' + doc.kodeProject + segInfo + ' • Subcont: ' + doc.subcontName + ' • Tahap: ' + doc.status,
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
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon, _selectedGroupKey: updated.subcontId + '::' + (updated.segmenArea || '') };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_L1_APPROVED',
                title: 'BA Rekon Lulus Verifikasi PM (Menunggu Accounting/BOD): ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + (updated.segmenArea ? ' [' + updated.segmenArea + ']' : '') + ' • L1: ' + updated.approvedL1By,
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
            this.rekonPdfDraft = { ...updated, _autoNoBaRekon: updated.noBaRekon, _selectedGroupKey: updated.subcontId + '::' + (updated.segmenArea || '') };

            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'BAREKON_APPROVED',
                title: 'BA Rekon APPROVED FINAL: ' + updated.noBaRekon,
                nominal: updated.summary?.sisaTagihanSubcont || 0,
                detail: 'Project: ' + updated.kodeProject + (updated.segmenArea ? ' [' + updated.segmenArea + ']' : '') + ' • Final: ' + updated.approvedL2By,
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

    getPendingSpkApprovals() {
        return (this.spkDocuments || []).filter(d => d.status === 'Pending Approval');
    },

    getPendingBaRekonApprovals() {
        return (this.baRekonDocuments || []).filter(d => d.status === 'Pending L1 (PM)' || d.status === 'Pending L2 (ACC/BOD)');
    },

    openApprovalQueueItem(type, doc) {
        if (!doc) return;
        const seg = (doc.segmenArea || '').trim();
        if (type === 'SPK') {
            if (this.canAccessTab('prj-boq')) {
                this.selectedBoqProject = doc.kodeProject;
                this.selectedBoqSubcontFilter = doc.subcontId;
                this.selectedBoqSegmenFilter = seg ? seg : '__EMPTY__';
                this.showBoqBagianB = true;
                this.switchTab('prj-boq');
            }
            this.openSpkPreviewModal(doc.kodeProject, doc.subcontId, false, seg);
        } else {
            this.selectedRekonProject = doc.kodeProject;
            this.selectedRekonSubcont = doc.subcontId;
            this.selectedRekonSegmen = seg ? seg : '__EMPTY__';
            if (this.canAccessTab('prj-rekon')) {
                this.switchTab('prj-rekon');
            }
            this.openRekonPdfPreviewModal();
        }
    }
};
