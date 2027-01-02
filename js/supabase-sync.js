window._acmActivePullPromise = null;

window.ACM_SupabaseSync = {
    ALL_SYNC_TABLES: [
        'clients', 'khs_versions', 'khs_items', 'subconts', 'subcont_rates',
        'master_projects', 'project_doc_status', 'project_doc_logs',
        'project_permit_logs', 'project_snd_logs',
        'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses',
        'master_barang', 'warehouse_transactions', 'spk_documents',
        'ba_rekon_documents', 'client_ba_rekon_documents', 'rekon_materials', 'subcont_invoices',
        'client_invoices', 'finance_transactions', 'reimbursements', 'notifications'
    ],

    TABLE_SYNC_META: {
        clients:                   { prop: 'clients', pkDb: 'id', pkApp: 'id', mapper: 'mapClientFromDb', scope: 'global' },
        khs_versions:              { prop: 'khsVersions', pkDb: 'id', pkApp: 'id', mapper: 'mapKhsVersionFromDb', scope: 'global' },
        khs_items:                 { prop: 'khsItems', pkDb: 'id', pkApp: 'id', mapper: 'mapKhsItemFromDb', scope: 'global' },
        subconts:                  { prop: 'subconts', pkDb: 'id', pkApp: 'id', mapper: 'mapSubcontFromDb', scope: 'subcont' },
        subcont_rates:             { prop: 'subcontRates', pkDb: 'id', pkApp: 'id', mapper: 'mapSubcontRateFromDb', scope: 'subcont_rate' },
        master_projects:           { prop: 'masterProject', pkDb: 'id', pkApp: 'id', altPkDb: 'kode_project', altPkApp: 'kodeProject', mapper: 'mapProjectFromDb', scope: 'project_master', prepend: true },
        project_doc_status:        { prop: 'projectDocStatus', pkDb: 'kode_project', pkApp: 'kodeProject', mapper: 'mapDocStatusFromDb', scope: 'project' },
        project_doc_logs:          { prop: 'docLogs', pkDb: 'id', pkApp: 'id', mapper: 'mapDocLogFromDb', scope: 'project', prepend: true },
        project_permit_logs:       { prop: 'permitLogs', pkDb: 'id', pkApp: 'id', mapper: 'mapPermitLogFromDb', scope: 'project', prepend: true },
        project_snd_logs:          { prop: 'sndLogs', pkDb: 'id', pkApp: 'id', mapper: 'mapSndLogFromDb', scope: 'project', prepend: true },
        project_boq_lines:         { prop: 'projectBoqLines', pkDb: 'id', pkApp: 'id', mapper: 'mapProjectBoqFromDb', scope: 'project' },
        subcont_boq_lines:         { prop: 'subcontBoqLines', pkDb: 'id', pkApp: 'id', mapper: 'mapSubcontBoqFromDb', scope: 'project' },
        adendum_logs:              { prop: 'adendumLogs', pkDb: 'id', pkApp: 'id', mapper: 'mapAdendumFromDb', scope: 'project', prepend: true },
        waspang_logs:              { prop: 'waspangLogs', pkDb: 'id', pkApp: 'id', mapper: 'mapWaspangFromDb', scope: 'project', prepend: true },
        warehouses:                { prop: 'warehouses', pkDb: 'id', pkApp: 'id', mapper: 'mapWarehouseFromDb', scope: 'warehouse' },
        master_barang:             { prop: 'masterBarang', pkDb: 'kode_barang', pkApp: 'kodeBarang', mapper: 'mapBarangFromDb', scope: 'global' },
        warehouse_transactions:    { prop: 'warehouseTransactions', pkDb: 'id', pkApp: 'id', mapper: 'mapWarehouseTxFromDb', scope: 'warehouse_tx', prepend: true },
        spk_documents:             { prop: 'spkDocuments', pkDb: 'id', pkApp: 'id', mapper: 'mapSpkDocFromDb', scope: 'project', prepend: true },
        ba_rekon_documents:        { prop: 'baRekonDocuments', pkDb: 'id', pkApp: 'id', mapper: 'mapBaRekonDocFromDb', scope: 'project', prepend: true },
        client_ba_rekon_documents: { prop: 'clientBaRekonDocuments', pkDb: 'id', pkApp: 'id', mapper: 'mapClientBaRekonDocFromDb', scope: 'project', prepend: true },
        rekon_materials:           { prop: 'rekonMaterials', pkDb: 'id', pkApp: 'id', mapper: 'mapRekonMaterialFromDb', scope: 'project' },
        subcont_invoices:          { prop: 'subcontInvoices', pkDb: 'id', pkApp: 'id', mapper: 'mapSubcontInvFromDb', scope: 'project', prepend: true },
        client_invoices:           { prop: 'clientInvoices', pkDb: 'id', pkApp: 'id', mapper: 'mapClientInvFromDb', scope: 'client_inv', prepend: true },
        finance_transactions:      { prop: 'financeTransactions', pkDb: 'id', pkApp: 'id', mapper: 'mapFinanceTxFromDb', scope: 'finance_tx', prepend: true },
        reimbursements:            { prop: 'reimbursements', pkDb: 'id', pkApp: 'id', mapper: 'mapReimburseFromDb', scope: 'reimburse', prepend: true },
        notifications:             { prop: 'notifications', pkDb: 'id', pkApp: 'id', mapper: 'mapNotificationFromDb', scope: 'global', prepend: true }
    },

    getRequiredSyncTablesForRole() {
        const roleKey = typeof this.getNormalizedRoleKey === 'function' ? this.getNormalizedRoleKey() : '';
        if (roleKey === 'SUPER_ADMIN') {
            return [...this.ALL_SYNC_TABLES];
        }

        if (Array.isArray(this.userAllowedMenus)) {
            const set = new Set(['clients', 'subconts', 'master_projects', 'notifications']);
            const tabTablesMap = {
                'dashboard': ['spk_documents', 'ba_rekon_documents', 'client_ba_rekon_documents', 'warehouse_transactions', 'warehouses', 'project_boq_lines', 'subcont_boq_lines', 'subcont_invoices', 'client_invoices', 'finance_transactions', 'reimbursements', 'project_doc_status'],
                'prj-khs': ['khs_versions', 'khs_items'],
                'prj-list': ['khs_versions', 'project_doc_status', 'project_doc_logs', 'project_permit_logs', 'project_snd_logs', 'project_boq_lines', 'subcont_boq_lines', 'spk_documents', 'client_ba_rekon_documents', 'client_invoices'],
                'prj-permit': ['project_permit_logs'],
                'prj-snd': ['project_snd_logs'],
                'prj-keuangan': ['project_doc_status', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses', 'master_barang', 'warehouse_transactions', 'subcont_invoices', 'client_invoices', 'finance_transactions', 'reimbursements'],
                'prj-keuangan-summary': ['project_doc_status', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses', 'master_barang', 'warehouse_transactions', 'subcont_invoices', 'client_invoices', 'finance_transactions', 'reimbursements'],
                'prj-keuangan-detail': ['project_doc_status', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses', 'master_barang', 'warehouse_transactions', 'subcont_invoices', 'client_invoices', 'finance_transactions', 'reimbursements'],
                'prj-keuangan-monthly': ['project_doc_status', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses', 'master_barang', 'warehouse_transactions', 'subcont_invoices', 'client_invoices', 'finance_transactions', 'reimbursements'],
                'prj-analisa-keuangan': ['project_doc_status', 'project_doc_logs', 'project_permit_logs', 'project_snd_logs', 'project_boq_lines', 'subcont_boq_lines', 'subcont_invoices', 'client_invoices', 'client_ba_rekon_documents', 'finance_transactions', 'reimbursements'],
                'reimburse-submit': ['reimbursements'],
                'prj-rekon-client': ['khs_versions', 'khs_items', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'waspang_logs', 'warehouses', 'master_barang', 'warehouse_transactions', 'client_invoices', 'client_ba_rekon_documents'],
                'prj-subcont': ['khs_items', 'subcont_rates', 'subcont_boq_lines', 'spk_documents', 'subcont_invoices'],
                'prj-boq': ['khs_versions', 'khs_items', 'subcont_rates', 'project_boq_lines', 'subcont_boq_lines', 'adendum_logs', 'spk_documents', 'ba_rekon_documents', 'rekon_materials', 'subcont_invoices', 'master_barang', 'warehouse_transactions'],
                'prj-subcont-inv': ['subcont_boq_lines', 'spk_documents', 'subcont_invoices'],
                'prj-rekon': ['khs_items', 'subcont_boq_lines', 'ba_rekon_documents', 'rekon_materials', 'subcont_invoices', 'master_barang', 'warehouse_transactions'],
                'waspang-daily': ['project_doc_status', 'project_doc_logs', 'project_boq_lines', 'subcont_boq_lines', 'waspang_logs'],
                'acc-notif': ['khs_versions', 'khs_items', 'subcont_rates', 'project_boq_lines', 'subcont_boq_lines', 'spk_documents', 'ba_rekon_documents', 'client_ba_rekon_documents', 'warehouses', 'warehouse_transactions', 'subcont_invoices', 'client_invoices', 'reimbursements'],
                'acc-transaksi': ['finance_transactions', 'reimbursements', 'project_boq_lines', 'subcont_boq_lines', 'warehouses', 'master_barang', 'warehouse_transactions', 'client_invoices', 'subcont_invoices'],
                'acc-client-inv': ['client_invoices'],
                'acc-subcont-pay': ['subcont_boq_lines', 'spk_documents', 'subcont_invoices'],
                'acc-rekap-bulanan': ['client_invoices', 'subcont_invoices'],
                'doccontrol': ['project_doc_status', 'project_doc_logs', 'client_invoices'],
                'doccontrol_doc': ['project_doc_status', 'project_doc_logs', 'client_invoices'],
                'doccontrol_po': ['project_doc_status', 'project_doc_logs', 'client_invoices'],
                'wh-master': ['warehouses', 'master_barang', 'warehouse_transactions'],
                'wh-mutasi': ['warehouses', 'master_barang', 'warehouse_transactions', 'rekon_materials', 'subcont_boq_lines'],
                'wh-rekap-tx': ['warehouses', 'master_barang', 'warehouse_transactions'],
                'wh-rekap-prj': ['warehouses', 'master_barang', 'warehouse_transactions', 'rekon_materials']
            };
            this.userAllowedMenus.forEach(tab => {
                (tabTablesMap[tab] || []).forEach(tbl => set.add(tbl));
            });
            return this.ALL_SYNC_TABLES.filter(tbl => set.has(tbl));
        }

        if (!roleKey || ['BOD', 'PM', 'ACC', 'SM'].includes(roleKey)) {
            return [...this.ALL_SYNC_TABLES];
        }
        if (roleKey === 'MITRA') {
            return ['clients', 'subconts', 'master_projects', 'project_doc_status', 'project_doc_logs', 'project_boq_lines', 'subcont_boq_lines', 'waspang_logs', 'notifications'];
        }
        if (roleKey === 'SPV' || roleKey === 'WSP') {
            return [
                'clients', 'subconts', 'master_projects', 'project_doc_status', 'project_doc_logs',
                'project_permit_logs', 'project_snd_logs',
                'project_boq_lines', 'subcont_boq_lines', 'waspang_logs',
                'warehouses', 'master_barang', 'warehouse_transactions',
                'spk_documents', 'ba_rekon_documents', 'rekon_materials', 'notifications'
            ];
        }
        if (roleKey === 'WH') {
            return [
                'clients', 'subconts', 'master_projects', 'project_doc_status', 'project_doc_logs',
                'project_permit_logs', 'project_snd_logs',
                'subcont_boq_lines', 'warehouses', 'master_barang',
                'warehouse_transactions', 'spk_documents', 'ba_rekon_documents',
                'rekon_materials', 'notifications'
            ];
        }
        if (roleKey === 'SND') {
            return [
                'clients', 'master_projects', 'project_doc_status',
                'project_permit_logs', 'project_snd_logs', 'notifications'
            ];
        }
        if (roleKey === 'DC') {
            return [
                'clients', 'khs_versions', 'subconts', 'master_projects',
                'project_doc_status', 'project_doc_logs', 'project_permit_logs', 'project_snd_logs',
                'project_boq_lines', 'subcont_boq_lines',
                'adendum_logs', 'warehouses', 'spk_documents',
                'ba_rekon_documents', 'client_ba_rekon_documents', 'subcont_invoices', 'client_invoices', 'notifications'
            ];
        }
        return [...this.ALL_SYNC_TABLES];
    },

    stripLegacyProjectCols(row) {
        if (!row || typeof row !== 'object') return row;
        const { tipe, status_permit, status_snd, start_date, finish_date, ...rest } = row;
        return rest;
    },

    async fetchTableRows(tableName, sinceIso = '') {
        const pageSize = 1000;
        const maxRowsGuard = 250000;
        const orderCol = this.TABLE_SYNC_META?.[tableName]?.pkDb || '';
        const useDelta = Boolean(sinceIso && this._supportsIncrementalSync !== false);
        const filterActiveOnly = !useDelta && this._supportsIncrementalSync !== false;

        const runPagedFetch = async (withSyncFilters, withDelta) => {
            let allRows = [];
            let from = 0;
            let truncated = false;
            const isRecentNotifCap = tableName === 'notifications' && !withDelta;
            const effectivePageSize = isRecentNotifCap ? 500 : pageSize;

            while (true) {
                let query = supabaseClient.from(tableName).select('*');
                if (withSyncFilters) {
                    if (withDelta) {
                        query = query.gte('sync_updated_at', sinceIso);
                    } else {
                        query = query.is('deleted_at', null);
                    }
                }
                if (orderCol) {
                    query = query.order(orderCol, { ascending: !isRecentNotifCap });
                }

                const { data, error } = await query.range(from, from + effectivePageSize - 1);
                if (error) return { data: null, error, truncated: false };

                const batch = Array.isArray(data) ? data : [];
                allRows = allRows.concat(batch);

                if (isRecentNotifCap || batch.length < effectivePageSize) break;
                from += effectivePageSize;
                if (from >= maxRowsGuard) {
                    truncated = true;
                    console.warn(`[Supabase Pull] Tabel "${tableName}" mencapai batas ${maxRowsGuard} baris.`);
                    break;
                }
            }
            return { data: allRows, error: null, truncated };
        };

        let res = await runPagedFetch(useDelta || filterActiveOnly, useDelta);
        if (res.error) {
            const msg = String(res.error.message || '').toLowerCase();
            if (msg.includes('sync_updated_at') || msg.includes('deleted_at') || msg.includes('schema cache')) {
                this._supportsIncrementalSync = false;
                this._supportsSoftDelete = false;
                this._hasSyncCols = false;
                res = await runPagedFetch(false, false);
                return { ...res, mode: 'full', maxSyncUpdatedAt: '' };
            }
            return res;
        }

        let maxSync = '';
        if (Array.isArray(res.data) && res.data.length > 0) {
            if (Object.prototype.hasOwnProperty.call(res.data[0], 'sync_updated_at')) {
                this._hasSyncCols = true;
            }
            for (const row of res.data) {
                const ts = row?.sync_updated_at ? String(row.sync_updated_at) : '';
                if (ts && (!maxSync || ts > maxSync)) maxSync = ts;
            }
        }
        return {
            ...res,
            mode: useDelta ? 'delta' : 'full',
            maxSyncUpdatedAt: maxSync || (useDelta ? '' : new Date().toISOString())
        };
    },

    async upsertRows(table, rows, conflictCol) {
        if (!supabaseClient || !rows || !rows.length) return [];
        const payloadRows = (this._hasSyncCols && (table === 'master_barang' || table === 'warehouses'))
            ? rows.map(r => ({ ...r, deleted_at: null, deleted_by: '' }))
            : rows;
        const { data, error } = await supabaseClient
            .from(table)
            .upsert(payloadRows, { onConflict: conflictCol })
            .select();
        if (error) {
            const msg = String(error.message || '');
            const code = String(error.code || '');
            if (table === 'master_projects' && (msg.includes('tipe') || msg.includes('status_permit') || msg.includes('status_snd') || msg.includes('schema cache'))) {
                const legacyRows = rows.map(r => this.stripLegacyProjectCols(r));
                const retry = await supabaseClient
                    .from(table)
                    .upsert(legacyRows, { onConflict: conflictCol })
                    .select();
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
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
            if ((table === 'project_doc_status' || table === 'project_doc_logs') && (msg.includes('status_po') || msg.includes('schema cache'))) {
                throw new Error('Kolom status_po belum dibuat di Supabase. Jalankan SQL Setup di menu Konfigurasi Cloud.');
            }
            if ((table === 'spk_documents' || table === 'ba_rekon_documents' || table === 'client_ba_rekon_documents') && msg.includes('_jabatan')) {
                const legacyRows = rows.map(r => {
                    const { created_by_jabatan, approved_by_jabatan, approved_l1_jabatan, approved_l2_jabatan, ...rest } = r;
                    return rest;
                });
                const retry = await supabaseClient
                    .from(table)
                    .upsert(legacyRows, { onConflict: conflictCol })
                    .select();
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
            if (table === 'warehouse_transactions' && (code === '23503' || msg.toLowerCase().includes('foreign key')) && msg.toLowerCase().includes('subcont')) {
                const fkSafeRows = rows.map(r => {
                    const subTag = r.subcont_id ? `[SUBCONT:${r.subcont_id}]` : '';
                    return {
                        ...r,
                        subcont_id: null,
                        keterangan: subTag ? (r.keterangan ? `${subTag} ${r.keterangan}` : subTag) : r.keterangan
                    };
                });
                const retry = await supabaseClient
                    .from(table)
                    .upsert(fkSafeRows, { onConflict: conflictCol })
                    .select();
                if (!retry.error) return retry.data || [];
                const retryMsg = String(retry.error.message || '');
                if (!(retryMsg.includes('drum_id') || retryMsg.includes('status') || retryMsg.includes('approved_') || retryMsg.includes('rejected_') || retryMsg.includes('schema cache'))) {
                    throw new Error(`[${table}] ${retry.error.message}`);
                }
            }
            if (table === 'warehouse_transactions' && (msg.includes('drum_id') || msg.includes('status') || msg.includes('approved_') || msg.includes('rejected_') || msg.includes('schema cache') || ((code === '23503' || msg.toLowerCase().includes('foreign key')) && msg.toLowerCase().includes('subcont')))) {
                const needsStripDrum = msg.includes('drum_id');
                const buildLegacyWhRows = (stripDrum, stripFkSubcont = false) => rows.map(r => {
                    const {
                        status, approved_by, approved_by_id, approved_by_role, approved_by_jabatan, approved_at,
                        rejected_by, rejected_reason, drum_id, attachment_url, attachment_name, ...rest
                    } = r;
                    const tags = [];
                    if (stripDrum && drum_id) tags.push(`[DRUM:${drum_id}]`);
                    else if (!stripDrum) rest.drum_id = drum_id;
                    if (stripFkSubcont && rest.subcont_id) {
                        tags.push(`[SUBCONT:${rest.subcont_id}]`);
                        rest.subcont_id = null;
                    }
                    if (status) tags.push(`[STATUS:${status}]`);
                    if (approved_by) tags.push(`[APP:${approved_by}|${approved_at || ''}]`);
                    if (rejected_by) tags.push(`[REJ:${rejected_by}|${rejected_reason || ''}]`);
                    if (tags.length > 0) {
                        const prefix = tags.join(' ');
                        rest.keterangan = rest.keterangan ? `${prefix} ${rest.keterangan}` : prefix;
                    }
                    return rest;
                });

                let retry = await supabaseClient
                    .from(table)
                    .upsert(buildLegacyWhRows(needsStripDrum, false), { onConflict: conflictCol })
                    .select();
                if (retry.error && (String(retry.error.code || '') === '23503' || String(retry.error.message || '').toLowerCase().includes('foreign key'))) {
                    retry = await supabaseClient
                        .from(table)
                        .upsert(buildLegacyWhRows(true, true), { onConflict: conflictCol })
                        .select();
                } else if (retry.error && !needsStripDrum && String(retry.error.message || '').includes('drum_id')) {
                    retry = await supabaseClient
                        .from(table)
                        .upsert(buildLegacyWhRows(true, false), { onConflict: conflictCol })
                        .select();
                }
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
           if (table === 'reimbursements' && (msg.includes('no_rekening_tujuan') || msg.includes('verified_') || msg.includes('tgl_bayar_talangan') || msg.includes('ref_bayar_talangan') || msg.includes('schema cache'))) {
                const legacyRows = rows.map(r => {
                    const { no_rekening_tujuan, verified_by, verified_at, tgl_bayar_talangan, ref_bayar_talangan, ...rest } = r;
                    if (no_rekening_tujuan) {
                        rest.keterangan = `[REK:${no_rekening_tujuan}]` + (rest.keterangan ? ` ${rest.keterangan}` : '');
                    }
                    const tags = [];
                    if (verified_by) tags.push(`[VER:${verified_by}|${verified_at || ''}]`);
                    if (tgl_bayar_talangan) tags.push(`[PAY:${tgl_bayar_talangan}|${ref_bayar_talangan || ''}]`);
                    if (tags.length > 0) {
                        rest.catatan_negosiasi = tags.join(' ') + (rest.catatan_negosiasi ? ` ${rest.catatan_negosiasi}` : '');
                    }
                    return rest;
                });
                const retry = await supabaseClient
                    .from(table)
                    .upsert(legacyRows, { onConflict: conflictCol })
                    .select();
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
            if (table === 'finance_transactions' && (msg.includes('wilayah') || msg.includes('kewajiban') || msg.includes('schema cache'))) {
                const legacyRows = rows.map(r => {
                    const { wilayah, kewajiban, ...rest } = r;
                    const tags = [];
                    if (wilayah) tags.push(`[AREA:${wilayah}]`);
                    if (kewajiban) tags.push(`[KEW:${kewajiban}]`);
                    if (tags.length > 0) {
                        rest.keterangan = tags.join(' ') + (rest.keterangan ? ` ${rest.keterangan}` : '');
                    }
                    return rest;
                });
                const retry = await supabaseClient
                    .from(table)
                    .upsert(legacyRows, { onConflict: conflictCol })
                    .select();
                if (retry.error) throw new Error(`[${table}] ${retry.error.message}`);
                return retry.data || [];
            }
            if (table === 'master_barang' && (msg.includes('harga_satuan') || msg.includes('min_stok') || msg.includes('schema cache'))) {
                const legacyRows = rows.map(r => {
                    const { harga_satuan, min_stok, ...rest } = r;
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
        if (this._supportsSoftDelete !== false) {
            const { error } = await supabaseClient
                .from(table)
                .update({
                    deleted_at: new Date().toISOString(),
                    deleted_by: this.currentUser || this.userEmail || 'SYSTEM'
                })
                .eq(pkCol, pkVal);
            if (!error) return true;
            const msg = String(error.message || '').toLowerCase();
            if (!msg.includes('deleted_at') && !msg.includes('deleted_by') && !msg.includes('schema cache')) {
                throw new Error(`[${table} delete] ${error.message}`);
            }
            this._supportsSoftDelete = false;
        }
        const { error } = await supabaseClient
            .from(table)
            .delete()
            .eq(pkCol, pkVal);
        if (error) throw new Error(`[${table} delete] ${error.message}`);
        return true;
    },

    async softDeleteRowsIn(table, col, vals) {
        if (!supabaseClient || !Array.isArray(vals) || vals.length === 0) return true;
        if (this._supportsSoftDelete !== false) {
            const { error } = await supabaseClient
                .from(table)
                .update({
                    deleted_at: new Date().toISOString(),
                    deleted_by: this.currentUser || this.userEmail || 'SYSTEM'
                })
                .in(col, vals);
            if (!error) return true;
            const msg = String(error.message || '').toLowerCase();
            if (!msg.includes('deleted_at') && !msg.includes('deleted_by') && !msg.includes('schema cache')) {
                throw new Error(`[${table} batch delete] ${error.message}`);
            }
            this._supportsSoftDelete = false;
        }
        const { error } = await supabaseClient
            .from(table)
            .delete()
            .in(col, vals);
        if (error) throw new Error(`[${table} batch delete] ${error.message}`);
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

    reconcileProjectPermitSndFromLogs() {
        if (!Array.isArray(this.masterProject)) return;
        const latestPermit = {};
        (this.permitLogs || []).forEach(l => {
            if (l && l.kodeProject && !latestPermit[l.kodeProject]) {
                latestPermit[l.kodeProject] = l.status;
            }
        });
        const latestSnd = {};
        (this.sndLogs || []).forEach(l => {
            if (l && l.kodeProject && !latestSnd[l.kodeProject]) {
                latestSnd[l.kodeProject] = l.status;
            }
        });
        this.masterProject.forEach(p => {
            if (!p) return;
            if ((!p.statusPermit || p.statusPermit === 'BELUM MULAI' || p.statusPermit === '01. TIDAK PERLU PERMIT') && latestPermit[p.kodeProject]) {
                p.statusPermit = latestPermit[p.kodeProject];
            }
            if ((!p.statusSnd || p.statusSnd === 'BELUM MULAI' || p.statusSnd === '01.BELUM MULAI' || p.statusSnd === '01. BELUM MULAI') && latestSnd[p.kodeProject]) {
                p.statusSnd = latestSnd[p.kodeProject];
            }
        });
    },

    reconcileProjectDocFromLogs() {
        if (!Array.isArray(this.docLogs)) return;
        const latestDoc = {};
        this.docLogs.forEach(l => {
            if (l && l.kodeProject && !latestDoc[l.kodeProject]) {
                latestDoc[l.kodeProject] = l;
            }
        });
        if (!Array.isArray(this.projectDocStatus)) this.projectDocStatus = [];
        Object.keys(latestDoc).forEach(kode => {
            const existing = this.projectDocStatus.find(x => x.kodeProject === kode);
            if (!existing) {
                this.projectDocStatus.push({
                    kodeProject: kode,
                    status: latestDoc[kode].status || 'BELUM MULAI',
                    statusPo: latestDoc[kode].statusPo || '',
                    updatedBy: latestDoc[kode].updatedBy || '',
                    updatedAt: latestDoc[kode].updatedAt || ''
                });
            }
        });
    },

    applyPulledTableData(resMap) {
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();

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

        const restricted = typeof this.isRegionRestricted === 'function' ? this.isRegionRestricted() : false;

        if (resMap.master_projects) {
            if (resMap.master_projects.length > 0 && !Object.prototype.hasOwnProperty.call(resMap.master_projects[0], 'start_date')) {
                if (!Array.isArray(this.missingExtensionTables)) this.missingExtensionTables = [];
                if (!this.missingExtensionTables.includes('master_projects.start_date')) {
                    this.missingExtensionTables.push('master_projects.start_date');
                }
            }
            const allProjects = resMap.master_projects.map(this.mapProjectFromDb);
            const metaMap = {};
            allProjects.forEach(p => {
                if (p.kodeProject) {
                    metaMap[p.kodeProject] = { region: p.region || '', noPO: p.noPO || '' };
                }
            });
            this._allProjectMetaMap = metaMap;
            const visibleProjects = restricted
                ? allProjects.filter(p => this.isRegionAllowed(p.region))
                : allProjects;
            this.masterProject = typeof this.sortProjectsNewestFirst === 'function'
                ? this.sortProjectsNewestFirst(visibleProjects)
                : visibleProjects;
        }

        const allowedProjectCodes = new Set((this.masterProject || []).map(p => p.kodeProject).filter(Boolean));
        const allowedPoSet = new Set((this.masterProject || []).map(p => (p.noPO || '').trim().toLowerCase()).filter(Boolean));

        if (resMap.subconts) {
            const allSubconts = resMap.subconts.map(this.mapSubcontFromDb);
            if (restricted) {
                const assignedIds = new Set();
                (this.masterProject || []).forEach(p => {
                    (p.subcontIds || []).forEach(sid => assignedIds.add(sid));
                });
                this.subconts = allSubconts.filter(s => {
                    const areaUpper = (s.area || '').trim().toUpperCase();
                    return this.isRegionAllowed(s.area)
                        || assignedIds.has(s.id)
                        || ['ALL', 'SEMUA', 'NASIONAL', 'SUMATERA', 'SUMATERA INTEGRATED'].includes(areaUpper);
                });
            } else {
                this.subconts = allSubconts;
            }
        }

        if (resMap.subcont_rates) {
            const allRates = resMap.subcont_rates.map(this.mapSubcontRateFromDb);
            if (restricted) {
                const allowedSubIds = new Set((this.subconts || []).map(s => s.id));
                this.subcontRates = allRates.filter(r => allowedSubIds.has(r.subcontId));
            } else {
                this.subcontRates = allRates;
            }
        }

        if (resMap.project_doc_status) {
            if (resMap.project_doc_status.length > 0 && !Object.prototype.hasOwnProperty.call(resMap.project_doc_status[0], 'status_po')) {
                if (!Array.isArray(this.missingExtensionTables)) this.missingExtensionTables = [];
                if (!this.missingExtensionTables.includes('project_doc_status.status_po')) {
                    this.missingExtensionTables.push('project_doc_status.status_po');
                }
            }
            const list = resMap.project_doc_status.map(this.mapDocStatusFromDb);
            this.projectDocStatus = restricted ? list.filter(d => allowedProjectCodes.has(d.kodeProject)) : list;
        }
        if (resMap.project_doc_logs) {
            const list = resMap.project_doc_logs
                .map(this.mapDocLogFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.docLogs = restricted ? list.filter(l => allowedProjectCodes.has(l.kodeProject)) : list;
        }
        if (resMap.project_permit_logs) {
            const list = resMap.project_permit_logs
                .map(this.mapPermitLogFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.permitLogs = restricted ? list.filter(l => allowedProjectCodes.has(l.kodeProject)) : list;
        }
        if (resMap.project_snd_logs) {
            const list = resMap.project_snd_logs
                .map(this.mapSndLogFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.sndLogs = restricted ? list.filter(l => allowedProjectCodes.has(l.kodeProject)) : list;
        }
        if (resMap.project_boq_lines) {
            const list = resMap.project_boq_lines.map(this.mapProjectBoqFromDb);
            this.projectBoqLines = restricted ? list.filter(l => allowedProjectCodes.has(l.kodeProject)) : list;
        }
        if (resMap.subcont_boq_lines) {
            const list = resMap.subcont_boq_lines.map(this.mapSubcontBoqFromDb);
            this.subcontBoqLines = restricted ? list.filter(s => allowedProjectCodes.has(s.kodeProject)) : list;
        }
        if (resMap.adendum_logs) {
            const list = resMap.adendum_logs.map(this.mapAdendumFromDb);
            this.adendumLogs = restricted ? list.filter(a => allowedProjectCodes.has(a.kodeProject)) : list;
        }
        if (resMap.waspang_logs) {
            const list = resMap.waspang_logs
                .map(this.mapWaspangFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.waspangLogs = restricted ? list.filter(w => allowedProjectCodes.has(w.kodeProject)) : list;
        }
        if (resMap.warehouses) {
            const allWh = resMap.warehouses
                .map(this.mapWarehouseFromDb)
                .sort((a, b) => (a.region || '').localeCompare(b.region || '') || (a.kodeGudang || '').localeCompare(b.kodeGudang || ''));
            this.allWarehouses = allWh;
            this.warehouses = restricted
                ? allWh.filter(w => this.isRegionAllowed(w.region))
                : allWh;
        }
        const allowedGudangIds = new Set((this.warehouses || []).map(w => w.id).filter(Boolean));
        if (resMap.master_barang) this.masterBarang = resMap.master_barang.map(this.mapBarangFromDb);
        if (resMap.warehouse_transactions) {
            const list = resMap.warehouse_transactions
                .map(this.mapWarehouseTxFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.warehouseTransactions = restricted
                ? list.filter(tx =>
                    (!tx.kodeProject && !tx.gudangId && !tx.targetGudangId)
                    || (tx.kodeProject && allowedProjectCodes.has(tx.kodeProject))
                    || (tx.gudangId && allowedGudangIds.has(tx.gudangId))
                    || (tx.targetGudangId && allowedGudangIds.has(tx.targetGudangId))
                )
                : list;
        }
        if (resMap.spk_documents) {
            const list = resMap.spk_documents
                .map(this.mapSpkDocFromDb)
                .sort((a, b) => (b.seqPeriod || '').localeCompare(a.seqPeriod || '') || (b.seqNumber || 0) - (a.seqNumber || 0));
            this.spkDocuments = restricted ? list.filter(d => allowedProjectCodes.has(d.kodeProject)) : list;
        }
        if (resMap.ba_rekon_documents) {
            const list = resMap.ba_rekon_documents
                .map(this.mapBaRekonDocFromDb)
                .sort((a, b) => (b.seqPeriod || '').localeCompare(a.seqPeriod || '') || (b.seqNumber || 0) - (a.seqNumber || 0));
            this.baRekonDocuments = restricted ? list.filter(d => allowedProjectCodes.has(d.kodeProject)) : list;
        }
        if (resMap.client_ba_rekon_documents) {
            const list = resMap.client_ba_rekon_documents
                .map(this.mapClientBaRekonDocFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.clientBaRekonDocuments = restricted ? list.filter(d => allowedProjectCodes.has(d.kodeProject)) : list;
        }
        if (resMap.rekon_materials) {
            const list = resMap.rekon_materials.map(this.mapRekonMaterialFromDb);
            this.rekonMaterials = restricted ? list.filter(m => allowedProjectCodes.has(m.kodeProject)) : list;
        }
        if (resMap.subcont_invoices) {
            const list = resMap.subcont_invoices
                .map(this.mapSubcontInvFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.subcontInvoices = restricted ? list.filter(i => allowedProjectCodes.has(i.kodeProject)) : list;
        }
        if (resMap.client_invoices) {
            const list = resMap.client_invoices.map(this.mapClientInvFromDb);
            this.clientInvoices = restricted
                ? list.filter(inv => this.isRegionAllowed(inv.area) || (inv.noPO && allowedPoSet.has(inv.noPO.trim().toLowerCase())))
                : list;
        }
        if (resMap.finance_transactions) {
            const list = resMap.finance_transactions
                .map(this.mapFinanceTxFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.financeTransactions = restricted
                ? list.filter(tx => (tx.kodeProject && allowedProjectCodes.has(tx.kodeProject)) || (!tx.kodeProject && (!tx.wilayah || this.isRegionAllowed(tx.wilayah))))
                : list;
        }
        if (resMap.reimbursements) {
            const list = resMap.reimbursements
                .map(this.mapReimburseFromDb)
                .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id || '').localeCompare(a.id || ''));
            this.reimbursements = restricted
                ? list.filter(r => (r.kodeProject && allowedProjectCodes.has(r.kodeProject)) || this.isRegionAllowed(r.wilayah))
                : list;
        }
        if (resMap.notifications) {
            if (resMap.notifications.length > 0) {
                this._notifSupportsReadBy = Object.prototype.hasOwnProperty.call(resMap.notifications[0], 'read_by');
            }
            this.notifications = resMap.notifications.map(this.mapNotificationFromDb);
        }

        this.applyMitraSubcontScope();
        this.reconcileProjectPermitSndFromLogs();
        this.reconcileProjectDocFromLogs();
        this.reconcileActiveSelections();
        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
    },

    applyMitraSubcontScope() {
        const roleKey = typeof this.getNormalizedRoleKey === 'function' ? this.getNormalizedRoleKey() : '';
        const mySubId = (this.userSubcontId || '').trim();
        if (roleKey !== 'MITRA' || !mySubId) return;

        const allowedPrjCodes = new Set();
        (this.masterProject || []).forEach(p => {
            if (p && Array.isArray(p.subcontIds) && p.subcontIds.includes(mySubId)) {
                allowedPrjCodes.add(p.kodeProject);
            }
        });
        (this.subcontBoqLines || []).forEach(s => {
            if (s && s.subcontId === mySubId && s.kodeProject) {
                allowedPrjCodes.add(s.kodeProject);
            }
        });

        this.masterProject = (this.masterProject || []).filter(p => p && allowedPrjCodes.has(p.kodeProject));
        this.subconts = (this.subconts || []).filter(s => s && s.id === mySubId);
        this.subcontBoqLines = (this.subcontBoqLines || []).filter(s => s && s.subcontId === mySubId);
        this.projectBoqLines = (this.projectBoqLines || []).filter(l => l && allowedPrjCodes.has(l.kodeProject));
        this.waspangLogs = (this.waspangLogs || []).filter(w => w && w.subcontId === mySubId);
    },

    applyRealtimePayload(tbl, payload, skipPostProcess = false) {
        try {
            if (!payload || !this.isLoggedIn) return false;
            const meta = this.TABLE_SYNC_META[tbl];
            if (!meta || typeof this[meta.mapper] !== 'function') return false;

            const evt = payload.eventType;
            const restricted = typeof this.isRegionRestricted === 'function' ? this.isRegionRestricted() : false;

            if (restricted && (meta.scope === 'subcont' || meta.scope === 'subcont_rate')) {
                return false;
            }

            if (evt === 'DELETE') {
                const oldRow = payload.old || {};
                const pkVal = oldRow[meta.pkDb];
                if (!pkVal) return false;

                if (tbl === 'master_projects') {
                    const target = (this.masterProject || []).find(x => x[meta.pkApp] === pkVal);
                    if (target && this._allProjectMetaMap) delete this._allProjectMetaMap[target.kodeProject];
                    this.masterProject = (this.masterProject || []).filter(x => x[meta.pkApp] !== pkVal);
                } else if (tbl === 'warehouses') {
                    this.allWarehouses = (this.allWarehouses || []).filter(x => x.id !== pkVal);
                    this.warehouses = (this.warehouses || []).filter(x => x.id !== pkVal);
                } else {
                    const arr = this[meta.prop];
                    if (Array.isArray(arr)) {
                        this[meta.prop] = arr.filter(x => x[meta.pkApp] !== pkVal);
                    }
                }
            } else if (evt === 'INSERT' || evt === 'UPDATE') {
                if (!payload.new) return false;
                if (payload.new.sync_updated_at) {
                    if (!this._tableCursors) this._tableCursors = {};
                    const ts = String(payload.new.sync_updated_at);
                    if (!this._tableCursors[tbl] || ts > this._tableCursors[tbl]) {
                        this._tableCursors[tbl] = ts;
                    }
                }
                if (payload.new.deleted_at) {
                    return this.applyRealtimePayload(tbl, {
                        eventType: 'DELETE',
                        old: { [meta.pkDb]: payload.new[meta.pkDb] }
                    });
                }
                const mapped = this[meta.mapper](payload.new);
                const pkVal = mapped[meta.pkApp] || (meta.altPkApp ? mapped[meta.altPkApp] : '');
                if (!pkVal) return false;

                let allowed = true;
                if (restricted) {
                    if (meta.scope === 'project_master') {
                        if (!this._allProjectMetaMap) this._allProjectMetaMap = {};
                        if (mapped.kodeProject) {
                            this._allProjectMetaMap[mapped.kodeProject] = { region: mapped.region || '', noPO: mapped.noPO || '' };
                        }
                        allowed = this.isRegionAllowed(mapped.region);
                    } else if (meta.scope === 'project') {
                        allowed = (this.masterProject || []).some(p => p.kodeProject === mapped.kodeProject);
                    } else if (meta.scope === 'finance_tx') {
                        allowed = (mapped.kodeProject && (this.masterProject || []).some(p => p.kodeProject === mapped.kodeProject)) || (!mapped.kodeProject && (!mapped.wilayah || this.isRegionAllowed(mapped.wilayah)));
                    } else if (meta.scope === 'reimburse') {
                        allowed = (mapped.kodeProject && (this.masterProject || []).some(p => p.kodeProject === mapped.kodeProject)) || this.isRegionAllowed(mapped.wilayah);
                    } else if (meta.scope === 'warehouse_tx') {
                        const allowedPrj = mapped.kodeProject && (this.masterProject || []).some(p => p.kodeProject === mapped.kodeProject);
                        const allowedGdg = mapped.gudangId && (this.warehouses || []).some(w => w.id === mapped.gudangId);
                        const allowedTgt = mapped.targetGudangId && (this.warehouses || []).some(w => w.id === mapped.targetGudangId);
                        allowed = (!mapped.kodeProject && !mapped.gudangId && !mapped.targetGudangId) || allowedPrj || allowedGdg || allowedTgt;
                    } else if (meta.scope === 'client_inv') {
                        const targetPo = (mapped.noPO || '').trim().toLowerCase();
                        const poMatched = targetPo && (this.masterProject || []).some(p => (p.noPO || '').trim().toLowerCase() === targetPo);
                        allowed = this.isRegionAllowed(mapped.area) || poMatched;
                    }
                } else if (meta.scope === 'project_master' && mapped.kodeProject) {
                    if (!this._allProjectMetaMap) this._allProjectMetaMap = {};
                    this._allProjectMetaMap[mapped.kodeProject] = { region: mapped.region || '', noPO: mapped.noPO || '' };
                }

                if (tbl === 'warehouses') {
                    if (!Array.isArray(this.allWarehouses)) this.allWarehouses = [];
                    const allIdx = this.allWarehouses.findIndex(x => x.id === pkVal);
                    if (allIdx !== -1) this.allWarehouses[allIdx] = mapped;
                    else this.allWarehouses.push(mapped);
                    allowed = !restricted || this.isRegionAllowed(mapped.region);
                }

                if (!Array.isArray(this[meta.prop])) this[meta.prop] = [];
                const arr = this[meta.prop];
                const idx = arr.findIndex(x => x[meta.pkApp] === pkVal || (meta.altPkApp && mapped[meta.altPkApp] && x[meta.altPkApp] === mapped[meta.altPkApp]));

                if (!allowed) {
                    if (idx !== -1) arr.splice(idx, 1);
                } else if (idx !== -1) {
                    arr[idx] = mapped;
                } else if (meta.prepend) {
                    arr.unshift(mapped);
                } else {
                    arr.push(mapped);
                }

                if (!skipPostProcess) {
                    if (tbl === 'master_projects' && typeof this.sortProjectsNewestFirst === 'function') {
                        this.masterProject = this.sortProjectsNewestFirst(this.masterProject);
                    }
                    if (tbl === 'project_permit_logs' || tbl === 'project_snd_logs' || tbl === 'master_projects') {
                        this.reconcileProjectPermitSndFromLogs();
                    }
                    if (tbl === 'project_doc_logs' || tbl === 'project_doc_status') {
                        this.reconcileProjectDocFromLogs();
                    }
                }
            } else {
                return false;
            }

            if (!skipPostProcess) {
                if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                this.reconcileActiveSelections();
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                this.scheduleIconRefresh();
            }
            return true;
        } catch (err) {
            console.warn('[Realtime Patch Fallback]', tbl, err);
            return false;
        }
    },

    reconcileActiveSelections() {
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
        } else if (!this.subconts.length) {
            this.selectedSubcontId = '';
        }

        if (this.warehouseGudangFilter && this.warehouseGudangFilter !== 'ALL' && !this.warehouses.some(w => w.id === this.warehouseGudangFilter)) {
            this.warehouseGudangFilter = 'ALL';
        }
        if (this.warehouseMutGudangFilter && this.warehouseMutGudangFilter !== 'ALL' && !this.warehouses.some(w => w.id === this.warehouseMutGudangFilter)) {
            this.warehouseMutGudangFilter = 'ALL';
        }

        if (this.selectedBoqProject && !this.masterProject.some(p => p.kodeProject === this.selectedBoqProject)) {
            this.selectedBoqProject = '';
        }
        if (this.selectedRekonProject && !this.masterProject.some(p => p.kodeProject === this.selectedRekonProject)) {
            this.selectedRekonProject = '';
        }
        if (this.selectedClientRekonProject && !this.masterProject.some(p => p.kodeProject === this.selectedClientRekonProject)) {
            this.selectedClientRekonProject = '';
        }
        if (this.selectedFinanceProject && this.selectedFinanceProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.selectedFinanceProject)) {
            this.selectedFinanceProject = '';
        }
        if (this.selectedDocProject && this.selectedDocProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.selectedDocProject)) {
            this.selectedDocProject = '';
        }
        if (this.docForm?.kodeProject && !this.masterProject.some(p => p.kodeProject === this.docForm.kodeProject)) {
            this.docForm.kodeProject = '';
        }
        if (this.selectedPermitProject && this.selectedPermitProject !== 'ALL') {
            const pObj = this.masterProject.find(p => p.kodeProject === this.selectedPermitProject);
            if (!pObj || (typeof this.isPermitProject === 'function' && !this.isPermitProject(pObj))) {
                this.selectedPermitProject = '';
            }
        }
        if (this.permitForm?.kodeProject) {
            const pObj = this.masterProject.find(p => p.kodeProject === this.permitForm.kodeProject);
            if (!pObj || (typeof this.isPermitProject === 'function' && !this.isPermitProject(pObj))) {
                this.permitForm.kodeProject = '';
            }
        }
        if (this.selectedSndProject && this.selectedSndProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.selectedSndProject)) {
            this.selectedSndProject = '';
        }
        if (this.sndForm?.kodeProject && !this.masterProject.some(p => p.kodeProject === this.sndForm.kodeProject)) {
            this.sndForm.kodeProject = '';
        }
        if (this.subcontInvProjectFilter && this.subcontInvProjectFilter !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.subcontInvProjectFilter)) {
            this.subcontInvProjectFilter = '';
        }
        if (this.waspangForm?.kodeProject) {
            const pObj = this.masterProject.find(p => p.kodeProject === this.waspangForm.kodeProject);
            if (!pObj || (typeof this.isWaspangExcludedProject === 'function' && this.isWaspangExcludedProject(pObj))) {
                this.waspangForm.kodeProject = '';
            }
        }
        if (this.whRekapPrjFilter?.kodeProject && this.whRekapPrjFilter.kodeProject !== 'ALL' && !this.masterProject.some(p => p.kodeProject === this.whRekapPrjFilter.kodeProject)) {
            this.whRekapPrjFilter.kodeProject = '';
        }
        if (this.finTxFilter?.project && !['ALL', 'GENERAL'].includes(this.finTxFilter.project) && !this.masterProject.some(p => p.kodeProject === this.finTxFilter.project)) {
            this.finTxFilter.project = 'ALL';
        }
    },

    applyDeltaTableData(deltaMap) {
        if (!deltaMap || typeof deltaMap !== 'object') return false;
        const orderedTables = [
            'master_projects', 'warehouses', 'subconts', 'subcont_rates',
            ...Object.keys(deltaMap).filter(t => !['master_projects', 'warehouses', 'subconts', 'subcont_rates'].includes(t))
        ];

        const restricted = typeof this.isRegionRestricted === 'function' ? this.isRegionRestricted() : false;
        let hasAnyChange = false;
        const fallbackFullTables = [];

        orderedTables.forEach((tbl) => {
            const rows = deltaMap[tbl];
            if (!Array.isArray(rows) || rows.length === 0) return;

            if (restricted && (tbl === 'subconts' || tbl === 'subcont_rates')) {
                fallbackFullTables.push(tbl);
                return;
            }

            const meta = this.TABLE_SYNC_META[tbl];
            if (!meta) return;

            rows.forEach((r) => {
                if (!r) return;
                hasAnyChange = true;
                if (r.deleted_at) {
                    this.applyRealtimePayload(tbl, {
                        eventType: 'DELETE',
                        old: { [meta.pkDb]: r[meta.pkDb] }
                    }, true);
                } else {
                    this.applyRealtimePayload(tbl, {
                        eventType: 'UPDATE',
                        new: r
                    }, true);
                }
            });
        });

        if (fallbackFullTables.length > 0) {
            this.pullTablesFromSupabase(fallbackFullTables, false, true).catch(() => {});
        }
        if (hasAnyChange) {
            if (deltaMap.master_projects && typeof this.sortProjectsNewestFirst === 'function') {
                this.masterProject = this.sortProjectsNewestFirst(this.masterProject);
            }
            if (deltaMap.project_permit_logs || deltaMap.project_snd_logs || deltaMap.master_projects) {
                this.reconcileProjectPermitSndFromLogs();
            }
            if (deltaMap.project_doc_logs || deltaMap.project_doc_status) {
                this.reconcileProjectDocFromLogs();
            }
            this.applyMitraSubcontScope();
            this.reconcileActiveSelections();
            if (typeof this.invalidateMemo === 'function') {
                this.invalidateMemo();
            }
            this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
            this.scheduleIconRefresh();
        }
        return hasAnyChange;
    },

    async pullTablesFromSupabase(tableNames, showFeedback = false, forceFull = false) {
        if (!supabaseClient || !Array.isArray(tableNames) || tableNames.length === 0) return false;

        if (window._acmActivePullPromise) {
            try { await window._acmActivePullPromise; } catch (_) {}
        }

        const isFullPull = tableNames.length >= this.getRequiredSyncTablesForRole().length;
        const restricted = typeof this.isRegionRestricted === 'function' ? this.isRegionRestricted() : false;
        const cursors = this._tableCursors || {};

        const runPull = async () => {
            this.isSyncingSupabase = true;
            this.supabaseSyncStatus = 'Syncing';
            try {
                const results = await Promise.all(
                    tableNames.map(async (tbl) => {
                        try {
                            const meta = this.TABLE_SYNC_META?.[tbl];
                            const hasLocalArr = meta && Array.isArray(this[meta.prop]);
                            const canDelta = !forceFull
                                && this._supportsIncrementalSync !== false
                                && Boolean(cursors[tbl])
                                && hasLocalArr
                                && !(restricted && (tbl === 'subconts' || tbl === 'subcont_rates'));

                            let sinceIso = '';
                            if (canDelta) {
                                const ms = Date.parse(cursors[tbl]);
                                if (!isNaN(ms)) {
                                    sinceIso = new Date(Math.max(0, ms - 5000)).toISOString();
                                }
                            }
                            const res = await this.fetchTableRows(tbl, sinceIso);
                            return { tbl, ...res };
                        } catch (err) {
                            return { tbl, data: null, error: err };
                        }
                    })
                );

                const fullResMap = {};
                const deltaResMap = {};
                const failedTables = [];
                const truncatedTables = [];
                let anyTableSucceeded = false;
                let totalDeltaRows = 0;

                if (!this._tableCursors) this._tableCursors = {};

                results.forEach((res) => {
                    if (res.error) {
                        failedTables.push({ table: res.tbl, message: res.error.message || String(res.error) });
                        console.warn(`[Supabase Pull] Tabel "${res.tbl}" gagal dimuat:`, res.error);
                    } else {
                        anyTableSucceeded = true;
                        const rows = Array.isArray(res.data) ? res.data : [];
                        if (res.maxSyncUpdatedAt) {
                            this._tableCursors[res.tbl] = res.maxSyncUpdatedAt;
                        }
                        if (res.mode === 'delta') {
                            if (rows.length > 0) {
                                deltaResMap[res.tbl] = rows;
                                totalDeltaRows += rows.length;
                            }
                        } else {
                            fullResMap[res.tbl] = rows.filter(r => !r?.deleted_at);
                        }
                        if (res.truncated) truncatedTables.push(res.tbl);
                    }
                });

                if (truncatedTables.length > 0 && showFeedback) {
                    this.showToast('Peringatan: Data pada ' + truncatedTables.join(', ') + ' sangat besar (mencapai batas tarik). Pertimbangkan arsip data lama.');
                }

                if (isFullPull) {
                    const extTables = ['warehouses', 'warehouse_transactions', 'spk_documents', 'ba_rekon_documents', 'client_ba_rekon_documents', 'project_permit_logs', 'project_snd_logs', 'project_doc_logs', 'finance_transactions', 'reimbursements'];
                    this.missingExtensionTables = failedTables
                        .filter(f => extTables.includes(f.table))
                        .map(f => f.table);
                }

                if (!anyTableSucceeded && failedTables.length > 0) {
                    throw new Error(failedTables[0].message);
                }
                if (!this.isLoggedIn) return false;

                const hasFullTables = Object.keys(fullResMap).length > 0;
                const hasDeltaTables = totalDeltaRows > 0;

                if (hasFullTables) {
                    this.applyPulledTableData(fullResMap);
                }
                if (hasDeltaTables) {
                    this.applyDeltaTableData(deltaResMap);
                }
                if (hasFullTables || hasDeltaTables) {
                    this.saveLocalSnapshot(fullResMap, deltaResMap).catch(() => {});
                }

                const criticalErrors = failedTables.filter(f => ['master_projects', 'subconts'].includes(f.table));
                if (criticalErrors.length > 0) {
                    this.showToast('Gagal memuat ' + criticalErrors.map(e => e.table).join(', ') + ': ' + criticalErrors[0].message);
                } else if (showFeedback) {
                    const msg = hasFullTables
                        ? ('Data terbaru (' + this.userRegion() + ') berhasil ditarik dari Supabase!')
                        : (totalDeltaRows > 0
                            ? ('Sinkron cepat: ' + totalDeltaRows + ' perubahan baru diperbarui!')
                            : 'Data sudah paling baru (0 perubahan).');
                    this.showToast(msg);
                }

                this.supabaseReady = true;
                this.supabaseSyncStatus = failedTables.length > 0 ? 'Partial' : 'Connected';
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                if (hasFullTables || hasDeltaTables) {
                    this.scheduleIconRefresh();
                }
                return true;
            } catch (err) {
                console.error('Supabase pull error:', err);
                this.supabaseSyncStatus = 'Error';
                if (showFeedback) {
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

    _openIdbCache() {
        return new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') return resolve(null);
            try {
                const req = indexedDB.open('acm_erp_cache_v1', 1);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains('snapshots')) {
                        db.createObjectStore('snapshots');
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
    },

    async saveLocalSnapshot(fullMap, deltaMap = null) {
        if (!this.currentUserId) return;
        const hasFull = fullMap && typeof fullMap === 'object' && Object.keys(fullMap).length > 0;
        const hasDelta = deltaMap && typeof deltaMap === 'object' && Object.keys(deltaMap).length > 0;
        if (!hasFull && !hasDelta) return;

        const db = await this._openIdbCache();
        if (!db) return;
        try {
            const key = this.getActiveWorkspaceId() + ':' + this.currentUserId;
            const existing = await new Promise((res) => {
                const readTx = db.transaction('snapshots', 'readonly');
                const g = readTx.objectStore('snapshots').get(key);
                g.onsuccess = () => res(g.result || {});
                g.onerror = () => res({});
            });

            const nextSnap = { ...existing, ...(fullMap || {}) };
            if (hasDelta) {
                Object.keys(deltaMap).forEach((tbl) => {
                    const deltaRows = deltaMap[tbl];
                    const pkDb = this.TABLE_SYNC_META?.[tbl]?.pkDb || 'id';
                    if (!Array.isArray(deltaRows) || deltaRows.length === 0) return;

                    const baseArr = Array.isArray(nextSnap[tbl]) ? nextSnap[tbl] : [];
                    const rowMap = new Map();
                    baseArr.forEach(r => {
                        if (r && r[pkDb] !== undefined && r[pkDb] !== null && !r.deleted_at) {
                            rowMap.set(String(r[pkDb]), r);
                        }
                    });
                    deltaRows.forEach(r => {
                        if (!r || r[pkDb] === undefined || r[pkDb] === null) return;
                        const k = String(r[pkDb]);
                        if (r.deleted_at) rowMap.delete(k);
                        else rowMap.set(k, r);
                    });
                    nextSnap[tbl] = Array.from(rowMap.values());
                });
            }

            nextSnap._tableCursors = { ...(existing._tableCursors || {}), ...(this._tableCursors || {}) };
            nextSnap._savedAt = Date.now();

            await new Promise((res) => {
                const writeTx = db.transaction('snapshots', 'readwrite');
                writeTx.objectStore('snapshots').put(nextSnap, key);
                writeTx.oncomplete = () => res(true);
                writeTx.onerror = () => res(false);
            });
        } catch (_) {}
    },

    async loadLocalSnapshot() {
        if (!this.currentUserId) return false;
        const db = await this._openIdbCache();
        if (!db) return false;
        try {
            const key = this.getActiveWorkspaceId() + ':' + this.currentUserId;
            const snap = await new Promise((res) => {
                const tx = db.transaction('snapshots', 'readonly');
                const g = tx.objectStore('snapshots').get(key);
                g.onsuccess = () => res(g.result || null);
                g.onerror = () => res(null);
            });
            if (snap && typeof snap === 'object') {
                const { _savedAt, _tableCursors, ...tablesOnly } = snap;
                if (_tableCursors && typeof _tableCursors === 'object') {
                    this._tableCursors = { ..._tableCursors };
                }
                if (Object.keys(tablesOnly).length > 0) {
                    this.applyPulledTableData(tablesOnly);
                    return true;
                }
            }
        } catch (_) {}
        return false;
    },

    async clearLocalSnapshot() {
        const db = await this._openIdbCache();
        if (!db) return;
        try {
            const tx = db.transaction('snapshots', 'readwrite');
            tx.objectStore('snapshots').clear();
        } catch (_) {}
    },

    async pullFromSupabase(showFeedback = false, forceFull = false) {
        const allTables = this.getRequiredSyncTablesForRole();
        if (showFeedback || forceFull || allTables.length <= 10) {
            const ok = await this.pullTablesFromSupabase(allTables, showFeedback, forceFull);
            return ok;
        }
        const heavyBgTables = new Set([
            'khs_items', 'khs_versions', 'subcont_rates', 'adendum_logs',
            'waspang_logs', 'master_barang', 'warehouse_transactions',
            'rekon_materials', 'project_doc_logs', 'project_permit_logs', 'project_snd_logs'
        ]);
        const coreTables = allTables.filter(t => !heavyBgTables.has(t));
        const bgTables = allTables.filter(t => heavyBgTables.has(t));

        const ok = await this.pullTablesFromSupabase(coreTables, false, false);
        if (ok && bgTables.length > 0 && this.isLoggedIn) {
            setTimeout(() => {
                if (this.isLoggedIn) this.pullTablesFromSupabase(bgTables, false, false);
            }, 120);
        }
        return ok;
    },

    subscribeSupabaseRealtime() {
        if (!supabaseClient) return;
        try {
            if (this.supabaseRealtimeChannel) {
                supabaseClient.removeChannel(this.supabaseRealtimeChannel);
            }

            this._dirtyTables = {};
            const activeTables = this.getRequiredSyncTablesForRole();
            let channel = supabaseClient.channel('acm-erp-relational-live');

            activeTables.forEach((tbl) => {
                channel = channel.on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: tbl },
                    (payload) => {
                        if (this.isLocalPushing || !this.isLoggedIn) return;
                        const patched = this.applyRealtimePayload(tbl, payload);
                        if (patched) return;

                        this._dirtyTables[tbl] = true;
                        if (this._realtimePullTimer) clearTimeout(this._realtimePullTimer);
                        this._realtimePullTimer = setTimeout(() => {
                            if (this.isLocalPushing || !this.isLoggedIn) return;
                            const tablesToPull = Object.keys(this._dirtyTables || {});
                            this._dirtyTables = {};
                            if (tablesToPull.length > 0) {
                                this.pullTablesFromSupabase(tablesToPull, false);
                            }
                        }, 800);
                    }
                );
            });

            channel = channel.on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'user_profiles' },
                (payload) => {
                    if (!this.isLoggedIn) return;
                    const row = payload.new;
                    if (row && row.id === this.currentUserId) {
                        if (row.is_active === false) {
                            this.logout();
                            return;
                        }
                        if (row.role) this.currentRole = row.role.trim();
                        if (typeof this.parseUserAllowedMenusField === 'function') {
                            this.userAllowedMenus = this.parseUserAllowedMenusField(row.allowed_menus);
                        }
                        if (typeof this.invalidateMemo === 'function') this.invalidateMemo();
                        if (!this.canAccessTab(this.currentTab)) {
                            this.redirectDefaultTabByRole();
                        }
                        this.pullFromSupabase(false);
                        this.scheduleIconRefresh();
                    }
                    if (this.getNormalizedRoleKey() === 'SUPER_ADMIN' && this.currentTab === 'admin-users' && !this.usersSavingId) {
                        this.loadUsersList(false);
                    }
                }
            );

            this.supabaseRealtimeChannel = channel.subscribe();
        } catch (err) {
            console.warn('Supabase Realtime warning:', err);
        }
    },

    openSupabaseConfigModal() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'R')) {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat mengelola konfigurasi.');
            return;
        }
        this.modalTitle = 'Koneksi & Sinkronisasi Database Supabase';
        this.activeModal = 'supabase-config';
        this.scheduleIconRefresh();
    },

    async saveSupabaseConfig() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'U')) {
            this.showToast('Akses ditolak: Anda tidak memiliki izin mengubah konfigurasi.');
            return;
        }
        const url = (this.supaConfigForm.url || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '') || '').trim();
        const key = (this.supaConfigForm.anonKey || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '') || '').trim();
        if (!url || !key) {
            this.showToast('URL dan Anon Key Supabase wajib diisi.');
            return;
        }
        supabaseClient = createSupabaseInstance(url, key);
        const ok = await this.pullFromSupabase(true);
        if (ok) {
            this.subscribeSupabaseRealtime();
            this.activeModal = '';
        }
    },

    disconnectSupabase() {
        if (this.isLoggedIn && !this.canPerm('admin_config', 'D')) {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat memutuskan koneksi.');
            return;
        }
        if (this.supabaseRealtimeChannel && supabaseClient) {
            supabaseClient.removeChannel(this.supabaseRealtimeChannel);
            this.supabaseRealtimeChannel = null;
        }
        supabaseClient = null;
        this.supabaseReady = false;
        this.supabaseSyncStatus = 'Disconnected';
        this.lastSupabaseSync = '';
        this.showToast('Koneksi Supabase diputuskan.');
    },

    async manualSyncSupabase(forceFull = false) {
        await this.pullFromSupabase(true, Boolean(forceFull));
    },

    copySupabaseSetupSql() {
        const el = document.getElementById('supaSetupSqlPre');
        if (!el) return;
        navigator.clipboard.writeText(el.textContent || '')
            .then(() => this.showToast('Skrip SQL berhasil disalin ke clipboard!'))
            .catch(() => this.showToast('Silakan blok & salin manual skrip SQL di kotak.'));
    }
};
