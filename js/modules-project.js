(function () {
    const projectModule = {
        getProjectByCode(code) {
            return (this.masterProject || []).find(p => p.kodeProject === code) || null;
        },

        getSubcontName(id) {
            const sub = (this.subcontractors || []).find(s => s.id === id);
            return sub ? (sub.name || id) : id;
        },

        openNewProjectModal() {
            this.modalTitle = 'Input Project Baru (Multi-Subcont & Versi KHS)';
            const defClient = (this.clients && this.clients[0] && this.clients[0].id) || 'CLI-YOFC';
            const defVers = ((this.khsVersions || []).find(v => v.clientId === defClient && v.isDefault) || {}).id || '';
            const today = new Date().toISOString().split('T')[0];
            this.formProject = {
                masa: today,
                kodeProject: '',
                noPO: '',
                clientId: defClient,
                khsVersionId: defVers,
                region: 'Palembang',
                projectName: '',
                subcontIds: []
            };
            this.activeModal = 'project';
        },

        async saveNewProject() {
            const kode = (this.formProject.kodeProject || '').trim();
            if (!kode) {
                if (typeof this.showToast === 'function') this.showToast('Kode Project wajib diisi.');
                return;
            }
            if ((this.masterProject || []).some(p => p.kodeProject === kode)) {
                if (typeof this.showToast === 'function') this.showToast('Kode Project "' + kode + '" sudah terdaftar.');
                return;
            }

            const payload = {
                ...this.formProject,
                masa: this.formProject.masa || '',
                kodeProject: kode,
                subcontIds: [...(this.formProject.subcontIds || [])]
            };

            if (typeof this.saveMasterProjectToSupabase === 'function' && window.supabaseClient) {
                const saved = await this.saveMasterProjectToSupabase(payload);
                if (!saved) return;
            }

            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            this.masterProject.unshift(payload);
            this.selectedBoqProject = kode;

            const subNames = payload.subcontIds.map(id => this.getSubcontName(id)).join(', ') || 'Belum ditentukan';
            if (!Array.isArray(this.notifications)) this.notifications = [];
            this.notifications.unshift({
                id: 'NTF-' + Date.now(),
                type: 'NEW_PROJECT',
                title: 'Project Baru Diinput: ' + payload.projectName,
                nominal: 0,
                detail: 'Masa: ' + (payload.masa || '-') + ' • Kode: ' + kode + ' • PO: ' + (payload.noPO || '-') + ' • Tim Subcont: ' + subNames,
                timestamp: 'Baru saja',
                isRead: false
            });

            if (typeof this.saveLocalState === 'function') this.saveLocalState();
            this.activeModal = '';
            if (typeof this.showToast === 'function') {
                this.showToast('Project baru tersimpan di Supabase & notifikasi dikirim ke Accounting!');
            }
            if (this.$nextTick) {
                this.$nextTick(() => {
                    if (window.lucide) lucide.createIcons();
                });
            }
        },

        openEditProjectModal(prj) {
            if (!prj) return;
            this.modalTitle = 'Edit Kode Project & No PO (' + prj.kodeProject + ')';
            this.formEditProject = {
                oldKodeProject: prj.kodeProject,
                oldNoPO: prj.noPO || '',
                masa: prj.masa || '',
                kodeProject: prj.kodeProject,
                noPO: prj.noPO || '',
                region: prj.region || '',
                projectName: prj.projectName || ''
            };
            this.activeModal = 'edit-project';
            if (this.$nextTick) {
                this.$nextTick(() => {
                    if (window.lucide) lucide.createIcons();
                });
            }
        },

        async saveEditProject() {
            const oldCode = this.formEditProject.oldKodeProject;
            const newCode = (this.formEditProject.kodeProject || '').trim();
            const oldPO = this.formEditProject.oldNoPO;
            const newMasa = (this.formEditProject.masa || '').trim();
            const newPO = (this.formEditProject.noPO || '').trim();
            const newRegion = (this.formEditProject.region || '').trim();
            const newName = (this.formEditProject.projectName || '').trim();

            if (!newCode) {
                if (typeof this.showToast === 'function') this.showToast('Kode Project tidak boleh kosong.');
                return;
            }
            if (newCode !== oldCode && (this.masterProject || []).some(p => p.kodeProject === newCode)) {
                if (typeof this.showToast === 'function') {
                    this.showToast('Kode Project "' + newCode + '" sudah digunakan project lain!');
                }
                return;
            }

            const prj = this.getProjectByCode(oldCode);
            if (!prj) return;

            const updatedPrj = {
                ...prj,
                masa: newMasa,
                kodeProject: newCode,
                noPO: newPO,
                region: newRegion,
                projectName: newName
            };

            if (typeof this.saveMasterProjectToSupabase === 'function' && window.supabaseClient) {
                const saved = await this.saveMasterProjectToSupabase(updatedPrj, newCode !== oldCode ? oldCode : '');
                if (!saved) return;
            }

            prj.masa = newMasa;
            prj.kodeProject = newCode;
            prj.noPO = newPO;
            prj.region = newRegion;
            prj.projectName = newName;

            if (newCode !== oldCode) {
                (this.projectBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.subcontBoqLines || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.adendumLogs || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.rekonMaterials || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
                (this.waspangLogs || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.subcontInvoices || []).forEach(x => { if (x.kodeProject === oldCode) { x.kodeProject = newCode; x.projectName = newName; } });
                (this.projectDocStatus || []).forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });

                if (this.selectedBoqProject === oldCode) this.selectedBoqProject = newCode;
                if (this.selectedRekonProject === oldCode) this.selectedRekonProject = newCode;
                if (this.waspangForm && this.waspangForm.kodeProject === oldCode) this.waspangForm.kodeProject = newCode;
            }

            if (oldPO && newPO !== oldPO) {
                (this.clientInvoices || []).forEach(inv => {
                    if (inv.noPO === oldPO) {
                        inv.noPO = newPO;
                        inv.lokasiPekerjaan = newName;
                        inv.area = newRegion;
                    }
                });
            }

            if (typeof this.saveLocalState === 'function') this.saveLocalState();
            this.activeModal = '';
            if (typeof this.showToast === 'function') {
                this.showToast('Data Project & Masa berhasil diperbarui di Supabase!');
            }
            if (this.$nextTick) {
                this.$nextTick(() => {
                    if (window.lucide) lucide.createIcons();
                });
            }
        },

        exportMasterProjectCsv() {
            const headers = ['Masa', 'Kode Project', 'No PO', 'Client ID', 'KHS Version ID', 'Region', 'Nama Project', 'Subcont IDs'];
            const rows = (this.masterProject || []).map(p => [
                p.masa || '',
                p.kodeProject || '',
                p.noPO || '',
                p.clientId || '',
                p.khsVersionId || '',
                p.region || '',
                p.projectName || '',
                Array.isArray(p.subcontIds) ? p.subcontIds.join('|') : ''
            ]);

            const escapeCsv = (val) => {
                const str = String(val ?? '');
                return /[",
]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
            };

            const csvContent = [headers, ...rows]
                .map(r => r.map(escapeCsv).join(','))
                .join('
');

            const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `master-project-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            if (typeof this.showToast === 'function') {
                this.showToast('Export CSV Master Project (termasuk kolom Masa) berhasil.');
            }
        },

        async importMasterProjectCsv(event) {
            const file = event && event.target && event.target.files && event.target.files[0];
            if (!file) return;

            const text = await file.text();
            const lines = text.split(/?
/).filter(l => l.trim() !== '');
            if (lines.length < 2) {
                if (typeof this.showToast === 'function') this.showToast('File CSV kosong atau tidak memiliki data.');
                return;
            }

            const parseLine = (line) => {
                const result = [];
                let cur = '';
                let inQuotes = false;
                for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (ch === '"') {
                        if (inQuotes && line[i + 1] === '"') {
                            cur += '"';
                            i++;
                        } else {
                            inQuotes = !inQuotes;
                        }
                    } else if (ch === ',' && !inQuotes) {
                        result.push(cur.trim());
                        cur = '';
                    } else {
                        cur += ch;
                    }
                }
                result.push(cur.trim());
                return result;
            };

            const rawHeaders = parseLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, '_'));
            const idxMasa = rawHeaders.indexOf('masa');
            const idxKode = rawHeaders.findIndex(h => ['kode_project', 'kode', 'project_code'].includes(h));
            const idxPo = rawHeaders.findIndex(h => ['no_po', 'po'].includes(h));
            const idxClient = rawHeaders.findIndex(h => ['client_id', 'client'].includes(h));
            const idxKhs = rawHeaders.findIndex(h => ['khs_version_id', 'khs'].includes(h));
            const idxRegion = rawHeaders.findIndex(h => ['region', 'area', 'wilayah'].includes(h));
            const idxName = rawHeaders.findIndex(h => ['nama_project', 'project_name', 'nama'].includes(h));
            const idxSubcont = rawHeaders.findIndex(h => ['subcont_ids', 'subcont'].includes(h));

            if (idxKode === -1) {
                if (typeof this.showToast === 'function') {
                    this.showToast('Kolom "Kode Project" tidak ditemukan pada CSV.');
                }
                event.target.value = '';
                return;
            }

            const normalizeDate = (val) => {
                if (!val) return '';
                if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
                const d = new Date(val);
                return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
            };

            if (!Array.isArray(this.masterProject)) this.masterProject = [];
            let importedCount = 0;

            for (let i = 1; i < lines.length; i++) {
                const cols = parseLine(lines[i]);
                const kodeProject = cols[idxKode] || '';
                if (!kodeProject) continue;

                const masa = idxMasa >= 0 ? normalizeDate(cols[idxMasa]) : '';
                const noPO = idxPo >= 0 ? (cols[idxPo] || '') : '';
                const clientId = idxClient >= 0 ? (cols[idxClient] || ((this.clients && this.clients[0] && this.clients[0].id) || 'CLI-YOFC')) : ((this.clients && this.clients[0] && this.clients[0].id) || 'CLI-YOFC');
                const khsVersionId = idxKhs >= 0 ? (cols[idxKhs] || '') : '';
                const region = idxRegion >= 0 ? (cols[idxRegion] || '') : '';
                const projectName = idxName >= 0 ? (cols[idxName] || kodeProject) : kodeProject;
                const subcontIds = idxSubcont >= 0 && cols[idxSubcont]
                    ? cols[idxSubcont].split(/[|;]/).map(s => s.trim()).filter(Boolean)
                    : [];

                const existing = this.masterProject.find(p => p.kodeProject === kodeProject);
                const item = {
                    ...(existing || {}),
                    masa: masa || (existing && existing.masa) || '',
                    kodeProject,
                    noPO,
                    clientId,
                    khsVersionId,
                    region,
                    projectName,
                    subcontIds: subcontIds.length ? subcontIds : ((existing && existing.subcontIds) || [])
                };

                if (existing) {
                    Object.assign(existing, item);
                } else {
                    this.masterProject.unshift(item);
                }

                if (typeof this.saveMasterProjectToSupabase === 'function' && window.supabaseClient) {
                    await this.saveMasterProjectToSupabase(item);
                }
                importedCount++;
            }

            if (typeof this.saveLocalState === 'function') this.saveLocalState();
            event.target.value = '';
            if (typeof this.showToast === 'function') {
                this.showToast(`${importedCount} data Master Project (termasuk Masa) berhasil diimpor & disinkronkan.`);
            }
            if (this.$nextTick) {
                this.$nextTick(() => {
                    if (window.lucide) lucide.createIcons();
                });
            }
        }
    };

    window.ACM_ProjectModule = projectModule;
    if (window.ACM_State) {
        Object.assign(window.ACM_State, projectModule);
    }
})();
