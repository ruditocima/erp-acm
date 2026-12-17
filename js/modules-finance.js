window.ACM_ModulesFinance = {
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
            this.showToast('Lampiran "' + name + '" terkompresi & siap disimpan.', 'success');
        };

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxW = 720;
                    const scale = img.width > maxW ? maxW / img.width : 1;
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    applyUrl(canvas.toDataURL('image/jpeg', 0.55), file.name);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            if (file.size > 750 * 1024) {
                this.showToast('Ukuran PDF maksimal 750 KB agar ringan di HP. Untuk file besar, gunakan Link Google Drive.', 'error');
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
        this.scheduleIconRefresh();
    },

    isImageUrl(url) {
        if (!url) return false;
        return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co');
    },

    getSelectedWaspangBoqLine() {
        if (!this.waspangForm.subcontBoqLineId) return null;
        return (this.subcontBoqLines || []).find(x => x.id === this.waspangForm.subcontBoqLineId) || null;
    },

    getWaspangSelectableItems() {
        const kodeProject = this.waspangForm?.kodeProject;
        const pelaksana = this.waspangForm?.subcontId;
        if (!kodeProject || !pelaksana) return [];
        if (pelaksana === 'INTERNAL') {
            return this.getProjectBoqLines(kodeProject).map(line => {
                const targetInternal = this.getInternalBoqTarget(kodeProject, line);
                const realisasiInternal = this.getInternalBoqRealisasi(kodeProject, line);
                return {
                    id: line.id,
                    designator: line.designator,
                    namaPekerjaan: line.namaPekerjaan,
                    satuan: line.satuan || '',
                    segmen: '',
                    volTarget: targetInternal,
                    volRealisasi: realisasiInternal,
                    label: line.designator + ' - ' + line.namaPekerjaan + ' (Internal: ' + realisasiInternal + ' / Target: ' + targetInternal + ')'
                };
            });
        }
        return this.getSubcontBoqLines(kodeProject, pelaksana).map(sline => {
            const segTag = (sline.segmen || '').trim() ? ('[' + sline.segmen.trim() + '] ') : '';
            return {
                id: sline.id,
                designator: sline.designator,
                namaPekerjaan: sline.namaPekerjaan,
                satuan: sline.satuan || '',
                segmen: sline.segmen || '',
                volTarget: Number(sline.volAwal) || 0,
                volRealisasi: Number(sline.volAkhir) || 0,
                label: segTag + sline.designator + ' - ' + sline.namaPekerjaan + ' (Realisasi: ' + sline.volAkhir + ' / Target: ' + sline.volAwal + ')'
            };
        });
    },

    getWaspangRemainingInfo() {
        if (!this.waspangForm?.kodeProject || !this.waspangForm?.subcontId || !this.waspangForm?.subcontBoqLineId) {
            return null;
        }
        if (this.waspangForm.subcontId === 'INTERNAL') {
            const line = (this.projectBoqLines || []).find(
                b => b.id === this.waspangForm.subcontBoqLineId && b.kodeProject === this.waspangForm.kodeProject
            );
            if (!line) return null;
            const target = this.getInternalBoqTarget(this.waspangForm.kodeProject, line);
            const realisasi = this.getInternalBoqRealisasi(this.waspangForm.kodeProject, line);
            return {
                label: 'Sisa Target Internal',
                sisa: Math.max(0, target - realisasi),
                satuan: line.satuan || ''
            };
        }
        const sline = this.getSelectedWaspangBoqLine();
        if (!sline) return null;
        const segTxt = (sline.segmen || '').trim() ? (' (' + sline.segmen.trim() + ')') : '';
        return {
            label: 'Sisa Target Subcont' + segTxt,
            sisa: Math.max(0, (Number(sline.volAwal) || 0) - (Number(sline.volAkhir) || 0)),
            satuan: sline.satuan || ''
        };
    },

    async submitWaspangDaily() {
        if (!this.canPerm('waspang_update', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin input laporan Waspang.', 'error');
            return;
        }
        if (this.isSubmitting) return;
        if (!this.waspangForm.kodeProject) {
            this.showToast('Pilih Project terlebih dahulu.', 'error');
            return;
        }
        const prj = this.getProjectByCode(this.waspangForm.kodeProject);
        if (!prj || !this.waspangForm.subcontId || !this.waspangForm.subcontBoqLineId) {
            this.showToast('Pilih Pelaksana (Internal / Subcont) dan Item Pekerjaan terlebih dahulu.', 'error');
            return;
        }

        const addVol = Number(String(this.waspangForm.volume ?? '').replace(',', '.')) || 0;
        if (addVol <= 0) {
            this.showToast('Volume harian harus lebih besar dari 0.', 'error');
            return;
        }

        const isInternal = this.waspangForm.subcontId === 'INTERNAL';
        this.isSubmitting = true;

        try {
            if (isInternal) {
                const mainBoq = (this.projectBoqLines || []).find(
                    b => b.id === this.waspangForm.subcontBoqLineId && b.kodeProject === this.waspangForm.kodeProject
                );
                if (!mainBoq) {
                    this.showToast('Item BoQ Project tidak ditemukan.', 'error');
                    return;
                }

                const targetInternal = this.getInternalBoqTarget(this.waspangForm.kodeProject, mainBoq);
                const realisasiInternal = this.getInternalBoqRealisasi(this.waspangForm.kodeProject, mainBoq);
                const maxRemaining = Math.max(0, targetInternal - realisasiInternal);

                if (addVol > maxRemaining) {
                    this.showToast(
                        maxRemaining <= 0
                            ? 'Sisa target internal untuk item ini sudah 0 (terpenuhi atau sudah dialokasikan ke SPK Subcont).'
                            : 'Validasi Ditolak: Volume (' + addVol + ') melebihi sisa target internal (' + maxRemaining + ').',
                        'error'
                    );
                    return;
                }

                const prevMainVol = Number(mainBoq.volAkhir) || 0;
                mainBoq.volAkhir = prevMainVol + addVol;

                const newLog = {
                    id: 'WSP-' + Date.now(),
                    tanggal: this.waspangForm.tanggal,
                    kodeProject: this.waspangForm.kodeProject,
                    projectName: prj.projectName,
                    subcontId: '',
                    subcontName: 'Tim Internal ACM',
                    segmen: (this.waspangForm.segmen || '').trim().toUpperCase(),
                    designator: mainBoq.designator,
                    namaPekerjaan: mainBoq.namaPekerjaan,
                    volume: addVol,
                    keterangan: (this.waspangForm.keterangan || '').trim(),
                    waspangName: this.currentUser + ' (Waspang)',
                    attachmentUrl: this.waspangForm.attachmentUrl || '',
                    attachmentName: this.waspangForm.attachmentName || ''
                };

                if (supabaseClient) {
                    this.isLocalPushing = true;
                    try {
                        await this.upsertRows('waspang_logs', [this.mapWaspangToDb(newLog)], 'id');
                        await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(mainBoq)], 'id');
                    } catch (dbErr) {
                        mainBoq.volAkhir = prevMainVol;
                        await this.deleteRowDirect('waspang_logs', 'id', newLog.id).catch(() => {});
                        throw dbErr;
                    }
                }
                this.waspangLogs.unshift(newLog);
                this.invalidateMemo();
                this.waspangForm.volume = '';
                this.waspangForm.keterangan = '';
                this.waspangForm.attachmentUrl = '';
                this.waspangForm.attachmentName = '';
                this.showToast('Progress Waspang untuk Tim Internal ACM tersimpan (+' + addVol + ')!', 'success');
                this.scheduleIconRefresh();
                return;
            }

            const sline = this.getSelectedWaspangBoqLine();
            if (!sline) {
                this.showToast('Item pekerjaan subcont tidak ditemukan.', 'error');
                return;
            }

            const maxRemaining = Math.max(0, (Number(sline.volAwal) || 0) - (Number(sline.volAkhir) || 0));
            if (addVol > maxRemaining) {
                this.showToast('Validasi Ditolak: Volume (' + addVol + ') melebihi sisa target SPK subcont (' + maxRemaining + ').', 'error');
                return;
            }

            const prevSlineVol = Number(sline.volAkhir) || 0;
            const mainBoq = (this.projectBoqLines || []).find(b => b.kodeProject === this.waspangForm.kodeProject && b.designator === sline.designator);
            const prevMainVol = mainBoq ? (Number(mainBoq.volAkhir) || 0) : 0;

            const prevTotalSubVol = (this.subcontBoqLines || [])
                .filter(s => s.kodeProject === this.waspangForm.kodeProject && s.designator === sline.designator)
                .reduce((sum, s) => sum + (Number(s.volAkhir) || 0), 0);
            const existingInternalVol = mainBoq ? Math.max(0, prevMainVol - prevTotalSubVol) : 0;

            sline.volAkhir = prevSlineVol + addVol;
            if (mainBoq) {
                mainBoq.volAkhir = prevTotalSubVol + addVol + existingInternalVol;
            }

            const subId = this.waspangForm.subcontId || sline.subcontId;
            const subName = this.getSubcontName(subId);
            const logSegmen = (sline.segmen || this.waspangForm.segmen || '').trim().toUpperCase();
            const newLog = {
                id: 'WSP-' + Date.now(),
                tanggal: this.waspangForm.tanggal,
                kodeProject: this.waspangForm.kodeProject,
                projectName: prj.projectName,
                subcontId: subId,
                subcontName: subName,
                segmen: logSegmen,
                designator: sline.designator,
                namaPekerjaan: sline.namaPekerjaan,
                volume: addVol,
                keterangan: (this.waspangForm.keterangan || '').trim(),
                waspangName: this.currentUser + ' (Waspang)',
                attachmentUrl: this.waspangForm.attachmentUrl || '',
                attachmentName: this.waspangForm.attachmentName || ''
            };

            if (supabaseClient) {
                this.isLocalPushing = true;
                try {
                    await this.upsertRows('waspang_logs', [this.mapWaspangToDb(newLog)], 'id');
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(sline)], 'id');
                    if (mainBoq) await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(mainBoq)], 'id');
                } catch (dbErr) {
                    sline.volAkhir = prevSlineVol;
                    if (mainBoq) mainBoq.volAkhir = prevMainVol;
                    await this.deleteRowDirect('waspang_logs', 'id', newLog.id).catch(() => {});
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(sline)], 'id').catch(() => {});
                    throw dbErr;
                }
            }

            this.waspangLogs.unshift(newLog);
            this.invalidateMemo();
            this.waspangForm.volume = '';
            this.waspangForm.keterangan = '';
            this.waspangForm.attachmentUrl = '';
            this.waspangForm.attachmentName = '';
            this.showToast('Progress Waspang untuk ' + subName + (logSegmen ? ' (' + logSegmen + ')' : '') + ' tersimpan (+' + addVol + ')!', 'success');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan Waspang ke Supabase: ' + (err.message || err), 'error');
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    getSelectableSubcontsForInv(kodeProject) {
        if (!kodeProject) return [];
        const prj = this.getProjectByCode(kodeProject);
        const idSet = new Set(Array.isArray(prj?.subcontIds) ? prj.subcontIds : []);
        (this.spkDocuments || []).forEach(d => {
            if (d.kodeProject === kodeProject && d.subcontId && d.status !== 'Rejected') {
                idSet.add(d.subcontId);
            }
        });
        return Array.from(idSet);
    },

    getSelectableSpksForInv(kodeProject, subcontId) {
        if (!kodeProject || !subcontId || !Array.isArray(this.spkDocuments)) return [];
        return this.spkDocuments.filter(d =>
            d.kodeProject === kodeProject &&
            d.subcontId === subcontId &&
            d.status !== 'Rejected'
        );
    },

    getSpkTotalNilai(spk) {
        if (!spk) return 0;
        const stored = Number(spk.totalNilai);
        if (stored > 0) return stored;
        const items = Array.isArray(spk.items) ? spk.items : [];
        return items.reduce((s, it) => s + ((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0)), 0);
    },

    getSpkPaidTotal(kodeProject, subcontId, noSpk, segmen = '') {
        if (!kodeProject || !subcontId) return 0;
        const cleanSpk = (noSpk || '').trim().toLowerCase();
        const cleanSeg = (segmen || '').trim().toLowerCase();
        const invPrefix = cleanSpk ? ('inv-' + cleanSpk + '-') : '';

        return (this.subcontInvoices || []).reduce((sum, inv) => {
            if (!inv || inv.status !== 'Paid') return sum;
            if (inv.kodeProject !== kodeProject || inv.subcontId !== subcontId) return sum;

            const noInvLower = (inv.noInvoice || '').trim().toLowerCase();
            if (invPrefix) {
                if (noInvLower.startsWith(invPrefix)) {
                    const tail = noInvLower.slice(invPrefix.length);
                    if (/^\d+$/.test(tail) || !tail.includes('-')) {
                        return sum + (Number(inv.nominal) || 0);
                    }
                    return sum;
                }
                if (!noInvLower.startsWith('inv-spk') && (inv.segmen || '').trim().toLowerCase() === cleanSeg) {
                    return sum + (Number(inv.nominal) || 0);
                }
                return sum;
            }

            if ((inv.segmen || '').trim().toLowerCase() === cleanSeg) {
                return sum + (Number(inv.nominal) || 0);
            }
            return sum;
        }, 0);
    },

    getSpkPhysicalProgress(spk) {
        if (!spk) return 0;
        const seg = (spk.segmen || '').trim();
        const liveLines = this.getSubcontBoqLines(spk.kodeProject, spk.subcontId, seg);
        const spkItems = Array.isArray(spk.items) ? spk.items : [];
        if (spkItems.length > 0) {
            const liveById = new Map(liveLines.map(l => [l.id, l]));
            const liveByDesig = new Map(liveLines.map(l => [l.designator, l]));
            let totalAwal = 0;
            let totalAkhir = 0;
            for (const it of spkItems) {
                const va = Number(it.volAwal) || 0;
                const live = liveById.get(it.id) || liveByDesig.get(it.designator);
                const vk = live ? (Number(live.volAkhir) || 0) : (Number(it.volAkhir) || 0);
                totalAwal += va;
                totalAkhir += vk;
            }
            if (totalAwal === 0) return 0;
            return Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
        }
        if (!liveLines.length) return 0;
        const totalAwal = liveLines.reduce((s, l) => s + (Number(l.volAwal) || 0), 0);
        const totalAkhir = liveLines.reduce((s, l) => s + (Number(l.volAkhir) || 0), 0);
        if (totalAwal === 0) return 0;
        return Math.min(100, Math.round((totalAkhir / totalAwal) * 100));
    },

    generateSubcontInvoiceNumber(kodeProject, subcontId, noSpk) {
        const cleanSpk = (noSpk || '').trim();
        if (!cleanSpk) return '';
        const prefix = 'INV-' + cleanSpk + '-';
        const prefixLower = prefix.toLowerCase();
        let maxSeq = 0;

        (this.subcontInvoices || []).forEach(inv => {
            if (kodeProject && inv.kodeProject !== kodeProject) return;
            if (subcontId && inv.subcontId !== subcontId) return;
            const noInv = (inv.noInvoice || '').trim();
            if (noInv.toLowerCase().startsWith(prefixLower)) {
                const tail = noInv.slice(prefix.length);
                if (/^\d+$/.test(tail)) {
                    const seq = parseInt(tail, 10);
                    if (!isNaN(seq) && seq > maxSeq) {
                        maxSeq = seq;
                    }
                }
            }
        });

        let nextSeq = maxSeq + 1;
        let candidate = prefix + nextSeq;
        const existingSet = new Set((this.subcontInvoices || []).map(i => (i.noInvoice || '').trim().toLowerCase()));
        while (existingSet.has(candidate.toLowerCase())) {
            nextSeq += 1;
            candidate = prefix + nextSeq;
        }
        return candidate;
    },

    onSubcontInvProjectChange(kodeProject) {
        this.formSubcontInv.kodeProject = kodeProject || '';
        this.formSubcontInv.subcontId = '';
        this.formSubcontInv.spkId = '';
        this.formSubcontInv.noSpk = '';
        this.formSubcontInv.nilaiSpk = 0;
        this.formSubcontInv.paidSpk = 0;
        this.formSubcontInv.spkProgress = 0;
        this.formSubcontInv.segmen = '';
        this.formSubcontInv.noInvoice = '';
    },

    onSubcontInvSubcontChange() {
        const spks = this.getSelectableSpksForInv(this.formSubcontInv.kodeProject, this.formSubcontInv.subcontId);
        if (spks.length === 1) {
            this.formSubcontInv.spkId = spks[0].id;
            this.onSubcontInvSpkChange();
        } else {
            this.formSubcontInv.spkId = '';
            this.formSubcontInv.noSpk = '';
            this.formSubcontInv.nilaiSpk = 0;
            this.formSubcontInv.paidSpk = 0;
            this.formSubcontInv.spkProgress = 0;
            this.formSubcontInv.segmen = '';
            this.formSubcontInv.noInvoice = '';
        }
    },

    onSubcontInvSpkChange() {
        const spks = this.getSelectableSpksForInv(this.formSubcontInv.kodeProject, this.formSubcontInv.subcontId);
        const spk = spks.find(d => d.id === this.formSubcontInv.spkId) || null;
        if (!spk) {
            this.formSubcontInv.noSpk = '';
            this.formSubcontInv.nilaiSpk = 0;
            this.formSubcontInv.paidSpk = 0;
            this.formSubcontInv.spkProgress = 0;
            this.formSubcontInv.segmen = '';
            this.formSubcontInv.noInvoice = '';
            return;
        }
        this.formSubcontInv.noSpk = spk.noSpk || '';
        this.formSubcontInv.nilaiSpk = this.getSpkTotalNilai(spk);
        this.formSubcontInv.paidSpk = this.getSpkPaidTotal(
            this.formSubcontInv.kodeProject,
            this.formSubcontInv.subcontId,
            spk.noSpk,
            spk.segmen || ''
        );
        this.formSubcontInv.spkProgress = this.getSpkPhysicalProgress(spk);
        this.formSubcontInv.segmen = (spk.segmen || '').trim().toUpperCase();
        this.formSubcontInv.noInvoice = this.generateSubcontInvoiceNumber(
            this.formSubcontInv.kodeProject,
            this.formSubcontInv.subcontId,
            spk.noSpk
        );
    },

    openSubcontInvoiceModal() {
        this.modalTitle = 'Input Tagihan / Invoice Subcont ke Accounting';
        this.formSubcontInv = {
            kodeProject: '',
            subcontId: '',
            spkId: '',
            noSpk: '',
            nilaiSpk: 0,
            paidSpk: 0,
            spkProgress: 0,
            segmen: '',
            noInvoice: '',
            termin: '',
            nominal: 0,
            attachmentUrl: '',
            attachmentName: ''
        };
        this.activeModal = 'subcont-inv';
        this.scheduleIconRefresh();
    },

    async saveSubcontInvoice() {
        if (!this.canPerm('subcont_inv_input', 'C') && !this.canPerm('sisa_tagihan_subcont', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengajukan invoice subcont.', 'error');
            return;
        }
        if (this.isSubmitting) return;
        const prj = this.getProjectByCode(this.formSubcontInv.kodeProject);
        if (!this.formSubcontInv.kodeProject || !prj) {
            this.showToast('Pilih Project terlebih dahulu.', 'error');
            return;
        }
        if (!this.formSubcontInv.subcontId) {
            this.showToast('Pilih Subcont Penagih terlebih dahulu.', 'error');
            return;
        }
        const spks = this.getSelectableSpksForInv(this.formSubcontInv.kodeProject, this.formSubcontInv.subcontId);
        const selectedSpk = spks.find(d => d.id === this.formSubcontInv.spkId) || null;
        if (!selectedSpk) {
            this.showToast('Pilih No SPK terlebih dahulu.', 'error');
            return;
        }

        const subName = this.getSubcontName(this.formSubcontInv.subcontId);
        const cleanSegmen = (selectedSpk.segmen || this.formSubcontInv.segmen || '').trim().toUpperCase();
        const autoNoInvoice = this.generateSubcontInvoiceNumber(
            this.formSubcontInv.kodeProject,
            this.formSubcontInv.subcontId,
            selectedSpk.noSpk
        );

        const newInv = {
            id: 'SINV-' + Date.now(),
            noInvoice: autoNoInvoice,
            tanggal: new Date().toISOString().split('T')[0],
            kodeProject: this.formSubcontInv.kodeProject,
            projectName: prj.projectName || this.formSubcontInv.kodeProject,
            subcontId: this.formSubcontInv.subcontId,
            subcontName: subName,
            segmen: cleanSegmen,
            termin: (this.formSubcontInv.termin || '').trim(),
            nominal: Number(this.formSubcontInv.nominal) || 0,
            status: 'Pending',
            tanggalBayar: '',
            noKwitansi: '',
            paidBy: '',
            catatanBayar: '',
            attachmentUrl: this.formSubcontInv.attachmentUrl || '',
            attachmentName: this.formSubcontInv.attachmentName || ''
        };
        const notif = {
            id: 'NTF-' + Date.now(),
            type: 'SUBCONT_INV',
            title: 'Tagihan Baru dari ' + subName + ' (' + this.formSubcontInv.kodeProject + (cleanSegmen ? ' • ' + cleanSegmen : '') + ')',
            nominal: newInv.nominal,
            detail: newInv.noInvoice + ' • ' + newInv.termin,
            timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
            isRead: false,
            targetRoles: ['ACC', 'BOD', 'SUPER_ADMIN'],
            createdById: this.currentUserId || '',
            readBy: []
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('subcont_invoices', [this.mapSubcontInvToDb(newInv)], 'id');
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            this.subcontInvoices.unshift(newInv);
            this.notifications.unshift(notif);
            this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Tagihan Subcont (' + newInv.noInvoice + ') diajukan & tersimpan di Supabase!', 'success');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan tagihan subcont: ' + (err.message || err), 'error');
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openPaySubcontConfirmModal(inv) {
        this.modalTitle = 'Konfirmasi Pencairan Pembayaran Subcont';
        this.paySubcontDraft = {
            id: inv.id,
            noInvoice: inv.noInvoice,
            subcontName: inv.subcontName,
            projectName: inv.projectName,
            termin: inv.termin,
            nominal: inv.nominal,
            tanggalBayar: inv.tanggalBayar || new Date().toISOString().split('T')[0],
            catatanBayar: inv.catatanBayar || ''
        };
        this.activeModal = 'pay-subcont-confirm';
    },

    generateNextKwitansiNumber(payDate = '', remoteRows = null) {
        const dStr = (payDate || new Date().toISOString().split('T')[0]).trim();
        const year = /^\d{4}/.test(dStr) ? dStr.slice(0, 4) : String(new Date().getFullYear());
        const usedNumbers = new Set();
        let maxSeq = 0;

        const inspectNo = (rawNo) => {
            const no = (rawNo || '').trim();
            if (!no) return;
            usedNumbers.add(no.toUpperCase());
            const m = no.match(/^KWT\/ACM\/(\d{4})\/(\d+)$/i);
            if (m && m[1] === year) {
                const parsed = parseInt(m[2], 10);
                if (!isNaN(parsed) && parsed > maxSeq) {
                    maxSeq = parsed;
                }
            }
        };

        (this.subcontInvoices || []).forEach(item => inspectNo(item.noKwitansi));
        if (Array.isArray(remoteRows)) {
            remoteRows.forEach(r => inspectNo(r.no_kwitansi ?? r.noKwitansi));
        }

        let seq = maxSeq + 1;
        let candidate = 'KWT/ACM/' + year + '/' + String(seq).padStart(3, '0');
        while (usedNumbers.has(candidate.toUpperCase())) {
            seq += 1;
            candidate = 'KWT/ACM/' + year + '/' + String(seq).padStart(3, '0');
        }
        return candidate;
    },

    ensureKwitansiMetadata(inv, remoteRows = null) {
        if (!inv) return;
        if (!inv.noKwitansi) {
            inv.noKwitansi = this.generateNextKwitansiNumber(inv.tanggalBayar, remoteRows);
        }
        if (!inv.paidBy) {
            inv.paidBy = this.canPerm('accounting_main', 'U')
                ? (this.currentUser || 'Finance & Accounting')
                : 'Finance & Accounting';
        }
    },

    async ensureKwitansiMetadataAsync(inv) {
        if (!inv) return;
        let remoteRows = null;
        if (!inv.noKwitansi && supabaseClient) {
            try {
                const { data, error } = await supabaseClient
                    .from('subcont_invoices')
                    .select('id, no_kwitansi');
                if (!error && Array.isArray(data)) {
                    remoteRows = data;
                }
            } catch (_) {}
        }
        this.ensureKwitansiMetadata(inv, remoteRows);
    },

    async confirmPaySubcontInvoice() {
        if (this.isSubmitting) return;
        const inv = (this.subcontInvoices || []).find(x => x.id === this.paySubcontDraft.id);
        if (!inv) return;
        inv.tanggalBayar = this.paySubcontDraft.tanggalBayar || new Date().toISOString().split('T')[0];
        inv.catatanBayar = (this.paySubcontDraft.catatanBayar || '').trim();
        inv.paidBy = this.currentUser || inv.paidBy || 'Finance & Accounting';
        await this.processSubcontInvoice(inv, 'Paid', inv.tanggalBayar, true);
        this.activeModal = '';
    },

    async processSubcontInvoice(inv, newStatus, customPayDate, autoDownloadPdf = false) {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat memverifikasi atau mencairkan tagihan.', 'error');
            return;
        }
        if (this.isSubmitting) return;
        const prevStatus = inv.status;
        const prevTanggal = inv.tanggalBayar;
        const prevKwitansi = inv.noKwitansi;

        this.isSubmitting = true;
        try {
            inv.status = newStatus;
            let notif = null;
            if (newStatus === 'Paid') {
                inv.tanggalBayar = customPayDate || inv.tanggalBayar || new Date().toISOString().split('T')[0];
                await this.ensureKwitansiMetadataAsync(inv);
                notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'SUBCONT_PAID',
                    title: 'Pencairan Subcont Lunas & Kwitansi PDF Terbit: ' + inv.subcontName + ' (' + inv.kodeProject + (inv.segmen ? ' • ' + inv.segmen : '') + ')',
                    nominal: Number(inv.nominal) || 0,
                    detail: inv.noKwitansi + ' • ' + inv.noInvoice + ' • ' + inv.termin + ' • Cair Tgl: ' + inv.tanggalBayar,
                    timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
                    isRead: false,
                    targetRoles: ['PM', 'SM', 'BOD', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
            }

            if (supabaseClient) {
                this.isLocalPushing = true;
                let attempts = 0;
                while (attempts < 5) {
                    attempts++;
                    try {
                        await this.upsertRows('subcont_invoices', [this.mapSubcontInvToDb(inv)], 'id');
                        break;
                    } catch (upsertErr) {
                        const errMsg = String(upsertErr?.message || upsertErr || '');
                        if (newStatus === 'Paid' && !prevKwitansi && (errMsg.includes('23505') || errMsg.toLowerCase().includes('duplicate'))) {
                            inv.noKwitansi = '';
                            await this.ensureKwitansiMetadataAsync(inv);
                            if (notif) {
                                notif.detail = inv.noKwitansi + ' • ' + inv.noInvoice + ' • ' + inv.termin + ' • Cair Tgl: ' + inv.tanggalBayar;
                            }
                            continue;
                        }
                        throw upsertErr;
                    }
                }
                if (notif) await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (notif) this.notifications.unshift(notif);
            this.invalidateMemo();
            if (newStatus === 'Paid' && autoDownloadPdf) {
                await this.downloadKwitansiPdf(inv, true, false);
            }
            this.showToast(
                newStatus === 'Paid'
                    ? ('Tagihan ' + inv.noInvoice + ' LUNAS (' + inv.noKwitansi + ') & tersimpan di Supabase!')
                    : ('Status tagihan ' + inv.noInvoice + ' diperbarui menjadi ' + newStatus),
                'success'
            );
        } catch (err) {
            inv.status = prevStatus;
            inv.tanggalBayar = prevTanggal;
            inv.noKwitansi = prevKwitansi;
            this.showToast('Gagal update tagihan di Supabase: ' + (err.message || err), 'error');
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    getUniqueProjectRegions() {
        const regions = (this.masterProject || [])
            .map(p => (p.region || '').trim())
            .filter(Boolean);
        return [...new Set(regions)];
    },

    getProjectsByRegion(area) {
        if (!area) return [];
        return (this.masterProject || []).filter(p => (p.region || '').trim() === area.trim());
    },

    onClientInvAreaChange() {
        const projects = this.getProjectsByRegion(this.formClientInv.area);
        if (projects.length > 0) {
            this.formClientInv.lokasiPekerjaan = projects[0].projectName;
            this.formClientInv.noPO = projects[0].noPO || '';
        } else {
            this.formClientInv.lokasiPekerjaan = '';
            this.formClientInv.noPO = '';
        }
    },

    onClientInvLokasiChange() {
        const matched = (this.masterProject || []).find(
            p => (p.region || '').trim() === (this.formClientInv.area || '').trim() &&
                 p.projectName === this.formClientInv.lokasiPekerjaan
        ) || (this.masterProject || []).find(p => p.projectName === this.formClientInv.lokasiPekerjaan);
        this.formClientInv.noPO = matched ? (matched.noPO || '') : '';
    },

    calcClientInvoiceTaxes(rawDpp) {
        const dpp = Number(rawDpp) || 0;
        if (dpp < 0) {
            return { pph175: 0, ppn11: 0, nettTerima: dpp };
        }
        const pph175 = Math.round(dpp * 0.0175);
        const ppn11 = Math.round(dpp * 0.11);
        const nettTerima = dpp - pph175 + ppn11;
        return { pph175, ppn11, nettTerima };
    },

    calcNettClientInvoice(dpp) {
        return this.calcClientInvoiceTaxes(dpp).nettTerima;
    },

    openClientInvoiceModal() {
        this.modalTitle = 'Input Invoice Klien & Rekap Cash Bank';
        const regions = this.getUniqueProjectRegions();
        const defaultArea = regions.length > 0 ? regions[0] : '';
        const areaProjects = this.getProjectsByRegion(defaultArea);
        const defaultLokasi = areaProjects.length > 0 ? areaProjects[0].projectName : '';
        const defaultNoPO = areaProjects.length > 0 ? (areaProjects[0].noPO || '') : '';

        this.formClientInv = {
            area: defaultArea,
            noPO: defaultNoPO,
            lokasiPekerjaan: defaultLokasi,
            termInv: 'Term I (40%)',
            noInvoice: '',
            tglInvoice: new Date().toISOString().split('T')[0],
            noFakturPajak: '',
            nilaiDpp: 0,
            statusPembayaran: 'OUTSTANDING',
            tglCb: ''
        };
        this.activeModal = 'client-inv';
    },

    async saveClientInvoice() {
        if (!this.canPerm('accounting_main', 'C')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat membuat invoice klien.', 'error');
            return;
        }
        if (this.isSubmitting) return;
        const dpp = Number(this.formClientInv.nilaiDpp) || 0;
        const { pph175, ppn11, nettTerima } = this.calcClientInvoiceTaxes(dpp);
        const newInv = {
            id: 'CINV-' + Date.now(),
            ...this.formClientInv,
            nilaiDpp: dpp,
            pph175,
            ppn11,
            nettTerima
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('client_invoices', [this.mapClientInvToDb(newInv)], 'id');
            }
            this.clientInvoices.unshift(newInv);
            this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Invoice Klien & Rekap Cash Bank tersimpan di Supabase.', 'success');
        } catch (err) {
            this.showToast('Gagal simpan invoice klien: ' + (err.message || err), 'error');
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async markClientInvoicePaid(inv) {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat melunaskan invoice klien.', 'error');
            return;
        }
        if (this.isSubmitting) return;
        const prevStatus = inv.statusPembayaran;
        const prevCb = inv.tglCb;

        inv.statusPembayaran = 'LUNAS';
        inv.tglCb = new Date().toISOString().split('T')[0];
        const notif = {
            id: 'NTF-' + Date.now(),
            type: 'CLIENT_PAID',
            title: 'Pembayaran Klien Lunas: ' + (inv.noInvoice || inv.noPO),
            nominal: Number(inv.nettTerima) || 0,
            detail: inv.lokasiPekerjaan + ' • ' + inv.termInv + ' • Tgl CB: ' + inv.tglCb,
            timestamp: new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
            isRead: false,
            targetRoles: ['PM', 'BOD', 'DC', 'SUPER_ADMIN'],
            createdById: this.currentUserId || '',
            readBy: []
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('client_invoices', [this.mapClientInvToDb(inv)], 'id');
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            this.notifications.unshift(notif);
            this.invalidateMemo();
            this.showToast('Invoice ' + (inv.noInvoice || inv.noPO) + ' ditandai LUNAS & tersimpan!', 'success');
        } catch (err) {
            inv.statusPembayaran = prevStatus;
            inv.tglCb = prevCb;
            this.showToast('Gagal update invoice klien: ' + (err.message || err), 'error');
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    }
};