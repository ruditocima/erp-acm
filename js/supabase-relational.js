window._acmActivePullPromise = null;

window.ACM_RelationalSync = {
    // --- MAPPER: FRONTEND (CAMELCASE) <-> SUPABASE (SNAKE_CASE) ---
    mapClientToDb(c) {
        return {
            id: c.id,
            name: c.name,
            code: c.code
        };
    },
    mapClientFromDb(r) {
        return {
            id: r.id,
            name: r.name,
            code: r.code
        };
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
        return {
            id: s.id,
            name: s.name,
            area: s.area || ''
        };
    },
    mapSubcontFromDb(r) {
        return {
            id: r.id,
            name: r.name,
            area: r.area || ''
        };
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
            kode_project: p.kodeProject,
            no_po: p.noPO || null,
            client_id: p.clientId || null,
            khs_version_id: p.khsVersionId || null,
            region: p.region || null,
            project_name: p.projectName,
            subcont_ids: Array.isArray(p.subcontIds) ? p.subcontIds : []
        };
        if (includeId && p.id) {
            row.id = p.id;
        }
        return row;
    },
    mapProjectFromDb(r) {
        let parsedSubcontIds = [];
        if (Array.isArray(r.subcont_ids)) {
            parsedSubcontIds = r.subcont_ids;
        } else if (typeof r.subcont_ids === 'string' && r.subcont_ids.trim()) {
            try {
                const tmp = JSON.parse(r.subcont_ids);
                if (Array.isArray(tmp)) parsedSubcontIds = tmp;
            } catch {
                parsedSubcontIds = r.subcont_ids.split(',').map(x => x.trim()).filter(Boolean);
            }
        }
        const rawMasa = r.masa ? String(r.masa).slice(0, 10) : '';
        return {
            id: r.id || '',
            masa: rawMasa,
            kodeProject: r.kode_project || '',
            noPO: r.no_po || '',
            clientId: r.client_id || '',
            khsVersionId: r.khs_version_id || '',
            region: r.region || '',
            projectName: r.project_name || '',
            subcontIds: parsedSubcontIds
        };
    },

    mapDocStatusToDb(d) {
        return {
            kode_project: d.kodeProject,
            status: d.status || 'BELUM LENGKAP',
            updated_by: d.updatedBy || '',
            updated_at: d.updatedAt || ''
        };
    },
    mapDocStatusFromDb(r) {
        return {
            kodeProject: r.kode_project,
            status: r.status || 'BELUM LENGKAP',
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
        return {
            id: w.id,
            tanggal: w.tanggal || null,
            kode_project: w.kodeProject,
            project_name: w.projectName || '',
            subcont_id: w.subcontId || null,
            subcont_name: w.subcontName || '',
            designator: w.designator || '',
            nama_pekerjaan: w.namaPekerjaan || '',
            volume: Number(w.volume) || 0,
            waspang_name: w.waspangName || '',
            attachment_url: w.attachmentUrl || '',
            attachment_name: w.attachmentName || ''
        };
    },
    mapWaspangFromDb(r) {
        return {
            id: r.id,
            tanggal: r.tanggal || '',
            kodeProject: r.kode_project,
            projectName: r.project_name || '',
            subcontId: r.subcont_id || '',
            subcontName: r.subcont_name || '',
            designator: r.designator || '',
            namaPekerjaan: r.nama_pekerjaan || '',
            volume: Number(r.volume) || 0,
            waspangName: r.waspang_name || '',
            attachmentUrl: r.attachment_url || '',
            attachmentName: r.attachment_name || ''
        };
    },

    mapBarangToDb(b) {
        return {
            kode_barang: b.kodeBarang,
            kategori: b.kategori || '',
            jenis: b.jenis || '',
            nama_barang: b.namaBarang,
            is_client_supplied: Boolean(b.isClientSupplied),
            sat: b.sat || ''
        };
    },
    mapBarangFromDb(r) {
        return {
            kodeBarang: r.kode_barang,
            kategori: r.kategori || '',
            jenis: r.jenis || '',
            namaBarang: r.nama_barang,
            isClientSupplied: Boolean(r.is_client_supplied),
            sat: r.sat || ''
        };
    },

    mapWarehouseTxToDb(tx) {
        return {
            id: tx.id,
            tanggal: tx.tanggal || null,
            jenis_tx: tx.jenisTx,
            kode_barang: tx.kodeBarang,
            nama_barang: tx.namaBarang || '',
            satuan: tx.satuan || '',
            qty: Number(tx.qty) || 0,
            kode_project: tx.kodeProject || null,
            subcont_id: tx.subcontId || null,
            no_dokumen: tx.noDokumen || '',
            keterangan: tx.keterangan || '',
            created_by: tx.createdBy || '',
            created_at: tx.createdAt || ''
        };
    },
    mapWarehouseTxFromDb(r) {
        return {
            id: r.id,
            tanggal: r.tanggal ? String(r.tanggal).slice(0, 10) : '',
            jenisTx: r.jenis_tx || 'MASUK',
            kodeBarang: r.kode_barang || '',
            namaBarang: r.nama_barang || '',
            satuan: r.satuan || '',
            qty: Number(r.qty) || 0,
            kodeProject: r.kode_project || '',
            subcontId: r.subcont_id || '',
            noDokumen: r.no_dokumen || '',
            keterangan: r.keterangan || '',
            createdBy: r.created_by || '',
            createdAt: r.created_at || ''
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
            tanggal: doc.tanggal || '',
            durasi_kerja: doc.durasiKerja || '',
            items_json: Array.isArray(doc.items) ? doc.items : [],
            total_nilai: Number(doc.totalNilai) || 0,
            status: doc.status || 'Draft',
            created_by: doc.createdBy || '',
            created_by_id: doc.createdById || '',
            created_by_role: doc.createdByRole || '',
            created_at: doc.createdAt || '',
            approved_by: doc.approvedBy || '',
            approved_by_id: doc.approvedById || '',
            approved_by_role: doc.approvedByRole || '',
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
            tanggal: r.tanggal || '',
            durasiKerja: r.durasi_kerja || '30 Hari Kalender',
            items,
            totalNilai: Number(r.total_nilai) || 0,
            status: r.status || 'Draft',
            createdBy: r.created_by || '',
            createdById: r.created_by_id || '',
            createdByRole: r.created_by_role || '',
            createdAt: r.created_at || '',
            approvedBy: r.approved_by || '',
            approvedById: r.approved_by_id || '',
            approvedByRole: r.approved_by_role || '',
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
            tanggal: doc.tanggal || '',
            waspang_name: doc.waspangName || '',
            jasa_rows_json: Array.isArray(doc.jasaRows) ? doc.jasaRows : [],
            material_rows_json: Array.isArray(doc.materialRows) ? doc.materialRows : [],
            summary_json: doc.summary || {},
            status: doc.status || 'Draft',
            created_by: doc.createdBy || '',
            created_by_id: doc.createdById || '',
            created_by_role: doc.createdByRole || '',
            created_at: doc.createdAt || '',
            approved_l1_by: doc.approvedL1By || '',
            approved_l1_id: doc.approvedL1Id || '',
            approved_l1_role: doc.approvedL1Role || '',
            approved_l1_at: doc.approvedL1At || '',
            approved_l2_by: doc.approvedL2By || '',
            approved_l2_id: doc.approvedL2Id || '',
            approved_l2_role: doc.approvedL2Role || '',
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
            tanggal: r.tanggal || '',
            waspangName: r.waspang_name || '',
            jasaRows: parseArr(r.jasa_rows_json),
            materialRows: parseArr(r.material_rows_json),
            summary,
            status: r.status || 'Draft',
            createdBy: r.created_by || '',
            createdById: r.created_by_id || '',
            createdByRole: r.created_by_role || '',
            createdAt: r.created_at || '',
            approvedL1By: r.approved_l1_by || '',
            approvedL1Id: r.approved_l1_id || '',
            approvedL1Role: r.approved_l1_role || '',
            approvedL1At: r.approved_l1_at || '',
            approvedL2By: r.approved_l2_by || '',
            approvedL2Id: r.approved_l2_id || '',
            approvedL2Role: r.approved_l2_role || '',
            approvedL2At: r.approved_l2_at || '',
            rejectedBy: r.rejected_by || '',
            rejectedReason: r.rejected_reason || ''
        };
    },

    mapRekonMaterialToDb(m) {
        return {
            id: m.id,
            kode_project: m.kodeProject,
            subcont_id: m.subcontId || null,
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

    async upsertRows(table, rows, conflictCol) {
        if (!supabaseClient || !rows || !rows.length) return [];
        const { data, error } = await supabaseClient
            .from(table)
            .upsert(rows, { onConflict: conflictCol })
            .select();
        if (error) {
            const msg = String(error.message || '');
            if (table === 'notifications' && (msg.includes('target_roles') || msg.includes('read_by') || msg.includes('created_by_id') || msg.includes('schema cache'))) {
                this._notifSupportsReadBy = false;
                const legacyRows = rows.map(r => {
                    const { target_roles, created_by_id, read_by, ...rest } = r;
                    return rest;
                });
                const retry = await supabaseClient
                    .from(table)
                    .upsert(legacyRows, { onConflict: conflictCol })
                    .select();
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
            throw new Error(`[${table}] ${error.message}`);
        }
        return data || [];
    },

    async deleteRowDirect(table, pkCol, pkVal) {
        if (!supabaseClient || !pkVal) return true;
        const { error } = await supabaseClient
            .from(table)
            .delete()
            .eq(pkCol, pkVal);
        if (error) throw new Error(`[${table} delete] ${error.message}`);
        return true;
    },

    async syncMasterProjects(projects) {
        if (!supabaseClient || !Array.isArray(projects) || projects.length === 0) return;

        const withId = projects.filter(p => Boolean(p.id));
        const withoutId = projects.filter(p => !p.id);

        if (withId.length > 0) {
            const rows = withId.map(p => this.mapProjectToDb(p, true));
            await this.upsertRows('master_projects', rows, 'id');
        }

        if (withoutId.length > 0) {
            const rows = withoutId.map(p => this.mapProjectToDb(p, false));
            const saved = await this.upsertRows('master_projects', rows, 'kode_project');
            saved.forEach(dbRow => {
                const local = withoutId.find(x => x.kodeProject === dbRow.kode_project);
                if (local && dbRow.id) local.id = dbRow.id;
            });
        }
    },

    // --- PULL DARI SELURUH TABEL RELASIONAL (ISOLATED PER-TABLE) ---
    async pullRelationalFromSupabase(showFeedback = false) {
        if (!supabaseClient) return false;

        if (window._acmActivePullPromise) {
            try {
                await window._acmActivePullPromise;
            } catch (_) {}
        }

        const runPull = async () => {
            this.isSyncingSupabase = true;
            this.supabaseSyncStatus = 'Syncing';
            try {
                const tableNames = [
                    'clients', 'khs_versions', 'khs_items', 'subconts', 'subcont_rates',
                    'master_projects', 'project_doc_status', 'project_boq_lines',
                    'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'master_barang',
                    'warehouse_transactions', 'spk_documents', 'ba_rekon_documents',
                    'rekon_materials', 'subcont_invoices', 'client_invoices', 'notifications'
                ];

                const results = await Promise.all(
                    tableNames.map(async (tbl) => {
                        try {
                            const res = await supabaseClient.from(tbl).select('*');
                            return { tbl, ...res };
                        } catch (err) {
                            return { tbl, data: null, error: err };
                        }
                    })
                );

                const resMap = {};
                const failedTables = [];
                let anyTableSucceeded = false;
                let hasAnyData = false;

                results.forEach((res) => {
                    if (res.error) {
                        failedTables.push({ table: res.tbl, message: res.error.message || String(res.error) });
                        console.warn(`[Supabase Pull] Tabel "${res.tbl}" gagal dimuat:`, res.error);
                    } else {
                        anyTableSucceeded = true;
                        resMap[res.tbl] = Array.isArray(res.data) ? res.data : [];
                        if (resMap[res.tbl].length > 0) hasAnyData = true;
                    }
                });

                const extTables = ['warehouse_transactions', 'spk_documents', 'ba_rekon_documents'];
                this.missingExtensionTables = failedTables
                    .filter(f => extTables.includes(f.table))
                    .map(f => f.table);

                if (!anyTableSucceeded && failedTables.length > 0) {
                    throw new Error(failedTables[0].message);
                }

                if (resMap.clients) this.clients = resMap.clients.map(this.mapClientFromDb);

                if (resMap.khs_versions) {
                    const seenVerIds = new Set();
                    const seenVerKeys = new Set();
                    this.khsVersions = resMap.khs_versions
                        .map(this.mapKhsVersionFromDb)
                        .filter(v => {
                            if (!v.id || seenVerIds.has(v.id)) return false;
                            const nameKey = (v.clientId || '') + '::' + (v.versionName || '').trim().toLowerCase();
                            if (v.versionName && seenVerKeys.has(nameKey)) return false;
                            seenVerIds.add(v.id);
                            if (v.versionName) seenVerKeys.add(nameKey);
                            return true;
                        });
                }

                if (resMap.khs_items) this.khsItems = resMap.khs_items.map(this.mapKhsItemFromDb);
                if (resMap.subconts) this.subconts = resMap.subconts.map(this.mapSubcontFromDb);
                if (resMap.subcont_rates) this.subcontRates = resMap.subcont_rates.map(this.mapSubcontRateFromDb);
                if (resMap.master_projects) this.masterProject = resMap.master_projects.map(this.mapProjectFromDb);
                if (resMap.project_doc_status) this.projectDocStatus = resMap.project_doc_status.map(this.mapDocStatusFromDb);
                if (resMap.project_boq_lines) this.projectBoqLines = resMap.project_boq_lines.map(this.mapProjectBoqFromDb);
                if (resMap.subcont_boq_lines) this.subcontBoqLines = resMap.subcont_boq_lines.map(this.mapSubcontBoqFromDb);
                if (resMap.adendum_logs) this.adendumLogs = resMap.adendum_logs.map(this.mapAdendumFromDb);
                if (resMap.waspang_logs) this.waspangLogs = resMap.waspang_logs.map(this.mapWaspangFromDb);
                if (resMap.master_barang) this.masterBarang = resMap.master_barang.map(this.mapBarangFromDb);
                if (resMap.warehouse_transactions) {
                    this.warehouseTransactions = resMap.warehouse_transactions
                        .map(this.mapWarehouseTxFromDb)
                        .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
                }
                if (resMap.spk_documents) {
                    this.spkDocuments = resMap.spk_documents
                        .map(this.mapSpkDocFromDb)
                        .sort((a, b) => (b.seqPeriod || '').localeCompare(a.seqPeriod || '') || (b.seqNumber || 0) - (a.seqNumber || 0));
                }
                if (resMap.ba_rekon_documents) {
                    this.baRekonDocuments = resMap.ba_rekon_documents
                        .map(this.mapBaRekonDocFromDb)
                        .sort((a, b) => (b.seqPeriod || '').localeCompare(a.seqPeriod || '') || (b.seqNumber || 0) - (a.seqNumber || 0));
                }
                if (resMap.rekon_materials) this.rekonMaterials = resMap.rekon_materials.map(this.mapRekonMaterialFromDb);
                if (resMap.subcont_invoices) this.subcontInvoices = resMap.subcont_invoices.map(this.mapSubcontInvFromDb);
                if (resMap.client_invoices) this.clientInvoices = resMap.client_invoices.map(this.mapClientInvFromDb);
                if (resMap.notifications) {
                    if (resMap.notifications.length > 0) {
                        this._notifSupportsReadBy = Object.prototype.hasOwnProperty.call(resMap.notifications[0], 'read_by');
                    }
                    this.notifications = resMap.notifications.map(this.mapNotificationFromDb);
                }

                if (!hasAnyData && failedTables.length === 0 && this.isLoggedIn) {
                    const snap = this.buildStateSnapshot();
                    const hasLocalData = Object.values(snap).some(arr => Array.isArray(arr) && arr.length > 0);
                    if (hasLocalData) {
                        await this.pushRelationalToSupabaseNow(snap, false);
                    }
                }

                if (this.clients.length && (!this.selectedKhsClient || !this.clients.some(c => c.id === this.selectedKhsClient))) {
                    this.selectedKhsClient = this.clients[0].id;
                }
                if (this.clients.length && !this.formKhsVersion.clientId) {
                    this.formKhsVersion.clientId = this.clients[0].id;
                }
                if (this.khsVersions.length && (!this.selectedKhsVersionId || !this.khsVersions.some(v => v.id === this.selectedKhsVersionId))) {
                    const vForClient = this.khsVersions.filter(v => v.clientId === this.selectedKhsClient);
                    const def = vForClient.find(v => v.isDefault) || vForClient[0] || this.khsVersions[0];
                    this.selectedKhsVersionId = def ? def.id : '';
                }
                if (this.subconts.length && (!this.selectedSubcontId || !this.subconts.some(s => s.id === this.selectedSubcontId))) {
                    this.selectedSubcontId = this.subconts[0].id;
                }

                // Pertahankan default 'Pilih Project...' (''), hanya reset jika project terpilih sebelumnya sudah dihapus
                if (this.selectedBoqProject && !this.masterProject.some(p => p.kodeProject === this.selectedBoqProject)) {
                    this.selectedBoqProject = '';
                }
                if (this.selectedRekonProject && !this.masterProject.some(p => p.kodeProject === this.selectedRekonProject)) {
                    this.selectedRekonProject = '';
                }
                if (this.selectedFinanceProject && this.selectedFinanceProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.selectedFinanceProject)) {
                    this.selectedFinanceProject = '';
                }
                if (this.selectedDocProject && this.selectedDocProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.selectedDocProject)) {
                    this.selectedDocProject = '';
                }
                if (this.subcontInvProjectFilter && this.subcontInvProjectFilter !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.subcontInvProjectFilter)) {
                    this.subcontInvProjectFilter = '';
                }
                if (this.waspangForm?.kodeProject && !this.masterProject.some(p => p.kodeProject === this.waspangForm.kodeProject)) {
                    this.waspangForm.kodeProject = '';
                }

                const criticalErrors = failedTables.filter(f => ['master_projects', 'subconts'].includes(f.table));
                if (criticalErrors.length > 0 && typeof this.showToast === 'function') {
                    this.showToast('Gagal memuat ' + criticalErrors.map(e => e.table).join(', ') + ': ' + criticalErrors[0].message);
                } else if (showFeedback && typeof this.showToast === 'function') {
                    this.showToast('Data terbaru berhasil ditarik dari Supabase!');
                }

                this.supabaseReady = true;
                this.supabaseSyncStatus = failedTables.length > 0 ? 'Partial' : 'Connected';
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                this.$nextTick(() => {
                    if (this.subconts.length && this.selectedSubcontId) {
                        const tmpSub = this.selectedSubcontId;
                        this.selectedSubcontId = tmpSub;
                    }
                    if (window.lucide) lucide.createIcons();
                });
                return true;
            } catch (err) {
                console.error('Supabase relational pull error:', err);
                this.supabaseSyncStatus = 'Error';
                if (showFeedback && typeof this.showToast === 'function') {
                    this.showToast('Gagal tarik data: ' + (err.message || 'Periksa tabel & RLS SQL.'));
                }
                return false;
            } finally {
                this.isSyncingSupabase = false;
            }
        };

        window._acmActivePullPromise = runPull();
        try {
            return await window._acmActivePullPromise;
        } finally {
            window._acmActivePullPromise = null;
        }
    },

    // --- PUSH KE TABEL RELASIONAL (AMAN DARI FK CONFLICT) ---
    async pushRelationalToSupabaseNow(snapshot, showFeedback = false) {
        if (!supabaseClient) return false;
        const snap = snapshot || this.buildStateSnapshot();
        this.isSyncingSupabase = true;
        this.isLocalPushing = true;
        this.supabaseSyncStatus = 'Syncing';
        try {
            await this.upsertRows('clients', (snap.clients || []).map(this.mapClientToDb), 'id');
            await this.upsertRows('khs_versions', (snap.khsVersions || []).map(this.mapKhsVersionToDb), 'id');
            await this.upsertRows('khs_items', (snap.khsItems || []).map(this.mapKhsItemToDb), 'id');

            await this.upsertRows('subconts', (snap.subconts || []).map(this.mapSubcontToDb), 'id');
            await this.upsertRows('subcont_rates', (snap.subcontRates || []).map(this.mapSubcontRateToDb), 'id');

            await this.upsertRows('master_barang', (snap.masterBarang || []).map(this.mapBarangToDb), 'kode_barang');
            await this.syncMasterProjects(snap.masterProject || []);

            await Promise.all([
                this.upsertRows('project_doc_status', (snap.projectDocStatus || []).map(this.mapDocStatusToDb), 'kode_project'),
                this.upsertRows('project_boq_lines', (snap.projectBoqLines || []).map(this.mapProjectBoqToDb), 'id'),
                this.upsertRows('subcont_boq_lines', (snap.subcontBoqLines || []).map(this.mapSubcontBoqToDb), 'id'),
                this.upsertRows('adendum_logs', (snap.adendumLogs || []).map(this.mapAdendumToDb), 'id'),
                this.upsertRows('waspang_logs', (snap.waspangLogs || []).map(this.mapWaspangToDb), 'id'),
                this.upsertRows('rekon_materials', (snap.rekonMaterials || []).map(this.mapRekonMaterialToDb), 'id'),
                this.upsertRows('subcont_invoices', (snap.subcontInvoices || []).map(this.mapSubcontInvToDb), 'id'),
                this.upsertRows('client_invoices', (snap.clientInvoices || []).map(this.mapClientInvToDb), 'id'),
                this.upsertRows('notifications', (snap.notifications || []).map(this.mapNotificationToDb), 'id')
            ]);

            // Push tabel ekstensi secara terisolasi agar tidak memblokir data inti jika migrasi SQL belum dijalankan
            const extTasks = [
                { tbl: 'warehouse_transactions', rows: (snap.warehouseTransactions || []).map(this.mapWarehouseTxToDb), pk: 'id' },
                { tbl: 'spk_documents', rows: (snap.spkDocuments || []).map(this.mapSpkDocToDb), pk: 'id' },
                { tbl: 'ba_rekon_documents', rows: (snap.baRekonDocuments || []).map(this.mapBaRekonDocToDb), pk: 'id' }
            ];
            for (const task of extTasks) {
                if (task.rows.length > 0) {
                    try {
                        await this.upsertRows(task.tbl, task.rows, task.pk);
                    } catch (extErr) {
                        console.warn(`[Supabase Push] Tabel ekstensi ${task.tbl}:`, extErr.message || extErr);
                    }
                }
            }

            this.supabaseReady = true;
            this.supabaseSyncStatus = 'Connected';
            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            if (showFeedback && typeof this.showToast === 'function') {
                this.showToast('Perubahan tersimpan ke Supabase!');
            }
            return true;
        } catch (err) {
            console.error('Supabase relational push error:', err);
            this.supabaseSyncStatus = 'Error';
            if (typeof this.showToast === 'function') {
                this.showToast('Gagal simpan ke Supabase: ' + (err.message || 'Periksa RLS / skema tabel'));
            }
            return false;
        } finally {
            this.isSyncingSupabase = false;
            setTimeout(() => { this.isLocalPushing = false; }, 1200);
        }
    }
};
