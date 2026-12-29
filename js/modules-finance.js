window.ACM_ModulesFinance = {
    // --- FILE ATTACHMENT & PREVIEW ---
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
            } else if (target === 'permit') {
                this.permitForm.attachmentUrl = url;
                this.permitForm.attachmentName = name;
            } else if (target === 'snd') {
                this.sndForm.attachmentUrl = url;
                this.sndForm.attachmentName = name;
            } else if (target === 'doc') {
                this.docForm.attachmentUrl = url;
                this.docForm.attachmentName = name;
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
        this.scheduleIconRefresh();
    },

    isImageUrl(url) {
        if (!url) return false;
        return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co');
    },

    // --- ACTIONS: WASPANG HARIAN (INTERNAL, SUBCONT & SEGMEN/FDT) ---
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

    filterWaspangItemsByQuery(query) {
        const list = this.getWaspangSelectableItems();
        const q = (query || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(it =>
            (it.designator || '').toLowerCase().includes(q)
            || (it.namaPekerjaan || '').toLowerCase().includes(q)
            || (it.segmen || '').toLowerCase().includes(q)
            || (it.label || '').toLowerCase().includes(q)
        );
    },

    getWaspangSelectedItemLabel() {
        if (!this.waspangForm?.subcontId || !this.waspangForm?.subcontBoqLineId) {
            return '-- Pilih Item Kerja --';
        }
        const item = this.getWaspangSelectableItems().find(it => it.id === this.waspangForm.subcontBoqLineId);
        if (!item) return '-- Pilih Item Kerja --';
        const segTag = item.segmen ? ('[' + item.segmen + '] ') : '';
        return segTag + item.designator + ' - ' + item.namaPekerjaan;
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
            this.showToast('Akses ditolak: Anda tidak memiliki izin input laporan Waspang.');
            return;
        }
        if (this.isSubmitting) return;
        if (!this.waspangForm.kodeProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const prj = this.getProjectByCode(this.waspangForm.kodeProject);
        if (!prj || !this.waspangForm.subcontId || !this.waspangForm.subcontBoqLineId) {
            this.showToast('Pilih Pelaksana (Internal / Subcont) dan Item Pekerjaan terlebih dahulu.');
            return;
        }

        const addVol = Number(String(this.waspangForm.volume ?? '').replace(',', '.')) || 0;
        if (addVol <= 0) {
            this.showToast('Volume harian harus lebih besar dari 0.');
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
                    this.showToast('Item BoQ Project tidak ditemukan.');
                    return;
                }

                const targetInternal = this.getInternalBoqTarget(this.waspangForm.kodeProject, mainBoq);
                const realisasiInternal = this.getInternalBoqRealisasi(this.waspangForm.kodeProject, mainBoq);
                const maxRemaining = Math.max(0, targetInternal - realisasiInternal);

                if (addVol > maxRemaining + 1e-6) {
                    this.showToast(
                        maxRemaining <= 1e-6
                            ? 'Sisa target internal untuk item ini sudah 0 (terpenuhi atau sudah dialokasikan ke SPK Subcont).'
                            : 'Validasi Ditolak: Volume (' + addVol + ') melebihi sisa target internal (' + maxRemaining + ').'
                    );
                    return;
                }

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
                    await this.upsertRows('waspang_logs', [this.mapWaspangToDb(newLog)], 'id');
                }
                this.waspangLogs.unshift(newLog);
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.waspangForm.volume = '';
                this.waspangForm.keterangan = '';
                this.waspangForm.attachmentUrl = '';
                this.waspangForm.attachmentName = '';
                this.showToast('Progress Waspang untuk Tim Internal ACM tersimpan (+' + addVol + ')!');
                this.scheduleIconRefresh();
                return;
            }

            // MODE SUBCONT
            const sline = this.getSelectedWaspangBoqLine();
            if (!sline) {
                this.showToast('Item pekerjaan subcont tidak ditemukan.');
                return;
            }

            const subId = this.waspangForm.subcontId || sline.subcontId;
            if (typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(this.waspangForm.kodeProject, subId, sline.segmen || '')) {
                this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved sehingga realisasi tidak dapat diubah lagi.');
                return;
            }

            const maxRemaining = Math.max(0, (Number(sline.volAwal) || 0) - (Number(sline.volAkhir) || 0));
            if (addVol > maxRemaining + 1e-6) {
                this.showToast('Validasi Ditolak: Volume (' + addVol + ') melebihi sisa target SPK subcont (' + maxRemaining + ').');
                return;
            }

            const prevSlineVol = Number(sline.volAkhir) || 0;
            sline.volAkhir = Math.min(Number(sline.volAwal) || (prevSlineVol + addVol), Math.round((prevSlineVol + addVol) * 10000) / 10000);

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
                } catch (dbErr) {
                    sline.volAkhir = prevSlineVol;
                    await this.deleteRowDirect('waspang_logs', 'id', newLog.id).catch(() => {});
                    throw dbErr;
                }
            }

            this.waspangLogs.unshift(newLog);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.waspangForm.volume = '';
            this.waspangForm.keterangan = '';
            this.waspangForm.attachmentUrl = '';
            this.waspangForm.attachmentName = '';
            this.showToast('Progress Waspang untuk ' + subName + (logSegmen ? ' (' + logSegmen + ')' : '') + ' tersimpan (+' + addVol + ')!');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan Waspang ke Supabase: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- TAGIHAN SUBCONT & VERIFIKASI ACCOUNTING ---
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

    resolveSpkForSubcontInvoice(inv) {
        if (!inv) return null;
        const spks = Array.isArray(this.spkDocuments) ? this.spkDocuments : [];
        const noInv = (inv.noInvoice || '').trim();

        const m = noInv.match(/^INV-(.+)-(\d+)$/i);
        if (m && m[1]) {
            const spkNoTarget = m[1].trim().toLowerCase();
            const byNo = spks.find(d => (d.noSpk || '').trim().toLowerCase() === spkNoTarget);
            if (byNo) return byNo;
        }

        const seg = (inv.segmen || '').trim();
        return spks.find(d =>
            d.kodeProject === inv.kodeProject &&
            d.subcontId === inv.subcontId &&
            (d.segmen || '').trim() === seg &&
            d.status !== 'Rejected'
        ) || spks.find(d =>
            d.kodeProject === inv.kodeProject &&
            d.subcontId === inv.subcontId &&
            d.status !== 'Rejected'
        ) || null;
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
            const entries = spkItems
                .filter(it => typeof this.isProgressExcludedDesignator !== 'function' || !this.isProgressExcludedDesignator(it.designator))
                .map(it => {
                    const live = liveById.get(it.id) || liveByDesig.get(it.designator);
                    const va = Number(it.volAwal) || 0;
                    const vk = live ? (Number(live.volAkhir) || 0) : (Number(it.volAkhir) || 0);
                    const hs = Number(it.hargaSubcont) || (live ? Number(live.hargaSubcont) : 0) || 0;
                    return { designator: it.designator, targetVol: va, actualVol: vk, unitWeight: hs };
                });
            return this.calcWeightedProgress(entries);
        }
        return this.getSubcontPhysicalProgress(spk.kodeProject, spk.subcontId, seg);
    },

    generateSubcontInvoiceNumber(kodeProject, subcontId, noSpk, extraList = null) {
        const cleanSpk = (noSpk || '').trim();
        if (!cleanSpk) return '';
        const prefix = 'INV-' + cleanSpk + '-';
        const prefixLower = prefix.toLowerCase();
        let maxSeq = 0;
        const existingSet = new Set();

        const inspect = (list) => {
            (list || []).forEach(inv => {
                const noInv = (inv.noInvoice || '').trim();
                if (!noInv) return;
                existingSet.add(noInv.toLowerCase());
                if (kodeProject && inv.kodeProject !== kodeProject) return;
                if (subcontId && inv.subcontId !== subcontId) return;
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
        };

        inspect(this.subcontInvoices);
        inspect(extraList);

        let nextSeq = maxSeq + 1;
        let candidate = prefix + nextSeq;
        while (existingSet.has(candidate.toLowerCase())) {
            nextSeq += 1;
            candidate = prefix + nextSeq;
        }
        return candidate;
    },

    calcSubcontInvBisaTagih(nilaiSpk, spkProgress, paidSpk) {
        const nilai = Number(nilaiSpk) || 0;
        const prog = Number(spkProgress) || 0;
        const paid = Number(paidSpk) || 0;
        const bruto90 = (nilai * 0.9) * (prog / 100);
        return Math.max(0, Math.round(bruto90 - paid));
    },

    applySubcontInvBisaTagih() {
        if (!this.formSubcontInv?.spkId) return;
        const bisa = this.calcSubcontInvBisaTagih(
            this.formSubcontInv.nilaiSpk,
            this.formSubcontInv.spkProgress,
            this.formSubcontInv.paidSpk
        );
        this.formSubcontInv.bisaTagih = bisa;
        this.formSubcontInv.nominal = bisa;
    },

    onSubcontInvProjectChange(kodeProject) {
        this.formSubcontInv.kodeProject = kodeProject || '';
        this.formSubcontInv.subcontId = '';
        this.formSubcontInv.spkId = '';
        this.formSubcontInv.noSpk = '';
        this.formSubcontInv.nilaiSpk = 0;
        this.formSubcontInv.paidSpk = 0;
        this.formSubcontInv.spkProgress = 0;
        this.formSubcontInv.bisaTagih = 0;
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
            this.formSubcontInv.bisaTagih = 0;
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
            this.formSubcontInv.bisaTagih = 0;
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
        this.formSubcontInv.bisaTagih = this.calcSubcontInvBisaTagih(
            this.formSubcontInv.nilaiSpk,
            this.formSubcontInv.spkProgress,
            this.formSubcontInv.paidSpk
        );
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
            bisaTagih: 0,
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

    async saveSubcontInvoice(downloadPdfAfter = false) {
        if (!this.canPerm('subcont_inv_input', 'C') && !this.canPerm('sisa_tagihan_subcont', 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengajukan tagihan subcont.');
            return;
        }
        if (this.isSubmitting) return;
        const prj = this.getProjectByCode(this.formSubcontInv.kodeProject);
        if (!this.formSubcontInv.kodeProject || !prj) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        if (!this.formSubcontInv.subcontId) {
            this.showToast('Pilih Subcont Penagih terlebih dahulu.');
            return;
        }
        const spks = this.getSelectableSpksForInv(this.formSubcontInv.kodeProject, this.formSubcontInv.subcontId);
        const selectedSpk = spks.find(d => d.id === this.formSubcontInv.spkId) || null;
        if (!selectedSpk) {
            this.showToast('Pilih No SPK terlebih dahulu.');
            return;
        }

        const termin = (this.formSubcontInv.termin || '').trim();
        if (!termin) {
            this.showToast('Termin / keterangan tagihan wajib diisi.');
            return;
        }
        const nominal = Number(String(this.formSubcontInv.nominal ?? '').replace(',', '.')) || 0;
        if (!Number.isFinite(nominal) || nominal <= 0) {
            this.showToast('Nominal tagihan harus lebih besar dari 0.');
            return;
        }

        const subName = this.getSubcontName(this.formSubcontInv.subcontId);
        const cleanSegmen = (selectedSpk.segmen || this.formSubcontInv.segmen || '').trim().toUpperCase();
        const submittedAtStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

        this.isSubmitting = true;
        try {
            let remoteInvoices = null;
            if (supabaseClient) {
                const { data: freshInvs, error: freshErr } = await supabaseClient
                    .from('subcont_invoices')
                    .select('id, no_invoice, kode_project, subcont_id')
                    .eq('kode_project', this.formSubcontInv.kodeProject)
                    .limit(1000);
                if (!freshErr && Array.isArray(freshInvs)) {
                    remoteInvoices = freshInvs.map(r => ({
                        id: r.id,
                        noInvoice: r.no_invoice || '',
                        kodeProject: r.kode_project || '',
                        subcontId: r.subcont_id || ''
                    }));
                }
            }

            const autoNoInvoice = this.generateSubcontInvoiceNumber(
                this.formSubcontInv.kodeProject,
                this.formSubcontInv.subcontId,
                selectedSpk.noSpk,
                remoteInvoices
            );

            const newInv = {
                id: 'SINV-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
                noInvoice: autoNoInvoice,
                tanggal: new Date().toISOString().split('T')[0],
                kodeProject: this.formSubcontInv.kodeProject,
                projectName: prj.projectName || this.formSubcontInv.kodeProject,
                subcontId: this.formSubcontInv.subcontId,
                subcontName: subName,
                segmen: cleanSegmen,
                termin,
                nominal,
                status: 'Pending',
                tanggalBayar: '',
                noKwitansi: '',
                paidBy: '',
                catatanBayar: '',
                attachmentUrl: this.formSubcontInv.attachmentUrl || '',
                attachmentName: this.formSubcontInv.attachmentName || '',
                submittedBy: this.currentUser || 'Project / Operasional',
                submittedAt: submittedAtStr
            };
            const notif = {
                id: 'NTF-' + Date.now(),
                type: 'SUBCONT_INV',
                title: 'Tagihan Baru dari ' + subName + ' (' + this.formSubcontInv.kodeProject + (cleanSegmen ? ' • ' + cleanSegmen : '') + ')',
                nominal: newInv.nominal,
                detail: newInv.noInvoice + ' • ' + newInv.termin,
                timestamp: submittedAtStr,
                isRead: false,
                targetRoles: ['ACC', 'BOD', 'SUPER_ADMIN'],
                createdById: this.currentUserId || '',
                readBy: []
            };

            if (supabaseClient) {
                this.isLocalPushing = true;
                let attempts = 0;
                while (attempts < 4) {
                    attempts++;
                    try {
                        await this.upsertRows('subcont_invoices', [this.mapSubcontInvToDb(newInv)], 'id');
                        break;
                    } catch (upsertErr) {
                        const msg = String(upsertErr?.message || upsertErr || '');
                        if (msg.includes('23505') || msg.toLowerCase().includes('duplicate')) {
                            const { data: latest } = await supabaseClient
                                .from('subcont_invoices')
                                .select('id, no_invoice, kode_project, subcont_id')
                                .eq('kode_project', newInv.kodeProject)
                                .limit(1000);
                            const mappedLatest = (latest || []).map(r => ({
                                id: r.id,
                                noInvoice: r.no_invoice || '',
                                kodeProject: r.kode_project || '',
                                subcontId: r.subcont_id || ''
                            }));
                            newInv.noInvoice = this.generateSubcontInvoiceNumber(
                                newInv.kodeProject,
                                newInv.subcontId,
                                selectedSpk.noSpk,
                                mappedLatest
                            );
                            notif.detail = newInv.noInvoice + ' • ' + newInv.termin;
                            continue;
                        }
                        throw upsertErr;
                    }
                }
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            this.subcontInvoices.unshift(newInv);
            this.notifications.unshift(notif);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';

            if (downloadPdfAfter && typeof this.downloadSubcontInvSubmissionPdf === 'function') {
                await this.downloadSubcontInvSubmissionPdf(newInv, true);
                this.showToast('Tagihan (' + newInv.noInvoice + ') diajukan & Bukti Pengajuan PDF berhasil diunduh!');
            } else {
                this.showToast('Tagihan Subcont (' + newInv.noInvoice + ') diajukan & tersimpan di Supabase!');
            }
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan tagihan subcont: ' + (err.message || err));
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
                    .select('id, no_kwitansi')
                    .neq('no_kwitansi', '')
                    .order('no_kwitansi', { ascending: false })
                    .limit(1000);
                if (!error && Array.isArray(data)) {
                    remoteRows = data;
                }
            } catch (_) {}
        }
        this.ensureKwitansiMetadata(inv, remoteRows);
    },

    async confirmPaySubcontInvoice() {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat mencairkan pembayaran.');
            return;
        }
        if (this.isSubmitting) return;
        const inv = (this.subcontInvoices || []).find(x => x.id === this.paySubcontDraft.id);
        if (!inv) return;

        const prevCatatan = inv.catatanBayar;
        const prevPaidBy = inv.paidBy;
        const payDate = (this.paySubcontDraft.tanggalBayar || '').trim() || new Date().toISOString().split('T')[0];

        inv.catatanBayar = (this.paySubcontDraft.catatanBayar || '').trim();
        inv.paidBy = this.currentUser || inv.paidBy || 'Finance & Accounting';

        const ok = await this.processSubcontInvoice(inv, 'Paid', payDate, true);
        if (ok) {
            this.activeModal = '';
        } else {
            inv.catatanBayar = prevCatatan;
            inv.paidBy = prevPaidBy;
        }
    },

    async processSubcontInvoice(inv, newStatus, customPayDate, autoDownloadPdf = false) {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat memproses tagihan.');
            return false;
        }
        if (this.isSubmitting) return false;
        const prevStatus = inv.status;
        const prevTanggal = inv.tanggalBayar;
        const prevKwitansi = inv.noKwitansi;
        const prevPaidBy = inv.paidBy;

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
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (newStatus === 'Paid' && autoDownloadPdf) {
                await this.downloadKwitansiPdf(inv, true, false);
            }
            this.showToast(newStatus === 'Paid'
                ? ('Tagihan ' + inv.noInvoice + ' LUNAS (' + inv.noKwitansi + ') & tersimpan di Supabase!')
                : ('Status tagihan ' + inv.noInvoice + ' diperbarui menjadi ' + newStatus));
            if (newStatus === 'Paid' && typeof this.sendSubcontPaidTelegramNotif === 'function') {
                this.sendSubcontPaidTelegramNotif(inv);
            }
            return true;
        } catch (err) {
            inv.status = prevStatus;
            inv.tanggalBayar = prevTanggal;
            inv.noKwitansi = prevKwitansi;
            inv.paidBy = prevPaidBy;
            this.showToast('Gagal update tagihan di Supabase: ' + (err.message || err));
            return false;
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
            this.scheduleIconRefresh();
        }
    },

    // --- INVOICE KLIEN & REKAP CB ---
    getUniqueProjectRegions() {
        const regions = (this.masterProject || [])
            .map(p => (p.region || '').trim())
            .filter(Boolean);
        return [...new Set(regions)];
    },

    getProjectsByRegion(area) {
        if (!area) return [];
        const target = area.trim().toLowerCase();
        return (this.masterProject || []).filter(p => (p.region || '').trim().toLowerCase() === target);
    },

    getFilteredClientInvProjects(query) {
        const q = (query || '').trim().toLowerCase();
        const area = (this.formClientInv?.area || '').trim();
        let list = Array.isArray(this.masterProject) ? this.masterProject : [];

        if (!q && area) {
            list = this.getProjectsByRegion(area);
        } else if (q) {
            const areaLower = area.toLowerCase();
            list = list.filter(p =>
                (p.projectName || '').toLowerCase().includes(q)
                || (p.kodeProject || '').toLowerCase().includes(q)
                || (p.noPO || '').toLowerCase().includes(q)
                || (p.region || '').toLowerCase().includes(q)
            );
            if (areaLower) {
                list = [...list].sort((a, b) => {
                    const aMatch = (a.region || '').trim().toLowerCase() === areaLower ? 0 : 1;
                    const bMatch = (b.region || '').trim().toLowerCase() === areaLower ? 0 : 1;
                    return aMatch - bMatch;
                });
            }
        }
        return list;
    },

    getClientInvStandardTerms() {
        return [
            'Term I (40%)',
            'Term II (30%)',
            'Term III (25%)',
            'Term IV (5%)',
            'Term I (80%)',
            'Term II (20%)',
            'Term (100%)',
            'Term Final Rekon'
        ];
    },

    getProcessedClientInvTerms() {
        const targetPO = (this.formClientInv?.noPO || '').trim().toLowerCase();
        const targetLok = (this.formClientInv?.lokasiPekerjaan || '').trim().toLowerCase();
        const used = new Set();
        if (!targetPO && !targetLok) return used;

        (this.clientInvoices || []).forEach(inv => {
            if (!inv) return;
            if (this.clientInvEditingId && inv.id === this.clientInvEditingId) return;
            const status = (inv.statusPembayaran || '').trim().toUpperCase();
            if (status === 'NON FAKTUR' || status === 'DOC INV') return;
            const hasNoInv = Boolean((inv.noInvoice || '').trim());
            if ((!status || status === 'BELUM DITAGIHKAN') && !hasNoInv) return;

            const invPo = (inv.noPO || '').trim().toLowerCase();
            const invLok = (inv.lokasiPekerjaan || '').trim().toLowerCase();
            const isSameProject = (targetPO && invPo) ? (invPo === targetPO) : (Boolean(targetLok && invLok) && invLok === targetLok);
            if (!isSameProject) return;

            const termKey = (inv.termInv || '').trim().toLowerCase();
            if (termKey) used.add(termKey);
        });
        return used;
    },

    getAvailableClientInvTerms() {
        const used = this.getProcessedClientInvTerms();
        return this.getClientInvStandardTerms().filter(t => !used.has(t.trim().toLowerCase()));
    },

    selectClientInvProject(prj) {
        if (!prj) {
            this.formClientInv.lokasiPekerjaan = '';
            this.formClientInv.noPO = '';
            return;
        }
        this.formClientInv.area = prj.region || '';
        this.formClientInv.lokasiPekerjaan = prj.projectName || '';
        this.formClientInv.noPO = prj.noPO || '';
        const st = String(this.formClientInv.statusPembayaran || '').trim().toUpperCase();
        if (st === 'NON FAKTUR') {
            if (!this.formClientInv.termInv) this.formClientInv.termInv = 'Non Faktur';
        } else if (st === 'DOC INV') {
            if (!this.formClientInv.termInv) this.formClientInv.termInv = 'Doc Inv';
        } else {
            const avail = this.getAvailableClientInvTerms();
            if (!avail.includes(this.formClientInv.termInv)) {
                this.formClientInv.termInv = avail[0] || '';
            }
        }
    },

    onClientInvStatusChange() {
        const st = String(this.formClientInv?.statusPembayaran || '').trim().toUpperCase();
        if (st === 'NON FAKTUR') {
            if (!this.formClientInv.termInv || this.formClientInv.termInv === 'Doc Inv' || this.getClientInvStandardTerms().includes(this.formClientInv.termInv)) {
                this.formClientInv.termInv = 'Non Faktur';
            }
        } else if (st === 'DOC INV') {
            if (!this.formClientInv.termInv || this.formClientInv.termInv === 'Non Faktur' || this.getClientInvStandardTerms().includes(this.formClientInv.termInv)) {
                this.formClientInv.termInv = 'Doc Inv';
            }
        } else if (!this.formClientInv.termInv || ['Non Faktur', 'Doc Inv'].includes(this.formClientInv.termInv)) {
            const avail = this.getAvailableClientInvTerms();
            this.formClientInv.termInv = avail[0] || '';
        }
    },

    getLastProcessedClientInvInfo() {
        const targetPO = (this.formClientInv?.noPO || '').trim().toLowerCase();
        const targetLok = (this.formClientInv?.lokasiPekerjaan || '').trim().toLowerCase();
        if (!targetPO && !targetLok) return null;

        const list = (this.clientInvoices || []).filter(inv => {
            if (!inv) return false;
            const status = (inv.statusPembayaran || '').trim().toUpperCase();
            if (!status || status === 'BELUM DITAGIHKAN' || status === 'NON FAKTUR' || status === 'DOC INV') return false;

            const invPo = (inv.noPO || '').trim().toLowerCase();
            const invLok = (inv.lokasiPekerjaan || '').trim().toLowerCase();
            if (targetPO && invPo) return invPo === targetPO;
            if (targetLok && invLok) return invLok === targetLok;
            return false;
        });

        if (list.length === 0) return null;

        const getTermWeight = (term) => {
            const t = (term || '').trim().toLowerCase();
            if (t.includes('final')) return 100;
            if (t.includes('100%')) return 90;
            if (t.includes('iv') || t.includes('4')) return 40;
            if (t.includes('iii') || t.includes('3')) return 30;
            if (t.includes('ii') || t.includes('2')) return 20;
            if (t.includes('i') || t.includes('1')) return 10;
            return 0;
        };

        const sorted = [...list].sort((a, b) => {
            const da = (a.tglInvoice || a.tglCb || '').trim();
            const db = (b.tglInvoice || b.tglCb || '').trim();
            if (da !== db) return db.localeCompare(da);
            const wa = getTermWeight(a.termInv);
            const wb = getTermWeight(b.termInv);
            if (wa !== wb) return wb - wa;
            return String(b.id || '').localeCompare(String(a.id || ''));
        });

        return sorted[0];
    },

    onClientInvAreaChange() {
        const area = (this.formClientInv?.area || '').trim().toLowerCase();
        if (!area) return;
        const curLok = (this.formClientInv?.lokasiPekerjaan || '').trim();
        if (!curLok) return;
        const matched = (this.masterProject || []).find(
            p => (p.projectName || '').trim() === curLok && (p.region || '').trim().toLowerCase() === area
        );
        if (!matched) {
            this.formClientInv.lokasiPekerjaan = '';
            this.formClientInv.noPO = '';
        }
    },

    onClientInvLokasiChange() {
        const areaTarget = (this.formClientInv.area || '').trim().toLowerCase();
        const matched = (this.masterProject || []).find(
            p => (p.region || '').trim().toLowerCase() === areaTarget &&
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

    openClientInvoiceModal(inv = null) {
        const isEdit = Boolean(inv && inv.id);
        if (isEdit && !this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat mengedit data ini.');
            return;
        }
        if (isEdit) {
            this.clientInvEditingId = inv.id;
            this.modalTitle = 'Edit Invoice Klien / Rekap Cash Bank';
            this.formClientInv = {
                area: inv.area || '',
                noPO: inv.noPO || '',
                lokasiPekerjaan: inv.lokasiPekerjaan || '',
                termInv: inv.termInv || '',
                noInvoice: inv.noInvoice || '',
                tglInvoice: inv.tglInvoice || '',
                noFakturPajak: inv.noFakturPajak || '',
                nilaiDpp: Number(inv.nilaiDpp) || 0,
                statusPembayaran: inv.statusPembayaran || 'OUTSTANDING',
                tglCb: inv.tglCb || ''
            };
        } else {
            this.clientInvEditingId = '';
            this.modalTitle = 'Input Invoice Klien & Rekap Cash Bank';
            this.formClientInv = {
                area: '',
                noPO: '',
                lokasiPekerjaan: '',
                termInv: 'Term I (40%)',
                noInvoice: '',
                tglInvoice: new Date().toISOString().split('T')[0],
                noFakturPajak: '',
                nilaiDpp: 0,
                statusPembayaran: 'OUTSTANDING',
                tglCb: ''
            };
        }
        this.activeModal = 'client-inv';
        this.scheduleIconRefresh();
    },

    async saveClientInvoice() {
        const isEdit = Boolean(this.clientInvEditingId);
        if (!this.canPerm('accounting_main', isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat menyimpan invoice klien.');
            return;
        }
        if (this.isSubmitting) return;

        const isNonInv = this.isClientNonInvoiceStatus(this.formClientInv.statusPembayaran);
        if (!this.formClientInv.lokasiPekerjaan) {
            this.showToast('Pilih Lokasi Pekerjaan / Project terlebih dahulu.');
            return;
        }
        if (!isNonInv && !this.formClientInv.noPO) {
            this.showToast('No PO wajib terisi untuk status Invoice.');
            return;
        }

        let termClean = (this.formClientInv.termInv || '').trim();
        if (isNonInv) {
            if (!termClean) {
                termClean = String(this.formClientInv.statusPembayaran).trim().toUpperCase() === 'NON FAKTUR'
                    ? 'Non Faktur'
                    : 'Doc Inv';
            }
        } else {
            if (!termClean) {
                this.showToast('Pilih Term Pembayaran terlebih dahulu.');
                return;
            }
            if (this.getProcessedClientInvTerms().has(termClean.toLowerCase())) {
                this.showToast('Term "' + termClean + '" sudah pernah diproses pada project ini.');
                return;
            }
        }

        const dpp = Number(this.formClientInv.nilaiDpp) || 0;
        const taxes = isNonInv
            ? { pph175: 0, ppn11: 0, nettTerima: 0 }
            : this.calcClientInvoiceTaxes(dpp);

        const rowObj = {
            id: isEdit ? this.clientInvEditingId : ('CINV-' + Date.now()),
            ...this.formClientInv,
            termInv: termClean,
            nilaiDpp: dpp,
            pph175: taxes.pph175,
            ppn11: taxes.ppn11,
            nettTerima: taxes.nettTerima
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('client_invoices', [this.mapClientInvToDb(rowObj)], 'id');
            }
            if (!Array.isArray(this.clientInvoices)) this.clientInvoices = [];
            if (isEdit) {
                const idx = this.clientInvoices.findIndex(x => x.id === rowObj.id);
                if (idx !== -1) this.clientInvoices[idx] = rowObj;
                else this.clientInvoices.unshift(rowObj);
            } else {
                this.clientInvoices.unshift(rowObj);
            }
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.clientInvEditingId = '';
            this.activeModal = '';
            this.showToast((isEdit ? 'Data "' : 'Data baru "') + rowObj.statusPembayaran + '" berhasil disimpan di Supabase.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan invoice klien: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openClientInvPayConfirmModal(inv) {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat mengubah status lunas invoice klien.');
            return;
        }
        if (!inv) return;
        this.modalTitle = 'Konfirmasi Pelunasan Invoice Klien (Tgl CB)';
        this.payClientInvDraft = {
            id: inv.id,
            area: inv.area || '',
            noPO: inv.noPO || '',
            lokasiPekerjaan: inv.lokasiPekerjaan || '',
            termInv: inv.termInv || '',
            noInvoice: inv.noInvoice || '',
            noFakturPajak: inv.noFakturPajak || '',
            nilaiDpp: Number(inv.nilaiDpp) || 0,
            nettTerima: Number(inv.nettTerima) || 0,
            tglCb: inv.tglCb || new Date().toISOString().split('T')[0]
        };
        this.activeModal = 'pay-client-inv-confirm';
        this.scheduleIconRefresh();
    },

    async confirmPayClientInvoice() {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat mengubah status lunas invoice klien.');
            return;
        }
        if (this.isSubmitting) return;
        const inv = (this.clientInvoices || []).find(x => x.id === this.payClientInvDraft.id);
        if (!inv) return;

        const tglCb = (this.payClientInvDraft.tglCb || '').trim();
        if (!tglCb) {
            this.showToast('Tanggal CB wajib diisi.');
            return;
        }

        const ok = await this.markClientInvoicePaid(inv, tglCb);
        if (ok) {
            this.activeModal = '';
        }
    },

    async markClientInvoicePaid(inv, customCbDate = '') {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat mengubah status lunas invoice klien.');
            return false;
        }
        if (this.isSubmitting) return false;
        const prevStatus = inv.statusPembayaran;
        const prevCb = inv.tglCb;

        inv.statusPembayaran = 'LUNAS';
        inv.tglCb = (customCbDate || '').trim() || new Date().toISOString().split('T')[0];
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
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Invoice ' + (inv.noInvoice || inv.noPO) + ' ditandai LUNAS (Tgl CB: ' + inv.tglCb + ') & tersimpan!');
            return true;
        } catch (err) {
            inv.statusPembayaran = prevStatus;
            inv.tglCb = prevCb;
            this.showToast('Gagal update invoice klien: ' + (err.message || err));
            return false;
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- TRANSAKSI KEUANGAN, PERPUTARAN KAS & ANALISIS KEUNTUNGAN ---
    getPoToProjectMap() {
        return this.memoizeFrame('poToPrjMap', () => {
            const map = new Map();
            (this.masterProject || []).forEach(p => {
                const po = (p?.noPO || '').trim().toLowerCase();
                if (po && !map.has(po)) map.set(po, p);
            });
            return map;
        });
    },

    getUnifiedFinanceEntries() {
        return this.memoizeFrame('unifiedFinEntries', () => {
            const entries = [];
            const poMap = this.getPoToProjectMap();

            // 1. Penerimaan Invoice Klien (LUNAS)
            (this.clientInvoices || []).forEach(inv => {
                if (!inv || inv.statusPembayaran !== 'LUNAS') return;
                const poKey = (inv.noPO || '').trim().toLowerCase();
                const prj = poKey ? poMap.get(poKey) : null;
                entries.push({
                    id: 'CINV-' + inv.id,
                    source: 'CLIENT',
                    sourceLabel: 'Invoice Klien',
                    tanggal: (inv.tglCb || inv.tglInvoice || '').slice(0, 10),
                    jenis: 'MASUK',
                    kategori: 'Penerimaan Invoice Klien',
                    kodeProject: prj ? prj.kodeProject : '',
                    projectName: inv.lokasiPekerjaan || prj?.projectName || '-',
                    noReferensi: inv.noInvoice || inv.noPO || '-',
                    metodeBayar: 'Cash & Bank',
                    nominal: Number(inv.nettTerima) || 0,
                    nilaiDpp: Number(inv.nilaiDpp) || 0,
                    keterangan: (inv.termInv || 'Pembayaran Klien') + (inv.noPO ? (' • PO: ' + inv.noPO) : ''),
                    createdBy: 'Accounting',
                    isManual: false
                });
            });

            // 2. Pencairan Pembayaran Subcont (Paid)
            (this.subcontInvoices || []).forEach(inv => {
                if (!inv || inv.status !== 'Paid') return;
                entries.push({
                    id: 'SINV-' + inv.id,
                    source: 'SUBCONT',
                    sourceLabel: 'Bayar Subcont',
                    tanggal: (inv.tanggalBayar || inv.tanggal || '').slice(0, 10),
                    jenis: 'KELUAR',
                    kategori: 'Pembayaran Subcont',
                    kodeProject: inv.kodeProject || '',
                    projectName: inv.projectName || '-',
                    noReferensi: inv.noKwitansi || inv.noInvoice || '-',
                    metodeBayar: 'Transfer Bank',
                    nominal: Number(inv.nominal) || 0,
                    nilaiDpp: 0,
                    keterangan: (inv.subcontName || '-') + (inv.segmen ? (' [' + inv.segmen + ']') : '') + ' • ' + (inv.termin || '-'),
                    createdBy: inv.paidBy || 'Accounting',
                    isManual: false
                });
            });

            // 3. Transaksi Keuangan Manual (Kas Masuk Lainnya / Pengeluaran Operasional)
            (this.financeTransactions || []).forEach(tx => {
                if (!tx) return;
                const prj = tx.kodeProject ? this.getProjectByCode(tx.kodeProject) : null;
                entries.push({
                    id: tx.id,
                    rawTx: tx,
                    source: 'MANUAL',
                    sourceLabel: 'Kas Manual',
                    tanggal: (tx.tanggal || '').slice(0, 10),
                    jenis: (tx.jenis || 'KELUAR').toUpperCase() === 'MASUK' ? 'MASUK' : 'KELUAR',
                    kategori: tx.kategori || 'Lain-lain',
                    kodeProject: tx.kodeProject || '',
                    projectName: prj ? prj.projectName : (tx.kodeProject || 'Umum / Operasional Kantor'),
                    noReferensi: tx.noReferensi || '-',
                    metodeBayar: tx.metodeBayar || 'Transfer Bank',
                    nominal: Number(tx.nominal) || 0,
                    nilaiDpp: 0,
                    keterangan: tx.keterangan || '-',
                    createdBy: tx.createdBy || '-',
                    isManual: true
                });
            });

            return entries.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || String(b.id || '').localeCompare(String(a.id || '')));
        });
    },

    getFinanceCategoryOptions() {
        const set = new Set();
        this.getUnifiedFinanceEntries().forEach(e => {
            if (e && e.kategori) set.add(e.kategori);
        });
        return Array.from(set).sort();
    },

    getFilteredFinanceEntries(ignoreSourceTab = false) {
        const f = this.finTxFilter || {};
        const srcTab = ignoreSourceTab ? 'ALL' : (this.finTxLedgerSource || 'ALL');
        const cacheKey = 'filtFinEntries:' + srcTab + ':' + (f.project || 'ALL') + ':' + (f.jenis || 'ALL') + ':' + (f.kategori || 'ALL') + ':' + (f.dateFrom || '') + ':' + (f.dateTo || '') + ':' + (f.search || '');

        return this.memoizeFrame(cacheKey, () => {
            const prjF = f.project || 'ALL';
            const jnsF = f.jenis || 'ALL';
            const katF = f.kategori || 'ALL';
            const dFrom = (f.dateFrom || '').trim();
            const dTo = (f.dateTo || '').trim();
            const q = (f.search || '').trim().toLowerCase();

            return this.getUnifiedFinanceEntries().filter(e => {
                if (srcTab !== 'ALL' && e.source !== srcTab) return false;
                if (prjF === 'GENERAL') {
                    if (e.kodeProject) return false;
                } else if (prjF !== 'ALL' && e.kodeProject !== prjF) {
                    return false;
                }
                if (jnsF !== 'ALL' && e.jenis !== jnsF) return false;
                if (katF !== 'ALL' && e.kategori !== katF) return false;
                if (dFrom && (!e.tanggal || e.tanggal < dFrom)) return false;
                if (dTo && (!e.tanggal || e.tanggal > dTo)) return false;
                if (q) {
                    const match = (e.noReferensi || '').toLowerCase().includes(q)
                        || (e.keterangan || '').toLowerCase().includes(q)
                        || (e.kategori || '').toLowerCase().includes(q)
                        || (e.kodeProject || '').toLowerCase().includes(q)
                        || (e.projectName || '').toLowerCase().includes(q)
                        || (e.metodeBayar || '').toLowerCase().includes(q)
                        || (e.createdBy || '').toLowerCase().includes(q);
                    if (!match) return false;
                }
                return true;
            });
        });
    },

    getVisibleFinanceEntries() {
        return this.getFilteredFinanceEntries(false).slice(0, this.finTxDisplayLimit || 50);
    },

    loadMoreFinanceEntries() {
        this.finTxDisplayLimit = (this.finTxDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllFinanceEntries() {
        this.finTxDisplayLimit = this.getFilteredFinanceEntries(false).length || 9999;
        this.scheduleIconRefresh();
    },

    getFinTxProjectFilterLabel() {
        const val = this.finTxFilter?.project || 'ALL';
        if (val === 'ALL') return 'Semua Project & Umum';
        if (val === 'GENERAL') return 'Umum / Non-Project';
        return this.getProjectSelectLabel(val, 'Semua Project & Umum');
    },

    resetFinTxFilters() {
        this.finTxFilter = { project: 'ALL', jenis: 'ALL', kategori: 'ALL', dateFrom: '', dateTo: '', search: '' };
        this.finTxLedgerSource = 'ALL';
        this.finTxDisplayLimit = 50;
    },

    // --- REKAP BULANAN & CASH BANK FILTER (AREA, BULAN, TAHUN) ---
    parseClientInvDateParts(inv) {
        if (!inv) return { year: '', month: '' };
        const raw = (inv.statusPembayaran === 'LUNAS'
            ? (inv.tglCb || inv.tglInvoice)
            : (inv.tglInvoice || inv.tglCb)
        ) || '';
        const s = String(raw).trim();
        if (!s) return { year: '', month: '' };

        let m = s.match(/^(\d{4})[\/\-](\d{1,2})(?:[\/\-]\d{1,2})?/);
        if (m) {
            return { year: m[1], month: m[2].padStart(2, '0') };
        }
        m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (m) {
            return { year: m[3], month: m[2].padStart(2, '0') };
        }
        return { year: '', month: '' };
    },

    getRekapBulananAreas() {
        const set = new Set();
        (this.clientInvoices || []).forEach(inv => {
            if (!inv || this.isClientNonInvoiceStatus(inv)) return;
            const a = (inv?.area || '').trim();
            if (a && (!this.isRegionRestricted() || this.isRegionAllowed(a))) set.add(a);
        });
        (this.masterProject || []).forEach(p => {
            const a = (p?.region || '').trim();
            if (a && (!this.isRegionRestricted() || this.isRegionAllowed(a))) set.add(a);
        });
        return Array.from(set).sort();
    },

    getRekapBulananYears() {
        const set = new Set([String(new Date().getFullYear())]);
        (this.clientInvoices || []).forEach(inv => {
            if (!inv || this.isClientNonInvoiceStatus(inv)) return;
            const { year } = this.parseClientInvDateParts(inv);
            if (year && /^\d{4}$/.test(year)) set.add(year);
        });
        return Array.from(set).sort((a, b) => b.localeCompare(a));
    },

    getFilteredRekapBulananInvoices() {
        const f = this.rekapBulananFilter || {};
        const area = (f.area || 'ALL').trim().toLowerCase();
        const month = f.month || 'ALL';
        const year = f.year || 'ALL';

        return (this.clientInvoices || []).filter(inv => {
            if (!inv) return false;
            if (this.isClientNonInvoiceStatus(inv)) return false;
            if (area !== 'all' && (inv.area || '').trim().toLowerCase() !== area) return false;
            if (month !== 'ALL' || year !== 'ALL') {
                const parts = this.parseClientInvDateParts(inv);
                if (year !== 'ALL' && parts.year !== year) return false;
                if (month !== 'ALL' && parts.month !== month) return false;
            }
            return true;
        });
    },

    getRekapBulananSummary() {
        const list = this.getFilteredRekapBulananInvoices();
        let totalDpp = 0;
        let totalCair = 0;
        let totalOutstanding = 0;
        let countLunas = 0;
        let countOutstanding = 0;

        list.forEach(inv => {
            totalDpp += Number(inv.nilaiDpp) || 0;
            if (inv.statusPembayaran === 'LUNAS') {
                totalCair += Number(inv.nettTerima) || 0;
                countLunas++;
            } else {
                totalOutstanding += Number(inv.nettTerima) || 0;
                countOutstanding++;
            }
        });

        return {
            countAll: list.length,
            countLunas,
            countOutstanding,
            totalDpp,
            totalCair,
            totalOutstanding
        };
    },

    resetRekapBulananFilter() {
        this.rekapBulananFilter = { area: 'ALL', month: 'ALL', year: 'ALL' };
    },

    getFinanceTurnoverSummary() {
        const f = this.finTxFilter || {};
        const key = 'finTurnSum:' + (f.project || 'ALL') + ':' + (f.jenis || 'ALL') + ':' + (f.kategori || 'ALL') + ':' + (f.dateFrom || '') + ':' + (f.dateTo || '') + ':' + (f.search || '');

        return this.memoizeFrame(key, () => {
            const entries = this.getFilteredFinanceEntries(true);
            let clientCashIn = 0;
            let clientDppIn = 0;
            let manualCashIn = 0;
            let subcontCashOut = 0;
            let manualCashOut = 0;

            entries.forEach(e => {
                const nom = Number(e.nominal) || 0;
                if (e.jenis === 'MASUK') {
                    if (e.source === 'CLIENT') {
                        clientCashIn += nom;
                        clientDppIn += Number(e.nilaiDpp) || 0;
                    } else {
                        manualCashIn += nom;
                    }
                } else {
                    if (e.source === 'SUBCONT') subcontCashOut += nom;
                    else manualCashOut += nom;
                }
            });

            const totalCashIn = clientCashIn + manualCashIn;
            const totalCashOut = subcontCashOut + manualCashOut;
            const totalTurnover = totalCashIn + totalCashOut;
            const netCashProfit = totalCashIn - totalCashOut;
            const netCashMarginPct = totalCashIn > 0 ? Math.round((netCashProfit / totalCashIn) * 1000) / 10 : 0;

            const prjF = f.project || 'ALL';
            const projectsScope = prjF === 'GENERAL'
                ? []
                : (prjF === 'ALL' ? (this.masterProject || []) : (this.masterProject || []).filter(p => p.kodeProject === prjF));
            const poSet = new Set(projectsScope.map(p => (p.noPO || '').trim().toLowerCase()).filter(Boolean));
            const codeSet = new Set(projectsScope.map(p => p.kodeProject));

            const pendingClientReceivable = (this.clientInvoices || [])
                .filter(i => !this.isClientNonInvoiceStatus(i) && i.statusPembayaran !== 'LUNAS' && (prjF === 'ALL' || poSet.has((i.noPO || '').trim().toLowerCase())))
                .reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);

            const pendingSubcontPayable = (this.subcontInvoices || [])
                .filter(i => i.status !== 'Paid' && (prjF === 'ALL' || codeSet.has(i.kodeProject)))
                .reduce((s, i) => s + (Number(i.nominal) || 0), 0);

            let contractValueKlien = 0;
            let contractSpkSubcont = 0;
            let materialAcmCost = 0;
            const canSeeWh = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();

            projectsScope.forEach(p => {
                const akhir = this.getProjectBoqTotal(p.kodeProject, 'akhir');
                const awal = this.getProjectBoqTotal(p.kodeProject, 'awal');
                contractValueKlien += (akhir > 0 ? akhir : awal);

                const subAkhir = this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'akhir');
                const subAwal = this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'awal');
                contractSpkSubcont += (subAkhir > 0 ? subAkhir : subAwal);

                if (canSeeWh) {
                    materialAcmCost += this.getProjectMaterialAcmCost(p.kodeProject);
                }
            });

            const projectedProjectProfit = contractValueKlien - contractSpkSubcont - materialAcmCost - manualCashOut;
            const projectedMarginPct = contractValueKlien > 0 ? Math.round((projectedProjectProfit / contractValueKlien) * 1000) / 10 : 0;

            return {
                txCount: entries.length,
                clientCashIn,
                clientDppIn,
                manualCashIn,
                totalCashIn,
                subcontCashOut,
                manualCashOut,
                totalCashOut,
                totalTurnover,
                netCashProfit,
                netCashMarginPct,
                pendingClientReceivable,
                pendingSubcontPayable,
                contractValueKlien,
                contractSpkSubcont,
                materialAcmCost,
                projectedProjectProfit,
                projectedMarginPct
            };
        });
    },

    getFinanceCategoryBreakdown() {
        const entries = this.getFilteredFinanceEntries(true);
        const map = {};
        let totalIn = 0;
        let totalOut = 0;

        entries.forEach(e => {
            const nom = Number(e.nominal) || 0;
            if (e.jenis === 'MASUK') totalIn += nom;
            else totalOut += nom;
            const key = e.jenis + '::' + e.kategori;
            if (!map[key]) {
                map[key] = { key, jenis: e.jenis, kategori: e.kategori, count: 0, total: 0 };
            }
            map[key].count++;
            map[key].total += nom;
        });

        return Object.values(map)
            .map(row => {
                const denom = row.jenis === 'MASUK' ? totalIn : totalOut;
                return {
                    ...row,
                    pct: denom > 0 ? Math.round((row.total / denom) * 1000) / 10 : 0
                };
            })
            .sort((a, b) => b.total - a.total);
    },

    getFinanceProjectProfitBreakdown() {
        const prjF = this.finTxFilter?.project || 'ALL';
        const key = 'finPrjBrk:' + prjF + ':' + (this.finTxFilter?.dateFrom || '') + ':' + (this.finTxFilter?.dateTo || '');

        return this.memoizeFrame(key, () => {
            if (prjF === 'GENERAL') return [];
            const projects = prjF === 'ALL'
                ? (this.masterProject || [])
                : (this.masterProject || []).filter(p => p.kodeProject === prjF);
            const entries = this.getFilteredFinanceEntries(true);
            const canSeeWh = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();

            const byPrj = {};
            entries.forEach(e => {
                if (!e.kodeProject) return;
                if (!byPrj[e.kodeProject]) {
                    byPrj[e.kodeProject] = { cashIn: 0, bayarSubcont: 0, biayaOpsManual: 0 };
                }
                const nom = Number(e.nominal) || 0;
                if (e.jenis === 'MASUK') byPrj[e.kodeProject].cashIn += nom;
                else if (e.source === 'SUBCONT') byPrj[e.kodeProject].bayarSubcont += nom;
                else byPrj[e.kodeProject].biayaOpsManual += nom;
            });

            return projects.map(p => {
                const agg = byPrj[p.kodeProject] || { cashIn: 0, bayarSubcont: 0, biayaOpsManual: 0 };
                const akhir = this.getProjectBoqTotal(p.kodeProject, 'akhir');
                const awal = this.getProjectBoqTotal(p.kodeProject, 'awal');
                const kontrakKlien = akhir > 0 ? akhir : awal;

                const subAkhir = this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'akhir');
                const subAwal = this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'awal');
                const spkSubcont = subAkhir > 0 ? subAkhir : subAwal;

                const biayaMatAcm = canSeeWh ? this.getProjectMaterialAcmCost(p.kodeProject) : 0;
                const totalCashOut = agg.bayarSubcont + agg.biayaOpsManual;
                const perputaran = agg.cashIn + totalCashOut;
                const keuntunganKas = agg.cashIn - totalCashOut;
                const estKeuntunganAkhir = kontrakKlien - spkSubcont - biayaMatAcm - agg.biayaOpsManual;
                const marginPct = kontrakKlien > 0 ? Math.round((estKeuntunganAkhir / kontrakKlien) * 1000) / 10 : 0;

                return {
                    kodeProject: p.kodeProject,
                    projectName: p.projectName,
                    region: p.region || '-',
                    kontrakKlien,
                    cashIn: agg.cashIn,
                    bayarSubcont: agg.bayarSubcont,
                    biayaMatAcm,
                    biayaOpsManual: agg.biayaOpsManual,
                    totalCashOut,
                    perputaran,
                    keuntunganKas,
                    estKeuntunganAkhir,
                    marginPct
                };
            })
            .filter(r => r.perputaran > 0 || r.kontrakKlien > 0 || r.biayaMatAcm > 0)
            .sort((a, b) => b.perputaran - a.perputaran);
        });
    },

    openFinanceTxModal(tx = null) {
        if (!this.canPerm('finance_tx', tx ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengelola transaksi keuangan.');
            return;
        }
        if (tx) {
            this.finTxEditingId = tx.id;
            this.modalTitle = 'Edit Transaksi Keuangan Manual';
            this.formFinanceTx = {
                tanggal: tx.tanggal || new Date().toISOString().split('T')[0],
                jenis: tx.jenis || 'KELUAR',
                kategori: tx.kategori || 'Operasional Lapangan',
                kodeProject: tx.kodeProject || '',
                noReferensi: tx.noReferensi || '',
                metodeBayar: tx.metodeBayar || 'Transfer Bank',
                nominal: Number(tx.nominal) || 0,
                keterangan: tx.keterangan || ''
            };
        } else {
            this.finTxEditingId = '';
            this.modalTitle = 'Catat Transaksi Keuangan Baru';
            const prePrj = (this.finTxFilter?.project && !['ALL', 'GENERAL'].includes(this.finTxFilter.project))
                ? this.finTxFilter.project
                : '';
            this.formFinanceTx = {
                tanggal: new Date().toISOString().split('T')[0],
                jenis: 'KELUAR',
                kategori: 'Operasional Lapangan',
                kodeProject: prePrj,
                noReferensi: '',
                metodeBayar: 'Transfer Bank',
                nominal: 0,
                keterangan: ''
            };
        }
        this.activeModal = 'finance-tx';
        this.scheduleIconRefresh();
    },

    onFormFinanceTxJenisChange() {
        const isIn = this.formFinanceTx?.jenis === 'MASUK';
        const list = isIn ? (this.finTxCategoriesIn || []) : (this.finTxCategoriesOut || []);
        if (!list.includes(this.formFinanceTx.kategori)) {
            this.formFinanceTx.kategori = list[0] || (isIn ? 'Modal / Kas Masuk' : 'Operasional Lapangan');
        }
    },

    async saveFinanceTx() {
        const isEdit = Boolean(this.finTxEditingId);
        if (!this.canPerm('finance_tx', isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat menyimpan transaksi keuangan.');
            return;
        }
        if (this.isSubmitting) return;

        const f = this.formFinanceTx;
        const nominal = Number(String(f.nominal ?? '').replace(',', '.')) || 0;
        if (!Number.isFinite(nominal) || nominal <= 0) {
            this.showToast('Nominal transaksi harus lebih besar dari 0.');
            return;
        }
        const kategori = (f.kategori || '').trim();
        if (!kategori) {
            this.showToast('Kategori transaksi wajib dipilih.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const txObj = {
            id: isEdit ? this.finTxEditingId : ('FTX-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5)),
            tanggal: f.tanggal || new Date().toISOString().split('T')[0],
            jenis: f.jenis === 'MASUK' ? 'MASUK' : 'KELUAR',
            kategori,
            kodeProject: (f.kodeProject || '').trim(),
            noReferensi: (f.noReferensi || '').trim(),
            metodeBayar: f.metodeBayar || 'Transfer Bank',
            nominal,
            keterangan: (f.keterangan || '').trim(),
            createdBy: this.currentUser || 'Accounting',
            createdAt: nowStr
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('finance_transactions', [this.mapFinanceTxToDb(txObj)], 'id');
            }
            if (!Array.isArray(this.financeTransactions)) this.financeTransactions = [];
            const idx = this.financeTransactions.findIndex(x => x.id === txObj.id);
            if (idx !== -1) this.financeTransactions[idx] = txObj;
            else this.financeTransactions.unshift(txObj);

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.finTxEditingId = '';
            this.showToast((isEdit ? 'Transaksi diperbarui: ' : 'Transaksi keuangan dicatat: ') + this.formatRupiah(txObj.nominal));
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan transaksi keuangan: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteFinanceTx(id) {
        if (!this.canPerm('finance_tx', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus transaksi keuangan.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('finance_transactions', 'id', id);
            }
            this.financeTransactions = (this.financeTransactions || []).filter(t => t.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Transaksi keuangan berhasil dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal hapus transaksi keuangan: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    }
};
