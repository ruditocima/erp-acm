// Modul BoQ RAB, Adendum & Kalkulasi Margin Project (acm-erp/js/modules/boq-finance.js)
window.BoQFinance = {
    activeProjectId: null,

    render() {
        const container = document.getElementById('view-boq-finance');
        if (!container) return;
        const projects = window.AppState.data.projects || [];
        const logs = window.AppState.data.adendumLogs || [];

        container.innerHTML = `
            <div class="card" style="margin-bottom:20px;">
                <div class="card-header">
                    <h2 style="margin:0;">RAB BoQ & Analisis Margin Project</h2>
                    <p style="margin:4px 0 0; color:#64748b; font-size:0.9rem;">Perbandingan nilai kontrak Owner vs biaya Subcont berdasarkan volume kontrak dan aktual rekon.</p>
                </div>
                <div class="table-responsive" style="margin-top:15px;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>No. PO</th>
                                <th>Project</th>
                                <th>Kontrak Owner</th>
                                <th>Biaya Subcont</th>
                                <th>Gross Margin</th>
                                <th>Margin (%)</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${projects.length === 0 ? '<tr><td colspan="7" style="text-align:center; padding:20px;">Belum ada project.</td></tr>' : 
                            projects.map(p => {
                                const totOwner = (p.boq || []).reduce((s, b) => s + (b.volKontrak * b.hargaOwner), 0);
                                const totSub = (p.boq || []).reduce((s, b) => s + (b.volKontrak * b.hargaSubcont), 0);
                                const margin = totOwner - totSub;
                                const pct = totOwner > 0 ? ((margin / totOwner) * 100).toFixed(1) : 0;
                                return `
                                    <tr>
                                        <td><strong>${p.noPo}</strong></td>
                                        <td>${p.namaProject}</td>
                                        <td>${window.Utils.formatRupiah(totOwner)}</td>
                                        <td>${window.Utils.formatRupiah(totSub)}</td>
                                        <td><strong>${window.Utils.formatRupiah(margin)}</strong></td>
                                        <td><span class="badge ${margin >= 0 ? 'badge-success' : 'badge-danger'}">${pct}%</span></td>
                                        <td>
                                            <button class="btn btn-sm btn-primary" onclick="window.BoQFinance.openBoQModal('${p.id}')">Edit BoQ / Adendum</button>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <h3 style="margin-top:0;">Riwayat Log Adendum Volume / Item</h3>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Waktu</th>
                                <th>No. PO</th>
                                <th>Item KHS</th>
                                <th>Perubahan</th>
                                <th>Keterangan / Alasan</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${logs.length === 0 ? '<tr><td colspan="5" style="text-align:center; padding:15px;">Belum ada catatan adendum.</td></tr>' : 
                            logs.slice().reverse().map(l => `
                                <tr>
                                    <td>${l.tanggal}</td>
                                    <td>${l.noPo}</td>
                                    <td>${l.kodeItem}</td>
                                    <td>${l.perubahan}</td>
                                    <td>${l.alasan}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    openBoQModal(projectId) {
        this.activeProjectId = projectId;
        const p = window.AppState.data.projects.find(x => x.id === projectId);
        if (!p) return;
        const khsList = window.AppState.data.khs || [];

        const html = `
            <div>
                <p style="margin-top:0;">Project: <strong>${p.noPo} - ${p.namaProject}</strong></p>
                <form onsubmit="window.BoQFinance.addBoQItem(event)" style="background:#f8fafc; padding:12px; border-radius:6px; margin-bottom:15px;">
                    <div style="display:grid; grid-template-columns:2fr 1fr 1fr; gap:10px; align-items:end;">
                        <div class="form-group" style="margin:0;">
                            <label>Pilih Item Master KHS</label>
                            <select name="khsId" class="form-control" required>
                                <option value="">-- Pilih Item KHS --</option>
                                ${khsList.map(k => `<option value="${k.id}">${k.kode} - ${k.uraian} (${k.satuan})</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label>Volume Kontrak</label>
                            <input type="number" step="0.01" name="volKontrak" class="form-control" required min="0.01" placeholder="0">
                        </div>
                        <button type="submit" class="btn btn-primary">+ Tambah Item</button>
                    </div>
                    <div class="form-group" style="margin-top:8px; margin-bottom:0;">
                        <input type="text" name="alasan" class="form-control" placeholder="Catatan adendum (opsional jika penambahan baru)...">
                    </div>
                </form>

                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Kode</th>
                                <th>Uraian</th>
                                <th>Sat</th>
                                <th>Vol Kontrak</th>
                                <th>Vol Rekon</th>
                                <th>Subtotal Owner</th>
                                <th>Subtotal Subcont</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${(p.boq || []).length === 0 ? '<tr><td colspan="8" style="text-align:center;">Belum ada item BoQ.</td></tr>' : 
                            (p.boq || []).map((b, idx) => `
                                <tr>
                                    <td>${b.kode}</td>
                                    <td>${b.uraian}</td>
                                    <td>${b.satuan}</td>
                                    <td>
                                        <input type="number" step="0.01" value="${b.volKontrak}" style="width:75px;" 
                                            onchange="window.BoQFinance.updateVolume(${idx}, this.value)">
                                    </td>
                                    <td>${b.volAktual || 0}</td>
                                    <td>${window.Utils.formatRupiah(b.volKontrak * b.hargaOwner)}</td>
                                    <td>${window.Utils.formatRupiah(b.volKontrak * b.hargaSubcont)}</td>
                                    <td>
                                        <button class="btn btn-sm btn-danger" onclick="window.BoQFinance.removeBoQItem(${idx})">Hapus</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align:right; margin-top:15px;">
                    <button class="btn btn-secondary" onclick="window.App.closeModal()">Tutup</button>
                </div>
            </div>
        `;
        window.App.openModal('Kelola BoQ & Adendum Project', html);
    },

    addBoQItem(e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const khsId = fd.get('khsId');
        const vol = Number(fd.get('volKontrak'));
        const alasan = fd.get('alasan').trim() || 'Penambahan item BoQ awal / adendum';

        const p = window.AppState.data.projects.find(x => x.id === this.activeProjectId);
        const khs = window.AppState.data.khs.find(x => x.id === khsId);
        if (!p || !khs) return;

        p.boq = p.boq || [];
        p.boq.push({
            khsId: khs.id,
            kode: khs.kode,
            uraian: khs.uraian,
            satuan: khs.satuan,
            hargaOwner: khs.hargaOwner,
            hargaSubcont: khs.hargaSubcont,
            volKontrak: vol,
            volAktual: 0
        });

        window.AppState.data.adendumLogs = window.AppState.data.adendumLogs || [];
        window.AppState.data.adendumLogs.push({
            tanggal: new Date().toLocaleString('id-ID'),
            noPo: p.noPo,
            kodeItem: khs.kode,
            perubahan: `Tambah Vol: ${vol} ${khs.satuan}`,
            alasan: alasan
        });

        window.AppState.save();
        this.openBoQModal(this.activeProjectId);
        this.render();
        if (window.ProjectModule) window.ProjectModule.render();
    },

    updateVolume(idx, newVol) {
        const p = window.AppState.data.projects.find(x => x.id === this.activeProjectId);
        if (!p || !p.boq[idx]) return;
        const oldVol = p.boq[idx].volKontrak;
        const val = Number(newVol);
        if (val < 0) return;

        p.boq[idx].volKontrak = val;
        window.AppState.data.adendumLogs = window.AppState.data.adendumLogs || [];
        window.AppState.data.adendumLogs.push({
            tanggal: new Date().toLocaleString('id-ID'),
            noPo: p.noPo,
            kodeItem: p.boq[idx].kode,
            perubahan: `Revisi Vol: ${oldVol} -> ${val}`,
            alasan: 'Perubahan volume BoQ / Adendum'
        });

        window.AppState.save();
        this.openBoQModal(this.activeProjectId);
        this.render();
        if (window.ProjectModule) window.ProjectModule.render();
    },

    removeBoQItem(idx) {
        if (!confirm('Hapus item ini dari BoQ project?')) return;
        const p = window.AppState.data.projects.find(x => x.id === this.activeProjectId);
        if (!p) return;
        const removed = p.boq.splice(idx, 1)[0];
        window.AppState.data.adendumLogs.push({
            tanggal: new Date().toLocaleString('id-ID'),
            noPo: p.noPo,
            kodeItem: removed.kode,
            perubahan: 'Hapus Item BoQ',
            alasan: 'Penghapusan item dari RAB'
        });
        window.AppState.save();
        this.openBoQModal(this.activeProjectId);
        this.render();
    }
};
