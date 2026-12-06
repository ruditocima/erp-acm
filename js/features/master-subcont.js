// Modul Master Subkontraktor / Mitra (acm-erp/js/modules/master-subcont.js)
window.MasterSubcont = {
    render() {
        const container = document.getElementById('view-master-subcont');
        if (!container) return;
        const list = window.AppState.data.subconts || [];

        container.innerHTML = `
            <div class="card">
                <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                    <div>
                        <h2 style="margin:0;">Master Mitra / Subkontraktor</h2>
                        <p style="margin:4px 0 0; color:#64748b; font-size:0.9rem;">Database vendor pelaksana lapangan, legalitas NPWP, dan rekening pencairan termin.</p>
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button class="btn btn-secondary" onclick="window.MasterSubcont.exportCSV()">Ekspor CSV</button>
                        <button class="btn btn-primary" onclick="window.MasterSubcont.openModal()">+ Tambah Mitra</button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Kode</th>
                                <th>Nama Perusahaan / Mitra</th>
                                <th>PIC & Kontak</th>
                                <th>NPWP</th>
                                <th>Rekening Bank</th>
                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${list.length === 0 ? '<tr><td colspan="7" style="text-align:center; padding:20px;">Belum ada data mitra subkontraktor.</td></tr>' : 
                            list.map(s => `
                                <tr>
                                    <td><strong>${s.kode}</strong></td>
                                    <td>${s.nama}</td>
                                    <td>${s.pic} <br><small style="color:#64748b;">${s.telepon}</small></td>
                                    <td>${s.npwp || '-'}</td>
                                    <td>${s.bank} - ${s.noRek} <br><small>a.n ${s.atasNama}</small></td>
                                    <td><span class="badge ${s.status === 'Aktif' ? 'badge-success' : 'badge-warning'}">${s.status}</span></td>
                                    <td>
                                        <button class="btn btn-sm btn-secondary" onclick="window.MasterSubcont.openModal('${s.id}')">Edit</button>
                                        <button class="btn btn-sm btn-danger" onclick="window.MasterSubcont.deleteItem('${s.id}')">Hapus</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    openModal(id = null) {
        const item = id ? window.AppState.data.subconts.find(x => x.id === id) : null;
        const title = item ? 'Edit Data Subkontraktor' : 'Tambah Mitra Subkontraktor';
        const html = `
            <form onsubmit="window.MasterSubcont.saveItem(event, '${id || ''}')">
                <div class="form-group">
                    <label>Kode Mitra *</label>
                    <input type="text" name="kode" class="form-control" value="${item ? item.kode : ''}" required placeholder="Contoh: MITRA-001">
                </div>
                <div class="form-group">
                    <label>Nama Perusahaan / Vendor *</label>
                    <input type="text" name="nama" class="form-control" value="${item ? item.nama : ''}" required placeholder="PT / CV / Tim Pelaksana">
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Nama PIC *</label>
                        <input type="text" name="pic" class="form-control" value="${item ? item.pic : ''}" required>
                    </div>
                    <div class="form-group">
                        <label>No. Telepon / WA *</label>
                        <input type="text" name="telepon" class="form-control" value="${item ? item.telepon : ''}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>NPWP</label>
                    <input type="text" name="npwp" class="form-control" value="${item ? item.npwp : ''}" placeholder="00.000.000.0-000.000">
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Nama Bank *</label>
                        <input type="text" name="bank" class="form-control" value="${item ? item.bank : ''}" required placeholder="Mandiri / BCA / BRI">
                    </div>
                    <div class="form-group">
                        <label>Nomor Rekening *</label>
                        <input type="text" name="noRek" class="form-control" value="${item ? item.noRek : ''}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Atas Nama Rekening *</label>
                    <input type="text" name="atasNama" class="form-control" value="${item ? item.atasNama : ''}" required>
                </div>
                <div class="form-group">
                    <label>Status Kemitraan</label>
                    <select name="status" class="form-control">
                        <option value="Aktif" ${item && item.status === 'Aktif' ? 'selected' : ''}>Aktif</option>
                        <option value="Blacklist" ${item && item.status === 'Blacklist' ? 'selected' : ''}>Blacklist</option>
                    </select>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
                    <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
                    <button type="submit" class="btn btn-primary">Simpan Mitra</button>
                </div>
            </form>
        `;
        window.App.openModal(title, html);
    },

    saveItem(e, id) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const payload = {
            id: id || window.Utils.generateId('SUB'),
            kode: fd.get('kode').trim(),
            nama: fd.get('nama').trim(),
            pic: fd.get('pic').trim(),
            telepon: fd.get('telepon').trim(),
            npwp: fd.get('npwp').trim(),
            bank: fd.get('bank').trim(),
            noRek: fd.get('noRek').trim(),
            atasNama: fd.get('atasNama').trim(),
            status: fd.get('status')
        };

        if (id) {
            const idx = window.AppState.data.subconts.findIndex(x => x.id === id);
            if (idx > -1) window.AppState.data.subconts[idx] = payload;
        } else {
            window.AppState.data.subconts.push(payload);
        }
        window.AppState.save();
        window.App.closeModal();
        this.render();
    },

    deleteItem(id) {
        if (!confirm('Hapus data subkontraktor ini?')) return;
        window.AppState.data.subconts = window.AppState.data.subconts.filter(x => x.id !== id);
        window.AppState.save();
        this.render();
    },

    exportCSV() {
        window.Utils.exportToCSV('Master_Subcont_ACM.csv', window.AppState.data.subconts || []);
    }
};
