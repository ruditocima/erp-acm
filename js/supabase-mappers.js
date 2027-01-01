window.ACM_SupabaseMappers = {
    mapClientToDb(c) {
        return { id: c.id, name: c.name, code: c.code };
    },
    mapClientFromDb(r) {
        return { id: r.id, name: r.name, code: r.code };
    },

    mapKhsVersionToDb(v) {
        return {
            id: v.id,
            client_id: v.clientId || null,
            version_name: v.versionName,
            is_default: Boolean(v.isDefault)
        };
    },
    mapKhsVersionFromDb(r) {
        return {
            id: r.id,
            clientId: r.client_id || '',
            versionName: r.version_name,
            isDefault: Boolean(r.is_default)
        };
    },

    mapKhsItemToDb(i) {
        return {
            id: i.id,
            client_id: i.clientId || null,
            khs_version_id: i.khsVersionId || null,
            designator: i.designator,
            nama_pekerjaan: i.namaPekerjaan,
            satuan: i.satuan,
            is_client_material: Boolean(i.isClientMaterial),
            harga_material: Number(i.hargaMaterial) || 0,
            harga_jasa: Number(i.hargaJasa) || 0
        };
    },
    mapKhsItemFromDb(r) {
        return {
            id: r.id,
            clientId: r.client_id || '',
            khsVersionId: r.khs_version_id || '',
            designator: r.designator,
            namaPekerjaan: r.nama_pekerjaan,
            satuan: r.satuan,
            isClientMaterial: Boolean(r.is_client_material),
            hargaMaterial: Number(r.harga_material) || 0,
            hargaJasa: Number(r.harga_jasa) || 0
        };
    },

    mapSubcontToDb(s) {
        return { id: s.id, name: s.name, area: s.area || '' };
    },
    mapSubcontFromDb(r) {
        return { id: r.id, name: r.name, area: r.area || '' };
    },

    mapSubcontRateToDb(sr) {
        return {
            id: sr.id,
            subcont_id: sr.subcontId,
            khs_item_id: sr.khsItemId || null,
            designator: sr.designator,
            nama_pekerjaan: sr.namaPekerjaan,
            satuan: sr.satuan,
            harga_subcont: Number(sr.hargaSubcont) || 0
        };
    },
    mapSubcontRateFromDb(r) {
        return {
            id: r.id,
            subcontId: r.subcont_id,
            khsItemId: r.khs_item_id || '',
            designator: r.designator,
            namaPekerjaan: r.nama_pekerjaan,
            satuan: r.satuan,
            hargaSubcont: Number(r.harga_subcont) || 0
        };
    },

    mapProjectToDb(p, includeId = true) {
        const row = {
            masa: p.masa || null,
            start_date: p.startDate || null,
            finish_date: p.finishDate || null,
            tipe: (p.tipe || '').trim(),
            kode_project: p.kodeProject,
            no_po: p.noPO || null,
            client_id: p.clientId || null,
            khs_version_id: p.khsVersionId || null,
            region: p.region || null,
            project_name: p.projectName,
            subcont_ids: Array.isArray(p.subcontIds) ? p.subcontIds : [],
            segments: Array.isArray(p.segments) ? p.segments : [],
            status_permit: (p.statusPermit || '').trim() || '01. TIDAK PERLU PERMIT',
            status_snd: (p.statusSnd || '').trim() || '01. BELUM MULAI'
        };
        if (includeId && p.id) row.id = p.id;
        return row;
    },
    mapProjectFromDb(r) {
        const parseArr = (val) => {
            if (Array.isArray(val)) return val;
            if (typeof val === 'string' && val.trim()) {
                try {
                    const tmp = JSON.parse(val);
                    if (Array.isArray(tmp)) return tmp;
                } catch {
                    return val.split(',').map(x => x.trim()).filter(Boolean);
                }
            }
            return [];
        };
        const rawMasa = r.masa ? String(r.masa).slice(0, 10) : '';
        const rawStart = r.start_date ? String(r.start_date).slice(0, 10) : '';
        const rawFinish = r.finish_date ? String(r.finish_date).slice(0, 10) : '';
        return {
            id: r.id || '',
            masa: rawMasa,
            startDate: rawStart,
            finishDate: rawFinish,
            tipe: (r.tipe || '').trim(),
            kodeProject: r.kode_project || '',
            noPO: r.no_po || '',
            clientId: r.client_id || '',
            khsVersionId: r.khs_version_id || '',
            region: r.region || '',
            projectName: r.project_name || '',
            subcontIds: parseArr(r.subcont_ids),
            segments: parseArr(r.segments),
            statusPermit: (r.status_permit || '').trim(),
            statusSnd: (r.status_snd || '').trim(),
            createdAt: r.created_at ? String(r.created_at) : ''
        };
    },

    mapPermitLogToDb(p) {
        return {
            id: p.id,
            tanggal: p.tanggal || null,
            kode_project: p.kodeProject,
            project_name: p.projectName || '',
            status: p.status || 'BELUM MULAI',
            keterangan: p.keterangan || '',
            attachment_url: p.attachmentUrl || '',
            attachment_name: p.attachmentName || '',
            updated_by: p.updatedBy || '',
            updated_at: p.updatedAt || ''
        };
    },
    mapPermitLogFromDb(r) {
        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            status: r.status || 'BELUM MULAI',
            keterangan: r.keterangan || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || '',
            updatedBy: r.updated_by || '',
            updatedAt: r.updated_at || ''
        };
    },

    mapSndLogToDb(s) {
        return {
            id: s.id,
            tanggal: s.tanggal || null,
            kode_project: s.kodeProject,
            project_name: s.projectName || '',
            status: s.status || '01.BELUM MULAI',
            keterangan: s.keterangan || '',
            attachment_url: s.attachmentUrl || '',
            attachment_name: s.attachmentName || '',
            updated_by: s.updatedBy || '',
            updated_at: s.updatedAt || ''
        };
    },
    mapSndLogFromDb(r) {
        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            status: r.status || '01.BELUM MULAI',
            keterangan: r.keterangan || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || '',
            updatedBy: r.updated_by || '',
            updatedAt: r.updated_at || ''
        };
    },

    mapDocStatusToDb(d) {
        return {
            kode_project: d.kodeProject,
            status: d.status || 'BELUM MULAI',
            status_po: d.statusPo || 'Belum PO',
            updated_by: d.updatedBy || '',
            updated_at: d.updatedAt || ''
        };
    },
    mapDocStatusFromDb(r) {
        return {
            kodeProject: r.kode_project,
            status: r.status || 'BELUM MULAI',
            statusPo: (r.status_po || '').trim(),
            updatedBy: r.updated_by || '',
            updatedAt: r.updated_at || ''
        };
    },

    mapDocLogToDb(d) {
        return {
            id: d.id,
            tanggal: d.tanggal || null,
            kode_project: d.kodeProject,
            project_name: d.projectName || '',
            status: d.status || 'BELUM MULAI',
            status_po: d.statusPo || '',
            keterangan: d.keterangan || '',
            attachment_url: d.attachmentUrl || '',
            attachment_name: d.attachmentName || '',
            updated_by: d.updatedBy || '',
            updated_at: d.updatedAt || ''
        };
    },
    mapDocLogFromDb(r) {
        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            status: r.status || 'BELUM MULAI',
            statusPo: (r.status_po || '').trim(),
            keterangan: r.keterangan || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || '',
            updatedBy: r.updated_by || '',
            updatedAt: r.updated_at || ''
        };
    },
    mapProjectBoqToDb(l) {
        return {
            id: l.id,
            kode_project: l.kodeProject,
            designator: l.designator,
            nama_pekerjaan: l.namaPekerjaan,
            satuan: l.satuan || '',
            is_client_material: Boolean(l.isClientMaterial),
            harga_material: Number(l.hargaMaterial) || 0,
            harga_jasa: Number(l.hargaJasa) || 0,
            vol_awal: Number(l.volAwal) || 0,
            vol_akhir: Number(l.volAkhir) || 0
        };
    },
    mapProjectBoqFromDb(r) {
        return {
            id: r.id,
            kodeProject: r.kode_project,
            designator: r.designator,
            namaPekerjaan: r.nama_pekerjaan,
            satuan: r.satuan || '',
            isClientMaterial: Boolean(r.is_client_material),
            hargaMaterial: Number(r.harga_material) || 0,
            hargaJasa: Number(r.harga_jasa) || 0,
            volAwal: Number(r.vol_awal) || 0,
            volAkhir: Number(r.vol_akhir) || 0
        };
    },

    mapSubcontBoqToDb(s) {
        return {
            id: s.id,
            kode_project: s.kodeProject,
            subcont_id: s.subcontId,
            segmen: (s.segmen || '').trim(),
            designator: s.designator,
            nama_pekerjaan: s.namaPekerjaan,
            satuan: s.satuan || '',
            harga_subcont: Number(s.hargaSubcont) || 0,
            vol_awal: Number(s.volAwal) || 0,
            vol_akhir: Number(s.volAkhir) || 0,
            is_extra_work: Boolean(s.isExtraWork)
        };
    },
    mapSubcontBoqFromDb(r) {
        return {
            id: r.id,
            kodeProject: r.kode_project,
            subcontId: r.subcont_id,
            segmen: (r.segmen || '').trim(),
            designator: r.designator,
            namaPekerjaan: r.nama_pekerjaan,
            satuan: r.satuan || '',
            hargaSubcont: Number(r.harga_subcont) || 0,
            volAwal: Number(r.vol_awal) || 0,
            volAkhir: Number(r.vol_akhir) || 0,
            isExtraWork: Boolean(r.is_extra_work)
        };
    },

    mapAdendumToDb(a) {
        return {
            id: a.id,
            kode_project: a.kodeProject,
            designator: a.designator,
            old_vol_awal: Number(a.oldVolAwal) || 0,
            new_vol_awal: Number(a.newVolAwal) || 0,
            old_harga_material: Number(a.oldHargaMaterial) || 0,
            new_harga_material: Number(a.newHargaMaterial) || 0,
            old_harga_jasa: Number(a.oldHargaJasa) || 0,
            new_harga_jasa: Number(a.newHargaJasa) || 0,
            alasan: a.alasan || '',
            timestamp: a.timestamp || '',
            user_name: a.user || ''
        };
    },
    mapAdendumFromDb(r) {
        return {
            id: r.id,
            kodeProject: r.kode_project,
            designator: r.designator,
            oldVolAwal: Number(r.old_vol_awal) || 0,
            newVolAwal: Number(r.new_vol_awal) || 0,
            oldHargaMaterial: Number(r.old_harga_material) || 0,
            newHargaMaterial: Number(r.new_harga_material) || 0,
            oldHargaJasa: Number(r.old_harga_jasa) || 0,
            newHargaJasa: Number(r.new_harga_jasa) || 0,
            alasan: r.alasan || '',
            timestamp: r.timestamp || '',
            user: r.user_name || ''
        };
    },

    mapWaspangToDb(w) {
        const keg = (w.kegiatan || '').trim().toUpperCase();
        const bobot = Number(w.kegiatanBobot) || 0;
        const cleanKet = (w.keterangan || '').replace(/^\[KEG:[^\]]+\]\s*/i, '').trim();
        const finalKet = keg ? (`[KEG:${keg}|${bobot}]` + (cleanKet ? ` ${cleanKet}` : '')) : cleanKet;
        return {
            id: w.id,
            tanggal: w.tanggal || null,
            kode_project: w.kodeProject,
            project_name: w.projectName || '',
            subcont_id: w.subcontId || null,
            subcont_name: w.subcontName || '',
            segmen: (w.segmen || '').trim(),
            designator: w.designator || '',
            nama_pekerjaan: w.namaPekerjaan || '',
            volume: Number(w.volume) || 0,
            keterangan: finalKet,
            waspang_name: w.waspangName || '',
            attachment_url: w.attachmentUrl || '',
            attachment_name: w.attachmentName || ''
        };
    },
    mapWaspangFromDb(r) {
        let kegiatan = (r.kegiatan || '').trim().toUpperCase();
        let kegiatanBobot = Number(r.kegiatan_bobot) || 0;
        let keterangan = r.keterangan || '';
        const kegMatch = keterangan.match(/^\[KEG:([A-Z0-9_]+)\|(\d+(?:\.\d+)?)\]\s*/i);
        if (kegMatch) {
            if (!kegiatan) kegiatan = kegMatch[1].toUpperCase();
            if (!kegiatanBobot) kegiatanBobot = Number(kegMatch[2]) || 0;
            keterangan = keterangan.slice(kegMatch[0].length).trim();
        }
        return {
            id: r.id,
            tanggal: r.tanggal || '',
            kodeProject: r.kode_project,
            projectName: r.project_name || '',
            subcontId: r.subcont_id || '',
            subcontName: r.subcont_name || '',
            segmen: (r.segmen || '').trim(),
            designator: r.designator || '',
            namaPekerjaan: r.nama_pekerjaan || '',
            volume: Number(r.volume) || 0,
            kegiatan,
            kegiatanBobot,
            keterangan,
            waspangName: r.waspang_name || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || ''
        };
    },

    mapWarehouseToDb(w) {
        return {
            id: w.id,
            kode_gudang: (w.kodeGudang || '').trim().toUpperCase(),
            nama_gudang: (w.namaGudang || '').trim(),
            region: (w.region || '').trim(),
            alamat: w.alamat || '',
            pic: w.pic || ''
        };
    },
    mapWarehouseFromDb(r) {
        return {
            id: r.id,
            kodeGudang: r.kode_gudang || '',
            namaGudang: r.nama_gudang || '',
            region: r.region || '',
            alamat: r.alamat || '',
            pic: r.pic || ''
        };
    },

    mapBarangToDb(b) {
        return {
            kode_barang: b.kodeBarang,
            kategori: b.kategori || '',
            jenis: b.jenis || '',
            nama_barang: b.namaBarang,
            is_client_supplied: Boolean(b.isClientSupplied),
            sat: b.sat || '',
            harga_satuan: Number(b.hargaSatuan) || 0,
            min_stok: Number(b.minStok) || 0
        };
    },
    mapBarangFromDb(r) {
        return {
            kodeBarang: r.kode_barang,
            kategori: r.kategori || '',
            jenis: r.jenis || '',
            namaBarang: r.nama_barang,
            isClientSupplied: Boolean(r.is_client_supplied),
            sat: r.sat || '',
            hargaSatuan: Number(r.harga_satuan) || 0,
            minStok: Number(r.min_stok) || 0
        };
    },

    mapWarehouseTxToDb(tx) {
        return {
            id: tx.id,
            tanggal: tx.tanggal || null,
            jenis_tx: tx.jenisTx,
            gudang_id: tx.gudangId || '',
            target_gudang_id: tx.targetGudangId || '',
            kode_barang: tx.kodeBarang,
            nama_barang: tx.namaBarang || '',
            satuan: tx.satuan || '',
            drum_id: (tx.drumId || '').trim(),
            qty: Number(tx.qty) || 0,
            kode_project: tx.kodeProject || null,
            subcont_id: tx.subcontId || null,
            segmen: (tx.segmen || '').trim(),
            no_dokumen: tx.noDokumen || '',
            keterangan: tx.keterangan || '',
            created_by: tx.createdBy || '',
            created_at: tx.createdAt || '',
            status: tx.status || 'Approved',
            approved_by: tx.approvedBy || '',
            approved_by_id: tx.approvedById || '',
            approved_by_role: tx.approvedByRole || '',
            approved_by_jabatan: tx.approvedByJabatan || '',
            approved_at: tx.approvedAt || '',
            rejected_by: tx.rejectedBy || '',
            rejected_reason: tx.rejectedReason || '',
            attachment_url: tx.attachmentUrl || '',
            attachment_name: tx.attachmentName || ''
        };
    },
    mapWarehouseTxFromDb(r) {
        let drumId = (r.drum_id || '').trim();
        let subcontId = (r.subcont_id || '').trim();
        let status = (r.status || '').trim();
        let approvedBy = (r.approved_by || '').trim();
        let approvedById = (r.approved_by_id || '').trim();
        let approvedByRole = (r.approved_by_role || '').trim();
        let approvedByJabatan = (r.approved_by_jabatan || '').trim();
        let approvedAt = (r.approved_at || '').trim();
        let rejectedBy = (r.rejected_by || '').trim();
        let rejectedReason = (r.rejected_reason || '').trim();
        let keterangan = r.keterangan || '';

        let parsed = true;
        while (parsed && keterangan) {
            parsed = false;
            const drumMatch = keterangan.match(/^\[DRUM:([^\]]+)\]\s*/i);
            if (drumMatch) {
                if (!drumId) drumId = drumMatch[1].trim();
                keterangan = keterangan.slice(drumMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const subMatch = keterangan.match(/^\[SUBCONT:([^\]]+)\]\s*/i);
            if (subMatch) {
                if (!subcontId) subcontId = subMatch[1].trim();
                keterangan = keterangan.slice(subMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const statusMatch = keterangan.match(/^\[STATUS:([^\]]+)\]\s*/i);
            if (statusMatch) {
                if (!status) status = statusMatch[1].trim();
                keterangan = keterangan.slice(statusMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const appMatch = keterangan.match(/^\[APP:([^|\]]+)\|([^\]]*)\]\s*/i);
            if (appMatch) {
                if (!approvedBy) approvedBy = appMatch[1].trim();
                if (!approvedAt) approvedAt = appMatch[2].trim();
                keterangan = keterangan.slice(appMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const rejMatch = keterangan.match(/^\[REJ:([^|\]]+)\|([^\]]*)\]\s*/i);
            if (rejMatch) {
                if (!rejectedBy) rejectedBy = rejMatch[1].trim();
                if (!rejectedReason) rejectedReason = rejMatch[2].trim();
                keterangan = keterangan.slice(rejMatch[0].length).trim();
                parsed = true;
                continue;
            }
        }
        if (!status) status = 'Approved';
        const jenisTx = r.jenis_tx || 'MASUK';
        if (jenisTx === 'KELUAR_SUBCONT' && !subcontId) {
            subcontId = 'Other Subcont';
        }

        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            jenisTx,
            gudangId: r.gudang_id || '',
            targetGudangId: r.target_gudang_id || '',
            kodeBarang: r.kode_barang || '',
            namaBarang: r.nama_barang || '',
            satuan: r.satuan || '',
            drumId,
            qty: Number(r.qty) || 0,
            kodeProject: r.kode_project || '',
            subcontId,
            segmen: (r.segmen || '').trim(),
            noDokumen: r.no_dokumen || '',
            keterangan,
            createdBy: r.created_by || '',
            createdAt: r.created_at || '',
            status,
            approvedBy,
            approvedById,
            approvedByRole,
            approvedByJabatan,
            approvedAt,
            rejectedBy,
            rejectedReason,
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || ''
        };
    },

    mapSpkDocToDb(doc) {
        return {
            id: doc.id,
            no_spk: doc.noSpk,
            seq_period: doc.seqPeriod || '',
            seq_number: Number(doc.seqNumber) || 1,
            kode_project: doc.kodeProject,
            project_name: doc.projectName || '',
            no_po: doc.noPO || '',
            region: doc.region || '',
            subcont_id: doc.subcontId,
            subcont_name: doc.subcontName || '',
            subcont_area: doc.subcontArea || '',
            segmen: (doc.segmen || '').trim(),
            tanggal: doc.tanggal || '',
            durasi_kerja: doc.durasiKerja || '',
            items_json: Array.isArray(doc.items) ? doc.items : [],
            total_nilai: Number(doc.totalNilai) || 0,
            status: doc.status || 'Draft',
            created_by: doc.createdBy || '',
            created_by_id: doc.createdById || '',
            created_by_role: doc.createdByRole || '',
            created_by_jabatan: doc.createdByJabatan || '',
            created_at: doc.createdAt || '',
            approved_by: doc.approvedBy || '',
            approved_by_id: doc.approvedById || '',
            approved_by_role: doc.approvedByRole || '',
            approved_by_jabatan: doc.approvedByJabatan || '',
            approved_at: doc.approvedAt || '',
            rejected_by: doc.rejectedBy || '',
            rejected_reason: doc.rejectedReason || '',
            notes: doc.notes || ''
        };
    },
    mapSpkDocFromDb(r) {
        let items = [];
        if (Array.isArray(r.items_json)) items = r.items_json;
        else if (typeof r.items_json === 'string' && r.items_json.trim()) {
            try { items = JSON.parse(r.items_json); } catch { items = []; }
        }
        return {
            id: r.id,
            noSpk: r.no_spk || '',
            seqPeriod: r.seq_period || '',
            seqNumber: Number(r.seq_number) || 1,
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            noPO: r.no_po || '',
            region: r.region || '',
            subcontId: r.subcont_id || '',
            subcontName: r.subcont_name || '',
            subcontArea: r.subcont_area || '',
            segmen: (r.segmen || '').trim(),
            tanggal: r.tanggal || '',
            durasiKerja: r.durasi_kerja || '30 Hari Kalender',
            items,
            totalNilai: Number(r.total_nilai) || 0,
            status: r.status || 'Draft',
            createdBy: r.created_by || '',
            createdById: r.created_by_id || '',
            createdByRole: r.created_by_role || '',
            createdByJabatan: r.created_by_jabatan || '',
            createdAt: r.created_at || '',
            approvedBy: r.approved_by || '',
            approvedById: r.approved_by_id || '',
            approvedByRole: r.approved_by_role || '',
            approvedByJabatan: r.approved_by_jabatan || '',
            approvedAt: r.approved_at || '',
            rejectedBy: r.rejected_by || '',
            rejectedReason: r.rejected_reason || '',
            notes: r.notes || ''
        };
    },

    mapBaRekonDocToDb(doc) {
        return {
            id: doc.id,
            no_ba_rekon: doc.noBaRekon,
            seq_period: doc.seqPeriod || '',
            seq_number: Number(doc.seqNumber) || 1,
            spk_id: doc.spkId || '',
            no_spk: doc.noSpk || '',
            kode_project: doc.kodeProject,
            project_name: doc.projectName || '',
            no_po: doc.noPO || '',
            region: doc.region || '',
            subcont_id: doc.subcontId,
            subcont_name: doc.subcontName || '',
            subcont_area: doc.subcontArea || '',
            segmen: (doc.segmen || '').trim(),
            tanggal: doc.tanggal || '',
            waspang_name: doc.waspangName || '',
            jasa_rows_json: Array.isArray(doc.jasaRows) ? doc.jasaRows : [],
            material_rows_json: Array.isArray(doc.materialRows) ? doc.materialRows : [],
            summary_json: doc.summary || {},
            status: doc.status || 'Draft',
            created_by: doc.createdBy || '',
            created_by_id: doc.createdById || '',
            created_by_role: doc.createdByRole || '',
            created_by_jabatan: doc.createdByJabatan || '',
            created_at: doc.createdAt || '',
            approved_l1_by: doc.approvedL1By || '',
            approved_l1_id: doc.approvedL1Id || '',
            approved_l1_role: doc.approvedL1Role || '',
            approved_l1_jabatan: doc.approvedL1Jabatan || '',
            approved_l1_at: doc.approvedL1At || '',
            approved_l2_by: doc.approvedL2By || '',
            approved_l2_id: doc.approvedL2Id || '',
            approved_l2_role: doc.approvedL2Role || '',
            approved_l2_jabatan: doc.approvedL2Jabatan || '',
            approved_l2_at: doc.approvedL2At || '',
            rejected_by: doc.rejectedBy || '',
            rejected_reason: doc.rejectedReason || ''
        };
    },
    mapBaRekonDocFromDb(r) {
        const parseArr = (v) => {
            if (Array.isArray(v)) return v;
            if (typeof v === 'string' && v.trim()) {
                try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
            }
            return [];
        };
        let summary = {};
        if (r.summary_json && typeof r.summary_json === 'object') summary = r.summary_json;
        else if (typeof r.summary_json === 'string' && r.summary_json.trim()) {
            try { summary = JSON.parse(r.summary_json); } catch { summary = {}; }
        }
        return {
            id: r.id,
            noBaRekon: r.no_ba_rekon || '',
            seqPeriod: r.seq_period || '',
            seqNumber: Number(r.seq_number) || 1,
            spkId: r.spk_id || '',
            noSpk: r.no_spk || '',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            noPO: r.no_po || '',
            region: r.region || '',
            subcontId: r.subcont_id || '',
            subcontName: r.subcont_name || '',
            subcontArea: r.subcont_area || '',
            segmen: (r.segmen || '').trim(),
            tanggal: r.tanggal || '',
            waspangName: r.waspang_name || '',
            jasaRows: parseArr(r.jasa_rows_json),
            materialRows: parseArr(r.material_rows_json),
            summary,
            status: r.status || 'Draft',
            createdBy: r.created_by || '',
            createdById: r.created_by_id || '',
            createdByRole: r.created_by_role || '',
            createdByJabatan: r.created_by_jabatan || '',
            createdAt: r.created_at || '',
            approvedL1By: r.approved_l1_by || '',
            approvedL1Id: r.approved_l1_id || '',
            approvedL1Role: r.approved_l1_role || '',
            approvedL1Jabatan: r.approved_l1_jabatan || '',
            approvedL1At: r.approved_l1_at || '',
            approvedL2By: r.approved_l2_by || '',
            approvedL2Id: r.approved_l2_id || '',
            approvedL2Role: r.approved_l2_role || '',
            approvedL2Jabatan: r.approved_l2_jabatan || '',
            approvedL2At: r.approved_l2_at || '',
            rejectedBy: r.rejected_by || '',
            rejectedReason: r.rejected_reason || ''
        };
    },

    mapClientBaRekonDocToDb(doc) {
        return {
            id: doc.id,
            no_ba_rekon_klien: doc.noBaRekonKlien,
            kode_project: doc.kodeProject,
            project_name: doc.projectName || '',
            no_po: doc.noPO || '',
            client_name: doc.clientName || '',
            region: doc.region || '',
            tanggal: doc.tanggal || '',
            pic_klien: doc.picKlien || '',
            pic_acm: doc.picAcm || '',
            notes: doc.notes || '',
            rows_json: Array.isArray(doc.rows) ? doc.rows : [],
            summary_json: doc.summary || {},
            status: doc.status || 'Draft',
            created_by: doc.createdBy || '',
            created_by_id: doc.createdById || '',
            created_by_role: doc.createdByRole || '',
            created_by_jabatan: doc.createdByJabatan || '',
            created_at: doc.createdAt || '',
            approved_by: doc.approvedBy || '',
            approved_by_id: doc.approvedById || '',
            approved_by_role: doc.approvedByRole || '',
            approved_by_jabatan: doc.approvedByJabatan || '',
            approved_at: doc.approvedAt || '',
            rejected_by: doc.rejectedBy || '',
            rejected_reason: doc.rejectedReason || ''
        };
    },
    mapClientBaRekonDocFromDb(r) {
        const parseArr = (v) => {
            if (Array.isArray(v)) return v;
            if (typeof v === 'string' && v.trim()) {
                try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
            }
            return [];
        };
        let summary = {};
        if (r.summary_json && typeof r.summary_json === 'object') summary = r.summary_json;
        else if (typeof r.summary_json === 'string' && r.summary_json.trim()) {
            try { summary = JSON.parse(r.summary_json); } catch { summary = {}; }
        }
        return {
            id: r.id,
            noBaRekonKlien: r.no_ba_rekon_klien || '',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            noPO: r.no_po || '',
            clientName: r.client_name || '',
            region: r.region || '',
            tanggal: r.tanggal || '',
            picKlien: r.pic_klien || '',
            picAcm: r.pic_acm || '',
            notes: r.notes || '',
            rows: parseArr(r.rows_json),
            summary,
            status: r.status || 'Draft',
            createdBy: r.created_by || '',
            createdById: r.created_by_id || '',
            createdByRole: r.created_by_role || '',
            createdByJabatan: r.created_by_jabatan || '',
            createdAt: r.created_at || '',
            approvedBy: r.approved_by || '',
            approvedById: r.approved_by_id || '',
            approvedByRole: r.approved_by_role || '',
            approvedByJabatan: r.approved_by_jabatan || '',
            approvedAt: r.approved_at || '',
            rejectedBy: r.rejected_by || '',
            rejectedReason: r.rejected_reason || ''
        };
    },

    mapRekonMaterialToDb(m) {
        return {
            id: m.id,
            kode_project: m.kodeProject,
            subcont_id: m.subcontId || null,
            segmen: (m.segmen || '').trim(),
            kode_barang: m.kodeBarang || null,
            nama_barang: m.namaBarang || '',
            satuan: m.satuan || '',
            qty_ambil: Number(m.qtyAmbil) || 0,
            qty_terpasang: Number(m.qtyTerpasang) || 0,
            qty_return: Number(m.qtyReturn) || 0,
            harga_satuan: Number(m.hargaSatuan) || 0,
            keterangan: m.keterangan || ''
        };
    },
    mapRekonMaterialFromDb(r) {
        return {
            id: r.id,
            kodeProject: r.kode_project,
            subcontId: r.subcont_id || '',
            segmen: (r.segmen || '').trim(),
            kodeBarang: r.kode_barang || '',
            namaBarang: r.nama_barang || '',
            satuan: r.satuan || '',
            qtyAmbil: Number(r.qty_ambil) || 0,
            qtyTerpasang: Number(r.qty_terpasang) || 0,
            qtyReturn: Number(r.qty_return) || 0,
            hargaSatuan: Number(r.harga_satuan) || 0,
            keterangan: r.keterangan || ''
        };
    },

    mapSubcontInvToDb(inv) {
        return {
            id: inv.id,
            no_invoice: inv.noInvoice,
            tanggal: inv.tanggal || null,
            kode_project: inv.kodeProject,
            project_name: inv.projectName || '',
            subcont_id: inv.subcontId || null,
            subcont_name: inv.subcontName || '',
            segmen: (inv.segmen || '').trim(),
            termin: inv.termin || '',
            nominal: Number(inv.nominal) || 0,
            status: inv.status || 'Pending',
            tanggal_bayar: inv.tanggalBayar || '',
            no_kwitansi: inv.noKwitansi || '',
            paid_by: inv.paidBy || '',
            catatan_bayar: inv.catatanBayar || '',
            attachment_url: inv.attachmentUrl || '',
            attachment_name: inv.attachmentName || ''
        };
    },
    mapSubcontInvFromDb(r) {
        return {
            id: r.id,
            noInvoice: r.no_invoice,
            tanggal: r.tanggal || '',
            kodeProject: r.kode_project,
            projectName: r.project_name || '',
            subcontId: r.subcont_id || '',
            subcontName: r.subcont_name || '',
            segmen: (r.segmen || '').trim(),
            termin: r.termin || '',
            nominal: Number(r.nominal) || 0,
            status: r.status || 'Pending',
            tanggalBayar: r.tanggal_bayar || '',
            noKwitansi: r.no_kwitansi || '',
            paidBy: r.paid_by || '',
            catatanBayar: r.catatan_bayar || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || ''
        };
    },

    mapClientInvToDb(inv) {
        return {
            id: inv.id,
            area: inv.area || '',
            no_po: inv.noPO || '',
            lokasi_pekerjaan: inv.lokasiPekerjaan || '',
            term_inv: inv.termInv || '',
            no_invoice: inv.noInvoice || '',
            tgl_invoice: inv.tglInvoice || '',
            no_faktur_pajak: inv.noFakturPajak || '',
            nilai_dpp: Number(inv.nilaiDpp) || 0,
            pph_175: Number(inv.pph175) || 0,
            ppn_11: Number(inv.ppn11) || 0,
            nett_terima: Number(inv.nettTerima) || 0,
            tgl_cb: inv.tglCb || '',
            status_pembayaran: inv.statusPembayaran || 'BELUM DITAGIHKAN'
        };
    },
    mapClientInvFromDb(r) {
        return {
            id: r.id,
            area: r.area || '',
            noPO: r.no_po || '',
            lokasiPekerjaan: r.lokasi_pekerjaan || '',
            termInv: r.term_inv || '',
            noInvoice: r.no_invoice || '',
            tglInvoice: r.tgl_invoice || '',
            noFakturPajak: r.no_faktur_pajak || '',
            nilaiDpp: Number(r.nilai_dpp) || 0,
            pph175: Number(r.pph_175) || 0,
            ppn11: Number(r.ppn_11) || 0,
            nettTerima: Number(r.nett_terima) || 0,
            tglCb: r.tgl_cb || '',
            statusPembayaran: r.status_pembayaran || 'BELUM DITAGIHKAN'
        };
    },

    mapFinanceTxToDb(tx) {
        return {
            id: tx.id,
            tanggal: tx.tanggal || null,
            jenis: tx.jenis === 'MASUK' ? 'MASUK' : 'KELUAR',
            kategori: tx.kategori || 'Operasional Lapangan',
            kode_project: tx.kodeProject || '',
            wilayah: (tx.wilayah || '').trim().toUpperCase(),
            kewajiban: tx.kewajiban === 'Subcont' ? 'Subcont' : 'Kantor',
            no_referensi: tx.noReferensi || '',
            metode_bayar: tx.metodeBayar || 'Transfer Bank',
            nominal: Number(tx.nominal) || 0,
            keterangan: tx.keterangan || '',
            created_by: tx.createdBy || '',
            created_at: tx.createdAt || ''
        };
    },
    mapFinanceTxFromDb(r) {
        let wilayah = (r.wilayah || '').trim().toUpperCase();
        let kewajiban = (r.kewajiban || '').trim();
        let keterangan = r.keterangan || '';
        let parsed = true;
        while (parsed && keterangan) {
            parsed = false;
            const areaMatch = keterangan.match(/^\[AREA:([^\]]+)\]\s*/i);
            if (areaMatch) {
                if (!wilayah) wilayah = areaMatch[1].trim().toUpperCase();
                keterangan = keterangan.slice(areaMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const kewMatch = keterangan.match(/^\[KEW:([^\]]+)\]\s*/i);
            if (kewMatch) {
                if (!kewajiban) kewajiban = kewMatch[1].trim();
                keterangan = keterangan.slice(kewMatch[0].length).trim();
                parsed = true;
                continue;
            }
        }
        if (kewajiban) {
            kewajiban = kewajiban.toLowerCase() === 'subcont' ? 'Subcont' : 'Kantor';
        }
        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            jenis: (r.jenis || 'KELUAR').toUpperCase() === 'MASUK' ? 'MASUK' : 'KELUAR',
            kategori: r.kategori || 'Operasional Lapangan',
            kodeProject: r.kode_project || '',
            wilayah,
            kewajiban,
            noReferensi: r.no_referensi || '',
            metodeBayar: r.metode_bayar || 'Transfer Bank',
            nominal: Number(r.nominal) || 0,
            keterangan,
            createdBy: r.created_by || '',
            createdAt: r.created_at || ''
        };
    },

    mapNotificationToDb(n) {
        return {
            id: n.id,
            type: n.type || 'INFO',
            title: n.title || '',
            nominal: Number(n.nominal) || 0,
            detail: n.detail || '',
            timestamp: n.timestamp || '',
            is_read: Boolean(n.isRead),
            target_roles: Array.isArray(n.targetRoles) ? n.targetRoles : [],
            created_by_id: n.createdById || '',
            read_by: Array.isArray(n.readBy) ? n.readBy : []
        };
    },
    mapNotificationFromDb(r) {
        const parseArr = (v) => {
            if (Array.isArray(v)) return v;
            if (typeof v === 'string' && v.trim()) {
                try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
            }
            return [];
        };
        return {
            id: r.id,
            type: r.type || 'INFO',
            title: r.title || '',
            nominal: Number(r.nominal) || 0,
            detail: r.detail || '',
            timestamp: r.timestamp || '',
            isRead: Boolean(r.is_read),
            targetRoles: parseArr(r.target_roles),
            createdById: r.created_by_id || '',
            readBy: parseArr(r.read_by)
        };
    },

    mapReimburseToDb(r) {
        return {
            id: r.id,
            no_reimburse: r.noReimburse,
            tanggal: r.tanggal || null,
            scope: r.scope || 'PROJECT',
            kategori: r.kategori || 'Donasi',
            kode_project: r.kodeProject || '',
            project_name: r.projectName || '',
            wilayah: (r.wilayah || 'PUSAT').trim().toUpperCase(),
            nominal_pengajuan: Number(r.nominalPengajuan) || 0,
            nominal_cair: Number(r.nominalCair) || 0,
            nominal_potongan: Number(r.nominalPotongan) || 0,
            status: r.status || 'Pending',
            no_klaim_klien: r.noKlaimKlien || '',
            tgl_diajukan_klien: r.tglDiajukanKlien || '',
            tgl_cair: r.tglCair || '',
            catatan_negosiasi: r.catatanNegosiasi || '',
            keterangan: r.keterangan || '',
            attachment_url: r.attachmentUrl || '',
            attachment_name: r.attachmentName || '',
            riwayat_cair_json: Array.isArray(r.riwayatCair) ? r.riwayatCair : [],
            no_rekening_tujuan: r.noRekeningTujuan || '',
            verified_by: r.verifiedBy || '',
            verified_at: r.verifiedAt || '',
            tgl_bayar_talangan: r.tglBayarTalangan || '',
            ref_bayar_talangan: r.refBayarTalangan || '',
            submitted_by: r.submittedBy || '',
            submitted_by_id: r.submittedById || '',
            submitted_by_role: r.submittedByRole || '',
            submitted_at: r.submittedAt || '',
            processed_by: r.processedBy || '',
            processed_at: r.processedAt || ''
        };
    },
    mapReimburseFromDb(r) {
        let riwayatCair = [];
        if (Array.isArray(r.riwayat_cair_json)) riwayatCair = r.riwayat_cair_json;
        else if (typeof r.riwayat_cair_json === 'string' && r.riwayat_cair_json.trim()) {
            try {
                const parsed = JSON.parse(r.riwayat_cair_json);
                if (Array.isArray(parsed)) riwayatCair = parsed;
            } catch { riwayatCair = []; }
        }
        let noRekeningTujuan = (r.no_rekening_tujuan || '').trim();
        let verifiedBy = (r.verified_by || '').trim();
        let verifiedAt = (r.verified_at || '').trim();
        let tglBayarTalangan = (r.tgl_bayar_talangan || '').trim();
        let refBayarTalangan = (r.ref_bayar_talangan || '').trim();
        let keterangan = r.keterangan || '';
        let catatanNegosiasi = r.catatan_negosiasi || '';

        const rekMatch = keterangan.match(/^\[REK:([^\]]+)\]\s*/i);
        if (rekMatch) {
            if (!noRekeningTujuan) noRekeningTujuan = rekMatch[1].trim();
            keterangan = keterangan.slice(rekMatch[0].length).trim();
        }
        let parsed = true;
        while (parsed && catatanNegosiasi) {
            parsed = false;
            const verMatch = catatanNegosiasi.match(/^\[VER:([^|\]]*)\|([^\]]*)\]\s*/i);
            if (verMatch) {
                if (!verifiedBy) verifiedBy = verMatch[1].trim();
                if (!verifiedAt) verifiedAt = verMatch[2].trim();
                catatanNegosiasi = catatanNegosiasi.slice(verMatch[0].length).trim();
                parsed = true;
                continue;
            }
            const payMatch = catatanNegosiasi.match(/^\[PAY:([^|\]]*)\|([^\]]*)\]\s*/i);
            if (payMatch) {
                if (!tglBayarTalangan) tglBayarTalangan = payMatch[1].trim();
                if (!refBayarTalangan) refBayarTalangan = payMatch[2].trim();
                catatanNegosiasi = catatanNegosiasi.slice(payMatch[0].length).trim();
                parsed = true;
                continue;
            }
        }

        return {
            id: r.id,
            noReimburse: r.no_reimburse || '',
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            scope: r.scope || 'PROJECT',
            kategori: r.kategori || 'Donasi',
            kodeProject: r.kode_project || '',
            projectName: r.project_name || '',
            wilayah: (r.wilayah || 'PUSAT').trim().toUpperCase(),
            nominalPengajuan: Number(r.nominal_pengajuan) || 0,
            nominalCair: Number(r.nominal_cair) || 0,
            nominalPotongan: Number(r.nominal_potongan) || 0,
            status: r.status || 'Pending',
            noKlaimKlien: r.no_klaim_klien || '',
            tglDiajukanKlien: r.tgl_diajukan_klien || '',
            tglCair: r.tgl_cair || '',
            catatanNegosiasi,
            keterangan,
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || '',
            riwayatCair,
            noRekeningTujuan,
            verifiedBy,
            verifiedAt,
            tglBayarTalangan,
            refBayarTalangan,
            submittedBy: r.submitted_by || '',
            submittedById: r.submitted_by_id || '',
            submittedByRole: r.submitted_by_role || '',
            submittedAt: r.submitted_at || '',
            processedBy: r.processed_by || '',
            processedAt: r.processed_at || ''
        };
    }
};
