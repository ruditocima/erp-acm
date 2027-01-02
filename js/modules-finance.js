window.ACM_ModulesFinance = {
    // --- FILE ATTACHMENT (UPLOAD KE GOOGLE DRIVE) & PREVIEW ---
    _getUploadContextForTarget(target) {
        if (target === 'waspang') return { moduleName: 'Waspang', kodeProject: this.waspangForm?.kodeProject || '' };
        if (target === 'subcont-inv') return { moduleName: 'Invoice_Subcont', kodeProject: this.formSubcontInv?.kodeProject || '' };
        if (target === 'permit') return { moduleName: 'Permit', kodeProject: this.permitForm?.kodeProject || '' };
        if (target === 'snd') return { moduleName: 'SND', kodeProject: this.sndForm?.kodeProject || '' };
        if (target === 'doc') return { moduleName: 'Doc_Control', kodeProject: this.docForm?.kodeProject || '' };
        if (target === 'reimburse') return { moduleName: 'Reimbursement', kodeProject: this.formReimburse?.kodeProject || 'Umum' };
        if (target === 'wh-tx') return { moduleName: 'Warehouse_BAST', kodeProject: this.formWarehouseTx?.kodeProject || this.formWarehouseTx?.noDokumen || 'Gudang' };
        return { moduleName: 'Umum', kodeProject: '' };
    },

    _readFileAsBase64Payload(file) {
        return new Promise((resolve, reject) => {
            const isImg = (file.type && file.type.startsWith('image/'))
                || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || '');

            if (isImg) {
                const reader = new FileReader();
                reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
                reader.onload = (e) => {
                    const img = new Image();
                    img.onerror = () => reject(new Error('Format gambar tidak valid / tidak didukung browser.'));
                    img.onload = () => {
                        const TARGET_MAX_BYTES = 45 * 1024; // Target maksimal ~45 KB
                        const MAX_SIDE_START = 720;

                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');

                        const encodeAt = (maxSide, mime, q) => {
                            const longest = Math.max(img.width, img.height) || 1;
                            const scale = longest > maxSide ? (maxSide / longest) : 1;
                            canvas.width = Math.max(1, Math.round(img.width * scale));
                            canvas.height = Math.max(1, Math.round(img.height * scale));
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            const dataUrl = canvas.toDataURL(mime, q);
                            const actualMime = (dataUrl.match(/^data:([^;]+);/) || [])[1] || mime;
                            const base64 = dataUrl.split(',')[1] || '';
                            const byteSize = Math.round((base64.length * 3) / 4);
                            return { base64, mimeType: actualMime, byteSize };
                        };

                        // Uji WebP (ukuran paling kecil), fallback ke JPEG jika tidak didukung
                        const probeWebp = encodeAt(MAX_SIDE_START, 'image/webp', 0.45);
                        const preferredMime = probeWebp.mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg';

                        let best = preferredMime === 'image/webp'
                            ? probeWebp
                            : encodeAt(MAX_SIDE_START, 'image/jpeg', 0.45);

                        const steps = [
                            { side: 720, q: 0.35 },
                            { side: 640, q: 0.28 },
                            { side: 540, q: 0.22 },
                            { side: 480, q: 0.18 }
                        ];

                        for (const step of steps) {
                            if (best.byteSize <= TARGET_MAX_BYTES) break;
                            const res = encodeAt(step.side, preferredMime, step.q);
                            if (res.byteSize < best.byteSize) {
                                best = res;
                            }
                        }

                        canvas.width = 0;
                        canvas.height = 0;

                        const ext = best.mimeType === 'image/webp' ? '.webp' : '.jpg';
                        const outName = (file.name || 'foto').replace(/\.[^.]+$/, '') + ext;
                        resolve({
                            base64: best.base64,
                            mimeType: best.mimeType,
                            fileName: outName,
                            byteSize: best.byteSize
                        });
                    };
                    img.src = e.target.result;
                };
                reader.readAsDataURL(file);
            } else {
                const reader = new FileReader();
                reader.onerror = () => reject(new Error('Gagal membaca dokumen.'));
                reader.onload = (e) => {
                    const dataUrl = String(e.target.result || '');
                    const base64 = dataUrl.split(',')[1] || '';
                    resolve({
                        base64,
                        mimeType: file.type || 'application/pdf',
                        fileName: file.name,
                        byteSize: Math.round((base64.length * 3) / 4)
                    });
                };
                reader.readAsDataURL(file);
            }
        });
    },

    async handleFileUpload(event, target) {
        const inputEl = event?.target;
        const file = inputEl?.files?.[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
            this.showToast('Ukuran file maksimal 10 MB untuk upload ke Google Drive.');
            if (inputEl) inputEl.value = '';
            return;
        }

        if (!supabaseClient) {
            this.showToast('Koneksi Supabase belum aktif untuk upload dokumen.');
            if (inputEl) inputEl.value = '';
            return;
        }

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
            } else if (target === 'reimburse') {
                this.formReimburse.attachmentUrl = url;
                this.formReimburse.attachmentName = name;
            } else if (target === 'wh-tx') {
                this.formWarehouseTx.attachmentUrl = url;
                this.formWarehouseTx.attachmentName = name;
            }
        };

        this.isUploadingAttachment = true;
        this.showToast('Mengompres & menyiapkan "' + file.name + '"...');

        try {
            const payloadFile = await this._readFileAsBase64Payload(file);
            const sizeKb = Math.max(1, Math.round((payloadFile.byteSize || file.size) / 1024));
            this.showToast('Mengunggah "' + payloadFile.fileName + '" (' + sizeKb + ' KB) ke Google Drive...');
            const ctx = this._getUploadContextForTarget(target);
            const datePrefix = new Date().toISOString().split('T')[0];
            const finalName = datePrefix + '_' + payloadFile.fileName;

            const fnName = typeof GDRIVE_EDGE_FUNCTION !== 'undefined' ? GDRIVE_EDGE_FUNCTION : 'gdrive-upload';
            const { data: json, error: fnErr } = await supabaseClient.functions.invoke(fnName, {
                body: {
                    fileName: finalName,
                    mimeType: payloadFile.mimeType,
                    base64: payloadFile.base64,
                    moduleName: ctx.moduleName,
                    kodeProject: ctx.kodeProject
                }
            });

            if (fnErr || !json || !json.ok || !json.viewUrl) {
                throw new Error(fnErr?.message || json?.error || 'Respons upload Google Drive tidak valid.');
            }

            applyUrl(json.viewUrl, json.fileName || finalName);
            this.showToast('Berhasil diunggah ke Google Drive! Klik Simpan untuk menyimpan data.');
        } catch (err) {
            console.error('Google Drive upload error:', err);
            if (inputEl) inputEl.value = '';
            this.showToast('Gagal upload ke Google Drive: ' + (err.message || err));
        } finally {
            this.isUploadingAttachment = false;
        }
    },

    extractGoogleDriveFileId(url) {
        if (!url || typeof url !== 'string') return '';
        const m1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
        if (m1) return m1[1];
        const m2 = url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
        if (m2) return m2[1];
        const m3 = url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/i);
        if (m3) return m3[1];
        return '';
    },

    getAttachmentImagePreviewSrc(url, step = 0) {
        const gId = this.extractGoogleDriveFileId(url);
        if (gId) {
            if (step === 0) return 'https://lh3.googleusercontent.com/d/' + gId + '=w1200';
            return 'https://drive.google.com/thumbnail?id=' + gId + '&sz=w1200';
        }
        return url;
    },

    onAttachmentImageError() {
        if (!this.previewAttachment) return;
        const gId = this.extractGoogleDriveFileId(this.previewAttachment.url);
        if (gId && (this.previewAttachment.imgStep || 0) < 1) {
            this.previewAttachment.imgStep = 1;
            return;
        }
        this.previewAttachment.imgFailed = true;
    },

    openAttachmentPreview(title, url, name) {
        this.modalTitle = title;
        this.previewAttachment = {
            url: url || '',
            name: name || 'Lampiran Dokumen',
            imgStep: 0,
            imgFailed: false
        };
        this.activeModal = 'attachment-preview';
        this.scheduleIconRefresh();
    },

    isImageUrl(url, fileName = '') {
        if (!url) return false;
        if (url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.includes('placehold.co')) {
            return true;
        }
        const gId = this.extractGoogleDriveFileId(url);
        if (gId) {
            const nameStr = String(fileName || this.previewAttachment?.name || '').trim().toLowerCase();
            if (/\.(pdf|doc|docx|xls|xlsx|zip|rar)$/i.test(nameStr)) return false;
            return /\.(jpg|jpeg|png|gif|webp)$/i.test(nameStr) || url.includes('thumbnail') || url.includes('googleusercontent');
        }
        return false;
    },

    // --- ACTIONS: WASPANG HARIAN (INTERNAL, SUBCONT, SPLIT KEGIATAN ADSS/PU-S & AUTO PC-TT-POLE) ---
    getSelectedWaspangBoqLine() {
        if (!this.waspangForm.subcontBoqLineId) return null;
        return (this.subcontBoqLines || []).find(x => x.id === this.waspangForm.subcontBoqLineId) || null;
    },

    getSelectedWaspangItemMeta() {
        const kodeProject = this.waspangForm?.kodeProject;
        const pelaksana = this.waspangForm?.subcontId;
        const itemId = this.waspangForm?.subcontBoqLineId;
        if (!kodeProject || !pelaksana || !itemId) return null;

        if (pelaksana === 'INTERNAL') {
            const line = (this.projectBoqLines || []).find(b => b.id === itemId && b.kodeProject === kodeProject);
            if (!line) return null;
            return {
                isInternal: true,
                line,
                designator: line.designator,
                satuan: line.satuan || '',
                segmen: '',
                targetVol: this.getInternalBoqTarget(kodeProject, line),
                currentVolAkhir: 0
            };
        }
        const sline = this.getSelectedWaspangBoqLine();
        if (!sline) return null;
        return {
            isInternal: false,
            line: sline,
            designator: sline.designator,
            satuan: sline.satuan || '',
            segmen: sline.segmen || '',
            targetVol: Number(sline.volAwal) || 0,
            currentVolAkhir: Number(sline.volAkhir) || 0
        };
    },

    getWaspangKegiatanForSelectedItem() {
        const meta = this.getSelectedWaspangItemMeta();
        if (!meta) return [];
        const stats = this.getWaspangSplitStatsForItem(
            this.waspangForm.kodeProject,
            this.waspangForm.subcontId,
            meta.designator,
            meta.targetVol,
            meta.currentVolAkhir,
            meta.segmen
        );
        return stats ? stats.breakdown : [];
    },

    onWaspangItemChange() {
        const breakdown = this.getWaspangKegiatanForSelectedItem();
        if (breakdown.length > 0) {
            const firstWithRemaining = breakdown.find(b => b.sisa > 0) || breakdown[0];
            this.waspangForm.kegiatan = firstWithRemaining.key;
        } else {
            this.waspangForm.kegiatan = '';
        }
        this.scheduleIconRefresh();
    },

    getWaspangKegiatanLabel(log) {
        if (!log || !log.kegiatan) return '';
        const opts = this.getWaspangKegiatanOptions(log.designator);
        const found = opts.find(o => o.key === String(log.kegiatan).toUpperCase());
        if (found) return found.shortLabel;
        return log.kegiatan + (log.kegiatanBobot ? (' ' + log.kegiatanBobot + '%') : '');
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
        const meta = this.getSelectedWaspangItemMeta();
        if (!meta) return null;

        const stats = this.getWaspangSplitStatsForItem(
            this.waspangForm.kodeProject,
            this.waspangForm.subcontId,
            meta.designator,
            meta.targetVol,
            meta.currentVolAkhir,
            meta.segmen
        );
        if (stats) {
            const activeOpt = stats.breakdown.find(b => b.key === this.waspangForm.kegiatan) || stats.breakdown[0];
            return {
                label: 'Sisa ' + activeOpt.shortLabel,
                sisa: activeOpt.sisa,
                satuan: meta.satuan,
                pct: stats.pct,
                breakdownText: stats.breakdown.map(b => b.shortLabel + ': ' + b.done + '/' + stats.target).join(' • ')
            };
        }

        if (meta.isInternal) {
            const realisasi = this.getInternalBoqRealisasi(this.waspangForm.kodeProject, meta.line);
            return {
                label: 'Sisa Target Internal',
                sisa: Math.max(0, meta.targetVol - realisasi),
                satuan: meta.satuan
            };
        }
        const segTxt = meta.segmen.trim() ? (' (' + meta.segmen.trim() + ')') : '';
        return {
            label: 'Sisa Target Subcont' + segTxt,
            sisa: Math.max(0, meta.targetVol - meta.currentVolAkhir),
            satuan: meta.satuan
        };
    },

    async _autoUpdatePcTtPoleAfterCor({ prj, subId, subName, segmen, addVol, tanggal, sourceDesignator, baseKeterangan }) {
        const kodeProject = prj.kodeProject;
        const cleanSeg = (segmen || '').trim();
        let updatedMsg = '';

        // 1. Jika pelaksana Subcont & PC-TT-POLE ada pada SPK Subcont tersebut, update SPK Subcont dulu
        if (subId) {
            const candidates = (this.subcontBoqLines || []).filter(s =>
                s.kodeProject === kodeProject
                && s.subcontId === subId
                && String(s.designator || '').trim().toUpperCase() === 'PC-TT-POLE'
            );
            const pcSub = candidates.find(s => (s.segmen || '').trim() === cleanSeg && ((Number(s.volAwal) || 0) - (Number(s.volAkhir) || 0)) > 0)
                || candidates.find(s => ((Number(s.volAwal) || 0) - (Number(s.volAkhir) || 0)) > 0);

            if (pcSub && !(typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(kodeProject, subId, pcSub.segmen || ''))) {
                const sisaSub = Math.max(0, (Number(pcSub.volAwal) || 0) - (Number(pcSub.volAkhir) || 0));
                const addPc = Math.min(addVol, sisaSub);
                if (addPc > 0) {
                    const prevPcVol = Number(pcSub.volAkhir) || 0;
                    pcSub.volAkhir = Math.min(Number(pcSub.volAwal) || (prevPcVol + addPc), Math.round((prevPcVol + addPc) * 10000) / 10000);
                    const autoLog = {
                        id: 'WSP-' + (Date.now() + 1) + '-PCTT',
                        tanggal,
                        kodeProject,
                        projectName: prj.projectName,
                        subcontId: subId,
                        subcontName: subName,
                        segmen: (pcSub.segmen || cleanSeg || '').toUpperCase(),
                        designator: pcSub.designator,
                        namaPekerjaan: pcSub.namaPekerjaan,
                        volume: addPc,
                        kegiatan: '',
                        kegiatanBobot: 0,
                        keterangan: '[AUTO Cor Tiang ' + sourceDesignator + ']' + (baseKeterangan ? ' ' + baseKeterangan : ''),
                        waspangName: this.currentUser + ' (Waspang)',
                        attachmentUrl: '',
                        attachmentName: ''
                    };
                    if (supabaseClient) {
                        await this.upsertRows('waspang_logs', [this.mapWaspangToDb(autoLog)], 'id');
                        await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(pcSub)], 'id');
                    }
                    this.waspangLogs.unshift(autoLog);
                    updatedMsg = 'PC-TT-POLE (+' + addPc + ')';
                }
            }
        }

        // 2. Update item BoQ Klien (PC-TT-POLE) secara langsung bila belum ter-handle penuh oleh SPK Subcont (atau mode Internal)
        if (!updatedMsg) {
            const pcMainBoq = (this.projectBoqLines || []).find(b =>
                b.kodeProject === kodeProject && String(b.designator || '').trim().toUpperCase() === 'PC-TT-POLE'
            );
            if (pcMainBoq) {
                const targetInt = this.getInternalBoqTarget(kodeProject, pcMainBoq);
                const realInt = this.getInternalBoqRealisasi(kodeProject, pcMainBoq);
                const sisaInt = Math.max(0, targetInt - realInt);
                const addPcInt = Math.min(addVol, sisaInt);

                if (addPcInt > 0) {
                    const autoIntLog = {
                        id: 'WSP-' + (Date.now() + 2) + '-PCTT',
                        tanggal,
                        kodeProject,
                        projectName: prj.projectName,
                        subcontId: '',
                        subcontName: 'Tim Internal ACM',
                        segmen: cleanSeg.toUpperCase(),
                        designator: pcMainBoq.designator,
                        namaPekerjaan: pcMainBoq.namaPekerjaan,
                        volume: addPcInt,
                        kegiatan: '',
                        kegiatanBobot: 0,
                        keterangan: '[AUTO Cor Tiang ' + sourceDesignator + ']' + (baseKeterangan ? ' ' + baseKeterangan : ''),
                        waspangName: this.currentUser + ' (Waspang)',
                        attachmentUrl: '',
                        attachmentName: ''
                    };
                    if (supabaseClient) {
                        await this.upsertRows('waspang_logs', [this.mapWaspangToDb(autoIntLog)], 'id');
                    }
                    this.waspangLogs.unshift(autoIntLog);
                    updatedMsg = 'BoQ Klien PC-TT-POLE (+' + addPcInt + ')';
                }

                // Sinkronkan juga kolom volAkhir BoQ Klien bila BA Rekon Klien belum terkunci Approved
                const isClientLocked = typeof this.isClientBaRekonApproved === 'function' && this.isClientBaRekonApproved(kodeProject);
                if (!isClientLocked) {
                    const totalFieldPc = typeof this.getProjectFieldRealisasiForDesignator === 'function'
                        ? this.getProjectFieldRealisasiForDesignator(kodeProject, pcMainBoq.designator)
                        : ((Number(pcMainBoq.volAkhir) || 0) + addVol);
                    const nextBoqAkhir = Math.min(Number(pcMainBoq.volAwal) || totalFieldPc, Math.round(totalFieldPc * 10000) / 10000);
                    if (nextBoqAkhir > (Number(pcMainBoq.volAkhir) || 0)) {
                        pcMainBoq.volAkhir = nextBoqAkhir;
                        if (supabaseClient) {
                            await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(pcMainBoq)], 'id');
                        }
                        if (!updatedMsg) updatedMsg = 'BoQ Klien PC-TT-POLE (' + nextBoqAkhir + ')';
                    }
                }
            }
        } else {
            // Jika PC-TT-POLE diupdate lewat SPK Subcont, tetap sinkronkan volAkhir item BoQ Klien bila belum Approved
            const pcMainBoq = (this.projectBoqLines || []).find(b =>
                b.kodeProject === kodeProject && String(b.designator || '').trim().toUpperCase() === 'PC-TT-POLE'
            );
            const isClientLocked = typeof this.isClientBaRekonApproved === 'function' && this.isClientBaRekonApproved(kodeProject);
            if (pcMainBoq && !isClientLocked) {
                const totalFieldPc = typeof this.getProjectFieldRealisasiForDesignator === 'function'
                    ? this.getProjectFieldRealisasiForDesignator(kodeProject, pcMainBoq.designator)
                    : 0;
                const nextBoqAkhir = Math.min(Number(pcMainBoq.volAwal) || totalFieldPc, Math.round(totalFieldPc * 10000) / 10000);
                if (nextBoqAkhir > (Number(pcMainBoq.volAkhir) || 0)) {
                    pcMainBoq.volAkhir = nextBoqAkhir;
                    if (supabaseClient) {
                        await this.upsertRows('project_boq_lines', [this.mapProjectBoqToDb(pcMainBoq)], 'id');
                    }
                }
            }
        }

        return updatedMsg;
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
        if (this.getProjectStatusDoc(prj.kodeProject) !== 'IMPLEMENTASI') {
            this.showToast('Project "' + prj.kodeProject + '" tidak berstatus dokumen IMPLEMENTASI.');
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
                const splitOpts = this.getWaspangKegiatanOptions(mainBoq.designator);
                let chosenOpt = null;
                let maxRemaining = 0;

                if (splitOpts.length > 0) {
                    const stats = this.getWaspangSplitStatsForItem(this.waspangForm.kodeProject, 'INTERNAL', mainBoq.designator, targetInternal, 0, '');
                    chosenOpt = stats.breakdown.find(b => b.key === this.waspangForm.kegiatan) || null;
                    if (!chosenOpt) {
                        this.showToast('Pilih Jenis Kegiatan terlebih dahulu.');
                        return;
                    }
                    maxRemaining = chosenOpt.sisa;
                } else {
                    const realisasiInternal = this.getInternalBoqRealisasi(this.waspangForm.kodeProject, mainBoq);
                    maxRemaining = Math.max(0, targetInternal - realisasiInternal);
                }

                if (addVol > maxRemaining + 1e-6) {
                    this.showToast(
                        maxRemaining <= 1e-6
                            ? ('Sisa target ' + (chosenOpt ? chosenOpt.shortLabel : 'internal') + ' untuk item ini sudah 0.')
                            : ('Validasi Ditolak: Volume (' + addVol + ') melebihi sisa kuota (' + maxRemaining + ').')
                    );
                    return;
                }

                const cleanKet = (this.waspangForm.keterangan || '').trim();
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
                    kegiatan: chosenOpt ? chosenOpt.key : '',
                    kegiatanBobot: chosenOpt ? chosenOpt.bobot : 0,
                    keterangan: cleanKet,
                    waspangName: this.currentUser + ' (Waspang)',
                    attachmentUrl: this.waspangForm.attachmentUrl || '',
                    attachmentName: this.waspangForm.attachmentName || ''
                };

                if (supabaseClient) {
                    this.isLocalPushing = true;
                    await this.upsertRows('waspang_logs', [this.mapWaspangToDb(newLog)], 'id');
                }
                this.waspangLogs.unshift(newLog);

                let pcAutoMsg = '';
                if (chosenOpt && chosenOpt.key === 'COR') {
                    pcAutoMsg = await this._autoUpdatePcTtPoleAfterCor({
                        prj,
                        subId: '',
                        subName: 'Tim Internal ACM',
                        segmen: newLog.segmen,
                        addVol,
                        tanggal: newLog.tanggal,
                        sourceDesignator: mainBoq.designator,
                        baseKeterangan: cleanKet
                    });
                }

                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.waspangForm.volume = '';
                this.waspangForm.keterangan = '';
                this.waspangForm.attachmentUrl = '';
                this.waspangForm.attachmentName = '';
                this.onWaspangItemChange();
                this.showToast(
                    'Progress Waspang Internal' + (chosenOpt ? (' [' + chosenOpt.shortLabel + ']') : '') + ' tersimpan (+' + addVol + ')'
                    + (pcAutoMsg ? (' & otomatis update ' + pcAutoMsg) : '') + '!'
                );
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

            const splitOpts = this.getWaspangKegiatanOptions(sline.designator);
            let chosenOpt = null;
            let maxRemaining = 0;

            if (splitOpts.length > 0) {
                const stats = this.getWaspangSplitStatsForItem(
                    this.waspangForm.kodeProject,
                    subId,
                    sline.designator,
                    sline.volAwal,
                    sline.volAkhir,
                    sline.segmen || ''
                );
                chosenOpt = stats.breakdown.find(b => b.key === this.waspangForm.kegiatan) || null;
                if (!chosenOpt) {
                    this.showToast('Pilih Jenis Kegiatan terlebih dahulu.');
                    return;
                }
                maxRemaining = chosenOpt.sisa;
            } else {
                maxRemaining = Math.max(0, (Number(sline.volAwal) || 0) - (Number(sline.volAkhir) || 0));
            }

            if (addVol > maxRemaining + 1e-6) {
                this.showToast(
                    maxRemaining <= 1e-6
                        ? ('Sisa kuota ' + (chosenOpt ? chosenOpt.shortLabel : 'SPK') + ' untuk item ini sudah 0.')
                        : ('Validasi Ditolak: Volume (' + addVol + ') melebihi sisa kuota (' + maxRemaining + ').')
                );
                return;
            }

            const prevSlineVol = Number(sline.volAkhir) || 0;
            const subName = this.getSubcontName(subId);
            const logSegmen = (sline.segmen || this.waspangForm.segmen || '').trim().toUpperCase();
            const cleanKet = (this.waspangForm.keterangan || '').trim();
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
                kegiatan: chosenOpt ? chosenOpt.key : '',
                kegiatanBobot: chosenOpt ? chosenOpt.bobot : 0,
                keterangan: cleanKet,
                waspangName: this.currentUser + ' (Waspang)',
                attachmentUrl: this.waspangForm.attachmentUrl || '',
                attachmentName: this.waspangForm.attachmentName || ''
            };

            this.waspangLogs.unshift(newLog);
            if (chosenOpt) {
                const afterStats = this.getWaspangSplitStatsForItem(
                    this.waspangForm.kodeProject,
                    subId,
                    sline.designator,
                    sline.volAwal,
                    prevSlineVol,
                    sline.segmen || ''
                );
                sline.volAkhir = afterStats ? afterStats.effectiveVol : prevSlineVol;
            } else {
                sline.volAkhir = Math.min(Number(sline.volAwal) || (prevSlineVol + addVol), Math.round((prevSlineVol + addVol) * 10000) / 10000);
            }

            if (supabaseClient) {
                this.isLocalPushing = true;
                try {
                    await this.upsertRows('waspang_logs', [this.mapWaspangToDb(newLog)], 'id');
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(sline)], 'id');
                } catch (dbErr) {
                    sline.volAkhir = prevSlineVol;
                    this.waspangLogs = (this.waspangLogs || []).filter(l => l.id !== newLog.id);
                    await this.deleteRowDirect('waspang_logs', 'id', newLog.id).catch(() => {});
                    throw dbErr;
                }
            }

            let pcAutoMsg = '';
            if (chosenOpt && chosenOpt.key === 'COR') {
                pcAutoMsg = await this._autoUpdatePcTtPoleAfterCor({
                    prj,
                    subId,
                    subName,
                    segmen: logSegmen,
                    addVol,
                    tanggal: newLog.tanggal,
                    sourceDesignator: sline.designator,
                    baseKeterangan: cleanKet
                });
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.waspangForm.volume = '';
            this.waspangForm.keterangan = '';
            this.waspangForm.attachmentUrl = '';
            this.waspangForm.attachmentName = '';
            this.onWaspangItemChange();
            this.showToast(
                'Progress Waspang untuk ' + subName + (chosenOpt ? (' [' + chosenOpt.shortLabel + ']') : '') + ' tersimpan (+' + addVol + ')'
                + (pcAutoMsg ? (' & otomatis update ' + pcAutoMsg) : '') + '!'
            );
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal simpan Waspang ke Supabase: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteWaspangLog(log) {
        if (!this.canPerm('waspang_update', 'D')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin menghapus laporan Waspang.');
            return;
        }
        if (!log || !log.id || this.isSubmitting) return;

        const subId = (log.subcontId || '').trim();
        const segmen = (log.segmen || '').trim();
        if (subId && typeof this.isBaRekonApproved === 'function' && this.isBaRekonApproved(log.kodeProject, subId, segmen)) {
            this.showToast('Terkunci: BA Rekon untuk Subcont/Segmen ini sudah Approved sehingga log tidak dapat dihapus.');
            return;
        }

        const normDes = String(log.designator || '').trim().toUpperCase();
        const prevLogs = [...(this.waspangLogs || [])];
        let targetSline = null;
        let prevVolAkhir = 0;

        if (subId) {
            const candidates = (this.subcontBoqLines || []).filter(s =>
                s && s.kodeProject === log.kodeProject
                && s.subcontId === subId
                && String(s.designator || '').trim().toUpperCase() === normDes
            );
            targetSline = candidates.find(s => (s.segmen || '').trim().toUpperCase() === segmen.toUpperCase())
                || candidates[0]
                || null;
            if (targetSline) {
                prevVolAkhir = Number(targetSline.volAkhir) || 0;
            }
        }

        this.isSubmitting = true;
        try {
            this.waspangLogs = (this.waspangLogs || []).filter(l => l && l.id !== log.id);

            if (targetSline) {
                const splitOpts = this.getWaspangKegiatanOptions(targetSline.designator);
                if (splitOpts.length > 0) {
                    const afterStats = this.getWaspangSplitStatsForItem(
                        targetSline.kodeProject,
                        subId,
                        targetSline.designator,
                        targetSline.volAwal,
                        0,
                        targetSline.segmen || ''
                    );
                    targetSline.volAkhir = afterStats ? afterStats.effectiveVol : 0;
                } else {
                    const rem = Math.max(0, Math.round((prevVolAkhir - (Number(log.volume) || 0)) * 10000) / 10000);
                    targetSline.volAkhir = rem;
                }
            }

            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('waspang_logs', 'id', log.id);
                if (targetSline) {
                    await this.upsertRows('subcont_boq_lines', [this.mapSubcontBoqToDb(targetSline)], 'id');
                }
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Laporan Waspang dihapus & realisasi volume otomatis disesuaikan.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.waspangLogs = prevLogs;
            if (targetSline) targetSline.volAkhir = prevVolAkhir;
            this.showToast('Gagal menghapus log Waspang: ' + (err.message || err));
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

    findClientInvMatchedProject() {
        const targetPO = (this.formClientInv?.noPO || '').trim().toLowerCase();
        const targetLok = (this.formClientInv?.lokasiPekerjaan || '').trim().toLowerCase();
        const areaTarget = (this.formClientInv?.area || '').trim().toLowerCase();
        const list = Array.isArray(this.masterProject) ? this.masterProject : [];
        if (targetPO) {
            const byPo = list.find(p => (p.noPO || '').trim().toLowerCase() === targetPO);
            if (byPo) return byPo;
        }
        if (targetLok) {
            const byAreaLok = areaTarget
                ? list.find(p => (p.region || '').trim().toLowerCase() === areaTarget && (p.projectName || '').trim().toLowerCase() === targetLok)
                : null;
            return byAreaLok || list.find(p => (p.projectName || '').trim().toLowerCase() === targetLok) || null;
        }
        return null;
    },

    getClientInvTotalLunasOutstandingDpp(prj, excludeInvId = '') {
        const targetPO = (prj?.noPO || this.formClientInv?.noPO || '').trim().toLowerCase();
        const targetLok = (prj?.projectName || this.formClientInv?.lokasiPekerjaan || '').trim().toLowerCase();
        if (!targetPO && !targetLok) return 0;

        return (this.clientInvoices || []).reduce((sum, inv) => {
            if (!inv) return sum;
            if (excludeInvId && inv.id === excludeInvId) return sum;
            const st = String(inv.statusPembayaran || '').trim().toUpperCase();
            if (st !== 'LUNAS' && st !== 'OUTSTANDING') return sum;
            const invPo = (inv.noPO || '').trim().toLowerCase();
            const invLok = (inv.lokasiPekerjaan || '').trim().toLowerCase();
            const matched = (targetPO && invPo)
                ? (invPo === targetPO)
                : (Boolean(targetLok && invLok) && invLok === targetLok);
            return matched ? (sum + (Number(inv.nilaiDpp) || 0)) : sum;
        }, 0);
    },

    calcClientInvDppByTerm(prj, termName) {
        if (!prj || !termName) return null;
        const term = String(termName || '').trim().toUpperCase().replace(/\s+/g, ' ');
        const boqAwal = typeof this.getProjectBoqTotal === 'function'
            ? (Number(this.getProjectBoqTotal(prj.kodeProject, 'awal')) || 0)
            : 0;
        const boqAkhir = typeof this.getProjectPoAkhir === 'function'
            ? (Number(this.getProjectPoAkhir(prj.kodeProject)) || 0)
            : boqAwal;

        if (term === 'TERM I (40%)') {
            return Math.round(boqAwal * 0.4);
        }
        if (term === 'TERM II (30%)') {
            return Math.round(boqAwal * 0.3);
        }
        if (term === 'TERM III (25%)') {
            const totalLunasOutst = this.getClientInvTotalLunasOutstandingDpp(prj, this.clientInvEditingId || '');
            return Math.round(boqAkhir * 0.25) - totalLunasOutst;
        }
        if (term === 'TERM IV (5%)') {
            return Math.round(boqAkhir * 0.05);
        }
        if (term === 'TERM I (80%)') {
            return Math.round(boqAkhir * 0.8);
        }
        if (term === 'TERM II (20%)') {
            return Math.round(boqAkhir * 0.2);
        }
        if (term === 'TERM (100%)' || term === 'TERM 100%') {
            return Math.round(boqAkhir * 1);
        }
        return null;
    },

    applyAutoClientInvDpp(showNotif = false) {
        if (!this.formClientInv) return;
        if (this.isClientNonInvoiceStatus(this.formClientInv.statusPembayaran)) return;
        const prj = this.findClientInvMatchedProject();
        if (!prj) {
            if (showNotif) this.showToast('Pilih Project / Lokasi Pekerjaan terlebih dahulu.');
            return;
        }
        const computed = this.calcClientInvDppByTerm(prj, this.formClientInv.termInv);
        if (computed !== null && Number.isFinite(computed)) {
            this.formClientInv.nilaiDpp = computed;
            if (showNotif) {
                this.showToast('DPP dihitung otomatis: ' + this.formatRupiah(computed));
            }
        }
    },

    onClientInvTermChange() {
        this.applyAutoClientInvDpp(false);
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
            this.applyAutoClientInvDpp(false);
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
            this.applyAutoClientInvDpp(false);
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
            const closedCodes = typeof this.autoClosePoStatusIfMatched === 'function'
                ? await this.autoClosePoStatusIfMatched(this.findProjectCodesForClientInvoice(rowObj))
                : [];
            this.clientInvEditingId = '';
            this.activeModal = '';
            this.showToast(
                (isEdit ? 'Data "' : 'Data baru "') + rowObj.statusPembayaran + '" berhasil disimpan di Supabase.'
                + (closedCodes.length ? (' Status PO ' + closedCodes.join(', ') + ' otomatis Closed PO!') : '')
            );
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
            const closedCodes = typeof this.autoClosePoStatusIfMatched === 'function'
                ? await this.autoClosePoStatusIfMatched(this.findProjectCodesForClientInvoice(inv))
                : [];
            this.showToast(
                'Invoice ' + (inv.noInvoice || inv.noPO) + ' ditandai LUNAS (Tgl CB: ' + inv.tglCb + ') & tersimpan!'
                + (closedCodes.length ? (' Status PO ' + closedCodes.join(', ') + ' otomatis Closed PO!') : '')
            );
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

    async deleteClientInvoice(inv) {
        if (!this.canPerm('accounting_main', 'D')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat menghapus invoice klien.');
            return;
        }
        if (!inv || !inv.id) return;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('client_invoices', 'id', inv.id);
            }
            this.clientInvoices = (this.clientInvoices || []).filter(x => x.id !== inv.id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Data invoice "' + (inv.noInvoice || inv.noPO || inv.statusPembayaran) + '" dihapus.');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal hapus invoice klien: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async importClientInvoicesFromCSV(event) {
        if (!this.canPerm('accounting_main', 'C')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat import invoice klien.');
            if (event?.target) event.target.value = '';
            return;
        }
        const file = event?.target?.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            if (lines.length < 2) {
                this.showToast('File CSV kosong atau tidak memiliki baris data.');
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
                        else inQuote = !inQuote;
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

            const idxArea = findIdx('area', 'region', 'wilayah');
            const idxPO = findIdx('nopo', 'po');
            const idxLok = findIdx('lokasipekerjaan', 'lokasi', 'namaproject', 'project');
            const idxTerm = findIdx('terminv', 'term');
            const idxNoInv = findIdx('noinvoice', 'invoice');
            const idxTglInv = findIdx('tglinvoice', 'tanggalinvoice');
            const idxFp = findIdx('nofakturpajak', 'faktur');
            const idxDpp = findIdx('nilaidpp', 'dpp');
            const idxStatus = findIdx('statuspembayaran', 'status');
            const idxTglCb = findIdx('tglcb', 'tanggalcb');

            if (idxLok === -1 || idxDpp === -1) {
                this.showToast('Header CSV minimal harus memiliki kolom "Lokasi Pekerjaan" dan "Nilai DPP".');
                return;
            }

            const baseTs = Date.now();
            const imported = [];
            const parseNum = (v) => Number(String(v || '0').replace(/[^\d.-]/g, '')) || 0;

            for (let i = 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                const lokasiPekerjaan = (cols[idxLok] || '').trim();
                const nilaiDpp = parseNum(cols[idxDpp]);
                if (!lokasiPekerjaan) continue;

                const statusRaw = idxStatus !== -1 ? (cols[idxStatus] || '').trim().toUpperCase() : 'OUTSTANDING';
                const statusPembayaran = ['LUNAS', 'OUTSTANDING', 'BELUM DITAGIHKAN', 'NON FAKTUR', 'DOC INV'].includes(statusRaw)
                    ? statusRaw
                    : 'OUTSTANDING';
                const isNonInv = this.isClientNonInvoiceStatus(statusPembayaran);
                const taxes = isNonInv ? { pph175: 0, ppn11: 0, nettTerima: 0 } : this.calcClientInvoiceTaxes(nilaiDpp);

                imported.push({
                    id: 'CINV-' + baseTs + '-' + i,
                    area: idxArea !== -1 ? (cols[idxArea] || '').trim() : '',
                    noPO: idxPO !== -1 ? (cols[idxPO] || '').replace(/^-$/, '').trim() : '',
                    lokasiPekerjaan,
                    termInv: idxTerm !== -1 ? (cols[idxTerm] || '').trim() : (isNonInv ? statusPembayaran : 'Term I (40%)'),
                    noInvoice: idxNoInv !== -1 ? (cols[idxNoInv] || '').replace(/^-$/, '').trim() : '',
                    tglInvoice: idxTglInv !== -1 ? (cols[idxTglInv] || '').replace(/^-$/, '').trim() : '',
                    noFakturPajak: idxFp !== -1 ? (cols[idxFp] || '').replace(/^-$/, '').trim() : '',
                    nilaiDpp,
                    pph175: taxes.pph175,
                    ppn11: taxes.ppn11,
                    nettTerima: taxes.nettTerima,
                    tglCb: idxTglCb !== -1 ? (cols[idxTglCb] || '').replace(/^-$/, '').trim() : '',
                    statusPembayaran
                });
            }

            if (imported.length === 0) {
                this.showToast('Tidak ada baris invoice valid di file CSV.');
                return;
            }
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('client_invoices', imported.map(r => this.mapClientInvToDb(r)), 'id');
            }
            if (!Array.isArray(this.clientInvoices)) this.clientInvoices = [];
            this.clientInvoices.unshift(...imported);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                await this.autoClosePoStatusIfMatched();
            }
            this.showToast(imported.length + ' Invoice Klien berhasil diimport ke Supabase!');
            this.scheduleIconRefresh();
        } catch (err) {
            this.showToast('Gagal import CSV Invoice Klien: ' + (err.message || err));
        } finally {
            if (event?.target) event.target.value = '';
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
                const wilayah = String(prj?.region || inv.area || '').trim().toUpperCase() || '-';
                entries.push({
                    id: 'CINV-' + inv.id,
                    source: 'CLIENT',
                    sourceLabel: 'Invoice Klien',
                    tanggal: (inv.tglCb || inv.tglInvoice || '').slice(0, 10),
                    jenis: 'MASUK',
                    kategori: 'Penerimaan Invoice Klien',
                    kodeProject: prj ? prj.kodeProject : '',
                    wilayah,
                    kewajiban: '-',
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
                const prj = inv.kodeProject ? this.getProjectByCode(inv.kodeProject) : null;
                const wilayah = String(prj?.region || '').trim().toUpperCase() || 'PUSAT';
                entries.push({
                    id: 'SINV-' + inv.id,
                    source: 'SUBCONT',
                    sourceLabel: 'Bayar Subcont',
                    tanggal: (inv.tanggalBayar || inv.tanggal || '').slice(0, 10),
                    jenis: 'KELUAR',
                    kategori: 'Pembayaran Subcont',
                    kodeProject: inv.kodeProject || '',
                    wilayah,
                    kewajiban: 'Subcont',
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
                const wilayah = prj
                    ? (String(prj.region || '').trim().toUpperCase() || 'PUSAT')
                    : ((tx.wilayah || '').trim().toUpperCase() || 'PUSAT');
                entries.push({
                    id: tx.id,
                    rawTx: tx,
                    source: 'MANUAL',
                    sourceLabel: 'Kas Manual',
                    tanggal: (tx.tanggal || '').slice(0, 10),
                    jenis: (tx.jenis || 'KELUAR').toUpperCase() === 'MASUK' ? 'MASUK' : 'KELUAR',
                    kategori: tx.kategori || 'Lain-lain',
                    kodeProject: tx.kodeProject || '',
                    wilayah,
                    kewajiban: tx.kewajiban === 'Subcont' ? 'Subcont' : 'Kantor',
                    projectName: prj ? prj.projectName : (tx.kodeProject || ('Umum • Area ' + wilayah)),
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
                        || (e.wilayah || '').toLowerCase().includes(q)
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

    getFinTxRegionOptions() {
        const list = typeof this.getFinSummaryFilterRegions === 'function'
            ? [...this.getFinSummaryFilterRegions()]
            : ['PUSAT'];
        const cur = String(this.formFinanceTx?.wilayah || '').trim().toUpperCase();
        if (cur && !list.includes(cur)) list.push(cur);
        if (!list.includes('PUSAT') && !(typeof this.isRegionRestricted === 'function' && this.isRegionRestricted())) {
            list.push('PUSAT');
        }
        return list;
    },

    onFormFinanceTxProjectChange(kodeProject) {
        this.formFinanceTx.kodeProject = kodeProject || '';
        const prj = kodeProject ? this.getProjectByCode(kodeProject) : null;
        if (prj && prj.region) {
            this.formFinanceTx.wilayah = String(prj.region).trim().toUpperCase();
        } else if (typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) {
            this.formFinanceTx.wilayah = this.getDefaultUserRegion().toUpperCase();
        } else if (!this.formFinanceTx.wilayah) {
            this.formFinanceTx.wilayah = 'PUSAT';
        }
    },

    openFinanceTxModal(tx = null) {
        if (!this.canPerm('finance_tx', tx ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengelola transaksi keuangan.');
            return;
        }
        if (tx) {
            this.finTxEditingId = tx.id;
            this.modalTitle = 'Edit Transaksi Keuangan Manual';
            const prj = tx.kodeProject ? this.getProjectByCode(tx.kodeProject) : null;
            const resolvedArea = prj
                ? String(prj.region || '').trim().toUpperCase()
                : (String(tx.wilayah || '').trim().toUpperCase() || 'PUSAT');
            this.formFinanceTx = {
                tanggal: tx.tanggal || new Date().toISOString().split('T')[0],
                jenis: tx.jenis || 'KELUAR',
                kategori: tx.kategori || 'Operasional Lapangan',
                kodeProject: tx.kodeProject || '',
                wilayah: resolvedArea,
                kewajiban: tx.kewajiban === 'Subcont' ? 'Subcont' : 'Kantor',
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
            const prjObj = prePrj ? this.getProjectByCode(prePrj) : null;
            const defArea = prjObj
                ? String(prjObj.region || '').trim().toUpperCase()
                : ((typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) ? this.getDefaultUserRegion().toUpperCase() : 'PUSAT');
            this.formFinanceTx = {
                tanggal: new Date().toISOString().split('T')[0],
                jenis: 'KELUAR',
                kategori: 'Operasional Lapangan',
                kodeProject: prePrj,
                wilayah: defArea || 'PUSAT',
                kewajiban: 'Kantor',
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

        const kodeProject = (f.kodeProject || '').trim();
        const prj = kodeProject ? this.getProjectByCode(kodeProject) : null;
        const wilayah = prj
            ? (String(prj.region || '').trim().toUpperCase() || 'PUSAT')
            : (String(f.wilayah || '').trim().toUpperCase() || 'PUSAT');

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const txObj = {
            id: isEdit ? this.finTxEditingId : ('FTX-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5)),
            tanggal: f.tanggal || new Date().toISOString().split('T')[0],
            jenis: f.jenis === 'MASUK' ? 'MASUK' : 'KELUAR',
            kategori,
            kodeProject,
            wilayah,
            kewajiban: f.kewajiban === 'Subcont' ? 'Subcont' : 'Kantor',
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
    },

    // --- ANALISA ESTIMASI PEMBAYARAN KLIEN (PRIORITAS PER KELOMPOK & PER TERM) ---
    parseNumericInputId(rawVal) {
        if (typeof rawVal === 'number') return Number.isFinite(rawVal) ? rawVal : 0;
        let s = String(rawVal || '').trim();
        if (!s) return 0;
        s = s.replace(/[^\d.,-]/g, '');
        if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (/^\d+(,\d{1,2})$/.test(s)) {
            s = s.replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
        const n = Number(s);
        return Number.isFinite(n) ? n : 0;
    },

    openClientInvReconcileModal() {
        const curArea = this.clientInvReconcile?.areaFilter || 'ALL';
        const curTerm = this.clientInvReconcile?.termFilter || 'ALL';
        this.modalTitle = 'Analisa Estimasi Pembayaran Masuk (Per Kelompok / Term • Net CB)';
        this.clientInvReconcile = {
            targetAmount: '',
            tolerance: 5000,
            areaFilter: curArea,
            termFilter: curTerm,
            prioritizeGroup: true,
            tglCb: new Date().toISOString().split('T')[0],
            maxItems: 12,
            results: [],
            selectedComboIdx: 0,
            hasSearched: false,
            isSendingTelegram: false,
            notes: ''
        };
        this.activeModal = 'client-inv-reconcile';
        this.scheduleIconRefresh();
    },

    getOutstandingClientInvTermsForReconcile() {
        const areaF = (this.clientInvReconcile?.areaFilter || 'ALL').trim().toLowerCase();
        const set = new Set();
        (this.clientInvoices || []).forEach(inv => {
            if (!inv) return;
            if (String(inv.statusPembayaran || '').trim().toUpperCase() !== 'OUTSTANDING') return;
            if ((Number(inv.nettTerima) || 0) === 0) return;
            if (areaF !== 'all' && (inv.area || '').trim().toLowerCase() !== areaF) return;
            const term = (inv.termInv || '').trim();
            if (term) set.add(term);
        });
        return Array.from(set).sort();
    },

    getOutstandingClientInvoicesForReconcile() {
        const areaF = (this.clientInvReconcile?.areaFilter || 'ALL').trim().toLowerCase();
        const termF = (this.clientInvReconcile?.termFilter || 'ALL').trim().toLowerCase();
        return (this.clientInvoices || []).filter(inv => {
            if (!inv) return false;
            const st = String(inv.statusPembayaran || '').trim().toUpperCase();
            if (st !== 'OUTSTANDING') return false;
            if ((Number(inv.nettTerima) || 0) === 0) return false;
            if (areaF !== 'all' && (inv.area || '').trim().toLowerCase() !== areaF) return false;
            if (termF !== 'all' && (inv.termInv || '').trim().toLowerCase() !== termF) return false;
            return true;
        });
    },

    _buildOutstandingGroupMaps(allWrappers) {
        const byTerm = new Map();
        const byAreaTerm = new Map();
        const byDate = new Map();
        const byAreaDate = new Map();
        const byPo = new Map();
        const byArea = new Map();
        const byMonth = new Map();

        const pushMap = (map, key, label, w) => {
            if (!key) return;
            let entry = map.get(key);
            if (!entry) {
                entry = { key, label, items: [], sum: 0 };
                map.set(key, entry);
            }
            entry.items.push(w);
            entry.sum += w.netCb;
        };

        allWrappers.forEach(w => {
            const areaRaw = (w.inv.area || '').trim() || '-';
            const termRaw = (w.inv.termInv || '').trim() || '-';
            const poRaw = (w.inv.noPO || '').trim();
            const tglRaw = (w.inv.tglInvoice || '').trim();
            const monRaw = /^\d{4}-\d{2}/.test(tglRaw) ? tglRaw.slice(0, 7) : '';

            const areaKey = areaRaw.toLowerCase();
            const termKey = termRaw.toLowerCase().replace(/\s+/g, ' ');

            pushMap(byTerm, termKey, termRaw, w);
            pushMap(byAreaTerm, areaKey + '::' + termKey, areaRaw + ' • ' + termRaw, w);
            if (tglRaw) {
                pushMap(byDate, tglRaw, tglRaw, w);
                pushMap(byAreaDate, areaKey + '::' + tglRaw, areaRaw + ' • ' + tglRaw, w);
            }
            if (poRaw) pushMap(byPo, poRaw.toLowerCase(), poRaw, w);
            pushMap(byArea, areaKey, areaRaw, w);
            if (monRaw) pushMap(byMonth, monRaw, monRaw, w);
        });

        return { byTerm, byAreaTerm, byDate, byAreaDate, byPo, byArea, byMonth };
    },

    _classifyClientInvComboGroup(chosenInvoices, groupMaps, totalAllCount, metaHint = '') {
        const count = chosenInvoices.length;
        const areaSet = new Set(chosenInvoices.map(i => (i.area || '-').trim().toLowerCase()));
        const termSet = new Set(chosenInvoices.map(i => (i.termInv || '-').trim().toLowerCase().replace(/\s+/g, ' ')));
        const poSet = new Set(chosenInvoices.map(i => (i.noPO || '').trim().toLowerCase()).filter(Boolean));
        const dateSet = new Set(chosenInvoices.map(i => (i.tglInvoice || '').trim()).filter(Boolean));
        const monthSet = new Set(chosenInvoices.map(i => /^\d{4}-\d{2}/.test(i.tglInvoice || '') ? i.tglInvoice.slice(0, 7) : '').filter(Boolean));

        const singleArea = areaSet.size === 1 ? (chosenInvoices[0].area || '-').trim() : '';
        const singleTerm = termSet.size === 1 ? (chosenInvoices[0].termInv || '-').trim() : '';
        const singlePo = poSet.size === 1 ? (chosenInvoices[0].noPO || '').trim() : '';
        const singleDate = dateSet.size === 1 ? (chosenInvoices[0].tglInvoice || '').trim() : '';
        const singleMonth = monthSet.size === 1 ? (chosenInvoices[0].tglInvoice || '').slice(0, 7) : '';

        const normTermKey = singleTerm.toLowerCase().replace(/\s+/g, ' ');
        const normAreaKey = singleArea.toLowerCase();

        // PRIORITAS 1: TERM YANG SAMA (positif & minus)
        if (singleTerm) {
            const grpTerm = groupMaps.byTerm.get(normTermKey);
            if (grpTerm && grpTerm.items.length === count) {
                return {
                    groupTier: 1,
                    groupBadge: 'PENUH 1 TERM',
                    groupDetail: singleTerm + ' (' + count + '/' + count + (singleDate ? (' • Tgl ' + singleDate) : '') + ')'
                };
            }
        }
        if (singleArea && singleTerm) {
            const grpAT = groupMaps.byAreaTerm.get(normAreaKey + '::' + normTermKey);
            if (grpAT && grpAT.items.length === count) {
                return {
                    groupTier: 2,
                    groupBadge: 'PENUH AREA + TERM',
                    groupDetail: singleArea + ' • ' + singleTerm + ' (' + count + '/' + count + ')'
                };
            }
        }
        if (singleTerm) {
            const grpTerm = groupMaps.byTerm.get(normTermKey);
            const tot = grpTerm ? grpTerm.items.length : count;
            return {
                groupTier: 3,
                groupBadge: singleArea ? 'AREA + TERM' : '1 TERM',
                groupDetail: (singleArea ? (singleArea + ' • ') : '') + singleTerm + ' (' + count + '/' + tot + (singleDate ? (' • Tgl ' + singleDate) : '') + ')'
            };
        }

        // PRIORITAS 2: TANGGAL INVOICE YANG SAMA (positif & minus)
        if (singleDate) {
            const grpDate = groupMaps.byDate.get(singleDate);
            if (grpDate && grpDate.items.length === count) {
                return {
                    groupTier: 4,
                    groupBadge: 'PENUH 1 TGL INV',
                    groupDetail: 'Tgl ' + singleDate + ' (' + count + '/' + count + ' • ' + termSet.size + ' Term)'
                };
            }
            if (singleArea) {
                const grpAD = groupMaps.byAreaDate.get(normAreaKey + '::' + singleDate);
                if (grpAD && grpAD.items.length === count) {
                    return {
                        groupTier: 5,
                        groupBadge: 'PENUH AREA + TGL INV',
                        groupDetail: singleArea + ' • Tgl ' + singleDate + ' (' + count + '/' + count + ')'
                    };
                }
            }
            const totD = grpDate ? grpDate.items.length : count;
            return {
                groupTier: 6,
                groupBadge: singleArea ? 'AREA + TGL INV' : '1 TGL INV',
                groupDetail: (singleArea ? (singleArea + ' • ') : '') + 'Tgl ' + singleDate + ' (' + count + '/' + totD + ')'
            };
        }

        // PRIORITAS 3: KELOMPOK PENUH LAIN (PO / AREA / BULAN / SEMUA)
        if (singlePo) {
            const grpPo = groupMaps.byPo.get(singlePo.toLowerCase());
            if (grpPo && grpPo.items.length === count) {
                return { groupTier: 7, groupBadge: 'PENUH 1 PO', groupDetail: 'PO ' + singlePo + ' (' + count + '/' + count + ')' };
            }
        }
        if (singleArea) {
            const grpArea = groupMaps.byArea.get(normAreaKey);
            if (grpArea && grpArea.items.length === count) {
                return { groupTier: 7, groupBadge: 'PENUH 1 AREA', groupDetail: 'Area ' + singleArea + ' (' + count + '/' + count + ')' };
            }
        }
        if (singleMonth) {
            const grpMon = groupMaps.byMonth.get(singleMonth);
            if (grpMon && grpMon.items.length === count) {
                return { groupTier: 7, groupBadge: 'PENUH 1 BULAN', groupDetail: 'Periode ' + singleMonth + ' (' + count + '/' + count + ')' };
            }
        }
        if (count === totalAllCount && totalAllCount > 1) {
            return { groupTier: 7, groupBadge: 'SEMUA OUTSTANDING', groupDetail: 'Seluruh ' + count + ' Invoice Outstanding' };
        }

        // PRIORITAS 4: GABUNGAN ANTAR KELOMPOK UTUH (GABUNGAN TERM / TGL / AREA)
        if (metaHint) {
            return { groupTier: 8, groupBadge: 'GABUNGAN GRUP UTUH', groupDetail: metaHint };
        }

        const matchedFullTerms = [];
        let fullTermsCount = 0;
        termSet.forEach(tk => {
            const grp = groupMaps.byTerm.get(tk);
            if (grp && grp.items.every(w => chosenInvoices.some(ci => ci.id === w.inv.id))) {
                fullTermsCount += grp.items.length;
                matchedFullTerms.push(grp.label);
            }
        });
        if (matchedFullTerms.length >= 2 && fullTermsCount === count) {
            return { groupTier: 8, groupBadge: 'GABUNGAN ' + matchedFullTerms.length + ' TERM', groupDetail: matchedFullTerms.join(' + ') };
        }

        const matchedFullDates = [];
        let fullDatesCount = 0;
        dateSet.forEach(dk => {
            const grp = groupMaps.byDate.get(dk);
            if (grp && grp.items.every(w => chosenInvoices.some(ci => ci.id === w.inv.id))) {
                fullDatesCount += grp.items.length;
                matchedFullDates.push(grp.label);
            }
        });
        if (matchedFullDates.length >= 2 && fullDatesCount === count) {
            return { groupTier: 8, groupBadge: 'GABUNGAN ' + matchedFullDates.length + ' TGL INV', groupDetail: matchedFullDates.join(' + ') };
        }

        const matchedFullAreas = [];
        let fullAreasCount = 0;
        areaSet.forEach(ak => {
            const grp = groupMaps.byArea.get(ak);
            if (grp && grp.items.every(w => chosenInvoices.some(ci => ci.id === w.inv.id))) {
                fullAreasCount += grp.items.length;
                matchedFullAreas.push(grp.label);
            }
        });
        if (matchedFullAreas.length >= 2 && fullAreasCount === count) {
            return { groupTier: 8, groupBadge: 'GABUNGAN ' + matchedFullAreas.length + ' AREA', groupDetail: matchedFullAreas.join(' + ') };
        }

        // PRIORITAS 5: SUBSET LAIN & LINTAS KELOMPOK
        if (singlePo) return { groupTier: 9, groupBadge: '1 PO', groupDetail: 'PO ' + singlePo + ' (' + count + ' Inv)' };
        if (singleArea) return { groupTier: 9, groupBadge: '1 AREA', groupDetail: 'Area ' + singleArea + ' (' + termSet.size + ' Term)' };
        if (singleMonth) return { groupTier: 9, groupBadge: '1 BULAN INV', groupDetail: 'Periode ' + singleMonth };

        return {
            groupTier: 10,
            groupBadge: 'LINTAS KELOMPOK',
            groupDetail: areaSet.size + ' Area • ' + termSet.size + ' Term'
        };
    },

    _runBoundedSubsetSearch(wrappers, target, tol, maxDepth, budgetMs, onCandidate) {
        if (!Array.isArray(wrappers) || wrappers.length === 0) return;
        const sorted = [...wrappers].sort((a, b) =>
            (Math.abs(b.netCb) - Math.abs(a.netCb))
            || (b.netCb - a.netCb)
            || a.dateKey.localeCompare(b.dateKey)
        );
        const n = sorted.length;
        const suffixPosSum = new Array(n + 1).fill(0);
        const suffixNegSum = new Array(n + 1).fill(0);
        for (let i = n - 1; i >= 0; i--) {
            const v = sorted[i].netCb;
            suffixPosSum[i] = suffixPosSum[i + 1] + (v > 0 ? v : 0);
            suffixNegSum[i] = suffixNegSum[i + 1] + (v < 0 ? v : 0);
        }
        const depthLimit = Math.max(1, Math.min(n, maxDepth));

        const fifo = [...sorted].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.netCb - b.netCb);
        let fifoSum = 0;
        const fifoChosen = [];
        for (let i = 0; i < fifo.length; i++) {
            if (fifo[i].netCb > 0) onCandidate([fifo[i]], fifo[i].netCb, '');
            fifoSum += fifo[i].netCb;
            fifoChosen.push(fifo[i]);
            if (fifoSum > 0) onCandidate(fifoChosen, fifoSum, '');
        }

        const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        let iter = 0;
        let stop = false;
        let bestLocalDiff = Infinity;
        const eps = 1;

        const dfs = (idx, curSum, chosen) => {
            if (stop) return;
            iter++;
            if ((iter & 1023) === 0) {
                const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                if (now - start > budgetMs || iter > 120000) {
                    stop = true;
                    return;
                }
            }

            if (chosen.length > 0 && curSum > 0) {
                const d = Math.abs(target - curSum);
                if (d < bestLocalDiff) bestLocalDiff = d;
                onCandidate(chosen, curSum, '');
            }

            if (chosen.length >= depthLimit || idx >= n) return;
            const bound = Math.max(tol, Math.min(bestLocalDiff, tol * 20 + 1000000));

            if (curSum + suffixPosSum[idx] < target - bound - eps) return;
            if (curSum + suffixNegSum[idx] > target + bound + eps) return;

            for (let i = idx; i < n; i++) {
                const nextSum = curSum + sorted[i].netCb;
                if (nextSum + suffixPosSum[i + 1] < target - bound - eps) continue;
                if (nextSum + suffixNegSum[i + 1] > target + bound + eps) continue;

                chosen.push(sorted[i]);
                dfs(i + 1, nextSum, chosen);
                chosen.pop();
                if (stop) break;
            }
        };

        dfs(0, 0, []);
    },

    _findClientInvCombinations(candidates, targetAmount, tolerance = 5000, maxItems = 12, prioritizeGroup = true) {
        const target = Number(targetAmount) || 0;
        const tol = Math.max(0, Number(tolerance) || 0);
        const depthLimit = Math.max(1, Math.min(25, parseInt(maxItems, 10) || 12));
        if (target <= 0 || !Array.isArray(candidates) || candidates.length === 0) return [];

        const wrappers = candidates
            .map(inv => ({
                inv,
                netCb: Number(inv.nettTerima) || 0,
                dateKey: (inv.tglInvoice || '9999-99-99')
            }))
            .filter(x => x.netCb !== 0);

        const n = wrappers.length;
        if (n === 0) return [];

        const groupMaps = this._buildOutstandingGroupMaps(wrappers);
        const poolMap = new Map();

        const registerCombo = (chosenWrappers, sumVal, metaHint = '') => {
            if (!chosenWrappers || chosenWrappers.length === 0 || sumVal <= 0) return;
            const sortedIds = chosenWrappers.map(c => c.inv.id).sort().join('|');
            if (poolMap.has(sortedIds)) return;

            const signedDiff = target - sumVal;
            const diffAbs = Math.abs(signedDiff);
            const chosenInvoices = chosenWrappers.map(c => c.inv).sort((a, b) =>
                (a.tglInvoice || '').localeCompare(b.tglInvoice || '')
                || ((Number(a.nettTerima) || 0) - (Number(b.nettTerima) || 0))
            );
            const oldestDate = chosenWrappers.reduce((minD, c) => (c.dateKey < minD ? c.dateKey : minD), '9999-99-99');
            const negCount = chosenWrappers.filter(c => c.netCb < 0).length;
            const accuracyPct = Math.max(0, Math.min(100, Math.round((1 - (diffAbs / target)) * 10000) / 100));
            const isExact = diffAbs < 1;
            const matchType = isExact ? 'EXACT' : (diffAbs <= tol ? 'WITHIN_TOLERANCE' : 'NEAREST');
            const matchBucket = isExact ? 0 : (diffAbs <= tol ? 1 : 2);
            const grpInfo = this._classifyClientInvComboGroup(chosenInvoices, groupMaps, n, metaHint);

            poolMap.set(sortedIds, {
                key: sortedIds,
                items: chosenInvoices,
                count: chosenInvoices.length,
                negCount,
                totalNetCb: sumVal,
                signedDiff,
                diffAbs,
                accuracyPct,
                isExact,
                matchType,
                matchBucket,
                groupTier: grpInfo.groupTier,
                groupBadge: grpInfo.groupBadge,
                groupDetail: grpInfo.groupDetail,
                oldestDate
            });
        };

        // FASE 1: Analisa Awal Kelompok Utuh (Term -> Tanggal Invoice -> Area/PO/Bulan)
        const groupListOrder = [
            groupMaps.byTerm,
            groupMaps.byAreaTerm,
            groupMaps.byDate,
            groupMaps.byAreaDate,
            groupMaps.byPo,
            groupMaps.byArea,
            groupMaps.byMonth
        ];
        groupListOrder.forEach(gMap => {
            gMap.forEach(g => registerCombo(g.items, g.sum));
        });
        registerCombo(wrappers, wrappers.reduce((s, w) => s + w.netCb, 0));

        // FASE 2: Subset di dalam masing-masing kelompok (Term -> Tanggal Invoice -> lainnya)
        groupListOrder.forEach(gMap => {
            gMap.forEach(g => {
                if (g.items.length > 1) {
                    this._runBoundedSubsetSearch(g.items, target, tol, depthLimit, 18, registerCombo);
                }
            });
        });

        // FASE 3: Gabungan Antar Kelompok Utuh (Gabungan Term / Gabungan Tgl Inv / Gabungan Area)
        const searchMetaGroups = (gMap, labelPrefix) => {
            const units = Array.from(gMap.values())
                .filter(g => g.sum !== 0)
                .sort((a, b) => (Math.abs(b.sum) - Math.abs(a.sum)) || (b.sum - a.sum));
            if (units.length < 2 || units.length > 24) return;
            const uLen = units.length;
            const metaPos = new Array(uLen + 1).fill(0);
            const metaNeg = new Array(uLen + 1).fill(0);
            for (let i = uLen - 1; i >= 0; i--) {
                const s = units[i].sum;
                metaPos[i] = metaPos[i + 1] + (s > 0 ? s : 0);
                metaNeg[i] = metaNeg[i + 1] + (s < 0 ? s : 0);
            }
            const dfsMeta = (idx, curSum, pickedUnits) => {
                if (pickedUnits.length >= 2 && curSum > 0) {
                    const mergedItems = pickedUnits.flatMap(u => u.items);
                    registerCombo(mergedItems, curSum, labelPrefix + ': ' + pickedUnits.map(u => u.label).join(' + '));
                }
                if (idx >= uLen || pickedUnits.length >= 6) return;
                if (curSum + metaPos[idx] < target - tol - 1) return;
                if (curSum + metaNeg[idx] > target + tol + 1) return;
                for (let i = idx; i < uLen; i++) {
                    const nextSum = curSum + units[i].sum;
                    if (nextSum + metaPos[i + 1] < target - tol - 1) continue;
                    if (nextSum + metaNeg[i + 1] > target + tol + 1) continue;
                    pickedUnits.push(units[i]);
                    dfsMeta(i + 1, nextSum, pickedUnits);
                    pickedUnits.pop();
                }
            };
            dfsMeta(0, 0, []);
        };
        searchMetaGroups(groupMaps.byTerm, 'Gabungan Term');
        searchMetaGroups(groupMaps.byDate, 'Gabungan Tgl Inv');
        searchMetaGroups(groupMaps.byAreaTerm, 'Gabungan Area+Term');
        searchMetaGroups(groupMaps.byArea, 'Gabungan Area');

        // FASE 4: Pencarian Lintas Kelompok (Fallback jika kecocokan persis per kelompok < 3)
        const exactGroupCount = Array.from(poolMap.values()).filter(r => r.isExact && r.groupTier <= 8).length;
        if (exactGroupCount < 3) {
            this._runBoundedSubsetSearch(wrappers, target, tol, depthLimit, 45, registerCombo);
        }

        const sortedResults = Array.from(poolMap.values()).sort((a, b) => {
            if (a.matchBucket !== b.matchBucket) return a.matchBucket - b.matchBucket;
            if (prioritizeGroup) {
                if (a.matchBucket <= 1) {
                    if (a.groupTier !== b.groupTier) return a.groupTier - b.groupTier;
                    if (Math.abs(a.diffAbs - b.diffAbs) >= 1) return a.diffAbs - b.diffAbs;
                } else {
                    if (Math.abs(a.diffAbs - b.diffAbs) >= 1) return a.diffAbs - b.diffAbs;
                    if (a.groupTier !== b.groupTier) return a.groupTier - b.groupTier;
                }
            } else {
                if (Math.abs(a.diffAbs - b.diffAbs) >= 1) return a.diffAbs - b.diffAbs;
                if (a.groupTier !== b.groupTier) return a.groupTier - b.groupTier;
            }
            // Prioritaskan kombinasi yang mengikutsertakan potongan invoice minus
            const aHasNeg = (a.negCount || 0) > 0 ? 1 : 0;
            const bHasNeg = (b.negCount || 0) > 0 ? 1 : 0;
            if (aHasNeg !== bHasNeg) return bHasNeg - aHasNeg;
            if ((a.negCount || 0) !== (b.negCount || 0)) return (b.negCount || 0) - (a.negCount || 0);
            if (a.count !== b.count) return a.count - b.count;
            return a.oldestDate.localeCompare(b.oldestDate);
        });

        const withinTol = sortedResults.filter(r => r.matchBucket <= 1);
        return withinTol.length > 0 ? withinTol.slice(0, 10) : sortedResults.slice(0, 8);
    },

    runClientInvReconcileSearch() {
        const rec = this.clientInvReconcile;
        if (!rec) return;
        const target = this.parseNumericInputId(rec.targetAmount);
        if (!Number.isFinite(target) || target <= 0) {
            this.showToast('Masukkan nominal pembayaran klien yang valid (> Rp 0).');
            return;
        }
        const tol = Math.max(0, this.parseNumericInputId(rec.tolerance));
        const candidates = this.getOutstandingClientInvoicesForReconcile();
        if (candidates.length === 0) {
            rec.results = [];
            rec.hasSearched = true;
            this.showToast('Tidak ada invoice klien berstatus OUTSTANDING pada filter tersebut.');
            return;
        }

        rec.results = this._findClientInvCombinations(
            candidates,
            target,
            tol,
            rec.maxItems,
            rec.prioritizeGroup !== false
        );
        rec.selectedComboIdx = 0;
        rec.hasSearched = true;

        if (rec.results.length === 0) {
            this.showToast('Tidak ditemukan kombinasi yang sesuai.');
        } else {
            const top = rec.results[0];
            this.showToast((top.isExact ? 'Cocok persis: ' : 'Estimasi terbaik: ') + top.groupBadge + ' (' + top.groupDetail + ')');
        }
        this.scheduleIconRefresh();
    },

    selectClientInvReconcileCombo(idx) {
        if (!this.clientInvReconcile) return;
        this.clientInvReconcile.selectedComboIdx = idx;
    },

    getSelectedClientInvReconcileCombo() {
        const rec = this.clientInvReconcile;
        if (!rec || !Array.isArray(rec.results) || rec.results.length === 0) return null;
        return rec.results[rec.selectedComboIdx] || rec.results[0] || null;
    },

    async sendSelectedClientReconcileTelegram() {
        const combo = this.getSelectedClientInvReconcileCombo();
        if (!combo) {
            this.showToast('Pilih atau analisa kombinasi invoice terlebih dahulu.');
            return;
        }
        if (typeof this.sendClientPaymentEstimateTelegram !== 'function') {
            this.showToast('Fungsi pengiriman Telegram belum tersedia.');
            return;
        }

        const rec = this.clientInvReconcile;
        const allOutstanding = this.getOutstandingClientInvoicesForReconcile();
        const paidIdSet = new Set((combo.items || []).map(x => x.id));
        const remainingList = allOutstanding.filter(x => !paidIdSet.has(x.id));

        rec.isSendingTelegram = true;
        try {
            await this.sendClientPaymentEstimateTelegram(combo, {
                targetAmount: this.parseNumericInputId(rec.targetAmount),
                tolerance: this.parseNumericInputId(rec.tolerance),
                tglCb: rec.tglCb || new Date().toISOString().split('T')[0],
                areaFilter: rec.areaFilter || 'ALL',
                termFilter: rec.termFilter || 'ALL',
                notes: (rec.notes || '').trim(),
                remainingCount: remainingList.length,
                remainingTotalNetCb: remainingList.reduce((s, x) => s + (Number(x.nettTerima) || 0), 0)
            });
        } finally {
            rec.isSendingTelegram = false;
        }
    },

    async markSelectedReconcileComboPaid() {
        if (!this.canPerm('accounting_main', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Admin yang dapat melunaskan invoice klien.');
            return;
        }
        const combo = this.getSelectedClientInvReconcileCombo();
        if (!combo || !Array.isArray(combo.items) || combo.items.length === 0) return;
        if (this.isSubmitting) return;

        const tglCb = (this.clientInvReconcile?.tglCb || '').trim() || new Date().toISOString().split('T')[0];
        const prevSnap = combo.items.map(inv => ({
            inv,
            statusPembayaran: inv.statusPembayaran,
            tglCb: inv.tglCb
        }));

        combo.items.forEach(inv => {
            inv.statusPembayaran = 'LUNAS';
            inv.tglCb = tglCb;
        });

        const totalNet = combo.items.reduce((s, i) => s + (Number(i.nettTerima) || 0), 0);
        const notif = {
            id: 'NTF-' + Date.now(),
            type: 'CLIENT_PAID',
            title: 'Pelunasan Batch Klien (' + (combo.groupBadge || combo.items.length + ' Invoice') + ')',
            nominal: totalNet,
            detail: (combo.groupDetail ? combo.groupDetail + ' • ' : '')
                + combo.items.map(i => (i.noInvoice || i.noPO) + ' (' + i.lokasiPekerjaan + ')').slice(0, 3).join(', ')
                + (combo.items.length > 3 ? (' +' + (combo.items.length - 3) + ' lainnya') : '')
                + ' • Tgl CB: ' + tglCb,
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
                await this.upsertRows('client_invoices', combo.items.map(i => this.mapClientInvToDb(i)), 'id');
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            let closedCodes = [];
            if (typeof this.autoClosePoStatusIfMatched === 'function') {
                const affectedCodes = [...new Set(combo.items.flatMap(i => this.findProjectCodesForClientInvoice(i)))];
                closedCodes = await this.autoClosePoStatusIfMatched(affectedCodes);
            }
            this.activeModal = '';
            this.showToast(
                combo.items.length + ' Invoice Klien resmi ditandai LUNAS (Tgl CB: ' + tglCb + ')!'
                + (closedCodes.length ? (' Status PO ' + closedCodes.join(', ') + ' otomatis Closed PO!') : '')
            );
            this.scheduleIconRefresh();
        } catch (err) {
            prevSnap.forEach(s => {
                s.inv.statusPembayaran = s.statusPembayaran;
                s.inv.tglCb = s.tglCb;
            });
            this.showToast('Gagal menyimpan pelunasan batch: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    // --- RINGKASAN & REKAPITULASI KEUANGAN PER WILAYAH & ARUS KAS (MENU KEUANGAN PROJECT) ---
    resetFinSummaryFilter() {
        this.finSummaryFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
    },

    getFinSummaryFilterRegions() {
        const set = new Set();
        (this.masterProject || []).forEach(p => {
            const r = String(p?.region || '').trim().toUpperCase();
            if (r && r !== 'PUSAT') set.add(r);
        });
        const list = Array.from(set).sort();
        if (!(typeof this.isRegionRestricted === 'function' && this.isRegionRestricted())) {
            list.push('PUSAT');
        }
        return list;
    },

    getFinSummaryFilterYears() {
        const set = new Set([String(new Date().getFullYear())]);
        (this.masterProject || []).forEach(p => {
            const eff = this.getProjectEffectiveMasa(p);
            if (eff && /^\d{4}/.test(eff)) set.add(eff.slice(0, 4));
        });
        (this.clientInvoices || []).forEach(inv => {
            const parts = this.parseClientInvDateParts(inv);
            if (parts.year && /^\d{4}$/.test(parts.year)) set.add(parts.year);
        });
        (this.subcontInvoices || []).forEach(inv => {
            const d = String(inv?.tanggalBayar || inv?.tanggal || '').trim();
            if (/^\d{4}/.test(d)) set.add(d.slice(0, 4));
        });
        (this.financeTransactions || []).forEach(tx => {
            const d = String(tx?.tanggal || '').trim();
            if (/^\d{4}/.test(d)) set.add(d.slice(0, 4));
        });
        return Array.from(set).sort((a, b) => b.localeCompare(a));
    },

    _matchIsoDateMonthYear(dateStr, yrF, monF) {
        if (yrF === 'ALL' && monF === 'ALL') return true;
        const s = String(dateStr || '').trim();
        if (!s) return false;
        let y = '';
        let m = '';
        const m1 = s.match(/^(\d{4})[\/\-](\d{1,2})/);
        if (m1) {
            y = m1[1];
            m = m1[2].padStart(2, '0');
        } else {
            const m2 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
            if (m2) {
                y = m2[3];
                m = m2[2].padStart(2, '0');
            }
        }
        if (yrF !== 'ALL' && y !== yrF) return false;
        if (monF !== 'ALL' && m !== monF) return false;
        return true;
    },

    getProjectFinanceSummaryReport() {
        const f = this.finSummaryFilter || {};
        const regF = (f.region || 'ALL').trim().toUpperCase();
        const monF = f.month || 'ALL';
        const yrF = f.year || 'ALL';

        return this.memoizeFrame('prjFinSummaryRep:' + regF + ':' + monF + ':' + yrF, () => {
            const normRegion = (raw) => {
                const s = String(raw || '').trim().toUpperCase();
                return s || 'LAINNYA';
            };
            const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

            const allProjects = Array.isArray(this.masterProject) ? this.masterProject : [];
            const projectByCode = new Map();
            const projectByPo = new Map();
            const projectByName = new Map();
            const knownUpperRegions = new Set();

            allProjects.forEach(p => {
                if (!p) return;
                if (p.kodeProject) projectByCode.set(p.kodeProject, p);
                const poKey = (p.noPO || '').trim().toLowerCase();
                if (poKey && !projectByPo.has(poKey)) projectByPo.set(poKey, p);
                const nameKey = (p.projectName || '').trim().toLowerCase();
                if (nameKey && !projectByName.has(nameKey)) projectByName.set(nameKey, p);
                if ((p.region || '').trim()) knownUpperRegions.add(normRegion(p.region));
            });

            const dateFilteredAllProjects = allProjects.filter(p => {
                if (!p) return false;
                if (yrF === 'ALL' && monF === 'ALL') return true;
                const masa = this.getProjectEffectiveMasa(p);
                if (yrF !== 'ALL' && masa.slice(0, 4) !== yrF) return false;
                if (monF !== 'ALL' && masa.slice(5, 7) !== monF) return false;
                return true;
            });
            const dateFilteredAllCodes = new Set(dateFilteredAllProjects.map(p => p.kodeProject).filter(Boolean));

            const filteredProjects = dateFilteredAllProjects.filter(p => {
                if (this.isProjectExcludedFromTotalByPlan(p, this.getProjectStatusDoc(p.kodeProject))) return false;
                if (regF !== 'ALL' && normRegion(p.region) !== regF) return false;
                return true;
            });

            const poAwalByProject = new Map();
            (this.projectBoqLines || []).forEach(l => {
                if (!l || !l.kodeProject) return;
                const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                const val = (Number(l.volAwal) || 0) * unit;
                poAwalByProject.set(l.kodeProject, (poAwalByProject.get(l.kodeProject) || 0) + val);
            });

            const regionMap = new Map();
            const ensureRegion = (w) => {
                let b = regionMap.get(w);
                if (!b) {
                    b = {
                        wilayah: w,
                        totalSite: 0,
                        poAwal: 0,
                        boqFinal: 0,
                        sudahCair: 0,
                        sisaPiutang: 0,
                        subcont: 0,
                        kantor: 0,
                        gaji: 0,
                        totalBiaya: 0,
                        profit: 0,
                        pctProfit: null,
                        siteItems: [],
                        lunasItems: [],
                        piutangItems: [],
                        subcontItems: [],
                        kantorItems: [],
                        gajiItems: [],
                        biayaItems: []
                    };
                    regionMap.set(w, b);
                }
                return b;
            };

            const lunasByProjectCode = new Map();
            const a2LunasItems = [];
            const a3FakturItems = [];
            const a4NfDocItems = [];
            let a3Total = 0;
            let a4Total = 0;

            (this.clientInvoices || []).forEach(inv => {
                if (!inv) return;
                const poKey = (inv.noPO || '').trim().toLowerCase();
                const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                const matchedPrj = (poKey && projectByPo.get(poKey)) || (lokKey && projectByName.get(lokKey)) || null;
                const wilayah = matchedPrj ? normRegion(matchedPrj.region) : normRegion(inv.area);

                if (regF !== 'ALL' && wilayah !== regF) return;

                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (matchedPrj) {
                        if (!dateFilteredAllCodes.has(matchedPrj.kodeProject)) return;
                    } else {
                        const parts = this.parseClientInvDateParts(inv);
                        if (yrF !== 'ALL' && parts.year !== yrF) return;
                        if (monF !== 'ALL' && parts.month !== monF) return;
                    }
                }

                const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                const dpp = Number(inv.nilaiDpp) || 0;
                const itemPayload = {
                    wilayah,
                    kodeProject: matchedPrj?.kodeProject || '-',
                    noPO: inv.noPO || matchedPrj?.noPO || '-',
                    lokasiPekerjaan: inv.lokasiPekerjaan || matchedPrj?.projectName || '-',
                    termInv: inv.termInv || '-',
                    noInvoice: inv.noInvoice || '-',
                    tanggal: inv.statusPembayaran === 'LUNAS' ? (inv.tglCb || inv.tglInvoice || '-') : (inv.tglInvoice || '-'),
                    statusPembayaran: inv.statusPembayaran || '-',
                    nilaiDpp: dpp
                };

                if (st === 'LUNAS') {
                    const reg = ensureRegion(wilayah);
                    reg.sudahCair += dpp;
                    reg.lunasItems.push(itemPayload);
                    a2LunasItems.push(itemPayload);
                    if (matchedPrj?.kodeProject) {
                        lunasByProjectCode.set(matchedPrj.kodeProject, (lunasByProjectCode.get(matchedPrj.kodeProject) || 0) + dpp);
                    }
                } else if (st === 'OUTSTANDING') {
                    a3Total += dpp;
                    a3FakturItems.push(itemPayload);
                } else if (st === 'NON FAKTUR' || st === 'DOC INV') {
                    a4Total += dpp;
                    a4NfDocItems.push(itemPayload);
                }
            });

            const allSiteItems = [];
            const piutangSiteItems = [];

            filteredProjects.forEach(p => {
                const wilayah = normRegion(p.region);
                const reg = ensureRegion(wilayah);
                const poAwal = poAwalByProject.get(p.kodeProject) || 0;
                const boqFinal = this.getProjectPoAkhir(p.kodeProject);
                const cairPrj = lunasByProjectCode.get(p.kodeProject) || 0;
                const piutangPrj = Math.max(0, boqFinal - cairPrj);

                const siteRow = {
                    wilayah,
                    kodeProject: p.kodeProject,
                    projectName: p.projectName || '-',
                    noPO: p.noPO || '-',
                    poAwal,
                    boqFinal,
                    sudahCair: cairPrj,
                    sisaPiutang: piutangPrj
                };

                reg.totalSite += 1;
                reg.poAwal += poAwal;
                reg.boqFinal += boqFinal;
                reg.siteItems.push(siteRow);
                allSiteItems.push(siteRow);

                if (piutangPrj > 0) {
                    reg.piutangItems.push(siteRow);
                    piutangSiteItems.push(siteRow);
                }
            });

            const b1SubcontItems = [];
            const b2KantorItems = [];
            const b3GajiItems = [];
            const allBiayaItems = [];

            (this.subcontInvoices || []).forEach(inv => {
                if (!inv || inv.status !== 'Paid') return;
                const prj = inv.kodeProject ? projectByCode.get(inv.kodeProject) : null;
                const wilayah = prj ? normRegion(prj.region) : 'PUSAT';

                if (regF !== 'ALL' && wilayah !== regF) return;

                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (prj && this.getProjectEffectiveMasa(prj)) {
                        if (!dateFilteredAllCodes.has(prj.kodeProject)) return;
                    } else if (!this._matchIsoDateMonthYear(inv.tanggalBayar || inv.tanggal, yrF, monF)) {
                        return;
                    }
                }

                const nom = Number(inv.nominal) || 0;
                const reg = ensureRegion(wilayah);
                const expItem = {
                    tanggal: inv.tanggalBayar || inv.tanggal || '-',
                    wilayah,
                    kodeProject: inv.kodeProject || '',
                    projectName: inv.projectName || '-',
                    kategori: 'Subcont',
                    sumber: 'Invoice Subcont',
                    noReferensi: inv.noKwitansi || inv.noInvoice || '-',
                    keterangan: (inv.subcontName || '-') + (inv.termin ? (' • ' + inv.termin) : ''),
                    nominal: nom
                };
                reg.subcont += nom;
                reg.subcontItems.push(expItem);
                reg.biayaItems.push(expItem);
                b1SubcontItems.push(expItem);
                allBiayaItems.push(expItem);
            });

            const sortedRegionsForMatch = Array.from(knownUpperRegions).sort((a, b) => b.length - a.length);
            (this.financeTransactions || []).forEach(tx => {
                if (!tx || (tx.jenis || 'KELUAR').toUpperCase() !== 'KELUAR') return;
                const prj = tx.kodeProject ? projectByCode.get(tx.kodeProject) : null;
                let wilayah = 'PUSAT';
                if (prj) {
                    wilayah = normRegion(prj.region);
                } else if ((tx.wilayah || '').trim()) {
                    wilayah = normRegion(tx.wilayah);
                } else {
                    const hay = ((tx.keterangan || '') + ' ' + (tx.noReferensi || '')).toUpperCase();
                    if (hay.includes('PUSAT')) {
                        wilayah = 'PUSAT';
                    } else {
                        const matchedReg = sortedRegionsForMatch.find(r =>
                            new RegExp('(?:^|[^A-Z0-9])' + escapeRegex(r) + '(?:$|[^A-Z0-9])').test(hay)
                        );
                        wilayah = matchedReg || 'PUSAT';
                    }
                }

                if (regF !== 'ALL' && wilayah !== regF) return;

                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (prj && this.getProjectEffectiveMasa(prj)) {
                        if (!dateFilteredAllCodes.has(prj.kodeProject)) return;
                    } else if (!this._matchIsoDateMonthYear(tx.tanggal, yrF, monF)) {
                        return;
                    }
                }

                const kat = String(tx.kategori || '').toLowerCase();
                let costType = 'KANTOR';
                if (kat.includes('gaji') || kat.includes('tunjangan') || kat.includes('salary') || kat.includes('upah')) {
                    costType = 'GAJI';
                } else if (tx.kewajiban === 'Subcont' || kat.includes('subcont')) {
                    costType = 'SUBCONT';
                }

                const nom = Number(tx.nominal) || 0;
                const reg = ensureRegion(wilayah);
                const expItem = {
                    tanggal: tx.tanggal || '-',
                    wilayah,
                    kodeProject: tx.kodeProject || '',
                    projectName: prj ? prj.projectName : 'Umum / Kantor Pusat',
                    kategori: tx.kategori || (costType === 'GAJI' ? 'Gaji' : 'Kantor'),
                    sumber: 'Kas Manual',
                    noReferensi: tx.noReferensi || '-',
                    keterangan: tx.keterangan || '-',
                    nominal: nom
                };

                if (costType === 'GAJI') {
                    reg.gaji += nom;
                    reg.gajiItems.push(expItem);
                    b3GajiItems.push(expItem);
                } else if (costType === 'SUBCONT') {
                    reg.subcont += nom;
                    reg.subcontItems.push(expItem);
                    b1SubcontItems.push(expItem);
                } else {
                    reg.kantor += nom;
                    reg.kantorItems.push(expItem);
                    b2KantorItems.push(expItem);
                }
                reg.biayaItems.push(expItem);
                allBiayaItems.push(expItem);
            });

            if ((regF === 'ALL' || regF === 'PUSAT') && !(typeof this.isRegionRestricted === 'function' && this.isRegionRestricted())) {
                ensureRegion('PUSAT');
            }

            const regionRows = Array.from(regionMap.values()).map(r => {
                r.sisaPiutang = Math.max(0, r.boqFinal - r.sudahCair);
                r.totalBiaya = r.subcont + r.kantor + r.gaji;
                r.profit = r.boqFinal - r.totalBiaya;
                r.pctProfit = r.boqFinal > 0 ? Math.round((r.profit / r.boqFinal) * 1000) / 10 : null;
                return r;
            }).sort((a, b) => {
                const aPusat = a.wilayah === 'PUSAT' ? 1 : 0;
                const bPusat = b.wilayah === 'PUSAT' ? 1 : 0;
                if (aPusat !== bPusat) return aPusat - bPusat;
                if (b.boqFinal !== a.boqFinal) return b.boqFinal - a.boqFinal;
                if (b.totalBiaya !== a.totalBiaya) return b.totalBiaya - a.totalBiaya;
                return a.wilayah.localeCompare(b.wilayah);
            });

            const totals = {
                totalSite: 0,
                poAwal: 0,
                boqFinal: 0,
                sudahCair: 0,
                sisaPiutang: 0,
                subcont: 0,
                kantor: 0,
                gaji: 0,
                totalBiaya: 0,
                profit: 0,
                pctProfit: 0
            };

            regionRows.forEach(r => {
                totals.totalSite += r.totalSite;
                totals.poAwal += r.poAwal;
                totals.boqFinal += r.boqFinal;
                totals.sudahCair += r.sudahCair;
                totals.subcont += r.subcont;
                totals.kantor += r.kantor;
                totals.gaji += r.gaji;
            });

            totals.sisaPiutang = Math.max(0, totals.boqFinal - totals.sudahCair);
            totals.totalBiaya = totals.subcont + totals.kantor + totals.gaji;
            totals.profit = totals.boqFinal - totals.totalBiaya;
            totals.pctProfit = totals.boqFinal > 0 ? Math.round((totals.profit / totals.boqFinal) * 1000) / 10 : 0;

            const pctOfBoq = (val) => totals.boqFinal > 0
                ? Math.round((val / totals.boqFinal) * 1000) / 10
                : 0;

            const cashMargin = totals.sudahCair - totals.totalBiaya;

            const cashflowRows = [
                { type: 'section', no: 'A.', label: 'PENDAPATAN & PENAGIHAN (DASHBOARD PROJECT)' },
                { type: 'data', no: 'A.1', label: 'BOQ FINAL (NILAI KONTRAK)', count: totals.totalSite, value: totals.boqFinal, pct: totals.boqFinal > 0 ? 100 : 0, kind: 'SITES', items: allSiteItems, clickable: true },
                { type: 'data', no: 'A.2', label: 'SUDAH CAIR (CASH & BANK)', count: a2LunasItems.length, value: totals.sudahCair, pct: pctOfBoq(totals.sudahCair), kind: 'INVOICES', items: a2LunasItems, clickable: true },
                { type: 'data', no: 'A.3', label: 'SUDAH FAKTUR (INV)', count: a3FakturItems.length, value: a3Total, pct: pctOfBoq(a3Total), kind: 'INVOICES', items: a3FakturItems, clickable: true },
                { type: 'data', no: 'A.4', label: 'BELUM FAKTUR / DOKUMEN (NF/DOC)', count: a4NfDocItems.length, value: a4Total, pct: pctOfBoq(a4Total), kind: 'INVOICES', items: a4NfDocItems, clickable: true },
                { type: 'subtotal', no: '', label: 'SISA PIUTANG (BOQ FINAL - CAIR)', count: piutangSiteItems.length, value: totals.sisaPiutang, pct: pctOfBoq(totals.sisaPiutang), kind: 'SITES', items: piutangSiteItems, clickable: true },

                { type: 'section', no: 'B.', label: 'BIAYA PROJECT (SHEET KEUANGAN)' },
                { type: 'data', no: 'B.1', label: 'SUBCONT', count: b1SubcontItems.length, value: totals.subcont, pct: pctOfBoq(totals.subcont), kind: 'EXPENSES', items: b1SubcontItems, clickable: true },
                { type: 'data', no: 'B.2', label: 'KANTOR', count: b2KantorItems.length, value: totals.kantor, pct: pctOfBoq(totals.kantor), kind: 'EXPENSES', items: b2KantorItems, clickable: true },
                { type: 'data', no: 'B.3', label: 'GAJI', count: b3GajiItems.length, value: totals.gaji, pct: pctOfBoq(totals.gaji), kind: 'EXPENSES', items: b3GajiItems, clickable: true },
                { type: 'subtotal', no: '', label: 'TOTAL BIAYA (SUBCONT + KANTOR + GAJI)', count: allBiayaItems.length, value: totals.totalBiaya, pct: pctOfBoq(totals.totalBiaya), kind: 'EXPENSES', items: allBiayaItems, clickable: true },

                { type: 'section', no: 'C.', label: 'PROFIT & ANALISA MARGIN' },
                { type: 'highlight', no: 'C.1', label: 'PROFIT (BOQ FINAL - TOTAL BIAYA)', count: totals.totalSite, value: totals.profit, pct: pctOfBoq(totals.profit), kind: 'SITES', items: allSiteItems, clickable: false },
                { type: 'highlight', no: 'C.2', label: 'CASH MARGIN (SUDAH CAIR - TOTAL BIAYA)', count: totals.totalSite, value: cashMargin, pct: pctOfBoq(cashMargin), kind: 'SITES', items: allSiteItems, clickable: false }
            ];

            // --- BAGIAN III: REIMBURSEMENT / TALANGAN KLIEN (NON-PENDAPATAN) ---
            const reimburseBuckets = {
                'Donasi': { kategori: 'Donasi', scopeLabel: 'Project', count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0, items: [] },
                'Comcase': { kategori: 'Comcase', scopeLabel: 'Project', count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0, items: [] },
                'Transport Material': { kategori: 'Transport Material', scopeLabel: 'Umum', count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0, items: [] },
                'Biaya Loading/Unloading': { kategori: 'Biaya Loading/Unloading', scopeLabel: 'Umum', count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0, items: [] },
                'Lainnya (Reimburse)': { kategori: 'Lainnya (Reimburse)', scopeLabel: 'Campuran', count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0, items: [] }
            };
            const allReimburseItems = [];
            const reimburseTotals = { count: 0, pengajuan: 0, cair: 0, potongan: 0, sisa: 0 };

            (this.reimbursements || []).forEach(rmb => {
                if (!rmb || rmb.status === 'Ditolak') return;
                const prj = rmb.kodeProject ? projectByCode.get(rmb.kodeProject) : null;
                const wilayah = prj ? normRegion(prj.region) : normRegion(rmb.wilayah);

                if (regF !== 'ALL' && wilayah !== regF) return;
                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (rmb.scope === 'PROJECT' && prj && this.getProjectEffectiveMasa(prj)) {
                        if (!dateFilteredAllCodes.has(prj.kodeProject)) return;
                    } else if (!this._matchIsoDateMonthYear(rmb.tanggal, yrF, monF)) {
                        return;
                    }
                }

                const pengajuan = Number(rmb.nominalPengajuan) || 0;
                const cair = Number(rmb.nominalCair) || 0;
                const potongan = Number(rmb.nominalPotongan) || 0;
                const sisa = Math.max(0, pengajuan - cair - potongan);

                const katKey = reimburseBuckets[rmb.kategori] ? rmb.kategori : 'Lainnya (Reimburse)';
                const b = reimburseBuckets[katKey];
                b.count += 1;
                b.pengajuan += pengajuan;
                b.cair += cair;
                b.potongan += potongan;
                b.sisa += sisa;
                b.items.push(rmb);

                reimburseTotals.count += 1;
                reimburseTotals.pengajuan += pengajuan;
                reimburseTotals.cair += cair;
                reimburseTotals.potongan += potongan;
                reimburseTotals.sisa += sisa;
                allReimburseItems.push(rmb);
            });

            const profitSetelahPotongan = totals.profit - reimburseTotals.potongan;
            const posisiKasRiil = (totals.sudahCair + reimburseTotals.cair) - (totals.totalBiaya + reimburseTotals.pengajuan);

            const reimburseRows = [
                { type: 'section', no: 'A.', label: 'TALANGAN & REIMBURSEMENT KLIEN (NON-PENDAPATAN)' },
                { type: 'data', no: 'A.1', ...reimburseBuckets['Donasi'] },
                { type: 'data', no: 'A.2', ...reimburseBuckets['Comcase'] },
                { type: 'data', no: 'A.3', ...reimburseBuckets['Transport Material'] },
                { type: 'data', no: 'A.4', ...reimburseBuckets['Biaya Loading/Unloading'] },
                ...(reimburseBuckets['Lainnya (Reimburse)'].count > 0 ? [{ type: 'data', no: 'A.5', ...reimburseBuckets['Lainnya (Reimburse)'] }] : []),
                { type: 'subtotal', no: '', kategori: 'TOTAL TALANGAN REIMBURSEMENT', scopeLabel: 'All', ...reimburseTotals, items: allReimburseItems }
            ];

            return {
                regionRows,
                totals,
                cashMargin,
                cashflowRows,
                reimburseRows,
                reimburseTotals,
                profitSetelahPotongan,
                posisiKasRiil,
                allReimburseItems,
                allSiteItems,
                a2LunasItems,
                piutangSiteItems,
                allBiayaItems
            };
        });
    },

    resetFinMonthlyFilter() {
        this.finMonthlyFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
    },

    getProjectMonthlyDetailReport() {
        const f = this.finMonthlyFilter || {};
        const regF = (f.region || 'ALL').trim().toUpperCase();
        const monF = f.month || 'ALL';
        const yrF = f.year || 'ALL';

        return this.memoizeFrame('prjMonthlyDetailRep:' + regF + ':' + monF + ':' + yrF, () => {
            const monthNames = {
                '01': 'JANUARI', '02': 'FEBRUARI', '03': 'MARET', '04': 'APRIL',
                '05': 'MEI', '06': 'JUNI', '07': 'JULI', '08': 'AGUSTUS',
                '09': 'SEPTEMBER', '10': 'OKTOBER', '11': 'NOVEMBER', '12': 'DESEMBER'
            };
            let periodeLabel = 'SEMUA PERIODE';
            if (monF !== 'ALL' && yrF !== 'ALL') {
                periodeLabel = (monthNames[monF] || monF) + ' ' + yrF;
            } else if (monF !== 'ALL') {
                periodeLabel = (monthNames[monF] || monF) + ' (SEMUA TAHUN)';
            } else if (yrF !== 'ALL') {
                periodeLabel = 'TAHUN ' + yrF;
            }

            const normRegion = (raw) => {
                const s = String(raw || '').trim().toUpperCase();
                return s || 'LAINNYA';
            };
            const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

            const allProjects = Array.isArray(this.masterProject) ? this.masterProject : [];
            const projectByCode = new Map();
            const projectByPo = new Map();
            const projectByName = new Map();
            const knownUpperRegions = new Set();

            allProjects.forEach(p => {
                if (!p) return;
                if (p.kodeProject) projectByCode.set(p.kodeProject, p);
                const poKey = (p.noPO || '').trim().toLowerCase();
                if (poKey && !projectByPo.has(poKey)) projectByPo.set(poKey, p);
                const nameKey = (p.projectName || '').trim().toLowerCase();
                if (nameKey && !projectByName.has(nameKey)) projectByName.set(nameKey, p);
                if ((p.region || '').trim()) knownUpperRegions.add(normRegion(p.region));
            });

            const dateFilteredAllProjects = allProjects.filter(p => {
                if (!p) return false;
                if (yrF === 'ALL' && monF === 'ALL') return true;
                const masa = this.getProjectEffectiveMasa(p);
                if (yrF !== 'ALL' && masa.slice(0, 4) !== yrF) return false;
                if (monF !== 'ALL' && masa.slice(5, 7) !== monF) return false;
                return true;
            });
            const dateFilteredAllCodes = new Set(dateFilteredAllProjects.map(p => p.kodeProject).filter(Boolean));

            const filteredProjects = dateFilteredAllProjects.filter(p => {
                if (this.isProjectExcludedFromTotalByPlan(p, this.getProjectStatusDoc(p.kodeProject))) return false;
                if (regF !== 'ALL' && normRegion(p.region) !== regF) return false;
                return true;
            });
            const activeCodeSet = new Set(filteredProjects.map(p => p.kodeProject).filter(Boolean));

            const boqMetaByProject = new Map();
            (this.projectBoqLines || []).forEach(l => {
                if (!l || !l.kodeProject) return;
                let entry = boqMetaByProject.get(l.kodeProject);
                if (!entry) {
                    entry = { awal: 0, akhir: 0, hasRekon: false };
                    boqMetaByProject.set(l.kodeProject, entry);
                }
                const unit = (l.isClientMaterial ? 0 : (Number(l.hargaMaterial) || 0)) + (Number(l.hargaJasa) || 0);
                entry.awal += (Number(l.volAwal) || 0) * unit;
                const vk = Number(l.volAkhir) || 0;
                entry.akhir += vk * unit;
                if (vk > 0) entry.hasRekon = true;
            });

            const lunasDppByPrj = new Map();
            const lunasNettByPrj = new Map();
            const a2LunasItems = [];
            const a3FakturItems = [];
            const a4NfDocItems = [];
            let sudahCairDpp = 0;
            let sudahCairNett = 0;
            let sudahFaktur = 0;
            let sudahFakturCount = 0;
            let belumFaktur = 0;
            let belumFakturCount = 0;
            let persiapanInv = 0;
            let persiapanInvCount = 0;

            (this.clientInvoices || []).forEach(inv => {
                if (!inv) return;
                const poKey = (inv.noPO || '').trim().toLowerCase();
                const lokKey = (inv.lokasiPekerjaan || '').trim().toLowerCase();
                const matchedPrj = (poKey && projectByPo.get(poKey)) || (lokKey && projectByName.get(lokKey)) || null;
                const wilayah = matchedPrj ? normRegion(matchedPrj.region) : normRegion(inv.area);

                if (regF !== 'ALL' && wilayah !== regF) return;
                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (matchedPrj) {
                        if (!dateFilteredAllCodes.has(matchedPrj.kodeProject)) return;
                    } else {
                        const parts = this.parseClientInvDateParts(inv);
                        if (yrF !== 'ALL' && parts.year !== yrF) return;
                        if (monF !== 'ALL' && parts.month !== monF) return;
                    }
                }

                const st = String(inv.statusPembayaran || '').trim().toUpperCase();
                const dpp = Number(inv.nilaiDpp) || 0;
                const nett = Number(inv.nettTerima) || 0;
                const payload = {
                    wilayah,
                    kodeProject: matchedPrj?.kodeProject || '-',
                    noPO: inv.noPO || matchedPrj?.noPO || '-',
                    lokasiPekerjaan: inv.lokasiPekerjaan || matchedPrj?.projectName || '-',
                    termInv: inv.termInv || '-',
                    noInvoice: inv.noInvoice || '-',
                    tanggal: inv.statusPembayaran === 'LUNAS' ? (inv.tglCb || inv.tglInvoice || '-') : (inv.tglInvoice || '-'),
                    statusPembayaran: inv.statusPembayaran || '-',
                    nilaiDpp: dpp
                };

                if (st === 'LUNAS') {
                    sudahCairDpp += dpp;
                    sudahCairNett += nett;
                    a2LunasItems.push(payload);
                    if (matchedPrj?.kodeProject) {
                        lunasDppByPrj.set(matchedPrj.kodeProject, (lunasDppByPrj.get(matchedPrj.kodeProject) || 0) + dpp);
                        lunasNettByPrj.set(matchedPrj.kodeProject, (lunasNettByPrj.get(matchedPrj.kodeProject) || 0) + nett);
                    }
                } else if (st === 'OUTSTANDING') {
                    sudahFaktur += dpp;
                    sudahFakturCount++;
                    a3FakturItems.push(payload);
                } else if (st === 'NON FAKTUR') {
                    belumFaktur += dpp;
                    belumFakturCount++;
                    a4NfDocItems.push(payload);
                } else if (st === 'DOC INV') {
                    persiapanInv += dpp;
                    persiapanInvCount++;
                    a4NfDocItems.push(payload);
                }
            });

            const areaMap = new Map();
            const ensureArea = (w) => {
                let a = areaMap.get(w);
                if (!a) {
                    a = {
                        wilayah: w,
                        projects: [],
                        subTotalBoq: 0,
                        subTotalSubcont: 0,
                        subTotalKantor: 0,
                        subTotalSisa: 0,
                        subTotalPct: 0,
                        subTotalCashBankNett: 0,
                        nonPrjSubcont: 0,
                        nonPrjKantor: 0,
                        nonPrjTotal: 0,
                        nonPrjItems: [],
                        bebanGaji: 0,
                        gajiItems: [],
                        sisaOmsetArea: 0,
                        pctArea: 0
                    };
                    areaMap.set(w, a);
                }
                return a;
            };

            const prjExpMap = new Map();
            const ensurePrjExp = (kode) => {
                let e = prjExpMap.get(kode);
                if (!e) {
                    e = { subcont: 0, kantor: 0, subcontItems: [], kantorItems: [] };
                    prjExpMap.set(kode, e);
                }
                return e;
            };

            const allBiayaItems = [];

            (this.subcontInvoices || []).forEach(inv => {
                if (!inv || inv.status !== 'Paid') return;
                const prj = inv.kodeProject ? projectByCode.get(inv.kodeProject) : null;
                const wilayah = prj ? normRegion(prj.region) : 'PUSAT';

                if (regF !== 'ALL' && wilayah !== regF) return;
                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (prj && this.getProjectEffectiveMasa(prj)) {
                        if (!dateFilteredAllCodes.has(prj.kodeProject)) return;
                    } else if (!this._matchIsoDateMonthYear(inv.tanggalBayar || inv.tanggal, yrF, monF)) {
                        return;
                    }
                }

                const nom = Number(inv.nominal) || 0;
                const expItem = {
                    tanggal: inv.tanggalBayar || inv.tanggal || '-',
                    wilayah,
                    kodeProject: inv.kodeProject || '',
                    projectName: inv.projectName || '-',
                    kategori: 'Subcont',
                    sumber: 'Invoice Subcont',
                    noReferensi: inv.noKwitansi || inv.noInvoice || '-',
                    keterangan: (inv.subcontName || '-') + (inv.termin ? (' • ' + inv.termin) : ''),
                    nominal: nom
                };
                allBiayaItems.push(expItem);

                if (inv.kodeProject && activeCodeSet.has(inv.kodeProject)) {
                    const pe = ensurePrjExp(inv.kodeProject);
                    pe.subcont += nom;
                    pe.subcontItems.push(expItem);
                } else {
                    const ar = ensureArea(wilayah);
                    ar.nonPrjSubcont += nom;
                    ar.nonPrjItems.push(expItem);
                }
            });

            const sortedRegionsForMatch = Array.from(knownUpperRegions).sort((a, b) => b.length - a.length);
            (this.financeTransactions || []).forEach(tx => {
                if (!tx || (tx.jenis || 'KELUAR').toUpperCase() !== 'KELUAR') return;
                const prj = tx.kodeProject ? projectByCode.get(tx.kodeProject) : null;
                let wilayah = 'PUSAT';
                if (prj) {
                    wilayah = normRegion(prj.region);
                } else if ((tx.wilayah || '').trim()) {
                    wilayah = normRegion(tx.wilayah);
                } else {
                    const hay = ((tx.keterangan || '') + ' ' + (tx.noReferensi || '')).toUpperCase();
                    if (hay.includes('PUSAT')) {
                        wilayah = 'PUSAT';
                    } else {
                        const matchedReg = sortedRegionsForMatch.find(r =>
                            new RegExp('(?:^|[^A-Z0-9])' + escapeRegex(r) + '(?:$|[^A-Z0-9])').test(hay)
                        );
                        wilayah = matchedReg || 'PUSAT';
                    }
                }

                if (regF !== 'ALL' && wilayah !== regF) return;
                if (monF !== 'ALL' || yrF !== 'ALL') {
                    if (prj && this.getProjectEffectiveMasa(prj)) {
                        if (!dateFilteredAllCodes.has(prj.kodeProject)) return;
                    } else if (!this._matchIsoDateMonthYear(tx.tanggal, yrF, monF)) {
                        return;
                    }
                }

                const kat = String(tx.kategori || '').toLowerCase();
                let costType = 'KANTOR';
                if (kat.includes('gaji') || kat.includes('tunjangan') || kat.includes('salary') || kat.includes('upah')) {
                    costType = 'GAJI';
                } else if (tx.kewajiban === 'Subcont' || kat.includes('subcont')) {
                    costType = 'SUBCONT';
                }

                const nom = Number(tx.nominal) || 0;
                const expItem = {
                    tanggal: tx.tanggal || '-',
                    wilayah,
                    kodeProject: tx.kodeProject || '',
                    projectName: prj ? prj.projectName : 'Umum / Kantor Pusat',
                    kategori: tx.kategori || (costType === 'GAJI' ? 'Gaji' : 'Kantor'),
                    sumber: 'Kas Manual',
                    noReferensi: tx.noReferensi || '-',
                    keterangan: tx.keterangan || '-',
                    nominal: nom
                };
                allBiayaItems.push(expItem);

                const ar = ensureArea(wilayah);
                if (costType === 'GAJI') {
                    ar.bebanGaji += nom;
                    ar.gajiItems.push(expItem);
                } else if (tx.kodeProject && activeCodeSet.has(tx.kodeProject)) {
                    const pe = ensurePrjExp(tx.kodeProject);
                    if (costType === 'SUBCONT') {
                        pe.subcont += nom;
                        pe.subcontItems.push(expItem);
                    } else {
                        pe.kantor += nom;
                        pe.kantorItems.push(expItem);
                    }
                } else {
                    if (costType === 'SUBCONT') ar.nonPrjSubcont += nom;
                    else ar.nonPrjKantor += nom;
                    ar.nonPrjItems.push(expItem);
                }
            });

            let sudahPoCount = 0;
            let rekonDoneCount = 0;
            let totalPoAwal = 0;
            let totalBoqFinal = 0;
            const allSiteItems = [];
            const piutangSiteItems = [];

            filteredProjects.forEach(p => {
                const wilayah = normRegion(p.region);
                const ar = ensureArea(wilayah);
                const bm = boqMetaByProject.get(p.kodeProject) || { awal: 0, akhir: 0, hasRekon: false };
                const boqFinal = this.getProjectPoAkhir(p.kodeProject);
                const stPo = String(this.getProjectStatusPo(p.kodeProject) || '').toUpperCase();
                if (stPo === 'SUDAH PO' || stPo === 'CLOSED PO') sudahPoCount++;

                const approvedBa = typeof this.getApprovedClientBaRekonDoc === 'function'
                    ? this.getApprovedClientBaRekonDoc(p.kodeProject)
                    : null;
                if (approvedBa || bm.hasRekon || bm.akhir > 0) rekonDoneCount++;

                const exp = prjExpMap.get(p.kodeProject) || { subcont: 0, kantor: 0, subcontItems: [], kantorItems: [] };
                const sisa = boqFinal - exp.subcont - exp.kantor;
                const pctSisa = boqFinal > 0 ? (sisa / boqFinal) * 100 : 0;
                const cashBankNett = lunasNettByPrj.get(p.kodeProject) || 0;
                const cashBankDpp = lunasDppByPrj.get(p.kodeProject) || 0;
                const sisaPiutangPrj = Math.max(0, boqFinal - cashBankDpp);

                totalPoAwal += bm.awal;
                totalBoqFinal += boqFinal;

                const siteRow = {
                    wilayah,
                    kodeProject: p.kodeProject,
                    projectName: p.projectName || '-',
                    noPO: p.noPO || '-',
                    poAwal: bm.awal,
                    boqFinal,
                    sudahCair: cashBankDpp,
                    sisaPiutang: sisaPiutangPrj
                };
                allSiteItems.push(siteRow);
                if (sisaPiutangPrj > 0) piutangSiteItems.push(siteRow);

                ar.projects.push({
                    no: ar.projects.length + 1,
                    kodeProject: p.kodeProject,
                    namaPekerjaan: p.projectName || p.kodeProject,
                    noPO: p.noPO || '-',
                    boqFinal,
                    subcont: exp.subcont,
                    kantor: exp.kantor,
                    sisa,
                    pctSisa,
                    statusDokumen: this.getProjectStatusDoc(p.kodeProject),
                    cashBankNett,
                    subcontItems: exp.subcontItems,
                    kantorItems: exp.kantorItems
                });
                ar.subTotalBoq += boqFinal;
                ar.subTotalSubcont += exp.subcont;
                ar.subTotalKantor += exp.kantor;
                ar.subTotalCashBankNett += cashBankNett;
            });

            const toLetters = (idx) => {
                let s = '';
                let n = idx;
                while (n >= 0) {
                    s = String.fromCharCode((n % 26) + 65) + s;
                    n = Math.floor(n / 26) - 1;
                }
                return s;
            };

            let totalSubcont = 0;
            let totalKantor = 0;
            let totalGaji = 0;

            const areas = Array.from(areaMap.values())
                .filter(a => a.projects.length > 0 || a.nonPrjSubcont > 0 || a.nonPrjKantor > 0 || a.bebanGaji > 0)
                .sort((a, b) => {
                    const aPusat = a.wilayah === 'PUSAT' ? 1 : 0;
                    const bPusat = b.wilayah === 'PUSAT' ? 1 : 0;
                    if (aPusat !== bPusat) return aPusat - bPusat;
                    if (b.subTotalBoq !== a.subTotalBoq) return b.subTotalBoq - a.subTotalBoq;
                    return a.wilayah.localeCompare(b.wilayah);
                })
                .map((a, idx) => {
                    a.letter = toLetters(idx);
                    a.subTotalSisa = a.subTotalBoq - a.subTotalSubcont - a.subTotalKantor;
                    a.subTotalPct = a.subTotalBoq > 0 ? (a.subTotalSisa / a.subTotalBoq) * 100 : 0;
                    a.nonPrjTotal = a.nonPrjSubcont + a.nonPrjKantor;
                    a.sisaOmsetArea = a.subTotalSisa - a.nonPrjTotal - a.bebanGaji;
                    a.pctArea = a.subTotalBoq > 0 ? (a.sisaOmsetArea / a.subTotalBoq) * 100 : 0;

                    totalSubcont += a.subTotalSubcont + a.nonPrjSubcont;
                    totalKantor += a.subTotalKantor + a.nonPrjKantor;
                    totalGaji += a.bebanGaji;
                    return a;
                });

            const totalBiaya = totalSubcont + totalKantor + totalGaji;
            const totalProfit = totalBoqFinal - totalBiaya;
            const pctProfit = totalBoqFinal > 0 ? (totalProfit / totalBoqFinal) * 100 : 0;
            const sisaPiutang = Math.max(0, totalBoqFinal - sudahCairDpp);
            const persenCair = totalBoqFinal > 0
                ? Math.min(100, Math.max(0, Math.round((sudahCairDpp / totalBoqFinal) * 1000) / 10))
                : 0;

            const flatRows = [];
            areas.forEach(area => {
                flatRows.push({ key: 'mrep-h-' + area.wilayah, kind: 'header', area, p: null });
                area.projects.forEach(p => {
                    flatRows.push({ key: 'mrep-p-' + area.wilayah + '-' + p.kodeProject, kind: 'prj', area, p });
                });
                flatRows.push({ key: 'mrep-sub-' + area.wilayah, kind: 'subtotal', area, p: null });
                if (area.nonPrjTotal > 0) {
                    flatRows.push({ key: 'mrep-np-' + area.wilayah, kind: 'nonprj', area, p: null });
                }
                flatRows.push({ key: 'mrep-gj-' + area.wilayah, kind: 'gaji', area, p: null });
                flatRows.push({ key: 'mrep-tot-' + area.wilayah, kind: 'areatotal', area, p: null });
            });

            return {
                periodeLabel,
                areas,
                flatRows,
                kpi: {
                    totalSite: filteredProjects.length,
                    sudahPoCount,
                    rekonDoneCount,
                    totalPoAwal,
                    totalBoqFinal,
                    sudahCairDpp,
                    sudahCairNett,
                    grandCashBankNett: sudahCairNett,
                    persenCair,
                    sudahFaktur,
                    sudahFakturCount,
                    belumFaktur,
                    belumFakturCount,
                    persiapanInv,
                    persiapanInvCount,
                    sisaPiutang,
                    totalSubcont,
                    totalKantor,
                    totalGaji,
                    totalBiaya,
                    totalProfit,
                    pctProfit,
                    allSiteItems,
                    piutangSiteItems,
                    a2LunasItems,
                    a3FakturItems,
                    a4NfDocItems,
                    allBiayaItems
                }
            };
        });
    },

    openFinReportDrilldown(title, kind, items) {
        const list = Array.isArray(items) ? items : [];
        this.finReportModal = {
            title: title || 'Rincian Data Keuangan',
            kind: kind || 'SITES',
            search: '',
            items: list
        };
        this.modalTitle = (title || 'Rincian') + ' (' + list.length + ' Data)';
        this.activeModal = 'fin-report-drilldown';
        this.scheduleIconRefresh();
    },

    getFilteredFinReportModalItems() {
        const list = Array.isArray(this.finReportModal?.items) ? this.finReportModal.items : [];
        const q = (this.finReportModal?.search || '').trim().toLowerCase();
        if (!q) return list;
        return list.filter(it => {
            if (!it) return false;
            return (it.wilayah || '').toLowerCase().includes(q)
                || (it.kodeProject || '').toLowerCase().includes(q)
                || (it.projectName || '').toLowerCase().includes(q)
                || (it.lokasiPekerjaan || '').toLowerCase().includes(q)
                || (it.noPO || '').toLowerCase().includes(q)
                || (it.noInvoice || '').toLowerCase().includes(q)
                || (it.noReferensi || '').toLowerCase().includes(q)
                || (it.kategori || '').toLowerCase().includes(q)
                || (it.keterangan || '').toLowerCase().includes(q);
        });
    },

    getFinReportModalTotal() {
        const kind = this.finReportModal?.kind || 'SITES';
        const list = this.getFilteredFinReportModalItems();
        if (kind === 'SITES') {
            return {
                poAwal: list.reduce((s, r) => s + (Number(r.poAwal) || 0), 0),
                boqFinal: list.reduce((s, r) => s + (Number(r.boqFinal) || 0), 0),
                sudahCair: list.reduce((s, r) => s + (Number(r.sudahCair) || 0), 0),
                sisaPiutang: list.reduce((s, r) => s + (Number(r.sisaPiutang) || 0), 0)
            };
        }
        if (kind === 'INVOICES') {
            return {
                total: list.reduce((s, r) => s + (Number(r.nilaiDpp) || 0), 0)
            };
        }
        if (kind === 'REIMBURSE') {
            return {
                pengajuan: list.reduce((s, r) => s + (Number(r.nominalPengajuan) || 0), 0),
                cair: list.reduce((s, r) => s + (Number(r.nominalCair) || 0), 0),
                potongan: list.reduce((s, r) => s + (Number(r.nominalPotongan) || 0), 0),
                sisa: list.reduce((s, r) => s + this.calcReimburseSisa(r), 0)
            };
        }
        return {
            total: list.reduce((s, r) => s + (Number(r.nominal) || 0), 0)
        };
    },

    exportFinReportDrilldownCSV() {
        const kind = this.finReportModal?.kind || 'SITES';
        const list = this.getFilteredFinReportModalItems();
        const safeTitle = String(this.finReportModal?.title || 'Rincian_Keuangan').replace(/[^a-zA-Z0-9_-]/g, '_');

        if (kind === 'SITES') {
            this.downloadCSV(
                safeTitle + '.csv',
                ['No', 'Wilayah', 'Kode Project', 'Nama Project', 'No PO', 'PO Awal', 'BOQ Final', 'Sudah Cair', 'Sisa Piutang'],
                list.map((r, i) => [i + 1, r.wilayah, r.kodeProject, r.projectName, r.noPO, r.poAwal, r.boqFinal, r.sudahCair, r.sisaPiutang])
            );
        } else if (kind === 'INVOICES') {
            this.downloadCSV(
                safeTitle + '.csv',
                ['No', 'Wilayah', 'Kode Project', 'No PO', 'Lokasi Pekerjaan', 'Term', 'No Invoice', 'Tanggal', 'Status', 'Nilai DPP'],
                list.map((r, i) => [i + 1, r.wilayah, r.kodeProject, r.noPO, r.lokasiPekerjaan, r.termInv, r.noInvoice, r.tanggal, r.statusPembayaran, r.nilaiDpp])
            );
       } else if (kind === 'REIMBURSE') {
            this.downloadCSV(
                safeTitle + '.csv',
                ['No', 'No Reimburse', 'Tanggal', 'Lingkup', 'Kategori', 'Wilayah', 'Project', 'Status', 'Pengajuan', 'Sudah Cair', 'Potongan/Negosiasi', 'Sisa Piutang', 'Keterangan'],
                list.map((r, i) => [i + 1, r.noReimburse, r.tanggal, r.scope, r.kategori, r.wilayah, r.kodeProject || 'Umum', r.status, r.nominalPengajuan, r.nominalCair, r.nominalPotongan, this.calcReimburseSisa(r), r.keterangan])
            );
        } else {
            this.downloadCSV(
                safeTitle + '.csv',
                ['No', 'Tanggal', 'Wilayah', 'Kode Project', 'Kategori', 'Sumber', 'No Referensi', 'Keterangan', 'Nominal'],
                list.map((r, i) => [i + 1, r.tanggal, r.wilayah, r.kodeProject || '-', r.kategori, r.sumber, r.noReferensi, r.keterangan, r.nominal])
            );
        }
    },

    // --- MODUL TALANGAN & REIMBURSEMENT KLIEN (PENGAJUAN ADMIN/PM/SM -> PROSES ACCOUNTING) ---
    getReimburseCategoryOptions() {
        return ['Donasi', 'Comcase', 'Transport Material', 'Biaya Loading/Unloading', 'Lainnya (Reimburse)'];
    },

    isReimburseProjectCategory(kat) {
        return kat === 'Donasi' || kat === 'Comcase';
    },

    calcReimburseSisa(r) {
        if (!r || r.status === 'Ditolak') return 0;
        const p = Number(r.nominalPengajuan) || 0;
        const c = Number(r.nominalCair) || 0;
        const k = Number(r.nominalPotongan) || 0;
        return Math.max(0, p - c - k);
    },

    isReimburseOwner(r) {
        if (!r) return false;
        if (r.submittedById && this.currentUserId) {
            return r.submittedById === this.currentUserId;
        }
        const subName = String(r.submittedBy || '').trim().toUpperCase();
        const curName = String(this.currentUser || '').trim().toUpperCase();
        return Boolean(subName && curName && subName === curName);
    },

    canEditOrDeleteReimburse(r) {
        if (!r) return false;
        if (this.getNormalizedRoleKey() === 'SUPER_ADMIN') return true;
        if (!this.canPerm('reimburse_submit', 'U')) return false;
        if (!this.isReimburseOwner(r)) return false;
        return r.status === 'Pending';
    },

    getReimburseStatusBadgeClass(status) {
        if (status === 'Lunas (100%)') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
        if (status === 'Closed (Negosiasi)') return 'bg-teal-500/15 text-teal-300 border border-teal-500/30';
        if (status === 'Dibayar ke Pengaju') return 'bg-sky-500/15 text-sky-300 border border-sky-500/30';
        if (status === 'Terverifikasi') return 'bg-purple-500/15 text-purple-300 border border-purple-500/30';
        if (status === 'Cair Sebagian') return 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30';
        if (status === 'Diajukan ke Klien') return 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30';
        if (status === 'Ditolak') return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
        return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
    },

    autoGenerateReimburseNumber(dateStr = '', extraList = null) {
        const d = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const yymm = d.length >= 6 ? d.slice(2, 6) : (String(new Date().getFullYear()).slice(-2) + String(new Date().getMonth() + 1).padStart(2, '0'));
        const prefix = 'RMB-' + yymm + '-';
        let maxSeq = 0;
        const used = new Set();

        const inspect = (list) => {
            (list || []).forEach(r => {
                const no = String(r?.noReimburse || r?.no_reimburse || '').trim();
                if (!no) return;
                used.add(no.toUpperCase());
                if (no.toUpperCase().startsWith(prefix)) {
                    const tail = no.slice(prefix.length);
                    if (/^\d+$/.test(tail)) {
                        const n = parseInt(tail, 10);
                        if (!isNaN(n) && n > maxSeq) maxSeq = n;
                    }
                }
            });
        };
        inspect(this.reimbursements);
        inspect(extraList);

        let seq = maxSeq + 1;
        let candidate = prefix + String(seq).padStart(3, '0');
        while (used.has(candidate.toUpperCase())) {
            seq += 1;
            candidate = prefix + String(seq).padStart(3, '0');
        }
        return candidate;
    },

    openReimburseModal(existing = null) {
        const isEdit = Boolean(existing && existing.id);
        if (!this.canPerm('reimburse_submit', isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengajukan Reimbursement.');
            return;
        }
        if (isEdit && !this.canEditOrDeleteReimburse(existing)) {
            this.showToast('Tidak dapat diedit: Hanya pembuat pengajuan (selama belum diverifikasi Accounting) atau Super Admin yang dapat mengedit.');
            return;
        }
        const today = new Date().toISOString().split('T')[0];
        if (isEdit) {
            this.reimburseEditingId = existing.id;
            this.modalTitle = 'Edit Pengajuan Reimbursement • ' + existing.noReimburse;
            this.formReimburse = {
                tanggal: existing.tanggal || today,
                noReimburse: existing.noReimburse || '',
                _autoNoReimburse: existing.noReimburse || '',
                scope: existing.scope || 'PROJECT',
                kategori: existing.kategori || 'Donasi',
                kodeProject: existing.kodeProject || '',
                wilayah: existing.wilayah || this.getDefaultUserRegion().toUpperCase(),
                nominalPengajuan: Number(existing.nominalPengajuan) || 0,
                noRekeningTujuan: existing.noRekeningTujuan || '',
                keterangan: existing.keterangan || '',
                attachmentUrl: existing.attachmentUrl || '',
                attachmentName: existing.attachmentName || ''
            };
        } else {
            this.reimburseEditingId = '';
            const autoNo = this.autoGenerateReimburseNumber(today);
            this.modalTitle = 'Ajukan Talangan & Reimbursement Klien';
            this.formReimburse = {
                tanggal: today,
                noReimburse: autoNo,
                _autoNoReimburse: autoNo,
                scope: 'PROJECT',
                kategori: 'Donasi',
                kodeProject: '',
                wilayah: this.getDefaultUserRegion().toUpperCase(),
                nominalPengajuan: 0,
                noRekeningTujuan: '',
                keterangan: '',
                attachmentUrl: '',
                attachmentName: ''
            };
        }
        this.activeModal = 'reimburse-form';
        this.scheduleIconRefresh();
    },

    onFormReimburseDateChange() {
        if (!this.formReimburse || this.reimburseEditingId) return;
        const autoNo = this.autoGenerateReimburseNumber(this.formReimburse.tanggal);
        this.formReimburse.noReimburse = autoNo;
        this.formReimburse._autoNoReimburse = autoNo;
    },

    onFormReimburseKategoriChange() {
        const kat = this.formReimburse?.kategori || '';
        if (kat === 'Donasi' || kat === 'Comcase') {
            this.formReimburse.scope = 'PROJECT';
        } else if (kat === 'Transport Material' || kat === 'Biaya Loading/Unloading') {
            this.formReimburse.scope = 'UMUM';
            this.formReimburse.kodeProject = '';
        }
    },

    onFormReimburseScopeChange() {
        if (this.formReimburse.scope === 'UMUM') {
            this.formReimburse.kodeProject = '';
        }
    },

    onFormReimburseProjectChange(kodeProject) {
        this.formReimburse.kodeProject = kodeProject || '';
        const prj = this.getProjectByCode(kodeProject);
        if (prj && prj.region) {
            this.formReimburse.wilayah = prj.region.trim().toUpperCase();
        }
    },

    async saveReimburseSubmission() {
        const isEdit = Boolean(this.reimburseEditingId);
        if (!this.canPerm('reimburse_submit', isEdit ? 'U' : 'C')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengajukan Reimbursement.');
            return;
        }
        if (this.isSubmitting) return;

        const f = this.formReimburse;
        const kat = (f.kategori || '').trim();
        const scope = this.isReimburseProjectCategory(kat) ? 'PROJECT' : (f.scope === 'UMUM' ? 'UMUM' : 'PROJECT');
        const kodeProject = scope === 'PROJECT' ? (f.kodeProject || '').trim() : '';
        const prj = kodeProject ? this.getProjectByCode(kodeProject) : null;

        if (scope === 'PROJECT' && !prj) {
            this.showToast('Kategori "' + kat + '" wajib memilih Nama Project!');
            return;
        }

        const wilayah = (prj?.region || f.wilayah || '').trim().toUpperCase();
        if (!wilayah) {
            this.showToast('Wilayah wajib dipilih!');
            return;
        }

        const nominal = Number(String(f.nominalPengajuan ?? '').replace(',', '.')) || 0;
        if (!Number.isFinite(nominal) || nominal <= 0) {
            this.showToast('Nominal pengajuan harus lebih besar dari 0.');
            return;
        }

        const noRekeningTujuan = (f.noRekeningTujuan || '').trim();
        if (!noRekeningTujuan) {
            this.showToast('No. Rekening Tujuan (Bank, No Rek & Atas Nama) wajib diisi.');
            return;
        }
        const cleanKet = (f.keterangan || '').trim();
        if (!cleanKet) {
            this.showToast('Keterangan pengeluaran wajib diisi.');
            return;
        }

        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const existingObj = isEdit ? (this.reimbursements || []).find(x => x.id === this.reimburseEditingId) : null;
        if (isEdit && (!existingObj || !this.canEditOrDeleteReimburse(existingObj))) {
            this.showToast('Akses ditolak: Data ini sudah diverifikasi atau bukan milik Anda.');
            return;
        }
        let cleanNo = isEdit
            ? ((existingObj?.noReimburse || f.noReimburse || '').trim())
            : this.autoGenerateReimburseNumber(f.tanggal);

        const obj = {
            id: isEdit ? this.reimburseEditingId : ('RMB-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5)),
            noReimburse: cleanNo,
            tanggal: f.tanggal || new Date().toISOString().split('T')[0],
            scope,
            kategori: kat,
            kodeProject,
            projectName: prj ? prj.projectName : '',
            wilayah,
            nominalPengajuan: nominal,
            nominalCair: existingObj ? (Number(existingObj.nominalCair) || 0) : 0,
            nominalPotongan: existingObj ? (Number(existingObj.nominalPotongan) || 0) : 0,
            status: existingObj && existingObj.status !== 'Ditolak' ? existingObj.status : 'Pending',
            noKlaimKlien: existingObj?.noKlaimKlien || '',
            tglDiajukanKlien: existingObj?.tglDiajukanKlien || '',
            tglCair: existingObj?.tglCair || '',
            catatanNegosiasi: existingObj?.catatanNegosiasi || '',
            keterangan: cleanKet,
            attachmentUrl: f.attachmentUrl || '',
            attachmentName: f.attachmentName || '',
            riwayatCair: Array.isArray(existingObj?.riwayatCair) ? existingObj.riwayatCair : [],
            noRekeningTujuan,
            verifiedBy: existingObj?.verifiedBy || '',
            verifiedAt: existingObj?.verifiedAt || '',
            tglBayarTalangan: existingObj?.tglBayarTalangan || '',
            refBayarTalangan: existingObj?.refBayarTalangan || '',
            submittedBy: existingObj?.submittedBy || this.currentUser || 'Admin/PM',
            submittedById: existingObj?.submittedById || this.currentUserId || '',
            submittedByRole: existingObj?.submittedByRole || this.currentRole || '',
            submittedAt: existingObj?.submittedAt || nowStr,
            processedBy: existingObj?.processedBy || '',
            processedAt: existingObj?.processedAt || ''
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                if (!isEdit) {
                    const { data: freshRows } = await supabaseClient
                        .from('reimbursements')
                        .select('id, no_reimburse')
                        .limit(1000);
                    obj.noReimburse = this.autoGenerateReimburseNumber(obj.tanggal, freshRows || []);
                }
                await this.upsertRows('reimbursements', [this.mapReimburseToDb(obj)], 'id');
            }

            if (!Array.isArray(this.reimbursements)) this.reimbursements = [];
            const idx = this.reimbursements.findIndex(x => x.id === obj.id);
            if (idx !== -1) this.reimbursements[idx] = obj;
            else this.reimbursements.unshift(obj);

            if (!isEdit || obj.status === 'Pending') {
                const notif = {
                    id: 'NTF-' + Date.now(),
                    type: 'REIMBURSE_SUBMITTED',
                    title: 'Pengajuan Reimbursement Baru: ' + obj.noReimburse + ' (' + obj.kategori + ')',
                    nominal: obj.nominalPengajuan,
                    detail: (obj.kodeProject ? (obj.kodeProject + ' - ' + obj.projectName) : ('Biaya Umum • Wilayah ' + obj.wilayah)) + ' • Diajukan: ' + obj.submittedBy,
                    timestamp: nowStr,
                    isRead: false,
                    targetRoles: ['ACC', 'BOD', 'SUPER_ADMIN'],
                    createdById: this.currentUserId || '',
                    readBy: []
                };
                if (supabaseClient) this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
                if (!Array.isArray(this.notifications)) this.notifications = [];
                this.notifications.unshift(notif);
            }

            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.reimburseEditingId = '';
            this.activeModal = '';
            this.showToast('Pengajuan Reimbursement "' + obj.noReimburse + '" berhasil dikirim ke Accounting!');
            this.scheduleIconRefresh();
        } catch (err) {
            const msg = String(err?.message || err || '');
            this.showToast(msg.includes('reimbursements') ? 'Tabel reimbursements belum dibuat di Supabase. Jalankan SQL Setup terlebih dahulu.' : ('Gagal simpan reimbursement: ' + msg));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    openReimburseProcessModal(r) {
        if (!this.canPerm('reimburse_process', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat memproses Reimbursement.');
            return;
        }
        if (!r) return;
        const today = new Date().toISOString().split('T')[0];
        const pengajuan = Number(r.nominalPengajuan) || 0;
        const cairPrev = Number(r.nominalCair) || 0;
        const potPrev = Number(r.nominalPotongan) || 0;
        const sisa = Math.max(0, pengajuan - cairPrev - potPrev);

        let defaultMode = 'CAIR';
        if (r.status === 'Pending') defaultMode = 'VERIF';
        else if (r.status === 'Terverifikasi') defaultMode = 'BAYAR_PENGAJU';
        else if (r.status === 'Dibayar ke Pengaju') defaultMode = 'AJUKAN_KLIEN';
        else if (sisa > 0) defaultMode = 'CAIR';
        else defaultMode = 'NEGOSIASI';

        this.modalTitle = 'Verifikasi & Proses Reimbursement • ' + r.noReimburse;
        this.formReimburseProcess = {
            id: r.id,
            noReimburse: r.noReimburse,
            tanggal: r.tanggal,
            scope: r.scope,
            kategori: r.kategori,
            kodeProject: r.kodeProject,
            projectName: r.projectName,
            wilayah: r.wilayah,
            noRekeningTujuan: r.noRekeningTujuan || '',
            submittedBy: r.submittedBy,
            statusSaatIni: r.status || 'Pending',
            verifiedBy: r.verifiedBy || '',
            verifiedAt: r.verifiedAt || '',
            tglBayarTalangan: r.tglBayarTalangan || today,
            refBayarTalangan: r.refBayarTalangan || '',
            keterangan: r.keterangan,
            attachmentUrl: r.attachmentUrl || '',
            attachmentName: r.attachmentName || '',
            nominalPengajuan: pengajuan,
            nominalCairSebelumnya: cairPrev,
            nominalPotonganSebelumnya: potPrev,
            riwayatCair: Array.isArray(r.riwayatCair) ? JSON.parse(JSON.stringify(r.riwayatCair)) : [],
            actionMode: defaultMode,
            noKlaimKlien: r.noKlaimKlien || '',
            tglDiajukanKlien: r.tglDiajukanKlien || today,
            bayarBaru: sisa,
            tglCairBaru: today,
            refBayarBaru: '',
            finalisasiNegosiasi: false,
            nominalPotonganFinal: potPrev,
            catatanNegosiasi: r.catatanNegosiasi || ''
        };
        this.activeModal = 'reimburse-process';
        this.scheduleIconRefresh();
    },

    onReimburseProcessModeChange() {
        const p = this.formReimburseProcess;
        if (!p) return;
        const today = new Date().toISOString().split('T')[0];
        const sisa = Math.max(0, p.nominalPengajuan - p.nominalCairSebelumnya - p.nominalPotonganSebelumnya);
        if (p.actionMode === 'BAYAR_PENGAJU' && !p.tglBayarTalangan) {
            p.tglBayarTalangan = today;
        } else if (p.actionMode === 'CAIR') {
            p.bayarBaru = sisa;
            p.finalisasiNegosiasi = false;
            p.nominalPotonganFinal = p.nominalPotonganSebelumnya;
        } else if (p.actionMode === 'NEGOSIASI') {
            p.nominalPotonganFinal = Math.max(0, p.nominalPengajuan - p.nominalCairSebelumnya);
        }
    },

    onReimburseProcessBayarChange() {
        const p = this.formReimburseProcess;
        if (!p) return;
        const bayar = Math.max(0, Number(String(p.bayarBaru ?? '').replace(',', '.')) || 0);
        const totalCair = p.nominalCairSebelumnya + bayar;
        if (p.finalisasiNegosiasi) {
            p.nominalPotonganFinal = Math.max(0, p.nominalPengajuan - totalCair);
        }
    },

    applyReimburseFullRemainingPay() {
        const p = this.formReimburseProcess;
        if (!p) return;
        p.bayarBaru = Math.max(0, p.nominalPengajuan - p.nominalCairSebelumnya);
        p.finalisasiNegosiasi = false;
        p.nominalPotonganFinal = 0;
    },

    async saveReimburseProcess() {
        if (!this.canPerm('reimburse_process', 'U')) {
            this.showToast('Akses ditolak: Hanya Accounting / Super Admin yang dapat memproses Reimbursement.');
            return;
        }
        if (this.isSubmitting) return;
        const p = this.formReimburseProcess;
        const r = (this.reimbursements || []).find(x => x.id === p.id);
        if (!r) return;

        const prevSnap = JSON.parse(JSON.stringify(r));
        const nowStr = new Date().toLocaleString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const mode = p.actionMode;

        if (mode === 'VERIF') {
            r.status = 'Terverifikasi';
            r.verifiedBy = this.currentUser || 'Accounting';
            r.verifiedAt = nowStr;
            if ((p.catatanNegosiasi || '').trim()) {
                r.catatanNegosiasi = p.catatanNegosiasi.trim();
            }
        } else if (mode === 'BAYAR_PENGAJU') {
            if (!r.verifiedBy) {
                r.verifiedBy = this.currentUser || 'Accounting';
                r.verifiedAt = nowStr;
            }
            r.status = 'Dibayar ke Pengaju';
            r.tglBayarTalangan = p.tglBayarTalangan || new Date().toISOString().split('T')[0];
            r.refBayarTalangan = (p.refBayarTalangan || '').trim();
            if ((p.catatanNegosiasi || '').trim()) {
                r.catatanNegosiasi = p.catatanNegosiasi.trim();
            }
        } else if (mode === 'AJUKAN_KLIEN') {
            if (!r.verifiedBy) {
                r.verifiedBy = this.currentUser || 'Accounting';
                r.verifiedAt = nowStr;
            }
            r.status = 'Diajukan ke Klien';
            r.noKlaimKlien = (p.noKlaimKlien || '').trim();
            r.tglDiajukanKlien = p.tglDiajukanKlien || new Date().toISOString().split('T')[0];
        } else if (mode === 'CAIR') {
            const bayar = Number(String(p.bayarBaru ?? '').replace(',', '.')) || 0;
            if (!Number.isFinite(bayar) || bayar <= 0) {
                this.showToast('Nominal pencairan dari klien harus lebih besar dari 0.');
                return;
            }
            const totalCair = p.nominalCairSebelumnya + bayar;
            if (totalCair > p.nominalPengajuan + 1) {
                this.showToast('Total cair (' + this.formatRupiah(totalCair) + ') melebihi nominal pengajuan (' + this.formatRupiah(p.nominalPengajuan) + ').');
                return;
            }
            const hist = Array.isArray(r.riwayatCair) ? [...r.riwayatCair] : [];
            hist.push({
                tanggal: p.tglCairBaru || new Date().toISOString().split('T')[0],
                nominal: bayar,
                ref: (p.refBayarBaru || '').trim(),
                oleh: this.currentUser || 'Accounting'
            });
            r.riwayatCair = hist;
            r.nominalCair = totalCair;
            r.tglCair = p.tglCairBaru || new Date().toISOString().split('T')[0];

            if (totalCair >= p.nominalPengajuan) {
                r.nominalPotongan = 0;
                r.status = 'Lunas (100%)';
            } else if (p.finalisasiNegosiasi) {
                const pot = Math.max(0, Number(String(p.nominalPotonganFinal ?? '').replace(',', '.')) || (p.nominalPengajuan - totalCair));
                if (!((p.catatanNegosiasi || '').trim()) && pot > 0) {
                    this.showToast('Isi catatan hasil negosiasi / alasan pemotongan dari klien.');
                    return;
                }
                r.nominalPotongan = pot;
                r.catatanNegosiasi = (p.catatanNegosiasi || '').trim();
                r.status = pot > 0 ? 'Closed (Negosiasi)' : 'Cair Sebagian';
            } else {
                r.nominalPotongan = p.nominalPotonganSebelumnya || 0;
                r.status = 'Cair Sebagian';
            }
        } else if (mode === 'NEGOSIASI') {
            const pot = Math.max(0, Number(String(p.nominalPotonganFinal ?? '').replace(',', '.')) || 0);
            if ((p.nominalCairSebelumnya + pot) > p.nominalPengajuan + 1) {
                this.showToast('Total Cair + Potongan tidak boleh melebihi Nominal Pengajuan.');
                return;
            }
            if (!((p.catatanNegosiasi || '').trim())) {
                this.showToast('Catatan hasil negosiasi akhir / pemotongan klien wajib diisi.');
                return;
            }
            r.nominalCair = p.nominalCairSebelumnya;
            r.nominalPotongan = pot;
            r.catatanNegosiasi = (p.catatanNegosiasi || '').trim();
            r.status = (r.nominalCair + r.nominalPotongan) >= r.nominalPengajuan ? 'Closed (Negosiasi)' : 'Cair Sebagian';
        } else if (mode === 'TOLAK') {
            if (!((p.catatanNegosiasi || '').trim())) {
                this.showToast('Alasan penolakan pengajuan wajib diisi.');
                return;
            }
            if (p.nominalCairSebelumnya > 0) {
                this.showToast('Pengajuan yang sudah memiliki pembayaran cair tidak bisa ditolak total. Gunakan mode Negosiasi.');
                return;
            }
            r.status = 'Ditolak';
            r.nominalCair = 0;
            r.nominalPotongan = 0;
            r.catatanNegosiasi = (p.catatanNegosiasi || '').trim();
        }

        r.processedBy = this.currentUser || 'Accounting';
        r.processedAt = nowStr;

        const submitterRoleKey = typeof this.getRoleKeyFromName === 'function' ? this.getRoleKeyFromName(r.submittedByRole) : '';
        const targetRoles = Array.from(new Set(['PM', 'SM', 'BOD', 'SUPER_ADMIN', ...(submitterRoleKey ? [submitterRoleKey] : [])]));

        const notif = {
            id: 'NTF-' + Date.now(),
            type: 'REIMBURSE_PROCESSED',
            title: 'Update Reimbursement (' + r.status + '): ' + r.noReimburse,
            nominal: mode === 'CAIR' ? (Number(p.bayarBaru) || r.nominalCair) : r.nominalPengajuan,
            detail: r.kategori + ' (' + r.wilayah + ') • Pengaju: ' + (r.submittedBy || '-')
                + (r.tglBayarTalangan ? (' • Transfer: ' + r.tglBayarTalangan) : '')
                + (r.nominalCair > 0 ? (' • Cair Klien: ' + this.formatRupiah(r.nominalCair)) : '')
                + (r.catatanNegosiasi ? (' • Catatan: ' + r.catatanNegosiasi) : ''),
            timestamp: nowStr,
            isRead: false,
            targetRoles,
            createdById: this.currentUserId || '',
            readBy: []
        };

        this.isSubmitting = true;
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.upsertRows('reimbursements', [this.mapReimburseToDb(r)], 'id');
                await this.upsertRows('notifications', [this.mapNotificationToDb(notif)], 'id').catch(() => {});
            }
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift(notif);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.activeModal = '';
            this.showToast('Reimbursement "' + r.noReimburse + '" diperbarui menjadi: ' + r.status);
            this.scheduleIconRefresh();
        } catch (err) {
            Object.assign(r, prevSnap);
            this.showToast('Gagal update reimbursement: ' + (err.message || err));
        } finally {
            this.isSubmitting = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    async deleteReimburseItem(id) {
        const target = (this.reimbursements || []).find(r => r.id === id);
        if (!target) return;
        if (!this.canEditOrDeleteReimburse(target)) {
            this.showToast('Akses ditolak: Hanya pembuat pengajuan (sebelum diverifikasi Accounting) atau Super Admin yang dapat menghapus.');
            return;
        }
        try {
            if (supabaseClient) {
                this.isLocalPushing = true;
                await this.deleteRowDirect('reimbursements', 'id', id);
            }
            this.reimbursements = (this.reimbursements || []).filter(r => r.id !== id);
            if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
            this.showToast('Data reimbursement "' + target.noReimburse + '" dihapus.');
        } catch (err) {
            this.showToast('Gagal menghapus reimbursement: ' + (err.message || err));
        } finally {
            setTimeout(() => { this.isLocalPushing = false; }, 1000);
        }
    },

    resetReimburseFilters() {
        this.reimburseFilter = { scope: 'ALL', kategori: 'ALL', wilayah: 'ALL', status: 'ALL', search: '' };
        this.reimburseDisplayLimit = 50;
    },

    getFilteredReimbursements() {
        const f = this.reimburseFilter || {};
        const scF = f.scope || 'ALL';
        const katF = f.kategori || 'ALL';
        const wilF = (f.wilayah || 'ALL').toUpperCase();
        const stF = f.status || 'ALL';
        const q = (f.search || '').trim().toLowerCase();

        return this.memoizeFrame('filtRmb:' + scF + ':' + katF + ':' + wilF + ':' + stF + ':' + q, () =>
            (this.reimbursements || []).filter(r => {
                if (!r) return false;
                if (scF !== 'ALL' && r.scope !== scF) return false;
                if (katF !== 'ALL' && r.kategori !== katF) return false;
                if (wilF !== 'ALL' && (r.wilayah || '').toUpperCase() !== wilF) return false;
                if (stF !== 'ALL' && r.status !== stF) return false;
                if (q) {
                    const match = (r.noReimburse || '').toLowerCase().includes(q)
                        || (r.kategori || '').toLowerCase().includes(q)
                        || (r.kodeProject || '').toLowerCase().includes(q)
                        || (r.projectName || '').toLowerCase().includes(q)
                        || (r.wilayah || '').toLowerCase().includes(q)
                        || (r.keterangan || '').toLowerCase().includes(q)
                        || (r.submittedBy || '').toLowerCase().includes(q);
                    if (!match) return false;
                }
                return true;
            })
        );
    },

    getVisibleReimbursements() {
        return this.getFilteredReimbursements().slice(0, this.reimburseDisplayLimit || 50);
    },

    loadMoreReimbursements() {
        this.reimburseDisplayLimit = (this.reimburseDisplayLimit || 50) + 50;
        this.scheduleIconRefresh();
    },

    showAllReimbursements() {
        this.reimburseDisplayLimit = this.getFilteredReimbursements().length || 9999;
        this.scheduleIconRefresh();
    },

    getReimburseSummaryStats() {
        const list = this.getFilteredReimbursements();
        let totalPengajuan = 0;
        let totalCair = 0;
        let totalPotongan = 0;
        let totalSisa = 0;
        let pendingCount = 0;

        list.forEach(r => {
            if (r.status === 'Pending') pendingCount++;
            if (r.status === 'Ditolak') return;
            totalPengajuan += Number(r.nominalPengajuan) || 0;
            totalCair += Number(r.nominalCair) || 0;
            totalPotongan += Number(r.nominalPotongan) || 0;
            totalSisa += this.calcReimburseSisa(r);
        });
        return { count: list.length, pendingCount, totalPengajuan, totalCair, totalPotongan, totalSisa };
    },

    exportReimbursementsCSV() {
        const list = this.getFilteredReimbursements();
        this.downloadCSV(
            'ACM_Reimbursement_Klien_' + new Date().toISOString().split('T')[0] + '.csv',
            ['No Reimburse', 'Tanggal', 'Lingkup', 'Kategori', 'Wilayah', 'Kode Project', 'Nama Project', 'No Rekening Tujuan', 'Nominal Pengajuan', 'Tgl Bayar ke Pengaju', 'Ref Transfer', 'Sudah Cair Klien', 'Potongan/Negosiasi', 'Sisa Piutang', 'Status', 'Verifikator', 'No Klaim Klien', 'Pengaju', 'Catatan Accounting', 'Keterangan'],
            list.map(r => [
                r.noReimburse, r.tanggal, r.scope, r.kategori, r.wilayah,
                r.kodeProject || '-', r.projectName || 'Umum', r.noRekeningTujuan || '-',
                r.nominalPengajuan, r.tglBayarTalangan || '-', r.refBayarTalangan || '-',
                r.nominalCair, r.nominalPotongan, this.calcReimburseSisa(r),
                r.status, r.verifiedBy || '-', r.noKlaimKlien || '-', r.submittedBy, r.catatanNegosiasi || '-', r.keterangan
            ])
        );
    },

    // --- ANALISA KEUANGAN & SOLUSI REALTIME (TABEL 1 & 2 DASHBOARD / KEUANGAN) ---
    syncAdvisorFilterFromActive() {
        const base = this.finSummaryFilter || { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.advisorFilter = {
            region: base.region || 'ALL',
            month: base.month || 'ALL',
            year: base.year || 'ALL'
        };
        this.dcReportFilter = { ...this.advisorFilter };
    },

    onAdvisorFilterChange() {
        const f = this.advisorFilter || { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.finSummaryFilter = { region: f.region || 'ALL', month: f.month || 'ALL', year: f.year || 'ALL' };
        this.dcReportFilter = { region: f.region || 'ALL', month: f.month || 'ALL', year: f.year || 'ALL' };
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
    },

    resetAdvisorFilter() {
        this.advisorFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.finSummaryFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        this.dcReportFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
    },

    getRealtimeFinanceAnalysis() {
        const dcF = this.dcReportFilter || {};
        const finF = this.finSummaryFilter || {};
        const cacheKey = 'rtFinAdvisor:' + (dcF.region || 'ALL') + ':' + (dcF.month || 'ALL') + ':' + (dcF.year || 'ALL')
            + '|' + (finF.region || 'ALL') + ':' + (finF.month || 'ALL') + ':' + (finF.year || 'ALL');

        return this.memoizeFrame(cacheKey, () => {
            const dcRep = typeof this.getDashboardDcReport === 'function' ? this.getDashboardDcReport() : null;
            const finRep = this.getProjectFinanceSummaryReport();
            const t = finRep?.totals || { totalSite: 0, poAwal: 0, boqFinal: 0, sudahCair: 0, sisaPiutang: 0, subcont: 0, kantor: 0, gaji: 0, totalBiaya: 0, profit: 0, pctProfit: 0 };
            const cashMargin = Number(finRep?.cashMargin) || 0;
            const boqFinal = Number(t.boqFinal) || 0;
            const sudahCair = Number(t.sudahCair) || 0;
            const sisaPiutang = Number(t.sisaPiutang) || 0;
            const totalBiaya = Number(t.totalBiaya) || 0;
            const profit = Number(t.profit) || 0;
            const pctProfit = Number(t.pctProfit) || 0;

            const pctCair = boqFinal > 0 ? Math.round((sudahCair / boqFinal) * 1000) / 10 : 0;
            const pctSubcont = boqFinal > 0 ? Math.round(((Number(t.subcont) || 0) / boqFinal) * 1000) / 10 : 0;
            const pctKantor = boqFinal > 0 ? Math.round(((Number(t.kantor) || 0) / boqFinal) * 1000) / 10 : 0;
            const pctGaji = boqFinal > 0 ? Math.round(((Number(t.gaji) || 0) / boqFinal) * 1000) / 10 : 0;
            const pctBiaya = boqFinal > 0 ? Math.round((totalBiaya / boqFinal) * 1000) / 10 : 0;

            const adm = Array.isArray(dcRep?.adminRows) ? dcRep.adminRows : [];
            const dcA1Cair = adm[0] || { prev: { count: 0, boqFinal: 0 }, curr: { count: 0, boqFinal: 0, projects: [] } };
            const dcA2Faktur = adm[1] || { curr: { count: 0, boqFinal: 0, projects: [] } };
            const dcA3NonFaktur = adm[2] || { curr: { count: 0, boqFinal: 0, projects: [] } };
            const dcA4DocInv = adm[3] || { curr: { count: 0, boqFinal: 0, projects: [] } };
            const dcA7BelumPo = adm[6] || { curr: { count: 0, boqFinal: 0, projects: [] } };

            const cwList = Array.isArray(dcRep?.cwRows) ? dcRep.cwRows : [];
            const findCw = (lbl) => cwList.find(r => r.label === lbl) || { curr: { count: 0, boqFinal: 0, projects: [] }, piutang: 0 };
            const cwVerif = findCw('VERIF PUSAT');
            const cwPac = findCw('PAC |BAST I');
            const cwFac = findCw('FAC |BAST FINAL');
            const cwTtd = findCw('TTD KLIEN');
            const cwOpname = findCw('MENUNGGU FORM OPNAME');
            const cwRecon = findCw('RECON ACM YOFC');

            const cfRows = Array.isArray(finRep?.cashflowRows) ? finRep.cashflowRows : [];
            const a3InvRow = cfRows.find(r => r.no === 'A.3') || { count: 0, value: 0, items: [] };
            const a4NfRow = cfRows.find(r => r.no === 'A.4') || { count: 0, value: 0, items: [] };

            let score = 100;
            if (boqFinal === 0 && totalBiaya === 0) {
                score = 0;
            } else {
                if (cashMargin < 0) score -= 30;
                else if (profit > 0 && cashMargin < profit * 0.4) score -= 12;

                if (pctProfit < 0) score -= 30;
                else if (pctProfit < 12) score -= 18;
                else if (pctProfit < 20) score -= 8;

                if (pctCair < 30 && boqFinal > 0) score -= 15;
                else if (pctCair < 55 && boqFinal > 0) score -= 8;

                if (pctKantor > 15) score -= 8;
                if (pctGaji > 18) score -= 8;
                if ((finRep?.reimburseTotals?.potongan || 0) > 0 && profit > 0 && finRep.reimburseTotals.potongan > profit * 0.05) score -= 6;

                score = Math.max(5, Math.min(100, Math.round(score)));
            }

            const healthBadge = score >= 75
                ? { label: 'SEHAT', cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' }
                : score >= 50
                ? { label: 'WASPADA', cls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' }
                : { label: 'KRITIS', cls: 'bg-rose-500/15 text-rose-300 border border-rose-500/30' };

            const recommendations = [];

            if (cashMargin < 0) {
                const deficit = Math.abs(cashMargin);
                recommendations.push({
                    id: 'rec-cash-deficit',
                    priority: 1,
                    severity: 'KRITIS',
                    badgeCls: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
                    cardCls: 'border-rose-500/30 bg-rose-500/10',
                    source: 'Tabel 2 (Arus Kas C.2)',
                    title: 'Defisit Kas Riil (Pengeluaran Melebihi Uang Cair)',
                    impactAmount: -deficit,
                    impactLabel: 'Defisit Kas: -' + this.formatRupiah(deficit),
                    finding: 'Total biaya keluar (' + this.formatRupiah(totalBiaya) + ') lebih besar daripada uang masuk Cash & Bank (' + this.formatRupiah(sudahCair) + '). Pencairan baru ' + pctCair + '% dari BOQ Final.',
                    solutions: [
                        'Prioritaskan penagihan ' + a3InvRow.count + ' Invoice Sudah Faktur senilai ' + this.formatRupiah(a3InvRow.value) + ' untuk menutup defisit kas.',
                        'Terapkan pencairan termin subcont berbasis back-to-back sesuai porsi dana yang cair dari klien.',
                        'Tahan pengeluaran kantor non-esensial sampai posisi kas kembali positif.'
                    ],
                    actionLabel: a3InvRow.count > 0 ? 'Lihat Invoice Sudah Faktur →' : 'Lihat Rincian Biaya →',
                    actionType: a3InvRow.count > 0 ? 'DRILLDOWN_INVOICES' : 'DRILLDOWN_EXPENSES',
                    drillTitle: a3InvRow.count > 0 ? 'Invoice Sudah Faktur Siap Ditagih (A.3)' : 'Rincian Total Biaya Keluar',
                    drillItems: a3InvRow.count > 0 ? a3InvRow.items : (finRep?.allBiayaItems || [])
                });
            } else if (boqFinal > 0 && profit > 0 && cashMargin < profit * 0.45) {
                recommendations.push({
                    id: 'rec-cash-gap',
                    priority: 2,
                    severity: 'PERINGATAN',
                    badgeCls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
                    cardCls: 'border-amber-500/30 bg-amber-500/10',
                    source: 'Tabel 2 (C.1 vs C.2)',
                    title: 'Kesenjangan Tinggi Antara Profit Kontrak & Kas Riil',
                    impactAmount: profit - cashMargin,
                    impactLabel: 'Tertahan di Piutang: ' + this.formatRupiah(sisaPiutang),
                    finding: 'Profit tercatat ' + this.formatRupiah(profit) + ' (' + pctProfit.toFixed(1) + '%), namun kas riil baru ' + this.formatRupiah(cashMargin) + ' karena piutang klien masih ' + this.formatRupiah(sisaPiutang) + '.',
                    solutions: [
                        'Fokuskan tim Accounting & DC mengonversi piutang menjadi Cash & Bank agar profit kontrak menjadi uang tunai.',
                        'Pantau estimasi mutasi dana masuk melalui fitur Analisa Bayar CB.'
                    ],
                    actionLabel: 'Lihat Sisa Piutang →',
                    actionType: 'DRILLDOWN_SITES',
                    drillTitle: 'Daftar Site Sisa Piutang Belum Cair',
                    drillItems: finRep?.piutangSiteItems || []
                });
            }

            const sudahFakturVal = Number(a3InvRow.value) || Number(dcA2Faktur.curr?.boqFinal) || 0;
            const sudahFakturCnt = a3InvRow.count || dcA2Faktur.curr?.count || 0;
            if (sudahFakturVal > 0) {
                recommendations.push({
                    id: 'rec-faktur-outst',
                    priority: cashMargin < 0 ? 1 : 3,
                    severity: 'PELUANG',
                    badgeCls: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30',
                    cardCls: 'border-cyan-500/30 bg-cyan-500/10',
                    source: 'Tabel DC A.2 & Arus Kas A.3',
                    title: 'Tagihan Sudah Faktur Menunggu Pencairan Bank',
                    impactAmount: sudahFakturVal,
                    impactLabel: 'Siap Masuk Kas: ' + this.formatRupiah(sudahFakturVal),
                    finding: 'Terdapat ' + sudahFakturCnt + ' invoice berstatus OUTSTANDING (Sudah Faktur) senilai ' + this.formatRupiah(sudahFakturVal) + ' yang secara administrasi sudah masuk ke klien.',
                    solutions: [
                        'Follow-up langsung ke bagian Finance Klien terkait jadwal transfer (CB).',
                        'Gunakan fitur Analisa Bayar CB di menu Invoice Klien saat mutasi masuk.'
                    ],
                    actionLabel: 'Buka Invoice Klien →',
                    actionType: 'GOTO_CLIENT_INV',
                    drillTitle: 'Daftar Invoice Sudah Faktur (Outstanding)',
                    drillItems: a3InvRow.items || []
                });
            }

            const nfDocVal = Number(a4NfRow.value) || ((Number(dcA3NonFaktur.curr?.boqFinal) || 0) + (Number(dcA4DocInv.curr?.boqFinal) || 0));
            const nfDocCnt = a4NfRow.count || ((dcA3NonFaktur.curr?.count || 0) + (dcA4DocInv.curr?.count || 0));
            if (nfDocVal > 0) {
                recommendations.push({
                    id: 'rec-nf-docinv',
                    priority: 2,
                    severity: 'PERINGATAN',
                    badgeCls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
                    cardCls: 'border-amber-500/30 bg-amber-500/10',
                    source: 'Tabel DC A.3 & A.4',
                    title: 'Percepat Fakturasi Data Non Faktur & Persiapan Inv',
                    impactAmount: nfDocVal,
                    impactLabel: 'Potensi Faktur: ' + this.formatRupiah(nfDocVal),
                    finding: 'Ada ' + nfDocCnt + ' data di tahap Belum Faktur (Non Faktur: ' + (dcA3NonFaktur.curr?.count || 0) + ') & Persiapan Dokumen Inv (' + (dcA4DocInv.curr?.count || 0) + ') senilai ' + this.formatRupiah(nfDocVal) + '.',
                    solutions: [
                        'Terbitkan Nomor Invoice & Faktur Pajak minggu ini untuk seluruh data berstatus Non Faktur.',
                        'Lengkapi berkas lampiran untuk data Doc Inv agar segera berubah menjadi Sudah Faktur.'
                    ],
                    actionLabel: 'Cek Daftar NF / Doc Inv →',
                    actionType: 'DRILLDOWN_INVOICES',
                    drillTitle: 'Data Non Faktur & Doc Inv Siap Difakturkan',
                    drillItems: a4NfRow.items || []
                });
            }

            const siapTagihCwProjects = [
                ...(cwVerif.curr?.projects || []),
                ...(cwPac.curr?.projects || []),
                ...(cwFac.curr?.projects || [])
            ];
            const siapTagihCwPiutang = (Number(cwVerif.piutang) || 0) + (Number(cwPac.piutang) || 0) + (Number(cwFac.piutang) || 0);
            if (siapTagihCwProjects.length > 0 && siapTagihCwPiutang > 0) {
                recommendations.push({
                    id: 'rec-cw-siap-tagih',
                    priority: 3,
                    severity: 'PELUANG',
                    badgeCls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
                    cardCls: 'border-emerald-500/30 bg-emerald-500/10',
                    source: 'Tabel DC Bagian B (Verif / PAC / FAC)',
                    title: 'Piutang Tinggi pada Site Tahap Verif Pusat, PAC & FAC',
                    impactAmount: siapTagihCwPiutang,
                    impactLabel: 'Piutang Siap Cair: ' + this.formatRupiah(siapTagihCwPiutang),
                    finding: siapTagihCwProjects.length + ' site sudah masuk Verif Pusat (' + (cwVerif.curr?.count || 0) + '), PAC/BAST I (' + (cwPac.curr?.count || 0) + '), atau FAC/BAST Final (' + (cwFac.curr?.count || 0) + ') dengan piutang ' + this.formatRupiah(siapTagihCwPiutang) + '.',
                    solutions: [
                        'Kejar persetujuan BAST I / BAST Final pada ' + siapTagihCwProjects.length + ' site ini untuk membuka penagihan Term lanjutan.',
                        'Ajukan invoice segera setelah BAST ditandatangani.'
                    ],
                    actionLabel: 'Lihat ' + siapTagihCwProjects.length + ' Site →',
                    actionType: 'DRILLDOWN_DC',
                    drillTitle: 'Site Tahap Verif Pusat, PAC & FAC (Siap Cair)',
                    dcBucket: { projects: siapTagihCwProjects, col4Label: 'BOQ Final', col5Label: 'Piutang' }
                });
            }

            const bottleneckDocProjects = [
                ...(cwTtd.curr?.projects || []),
                ...(cwOpname.curr?.projects || []),
                ...(cwRecon.curr?.projects || [])
            ];
            const bottleneckPiutang = (Number(cwTtd.piutang) || 0) + (Number(cwOpname.piutang) || 0) + (Number(cwRecon.piutang) || 0);
            if (bottleneckDocProjects.length > 0 && bottleneckPiutang > 0) {
                recommendations.push({
                    id: 'rec-cw-bottleneck',
                    priority: 4,
                    severity: 'PERINGATAN',
                    badgeCls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
                    cardCls: 'border-amber-500/30 bg-amber-500/10',
                    source: 'Tabel DC Bagian B (Opname / TTD / Recon)',
                    title: 'Dokumen Tertahan di Form Opname, TTD Klien & Recon',
                    impactAmount: bottleneckPiutang,
                    impactLabel: 'Piutang Tertahan: ' + this.formatRupiah(bottleneckPiutang),
                    finding: bottleneckDocProjects.length + ' site tertahan di Menunggu Form Opname (' + (cwOpname.curr?.count || 0) + '), TTD Klien (' + (cwTtd.curr?.count || 0) + '), dan Recon ACM YOFC (' + (cwRecon.curr?.count || 0) + ').',
                    solutions: [
                        'Jadwalkan follow-up intensif ke PIC Klien/Waspang untuk menyelesaikan tanda tangan dan rekonsiliasi BOQ Final minggu ini.',
                        'Kunci nilai akhir melalui BA Rekon Klien sebelum submit ke Verif Pusat.'
                    ],
                    actionLabel: 'Lihat Site Tertahan →',
                    actionType: 'DRILLDOWN_DC',
                    drillTitle: 'Site Tertahan di Opname, TTD Klien & Recon',
                    dcBucket: { projects: bottleneckDocProjects, col4Label: 'BOQ Final', col5Label: 'Piutang' }
                });
            }

            if ((dcA7BelumPo.curr?.count || 0) > 0) {
                recommendations.push({
                    id: 'rec-belum-po',
                    priority: 2,
                    severity: 'KRITIS',
                    badgeCls: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
                    cardCls: 'border-rose-500/30 bg-rose-500/10',
                    source: 'Tabel DC A.7 (Belum PO)',
                    title: dcA7BelumPo.curr.count + ' Order Berjalan Belum Memiliki PO Resmi',
                    impactAmount: Number(dcA7BelumPo.curr.boqFinal) || 0,
                    impactLabel: 'Nilai Risiko: ' + this.formatRupiah(dcA7BelumPo.curr.boqFinal || 0),
                    finding: 'Terdapat ' + dcA7BelumPo.curr.count + ' site berstatus Belum PO dengan nilai estimasi ' + this.formatRupiah(dcA7BelumPo.curr.boqFinal || 0) + '. Tanpa PO, invoice tidak dapat diterbitkan ke klien.',
                    solutions: [
                        'Minta PM & Admin segera mengurus penerbitan No PO dari Klien untuk site tersebut.',
                        'Batasi pembayaran penuh ke subcont sebelum PO resmi terbit.'
                    ],
                    actionLabel: 'Lihat Site Belum PO →',
                    actionType: 'DRILLDOWN_DC',
                    drillTitle: 'Daftar Project Status Belum PO (A.7)',
                    dcBucket: dcA7BelumPo.curr
                });
            }

            const weakRegions = (finRep?.regionRows || []).filter(r =>
                (r.boqFinal > 0 && (r.pctProfit === null || r.pctProfit < 15))
                || (r.boqFinal === 0 && r.totalBiaya > 0 && r.wilayah !== 'PUSAT')
            );
            if (weakRegions.length > 0 || (boqFinal > 0 && pctProfit < 15)) {
                const worstNames = weakRegions.slice(0, 4).map(r => r.wilayah + ' (' + (r.pctProfit !== null ? (r.pctProfit.toFixed(1) + '%') : 'Tanpa BOQ') + ')').join(', ');
                const costNote = [];
                if (pctSubcont > 65) costNote.push('Subcont ' + pctSubcont + '% (>65%)');
                if (pctKantor > 12) costNote.push('Kantor ' + pctKantor + '% (>12%)');
                if (pctGaji > 15) costNote.push('Gaji ' + pctGaji + '% (>15%)');

                recommendations.push({
                    id: 'rec-margin-region',
                    priority: pctProfit < 10 ? 1 : 3,
                    severity: pctProfit < 10 ? 'KRITIS' : 'PERINGATAN',
                    badgeCls: pctProfit < 10 ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
                    cardCls: pctProfit < 10 ? 'border-rose-500/30 bg-rose-500/10' : 'border-amber-500/30 bg-amber-500/10',
                    source: 'Tabel 1 (Rekap Wilayah) & B.1–B.3',
                    title: 'Margin Tipis / Overcost pada Wilayah Tertentu',
                    impactAmount: profit,
                    impactLabel: 'Margin Total: ' + pctProfit.toFixed(1).replace('.', ',') + '%',
                    finding: (worstNames ? ('Wilayah dengan margin rendah/defisit: ' + worstNames + '. ') : '')
                        + (costNote.length ? ('Beban tinggi terdeteksi pada: ' + costNote.join(', ') + '.') : ('Rasio total biaya terhadap BOQ mencapai ' + pctBiaya + '%.')),
                    solutions: [
                        'Audit kembali item Kerja Tambah pada Rekon Klien untuk wilayah bermargin rendah agar seluruh volume lapangan tertagih.',
                        'Evaluasi kesesuaian rate SPK Subcont terhadap KHS Klien serta tekan biaya operasional kantor & lembur di area terkait.'
                    ],
                    actionLabel: 'Buka Keuangan Project →',
                    actionType: 'GOTO_KEUANGAN',
                    drillTitle: 'Rincian Total Biaya',
                    drillItems: finRep?.allBiayaItems || []
                });
            }

            const rmbSisa = Number(finRep?.reimburseTotals?.sisa) || 0;
            const rmbPotongan = Number(finRep?.reimburseTotals?.potongan) || 0;
            if (rmbSisa > 0 || rmbPotongan > 0) {
                recommendations.push({
                    id: 'rec-reimburse',
                    priority: 4,
                    severity: rmbPotongan > 0 ? 'PERINGATAN' : 'PELUANG',
                    badgeCls: 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30',
                    cardCls: 'border-indigo-500/30 bg-indigo-500/10',
                    source: 'Tabel III (Reimbursement)',
                    title: 'Piutang Talangan & Dampak Potongan Negosiasi',
                    impactAmount: rmbSisa,
                    impactLabel: 'Sisa Tagih: ' + this.formatRupiah(rmbSisa),
                    finding: 'Masih ada sisa piutang talangan sebesar ' + this.formatRupiah(rmbSisa)
                        + (rmbPotongan > 0 ? (' serta potongan negosiasi ' + this.formatRupiah(rmbPotongan) + ' yang mengurangi profit bersih menjadi ' + this.formatRupiah(finRep.profitSetelahPotongan) + '.') : '.'),
                    solutions: [
                        'Lengkapi nota & berita acara talangan (Donasi/Comcase/Transport) untuk segera diklaim ke klien.',
                        'Pastikan persetujuan nominal kompensasi dilakukan sebelum eksekusi lapangan agar tidak menjadi beban kantor.'
                    ],
                    actionLabel: 'Lihat Klaim Reimburse →',
                    actionType: 'DRILLDOWN_REIMBURSE',
                    drillTitle: 'Rincian Talangan & Reimbursement Klien',
                    drillItems: finRep?.allReimburseItems || []
                });
            }

            const cairPrevVal = Number(dcA1Cair.prev?.boqFinal) || 0;
            const cairCurrVal = Number(dcA1Cair.curr?.boqFinal) || 0;
            const cairDeltaWeek = cairCurrVal - cairPrevVal;
            const piutangPrevVal = Number(dcRep?.piutangPrev?.boqFinal) || 0;
            const piutangCurrVal = Number(dcRep?.piutangCurr?.boqFinal) || 0;
            const piutangDeltaWeek = piutangCurrVal - piutangPrevVal;

            if (dcRep && (cairCurrVal > 0 || piutangCurrVal > 0)) {
                const isGrowingCash = cairDeltaWeek > 0;
                recommendations.push({
                    id: 'rec-weekly-trend',
                    priority: isGrowingCash ? 6 : 3,
                    severity: isGrowingCash ? 'SEHAT' : 'PERINGATAN',
                    badgeCls: isGrowingCash ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
                    cardCls: isGrowingCash ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10',
                    source: 'Tabel DC (Minggu Lalu vs Ini)',
                    title: isGrowingCash ? 'Tren Pencairan Mingguan Positif' : 'Pencairan Cash & Bank Stagnan Minggu Ini',
                    impactAmount: cairDeltaWeek,
                    impactLabel: 'Cair Minggu Ini: ' + (cairDeltaWeek >= 0 ? '+' : '') + this.formatRupiah(cairDeltaWeek),
                    finding: 'Dibanding cutoff Sabtu (' + (dcRep.lastFridayLabel || '-') + '), Cash & Bank '
                        + (cairDeltaWeek > 0 ? ('naik ' + this.formatRupiah(cairDeltaWeek)) : 'belum bertambah')
                        + ', sedangkan total piutang ' + (piutangDeltaWeek > 0 ? ('naik +' + this.formatRupiah(piutangDeltaWeek)) : (piutangDeltaWeek < 0 ? ('turun ' + this.formatRupiah(Math.abs(piutangDeltaWeek))) : 'tetap')) + '.',
                    solutions: [
                        isGrowingCash
                            ? 'Pertahankan ritme penagihan dan segera alokasikan dana masuk untuk kewajiban subcont prioritas.'
                            : 'Dorong penagihan invoice OUTSTANDING & penyelesaian BAST agar grafik pencairan minggu depan bergerak naik.'
                    ],
                    actionLabel: 'Buka Doc Control →',
                    actionType: 'GOTO_DOC',
                    drillTitle: 'Total Piutang Minggu Ini',
                    dcBucket: dcRep.piutangCurr
                });
            }

            if (recommendations.length === 0) {
                recommendations.push({
                    id: 'rec-healthy',
                    priority: 9,
                    severity: 'SEHAT',
                    badgeCls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
                    cardCls: 'border-emerald-500/30 bg-emerald-500/10',
                    source: 'Tabel 1 & 2',
                    title: 'Kondisi Keuangan & Penagihan Stabil',
                    impactAmount: profit,
                    impactLabel: 'Profit: ' + this.formatRupiah(profit),
                    finding: 'Struktur biaya, rasio profit, dan arus kas berada dalam batas sehat.',
                    solutions: ['Lanjutkan monitoring progres fisik dan penagihan termin secara berkala.'],
                    actionLabel: 'Buka Keuangan Project →',
                    actionType: 'GOTO_KEUANGAN',
                    drillTitle: 'Daftar Site',
                    drillItems: finRep?.allSiteItems || []
                });
            }

            recommendations.sort((a, b) => a.priority - b.priority);

            const regionInsights = (finRep?.regionRows || [])
                .filter(r => r.totalSite > 0 || r.totalBiaya > 0)
                .map(r => {
                    let status = 'Sehat';
                    let badgeCls = 'bg-emerald-500/15 text-emerald-300';
                    let advice = 'Margin & kas wilayah terjaga.';
                    if (r.profit < 0) {
                        status = 'Defisit';
                        badgeCls = 'bg-rose-500/15 text-rose-300';
                        advice = r.boqFinal === 0
                            ? 'Ada beban biaya tanpa BOQ Final (pastikan alokasi project/kode benar).'
                            : 'Total biaya melebihi BOQ Final. Audit biaya kantor/gaji & kerja tambah.';
                    } else if (r.pctProfit !== null && r.pctProfit < 15) {
                        status = 'Margin Tipis';
                        badgeCls = 'bg-amber-500/15 text-amber-300';
                        advice = 'Margin < 15%. Periksa efisiensi SPK subcont & klaim rekon klien.';
                    } else if (r.boqFinal > 0 && r.sisaPiutang > r.boqFinal * 0.6) {
                        status = 'Piutang Tinggi';
                        badgeCls = 'bg-sky-500/15 text-sky-300';
                        advice = 'Lebih dari 60% BOQ masih piutang. Kejar BAST & fakturasi.';
                    }
                    return {
                        wilayah: r.wilayah,
                        boqFinal: r.boqFinal,
                        sudahCair: r.sudahCair,
                        sisaPiutang: r.sisaPiutang,
                        totalBiaya: r.totalBiaya,
                        profit: r.profit,
                        pctProfit: r.pctProfit,
                        status,
                        badgeCls,
                        advice
                    };
                });

            return {
                score,
                healthBadge,
                metrics: {
                    boqFinal,
                    sudahCair,
                    sisaPiutang,
                    totalBiaya,
                    profit,
                    pctProfit,
                    cashMargin,
                    pctCair,
                    pctSubcont,
                    pctKantor,
                    pctGaji,
                    pctBiaya,
                    quickCashPotential: sudahFakturVal + nfDocVal,
                    cairDeltaWeek,
                    piutangDeltaWeek
                },
                recommendations,
                regionInsights
            };
        });
    },

    runFinanceAdvisorAction(rec) {
        if (!rec) return;
        const t = rec.actionType;
        if (t === 'DRILLDOWN_SITES' || t === 'DRILLDOWN_INVOICES' || t === 'DRILLDOWN_EXPENSES' || t === 'DRILLDOWN_REIMBURSE') {
            const kind = t.replace('DRILLDOWN_', '');
            this.openFinReportDrilldown(rec.drillTitle || rec.title, kind, rec.drillItems || []);
        } else if (t === 'DRILLDOWN_DC') {
            this.openDcReportDrilldown(rec.drillTitle || rec.title, rec.dcBucket || { projects: [] });
        } else if (t === 'GOTO_CLIENT_INV') {
            if (typeof this.canAccessTab === 'function' && this.canAccessTab('acc-client-inv')) {
                this.switchTab('acc-client-inv');
            } else {
                this.openFinReportDrilldown(rec.drillTitle || rec.title, 'INVOICES', rec.drillItems || []);
            }
        } else if (t === 'GOTO_DOC') {
            if (typeof this.canAccessTab === 'function' && this.canAccessTab('doccontrol')) {
                this.switchTab('doccontrol');
            } else {
                this.openDcReportDrilldown(rec.drillTitle || rec.title, rec.dcBucket || { projects: [] });
            }
        } else if (t === 'GOTO_KEUANGAN') {
            if (typeof this.canAccessTab === 'function' && this.canAccessTab('prj-keuangan')) {
                this.keuanganViewMode = 'summary';
                this.switchTab('prj-keuangan');
            } else {
                this.openFinReportDrilldown(rec.drillTitle || rec.title, 'SITES', rec.drillItems || []);
            }
        }
    },

    copyRealtimeFinanceAnalysisText() {
        const rep = this.getRealtimeFinanceAnalysis();
        if (!rep) return;
        const m = rep.metrics;
        const lines = [
            '*ANALISA KEUANGAN & SOLUSI REALTIME ACM-ERP*',
            'Skor Kesehatan: *' + rep.score + '/100 (' + rep.healthBadge.label + ')*',
            '',
            '*Ringkasan Angka (Tabel 1 & 2):*',
            '• BOQ Final: ' + this.formatRupiah(m.boqFinal),
            '• Sudah Cair: ' + this.formatRupiah(m.sudahCair) + ' (' + m.pctCair + '%)',
            '• Sisa Piutang: ' + this.formatRupiah(m.sisaPiutang),
            '• Total Biaya: ' + this.formatRupiah(m.totalBiaya) + ' (Sub ' + m.pctSubcont + '% | Knt ' + m.pctKantor + '% | Gaji ' + m.pctGaji + '%)',
            '• Profit Kontrak: ' + this.formatRupiah(m.profit) + ' (' + m.pctProfit.toFixed(1) + '%)',
            '• Cash Margin Riil: ' + this.formatRupiah(m.cashMargin),
            '• Potensi Cash-In Terdekat: ' + this.formatRupiah(m.quickCashPotential),
            '',
            '*Temuan & Solusi Prioritas:*',
            ...rep.recommendations.map((r, i) =>
                (i + 1) + '. [' + r.severity + '] ' + r.title + ' (' + r.impactLabel + ')\n'
                + '   Temuan: ' + r.finding + '\n'
                + '   Solusi: ' + (r.solutions || []).join(' / ')
            )
        ];

        navigator.clipboard.writeText(lines.join('\n'))
            .then(() => this.showToast('Ringkasan Analisa & Solusi disalin ke clipboard!'))
            .catch(() => this.showToast('Gagal menyalin otomatis.'));
    },

    // --- AUTO-SYNC MASTER PROJECT & TABEL DASHBOARD KE GOOGLE SPREADSHEET ---
    buildAllSheetsSyncPayload() {
        if (
            typeof this.getDashboardKpiStats !== 'function' ||
            typeof this.getDashboardDcReport !== 'function' ||
            typeof this.getProjectFinanceSummaryReport !== 'function'
        ) {
            return null;
        }

        const prevKpi = this.dashKpiFilter;
        const prevDc = this.dcReportFilter;
        const prevFin = this.finSummaryFilter;

        let kpi, dcRep, finRep;
        try {
            // Selalu ambil snapshot keseluruhan (ALL) agar filter user lokal tidak menimpa rekap utama
            this.dashKpiFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
            this.dcReportFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };
            this.finSummaryFilter = { region: 'ALL', month: 'ALL', year: 'ALL' };

            kpi = this.getDashboardKpiStats();
            dcRep = this.getDashboardDcReport();
            finRep = this.getProjectFinanceSummaryReport();
        } finally {
            this.dashKpiFilter = prevKpi;
            this.dcReportFilter = prevDc;
            this.finSummaryFilter = prevFin;
        }

        const nowLabel = new Date().toLocaleString('id-ID', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit'
        }) + ' WIB';

        // 1. TAB: Master_Project
        const projectList = typeof this.sortProjectsNewestFirst === 'function'
            ? this.sortProjectsNewestFirst(this.masterProject || [])
            : (this.masterProject || []);

        const masterProjectRows = projectList.map((p, idx) => [
            idx + 1,
            this.getProjectEffectiveMasa(p) || '-',
            p.masa || '-',
            p.startDate || '-',
            p.finishDate || '-',
            p.tipe || '-',
            p.kodeProject || '-',
            p.noPO || '-',
            this.getClientName(p.clientId),
            typeof this.getKhsVersionNameById === 'function' ? this.getKhsVersionNameById(p.khsVersionId) : '-',
            p.region || '-',
            p.projectName || '-',
            (p.subcontIds || []).map(id => this.getSubcontName(id)).join(', ') || '-',
            this.getProjectStatusPermit(p),
            this.getProjectStatusSnd(p),
            this.getProjectStatusDoc(p.kodeProject),
            this.getProjectStatusPo(p.kodeProject) || '-',
            this.getProjectStatusInv(p),
            this.getProjectPhysicalProgress(p.kodeProject),
            Math.round(this.getProjectBoqTotal(p.kodeProject, 'awal')),
            Math.round(this.getProjectPoAkhir(p.kodeProject)),
            Math.round(this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'awal')),
            Math.round(this.getProjectClientPaid(p.noPO)),
            Math.round(this.getProjectSubcontPaid(p.kodeProject))
        ]);

        // 2. TAB: Dashboard_KPI
        const kpiRows = [
            [1, 'Total Site', kpi.totalSite, kpi.sudahPoCount + ' Sudah PO'],
            [2, 'Total PO Awal', Math.round(kpi.totalPoAwal), 'Nilai Kontrak Awal'],
            [3, 'Total PO Akhir', Math.round(kpi.totalPoAkhir), kpi.rekonDoneCount + ' Site Sudah Rekon'],
            [4, 'Sudah Cair (DPP)', Math.round(kpi.sudahCairDpp), 'Net CB: ' + this.formatRupiah(kpi.sudahCair)],
            [5, 'Sudah Cair (Net CB)', Math.round(kpi.sudahCair), 'Realisasi Cash & Bank Masuk'],
            [6, 'Sudah Faktur', Math.round(kpi.sudahFaktur), kpi.sudahFakturCount + ' Invoice Outstanding'],
            [7, 'Belum Faktur', Math.round(kpi.belumFaktur), kpi.belumFakturCount + ' Data Non Faktur'],
            [8, 'Persiapan Inv', Math.round(kpi.persiapanInv), kpi.persiapanInvCount + ' Data Doc Inv'],
            [9, 'Sisa Piutang', Math.round(kpi.sisaPiutang), 'Outst Nett: ' + this.formatRupiah(kpi.outstandingNett)],
            [10, '% Cair', (Number(kpi.persenCair) || 0) + '%', 'Sudah Cair DPP / Total PO Akhir']
        ];

        // 3. TAB: Dashboard_Status_DC
        const dcRows = [];
        const pushDcRow = (no, label, prevObj, currObj, piutang = '', pct = '') => {
            dcRows.push([
                no,
                label,
                Number(prevObj?.count) || 0,
                Math.round(Number(prevObj?.boqFinal) || 0),
                Number(currObj?.count) || 0,
                Math.round(Number(currObj?.boqFinal) || 0),
                piutang === '' ? '' : Math.round(Number(piutang) || 0),
                pct === '' ? '' : (Number(pct) || 0).toFixed(1).replace('.', ',') + '%'
            ]);
        };

        dcRows.push(['A.', 'STATUS ADMINISTRASI', '', '', '', '', '', '']);
        (dcRep.adminRows || []).forEach(r => pushDcRow(r.no, r.label, r.prev, r.curr));
        pushDcRow('', 'TOTAL ORDER / PO (A.5 + A.6 + A.7)', dcRep.totalOrderPrev, dcRep.totalOrderCurr);
        pushDcRow('', 'PIUTANG (TOTAL ORDER - CASH & BANK)', dcRep.piutangPrev, dcRep.piutangCurr);

        pushDcRow('B.', 'CIVIL WORK & DOCUMENT CONTROL (SISA PIUTANG)', dcRep.cwTotalPrev, dcRep.cwTotalCurr, dcRep.cwTotalPiutang, dcRep.cwTotalPctPiutang);
        (dcRep.cwRows || []).forEach(r => pushDcRow('', r.label, r.prev, r.curr, r.piutang, r.pctPiutang));

        pushDcRow('C.', 'PERMIT / SND ORDER (SISA PIUTANG)', dcRep.permitSndTotalPrev, dcRep.permitSndTotalCurr, dcRep.permitSndTotalPiutang, dcRep.permitSndTotalPctPiutang);
        (dcRep.permitSndRows || []).forEach(r => pushDcRow('', r.label, r.prev, r.curr, r.piutang, r.pctPiutang));

        pushDcRow('D.', 'PLAN PROJECT', dcRep.planTotalPrev, dcRep.planTotalCurr);
        (dcRep.planRows || []).forEach(r => pushDcRow('', r.label, r.prev, r.curr));

        // 4. TAB: Dashboard_Reimbursement
        const rmbRows = [];
        (finRep.reimburseRows || []).forEach(rm => {
            if (rm.type === 'section') {
                rmbRows.push([rm.no, rm.label, '', '', '', '', '']);
            } else {
                rmbRows.push([
                    rm.no || '',
                    rm.kategori + ' (' + rm.scopeLabel + ')',
                    Number(rm.count) || 0,
                    Math.round(Number(rm.pengajuan) || 0),
                    Math.round(Number(rm.cair) || 0),
                    Math.round(Number(rm.potongan) || 0),
                    Math.round(Number(rm.sisa) || 0)
                ]);
            }
        });
        rmbRows.push(['B.1', 'PROFIT BERSIH SETELAH POTONGAN / NEGOSIASI REIMBURSE', '', '', '', '', Math.round(finRep.profitSetelahPotongan || 0)]);
        rmbRows.push(['B.2', 'POSISI KAS RIIL (CAIR BOQ + CAIR REIMBURSE - TOTAL BIAYA - REIMBURSE KELUAR)', '', '', '', '', Math.round(finRep.posisiKasRiil || 0)]);

        const hash = JSON.stringify({ masterProjectRows, kpiRows, dcRows, rmbRows });

        return {
            hash,
            sheets: [
                {
                    title: 'Master_Project',
                    rows: [
                        ['MASTER PROJECT — PT ACERO CETHA METALINDO'],
                        ['Update Otomatis:', nowLabel, 'Total Project:', projectList.length],
                        [],
                        [
                            'No', 'Masa Efektif', 'Masa Input', 'Start', 'Finish', 'Tipe',
                            'Kode Project', 'No PO', 'Klien', 'Versi KHS', 'Region / Area',
                            'Nama Project', 'Tim Subcont', 'Status Permit', 'Status SND',
                            'Status Doc', 'Status PO', 'Status Inv', 'Progress Fisik (%)',
                            'BoQ Klien Awal', 'PO Akhir (BoQ Final)', 'SPK Subcont Awal',
                            'Cair Klien (Net CB)', 'Bayar Subcont Cair'
                        ],
                        ...masterProjectRows
                    ]
                },
                {
                    title: 'Dashboard_KPI',
                    rows: [
                        ['I. RINGKASAN KPI PROJECT & PENAGIHAN'],
                        ['Update Otomatis:', nowLabel, 'Cakupan:', 'Semua Wilayah & Periode'],
                        [],
                        ['No', 'Indikator KPI', 'Nilai', 'Keterangan'],
                        ...kpiRows
                    ]
                },
                {
                    title: 'Dashboard_Status_DC',
                    rows: [
                        ['II. STATUS DOCUMENT CONTROL (DC)'],
                        ['Update Otomatis:', nowLabel, 'Cutoff Minggu Lalu:', 's.d. Sabtu ' + (dcRep.lastFridayLabel || '-')],
                        [],
                        ['NO', 'URAIAN', 'MINGGU LALU (JML PO)', 'MINGGU LALU (BOQ FINAL)', 'MINGGU INI (JML PO)', 'MINGGU INI (BOQ FINAL)', 'PIUTANG', '% PIUTANG'],
                        ...dcRows
                    ]
                },
                {
                    title: 'Dashboard_Reimbursement',
                    rows: [
                        ['III. RINGKASAN REIMBURSEMENT (NON-PENDAPATAN)'],
                        ['Update Otomatis:', nowLabel],
                        [],
                        ['NO', 'KATEGORI & LINGKUP', 'ITEM', 'TALANGAN (RP)', 'CAIR KLIEN (RP)', 'POTONGAN / NEGO', 'SISA PIUTANG'],
                        ...rmbRows
                    ]
                }
            ]
        };
    },

    scheduleSheetsAutoSync(delayMs = 4500) {
        if (!this.isLoggedIn || !this.supabaseReady || this._isLoggingOut || this._isHydratingAuth) return;
        if (!this.gsheetAutoSyncEnabled || !navigator.onLine) return;
        if (typeof this.getNormalizedRoleKey === 'function' && this.getNormalizedRoleKey() === 'MITRA') return;
        if (typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) return;
        if (!Array.isArray(this.masterProject) || this.masterProject.length === 0) return;

        if (this._gsheetSyncTimer) clearTimeout(this._gsheetSyncTimer);
        this._gsheetSyncTimer = setTimeout(() => {
            this.syncAllToGoogleSheets(false);
        }, delayMs);
    },

    async syncAllToGoogleSheets(manual = false) {
        if (!supabaseClient || !this.isLoggedIn || this.gsheetSyncing) return false;
        if (!manual && typeof this.isRegionRestricted === 'function' && this.isRegionRestricted()) return false;

        const payload = this.buildAllSheetsSyncPayload();
        if (!payload) return false;

        const wsKey = 'acm_gsheet_hash_' + (typeof this.getActiveWorkspaceId === 'function' ? this.getActiveWorkspaceId() : 'MAIN');
        const cachedHash = this._gsheetLastHash || (window.sessionStorage?.getItem(wsKey) || '');
        if (!manual && cachedHash === payload.hash) {
            return true;
        }

        this.gsheetSyncing = true;
        try {
            const fnName = typeof GSHEET_SYNC_FUNCTION !== 'undefined' ? GSHEET_SYNC_FUNCTION : 'sync-projects-sheet';
            const { data, error } = await supabaseClient.functions.invoke(fnName, {
                body: {
                    hash: payload.hash,
                    force: Boolean(manual),
                    sheets: payload.sheets
                }
            });
            if (error) {
                let detailMsg = error.message || 'Gagal memanggil Edge Function.';
                try {
                    if (error.context && typeof error.context.text === 'function') {
                        const rawErr = await error.context.text();
                        try {
                            const parsed = JSON.parse(rawErr);
                            detailMsg = parsed?.error || parsed?.message || rawErr;
                        } catch {
                            if (rawErr) detailMsg = rawErr.slice(0, 250);
                        }
                    }
                } catch (_) {}
                throw new Error(detailMsg);
            }
            if (data && data.ok === false) {
                throw new Error(data.error || 'Gagal sync ke Google Spreadsheet.');
            }

            this._gsheetLastHash = payload.hash;
            try { window.sessionStorage?.setItem(wsKey, payload.hash); } catch (_) {}
            this.gsheetLastSync = new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit', minute: '2-digit', second: '2-digit'
            }) + ' WIB';
            if (data?.spreadsheetUrl) {
                this.gsheetSpreadsheetUrl = data.spreadsheetUrl;
            }
            if (manual) {
                this.showToast('Master Project & Tabel Dashboard berhasil disimpan ke Google Spreadsheet!');
            }
            return true;
        } catch (err) {
            console.warn('syncAllToGoogleSheets error:', err);
            if (manual) {
                this.showToast('Gagal sync Google Spreadsheet: ' + (err.message || err));
            }
            return false;
        } finally {
            this.gsheetSyncing = false;
        }
    }
};
