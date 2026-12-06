// Modul Master KHS & BoQ Pricelist (acm-erp/js/modules/master-khs.js)
window.MasterKHS = {
    render() {
        const container = document.getElementById('view-master-khs');
        if (!container) return;
        const khsList = window.AppState.data.khs || [];
        
        container.innerHTML = `
            <div class="card">
                <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                    <div>
                        <h2 style="margin:0;">Master KHS & Pricelist BoQ</h2>
                        <p style="margin:4px 0 0; color:#64748b; font-size:0.9rem;">Standar harga satuan kontrak utama (Owner) dan pagu maksimal Subkontraktor.</p>
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button class="btn btn-secondary" onclick="window.MasterKHS.exportCSV()">Ekspor CSV</button>
                        <button class="btn btn-primary" onclick="window.MasterKHS.openModal()">+ Tambah Item KHS</button>
                    </div>
                </div>
                <div style="margin-bottom:12px;">
                    <input type="text" id="khs-search" class="form-control" placeholder="Cari kode item atau uraian pekerjaan..." onkeyup="window.MasterKHS.filterTable(this.value)" style="max-width:350px;">
                </div>
                <div class="table-responsive">
                    <table class="data-table" id="table-khs">
                        <thead>
                            <tr>
                                <th>Kode Item</th>
                                <th>Uraian Pekerjaan</th>
                                <th>Satuan</th>
                                <th>Harga Kontrak (Owner)</th>
                                <th>Pagu Subcont</th>
                                <th>Estimasi Margin</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${khsList.length === 0 ? '<tr><td colspan="7" style="text-align:center; padding:20px;">Belum ada data item KHS.</td></tr>' : 
                            khsList.map(item => {
                                const margin = (item.hargaOwner || 0) - (item.hargaSubcont || 0);
                                const marginPct = item.hargaOwner > 0 ? ((margin / item.hargaOwner) * 100).toFixed(1) : 0;
                                return `
                                    <tr>
                                        <td><strong>${item.kode}</strong></td>
                                        <td>${item.uraian}</td>
                                        <td>${item.satuan}</td>
                                        <td>${window.Utils.formatRupiah(item.hargaOwner)}</td>
                                        <td>${window.Utils.formatRupiah(item.hargaSubcont)}</td>
                                        <td><span class="badge ${margin >= 0 ? 'badge-success' : 'badge-danger'}">${window.Utils.formatRupiah(margin)} (${marginPct}%)</span></td>
                                        <td>
                                            <button class="btn btn-sm btn-secondary" onclick="window.MasterKHS.openModal('${item.id}')">Edit</button>
                                            <button class="btn btn-sm btn-danger" onclick="window.MasterKHS.deleteItem('${item.id}')">Hapus</button>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    filterTable(query) {
        const q = query.toLowerCase();
        const rows = document.querySelectorAll('#table-khs tbody tr');
        rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            row.style.display = text.includes(q) ? '' : 'none';
        });
    },

    openModal(id = null) {
        const item = id ? window.AppState.data.khs.find(x => x.id === id) : null;
        const title = item ? 'Edit Item KHS' : 'Tambah Item KHS Baru';
        const html = `
            <form id="form-khs" onsubmit="window.MasterKHS.saveItem(event, '${id || ''}')">
                <div class="form-group">
                    <label>Kode Item KHS *</label>
                    <input type="text" name="kode" class="form-control" value="${item ? item.kode : ''}" required placeholder="Contoh: FO-ADSS-24C">
                </div>
                <div class="form-group">
                    <label>Uraian Pekerjaan *</label>
                    <input type="text" name="uraian" class="form-control" value="${item ? item.uraian : ''}" required placeholder="Contoh: Penarikan Kabel FO ADSS 24 Core">
                </div>
                <div class="form-group">
                    <label>Satuan *</label>
                    <input type="text" name="satuan" class="form-control" value="${item ? item.satuan : ''}" required placeholder="Meter / Titik / Unit / Ls">
                </div>
                <div class="form-group">
                    <label>Harga Satuan Kontrak Owner (Rp) *</label>
                    <input type="number" name="hargaOwner" class="form-control" value="${item ? item.hargaOwner : 0}" required min="0">
                </div>
                <div class="form-group">
                    <label>Pagu Harga Satuan Subcont (Rp) *</label>
                    <input type="number" name="hargaSubcont" class="form-control" value="${item ? item.hargaSubcont : 0}" required min="0">
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
                    <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
                    <button type="submit" class="btn btn-primary">Simpan Data</button>
                </div>
            </form>
        `;
        window.App.openModal(title, html);
    },

    saveItem(e, id) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const payload = {
            id: id || window.Utils.generateId('KHS'),
            kode: fd.get('kode').trim(),
            uraian: fd.get('uraian').trim(),
            satuan: fd.get('satuan').trim(),
            hargaOwner: Number(fd.get('hargaOwner')),
            hargaSubcont: Number(fd.get('hargaSubcont'))
        };

        if (id) {
            const idx = window.AppState.data.khs.findIndex(x => x.id === id);
            if (idx > -1) window.AppState.data.khs[idx] = payload;
        } else {
            window.AppState.data.khs.push(payload);
        }
        window.AppState.save();
        window.App.closeModal();
        this.render();
    },

    deleteItem(id) {
        if (!confirm('Yakin ingin menghapus item KHS ini?')) return;
        window.AppState.data.khs = window.AppState.data.khs.filter(x => x.id !== id);
        window.AppState.save();
        this.render();
    },

    exportCSV() {
        const rows = (window.AppState.data.khs || []).map(x => ({
            Kode: x.kode,
            Uraian: x.uraian,
            Satuan: x.satuan,
            Harga_Owner: x.hargaOwner,
            Pagu_Subcont: x.hargaSubcont
        }));
        window.Utils.exportToCSV('Master_KHS_ACM.csv', rows);
    }
};
