(function () {
    const relationalHelper = {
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
            if (!window.supabaseClient || !projectObj || !projectObj.kodeProject) return false;
            this.isSyncingSupabase = true;
            this.isLocalPushing = true;
            this.supabaseSyncStatus = 'Syncing';
            try {
                const dbRow = this.mapProjectToDb(projectObj);
                const { data, error } = await window.supabaseClient
                    .from('master_projects')
                    .upsert(dbRow, { onConflict: 'kode_project' })
                    .select();

                if (error) throw error;
                if (!data || data.length === 0) {
                    throw new Error('Perubahan master_projects tidak tersimpan. Periksa policy RLS tabel master_projects.');
                }

                if (oldKodeProject && oldKodeProject !== projectObj.kodeProject) {
                    const { error: delOldErr } = await window.supabaseClient
                        .from('master_projects')
                        .delete()
                        .eq('kode_project', oldKodeProject);
                    if (delOldErr) throw delOldErr;
                }

                this.supabaseReady = true;
                this.supabaseSyncStatus = 'Connected';
                this.lastSupabaseSync = new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                }) + ' WIB';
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
        }
    };

    window.ACM_Relational = relationalHelper;
    if (window.ACM_State) {
        Object.assign(window.ACM_State, relationalHelper);
    }
})();
