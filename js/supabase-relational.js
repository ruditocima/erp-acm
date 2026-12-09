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

    mapProjectToDb(p) {
        return {
            masa: p.masa || null,
            kode_project: p.kodeProject,
            no_po: p.noPO || '',
            client_id: p.clientId || null,
            khs_version_id: p.khsVersionId || null,
            region: p.region || '',
            project_name: p.projectName,
            subcont_ids: Array.isArray(p.subcontIds) ? p.subcontIds : []
        };
    },
    mapProjectFromDb(r) {
        return {
            masa: r.masa || '',
            kodeProject: r.kode_project,
            noPO: r.no_po || '',
            clientId: r.client_id || '',
            khsVersionId: r.khs_version_id || '',
            region: r.region || '',
            projectName: r.project_name,
            subcontIds: Array.isArray(r.subcont_ids) ? r.subcont_ids : []
        };
    },
    async saveMasterProjectToSupabase(projectObj, oldKodeProject = '') {
    const client = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    if (!client || !projectObj?.kodeProject) return false;
    this.isSyncingSupabase = true;
    this.isLocalPushing = true;
    this.supabaseSyncStatus = 'Syncing';
    try {
        const dbRow = typeof this.mapProjectToDb === 'function' ? this.mapProjectToDb(projectObj) : projectObj;
        console.log('Upsert master_projects payload:', dbRow);
        try {
    const sess = await Promise.race([
        client.auth.getSession(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('getSession timeout 3s')), 3000))
    ]);
    console.log('Session check ok, user:', sess?.data?.session?.user?.id || 'anon');
} catch (sErr) {
    console.warn('Session check warning:', sErr.message);
}
const queryPromise = client
    .from('master_projects')
    .upsert(dbRow, { onConflict: 'kode_project' })
    .select();

const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Timeout 8s saat menunggu respons Supabase upsert master_projects')), 8000)
);

const { data, error } = await Promise.race([queryPromise, timeoutPromise]);
console.log('Upsert master_projects result:', { data, error });

        if (error) throw error;
        if (!data || data.length === 0) {
            throw new Error('Perubahan master_projects tidak tersimpan. Periksa policy RLS tabel master_projects.');
        }

        if (oldKodeProject && oldKodeProject !== projectObj.kodeProject) {
            const { error: delOldErr } = await client
                .from('master_projects')
                .delete()
                .eq('kode_project', oldKodeProject);
            if (delOldErr) throw delOldErr;
        }

        this.supabaseReady = true;
        this.supabaseSyncStatus = 'Connected';
        this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
        return true;
    } catch (err) {
        console.error('Gagal menyimpan master_projects ke Supabase:', err);
        this.supabaseSyncStatus = 'Error';
        if (typeof this.showToast === 'function') {
            this.showToast('Gagal simpan Master Project ke Supabase: ' + (err.message || 'Cek RLS / kolom masa'));
        }
        return false;
    } finally {
        this.isSyncingSupabase = false;
        setTimeout(() => { this.isLocalPushing = false; }, 600);
    }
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
            tanggal: w.tanggal,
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
            tanggal: r.tanggal,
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
            is_read: Boolean(n.isRead)
        };
    },
    mapNotificationFromDb(r) {
        return {
            id: r.id,
            type: r.type || 'INFO',
            title: r.title || '',
            nominal: Number(r.nominal) || 0,
            detail: r.detail || '',
            timestamp: r.timestamp || '',
            isRead: Boolean(r.is_read)
        };
    },

    // --- HELPER UPSERT & SYNC DELETE ---
    async upsertRows(table, rows, conflictCol) {
        if (!rows || !rows.length) return;
        const { error } = await supabaseClient
            .from(table)
            .upsert(rows, { onConflict: conflictCol });
        if (error) throw new Error(`[${table}] ${error.message}`);
    },

    async syncTableWithDeletes(table, pkCol, mappedRows) {
        await this.upsertRows(table, mappedRows, pkCol);
        const { data: existing, error: fetchErr } = await supabaseClient
            .from(table)
            .select(pkCol);
        if (fetchErr) throw new Error(`[${table} select] ${fetchErr.message}`);

        const keepKeys = new Set(mappedRows.map(r => r[pkCol]));
        const toDelete = (existing || [])
            .map(r => r[pkCol])
            .filter(key => !keepKeys.has(key));

        if (toDelete.length > 0) {
            const { error: delErr } = await supabaseClient
                .from(table)
                .delete()
                .in(pkCol, toDelete);
            if (delErr) throw new Error(`[${table} delete] ${delErr.message}`);
        }
    },

    // --- PULL DARI SELURUH TABEL RELASIONAL ---
    async pullRelationalFromSupabase(showFeedback = false) {
        if (!supabaseClient) return false;
        this.isSyncingSupabase = true;
        this.supabaseSyncStatus = 'Syncing';
        try {
            const tableNames = [
                'clients', 'khs_versions', 'khs_items', 'subconts', 'subcont_rates',
                'master_projects', 'project_doc_status', 'project_boq_lines',
                'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'master_barang',
                'rekon_materials', 'subcont_invoices', 'client_invoices', 'notifications'
            ];

            const results = await Promise.all(
                tableNames.map(tbl => supabaseClient.from(tbl).select('*'))
            );
            const firstErr = results.find(res => res.error);
            if (firstErr) throw firstErr.error;

            const [
                resClients, resKhsVer, resKhsItems, resSubconts, resSubRates,
                resProjects, resDocStatus, resBoqLines, resSubBoq, resAdendum,
                resWaspang, resBarang, resRekonMat, resSubInv, resCliInv, resNotif
            ] = results;

            const hasAnyData = results.some(r => Array.isArray(r.data) && r.data.length > 0);

            if (hasAnyData) {
                if (resClients.data?.length) this.clients = resClients.data.map(this.mapClientFromDb);
                if (resKhsVer.data?.length) this.khsVersions = resKhsVer.data.map(this.mapKhsVersionFromDb);
                if (resKhsItems.data?.length) this.khsItems = resKhsItems.data.map(this.mapKhsItemFromDb);
                if (resSubconts.data?.length) this.subconts = resSubconts.data.map(this.mapSubcontFromDb);
                if (resSubRates.data?.length) this.subcontRates = resSubRates.data.map(this.mapSubcontRateFromDb);
                if (resProjects.data?.length) this.masterProject = resProjects.data.map(this.mapProjectFromDb);
                if (resDocStatus.data?.length) this.projectDocStatus = resDocStatus.data.map(this.mapDocStatusFromDb);
                if (resBoqLines.data?.length) this.projectBoqLines = resBoqLines.data.map(this.mapProjectBoqFromDb);
                if (resSubBoq.data?.length) this.subcontBoqLines = resSubBoq.data.map(this.mapSubcontBoqFromDb);
                if (resAdendum.data?.length) this.adendumLogs = resAdendum.data.map(this.mapAdendumFromDb);
                if (resWaspang.data?.length) this.waspangLogs = resWaspang.data.map(this.mapWaspangFromDb);
                if (resBarang.data?.length) this.masterBarang = resBarang.data.map(this.mapBarangFromDb);
                if (resRekonMat.data?.length) this.rekonMaterials = resRekonMat.data.map(this.mapRekonMaterialFromDb);
                if (resSubInv.data?.length) this.subcontInvoices = resSubInv.data.map(this.mapSubcontInvFromDb);
                if (resCliInv.data?.length) this.clientInvoices = resCliInv.data.map(this.mapClientInvFromDb);
                if (resNotif.data?.length) this.notifications = resNotif.data.map(this.mapNotificationFromDb);

                if (showFeedback && typeof this.showToast === 'function') {
                    this.showToast('Data terbaru berhasil ditarik dari tabel relasional Supabase!');
                }
            } else {
                // Seed data awal ke tabel relasional jika tabel masih kosong
                await this.pushRelationalToSupabaseNow(this.buildStateSnapshot(), false);
                if (showFeedback && typeof this.showToast === 'function') {
                    this.showToast('Data awal berhasil diinisialisasi ke tabel relasional Supabase!');
                }
            }

            if (this.clients.length && !this.selectedKhsClient) {
                this.selectedKhsClient = this.clients[0].id;
            }
            if (this.clients.length && !this.formKhsVersion.clientId) {
                this.formKhsVersion.clientId = this.clients[0].id;
            }
            if (this.khsVersions.length && !this.selectedKhsVersionId) {
                const vForClient = this.khsVersions.filter(v => v.clientId === this.selectedKhsClient);
                const def = vForClient.find(v => v.isDefault) || vForClient[0] || this.khsVersions[0];
                this.selectedKhsVersionId = def ? def.id : '';
            }
            if (this.subconts.length && !this.selectedSubcontId) {
                this.selectedSubcontId = this.subconts[0].id;
            }
            if (this.masterProject.length && !this.selectedBoqProject) {
                this.selectedBoqProject = this.masterProject[0].kodeProject;
                this.selectedRekonProject = this.masterProject[0].kodeProject;
            }
            if (this.masterProject.length && !this.waspangForm.kodeProject) {
                this.waspangForm.kodeProject = this.masterProject[0].kodeProject;
            }

            this.supabaseReady = true;
            this.supabaseSyncStatus = 'Connected';
            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            this.$nextTick(() => {
                if (window.lucide) lucide.createIcons();
            });
            return true;
        } catch (err) {
            console.error('Supabase relational pull error:', err);
            this.supabaseSyncStatus = 'Error';
            if (showFeedback && typeof this.showToast === 'function') {
                this.showToast('Gagal tarik data relasional: ' + (err.message || 'Periksa tabel & RLS SQL.'));
            }
            return false;
        } finally {
            this.isSyncingSupabase = false;
        }
    },

    // --- PUSH KE SELURUH TABEL RELASIONAL ---
    async pushRelationalToSupabaseNow(snapshot, showFeedback = false) {
        if (!supabaseClient) return false;
        const snap = snapshot || this.buildStateSnapshot();
        this.isSyncingSupabase = true;
        this.isLocalPushing = true;
        this.supabaseSyncStatus = 'Syncing';
        try {
            // 1. Master Klien & Versi KHS (berurutan agar Foreign Key aman)
            await this.syncTableWithDeletes('clients', 'id', (snap.clients || []).map(this.mapClientToDb));
            await this.syncTableWithDeletes('khs_versions', 'id', (snap.khsVersions || []).map(this.mapKhsVersionToDb));
            await this.syncTableWithDeletes('khs_items', 'id', (snap.khsItems || []).map(this.mapKhsItemToDb));

            // 2. Master Subcont & Tarif
            await this.syncTableWithDeletes('subconts', 'id', (snap.subconts || []).map(this.mapSubcontToDb));
            await this.syncTableWithDeletes('subcont_rates', 'id', (snap.subcontRates || []).map(this.mapSubcontRateToDb));

            // 3. Master Barang & Master Project
            await this.syncTableWithDeletes('master_barang', 'kode_barang', (snap.masterBarang || []).map(this.mapBarangToDb));
            await this.syncTableWithDeletes('master_projects', 'kode_project', (snap.masterProject || []).map(this.mapProjectToDb));

            // 4. Child Tables Project & Keuangan
            await Promise.all([
                this.syncTableWithDeletes('project_doc_status', 'kode_project', (snap.projectDocStatus || []).map(this.mapDocStatusToDb)),
                this.syncTableWithDeletes('project_boq_lines', 'id', (snap.projectBoqLines || []).map(this.mapProjectBoqToDb)),
                this.syncTableWithDeletes('subcont_boq_lines', 'id', (snap.subcontBoqLines || []).map(this.mapSubcontBoqToDb)),
                this.syncTableWithDeletes('adendum_logs', 'id', (snap.adendumLogs || []).map(this.mapAdendumToDb)),
                this.syncTableWithDeletes('waspang_logs', 'id', (snap.waspangLogs || []).map(this.mapWaspangToDb)),
                this.syncTableWithDeletes('rekon_materials', 'id', (snap.rekonMaterials || []).map(this.mapRekonMaterialToDb)),
                this.syncTableWithDeletes('subcont_invoices', 'id', (snap.subcontInvoices || []).map(this.mapSubcontInvToDb)),
                this.syncTableWithDeletes('client_invoices', 'id', (snap.clientInvoices || []).map(this.mapClientInvToDb)),
                this.syncTableWithDeletes('notifications', 'id', (snap.notifications || []).map(this.mapNotificationToDb))
            ]);

            this.supabaseReady = true;
            this.supabaseSyncStatus = 'Connected';
            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            if (showFeedback && typeof this.showToast === 'function') {
                this.showToast('Perubahan tersimpan ke tabel relasional Supabase!');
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
