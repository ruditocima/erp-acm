// Modul Manajemen Project & Penerbitan SPK (acm-erp/js/modules/project.js)
window.ProjectModule = {
    render() {
        const container = document.getElementById('view-projects');
        if (!container) return;
        const projects = window.AppState.data.projects || [];
        const subconts = window.AppState.data.subconts || [];

        container.innerHTML = `
            <div class="card">
                <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                    <div>
                        <h2 style="margin:0;">Daftar Project & SPK Lapangan</h2>
                        <p style="margin:4px 0 0; color:#64748b; font-size:0.9rem;">Kelola PO/SPK dari Owner, penunjukan mitra Subcont, dan cetak dokumen SPK resmi.</p>
                    </div>
                    <button class="btn btn-primary" onclick="window.ProjectModule.openModal()">+ Buat Project / SPK Baru</button>
                </div>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>No. Project / PO</th>
                                <th>Nama Pekerjaan & Area</th>
                                <th>Mitra Pelaksana</th>
                                <th>Nilai Kontrak Owner</th>
                                <th>Nilai SPK Subcont</th>
                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${projects.length === 0 ? '<tr><td colspan="7" style="text-align:center; padding:20px;">Belum ada data project aktif.</td></tr>' : 
                            projects.map(p => {
                                const sub = subconts.find(s => s.id === p.subcontId);
                                const nilaiOwner = (p.boq || []).reduce((sum, b) => sum + (b.volKontrak * b.hargaOwner), 0);
                                const nilaiSub = (p.boq || []).reduce((sum, b) => sum + (b.volKontrak * b.hargaSubcont), 0);
                                return `
                                    <tr>
                                        <td><strong>${p.noPo}</strong><br><small style="color:#64748b;">SPK: ${p.noSpk || '-'}</small></td>
                                        <td>${p.namaProject}<br><small style="color:#64748b;">Area: ${p.area || '-'}</small></td>
                                        <td>${sub ? sub.nama : '<span style="color:#ef4444;">Belum ditunjuk</span>'}</td>
                                        <td>${window.Utils.formatRupiah(nilaiOwner)}</td>
                                        <td>${window.Utils.formatRupiah(nilaiSub)}</td>
                                        <td><span class="badge badge-info">${p.status}</span></td>
                                        <td style="display:flex; gap:5px; flex-wrap:wrap;">
                                            <button class="btn btn-sm btn-primary" onclick="window.BoQFinance.openBoQModal('${p.id}')">Kelola BoQ</button>
                                            <button class="btn btn-sm btn-secondary" onclick="window.ProjectModule.printSPK('${p.id}')">Cetak SPK</button>
                                            <button class="btn btn-sm btn-secondary" onclick="window.ProjectModule.openModal('${p.id}')">Edit</button>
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

    openModal(id = null) {
        const p = id ? window.AppState.data.projects.find(x => x.id === id) : null;
        const subconts = (window.AppState.data.subconts || []).filter(s => s.status === 'Aktif');
        const title = p ? 'Edit Data Project' : 'Registrasi Project & SPK Baru';

        const html = `
            <form onsubmit="window.ProjectModule.saveProject(event, '${id || ''}')">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Nomor PO / Kontrak Owner *</label>
                        <input type="text" name="noPo" class="form-control" value="${p ? p.noPo : ''}" required placeholder="PO-2026-001">
                    </div>
                    <div class="form-group">
                        <label>Nomor SPK Subcont *</label>
                        <input type="text" name="noSpk" class="form-control" value="${p ? p.noSpk : ''}" required placeholder="SPK/ACM/2026/001">
                    </div>
                </div>
                <div class="form-group">
                    <label>Nama Project / Pekerjaan *</label>
                    <input type="text" name="namaProject" class="form-control" value="${p ? p.namaProject : ''}" required placeholder="Pembangunan Jaringan FTTH Cluster A">
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Owner / Pemberi Kerja *</label>
                        <input type="text" name="owner" class="form-control" value="${p ? p.owner : 'PT Telkom Akses / Partner'}" required>
                    </div>
                    <div class="form-group">
                        <label>Area / Lokasi Kerja *</label>
                        <input type="text" name="area" class="form-control" value="${p ? p.area : ''}" required placeholder="Pekanbaru / Riau">
                    </div>
                </div>
                <div class="form-group">
                    <label>Mitra Subkontraktor Pelaksana *</label>
                    <select name="subcontId" class="form-control" required>
                        <option value="">-- Pilih Mitra Pelaksana --</option>
                        ${subconts.map(s => `<option value="${s.id}" ${p && p.subcontId === s.id ? 'selected' : ''}>${s.kode} - ${s.nama}</option>`).join('')}
                    </select>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Tanggal Mulai</label>
                        <input type="date" name="tglMulai" class="form-control" value="${p ? p.tglMulai : new Date().toISOString().split('T')[0]}">
                    </div>
                    <div class="form-group">
                        <label>Target Selesai</label>
                        <input type="date" name="tglSelesai" class="form-control" value="${p ? p.tglSelesai : ''}">
                    </div>
                </div>
                <div class="form-group">
                    <label>Status Project</label>
                    <select name="status" class="form-control">
                        <option value="Persiapan" ${p && p.status === 'Persiapan' ? 'selected' : ''}>Persiapan</option>
                        <option value="On Progress" ${p && p.status === 'On Progress' ? 'selected' : ''}>On Progress</option>
                        <option value="Rekon" ${p && p.status === 'Rekon' ? 'selected' : ''}>Rekon</option>
                        <option value="Selesai" ${p && p.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                    </select>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
                    <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
                    <button type="submit" class="btn btn-primary">Simpan Project</button>
                </div>
            </form>
        `;
        window.App.openModal(title, html);
    },

    saveProject(e, id) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const existing = id ? window.AppState.data.projects.find(x => x.id === id) : null;
        const payload = {
            id: id || window.Utils.generateId('PRJ'),
            noPo: fd.get('noPo').trim(),
            noSpk: fd.get('noSpk').trim(),
            namaProject: fd.get('namaProject').trim(),
            owner: fd.get('owner').trim(),
            area: fd.get('area').trim(),
            subcontId: fd.get('subcontId'),
            tglMulai: fd.get('tglMulai'),
            tglSelesai: fd.get('tglSelesai'),
            status: fd.get('status'),
            boq: existing ? (existing.boq || []) : [],
            baStatus: existing ? (existing.baStatus || 'Draft') : 'Draft',
            baNotes: existing ? (existing.baNotes || '') : ''
        };

        if (id) {
            const idx = window.AppState.data.projects.findIndex(x => x.id === id);
            if (idx > -1) window.AppState.data.projects[idx] = payload;
        } else {
            window.AppState.data.projects.push(payload);
        }
        window.AppState.save();
        window.App.closeModal();
        this.render();
        if (window.App.updateDashboardKPI) window.App.updateDashboardKPI();
    },

    printSPK(projectId) {
        const p = window.AppState.data.projects.find(x => x.id === projectId);
        if (!p) return;
        const sub = (window.AppState.data.subconts || []).find(s => s.id === p.subcontId) || {};
        const printArea = document.getElementById('print-area');
        if (!printArea) return alert('Kontainer print-area tidak ditemukan di index.html');

        let totalSub = 0;
        const rowsHtml = (p.boq || []).map((b, idx) => {
            const subTotal = b.volKontrak * b.hargaSubcont;
            totalSub += subTotal;
            return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td>${b.kode}</td>
                    <td>${b.uraian}</td>
                    <td style="text-align:center;">${b.satuan}</td>
                    <td style="text-align:right;">${b.volKontrak}</td>
                    <td style="text-align:right;">${window.Utils.formatRupiah(b.hargaSubcont)}</td>
                    <td style="text-align:right;">${window.Utils.formatRupiah(subTotal)}</td>
                </tr>
            `;
        }).join('');

        printArea.innerHTML = `
            <div class="print-page">
                <div style="border-bottom:2px solid #000; padding-bottom:10px; margin-bottom:20px; display:flex; justify-content:space-between;">
                    <div>
                        <h2 style="margin:0;">PT ARTHA CIPTA MANDIRI</h2>
                        <p style="margin:2px 0; font-size:12px;">Telecommunication & Infrastructure Contractor</p>
                    </div>
                    <div style="text-align:right;">
                        <h3 style="margin:0;">SURAT PERINTAH KERJA (SPK)</h3>
                        <p style="margin:2px 0; font-size:12px;">No: <strong>${p.noSpk}</strong></p>
                    </div>
                </div>
                <table style="width:100%; font-size:13px; margin-bottom:15px;">
                    <tr><td style="width:160px;">Nama Project</td><td>: <strong>${p.namaProject}</strong></td></tr>
                    <tr><td>Nomor PO Owner</td><td>: ${p.noPo} (${p.owner})</td></tr>
                    <tr><td>Lokasi / Area</td><td>: ${p.area}</td></tr>
                    <tr><td>Mitra Pelaksana</td><td>: <strong>${sub.nama || '-'}</strong> (PIC: ${sub.pic || '-'})</td></tr>
                    <tr><td>Periode Kerja</td><td>: ${p.tglMulai || '-'} s/d ${p.tglSelesai || '-'}</td></tr>
                </table>
                <table class="print-table" style="width:100%; border-collapse:collapse; font-size:12px;">
                    <thead>
                        <tr style="background:#f1f5f9;">
                            <th style="border:1px solid #000; padding:6px;">No</th>
                            <th style="border:1px solid #000; padding:6px;">Kode KHS</th>
                            <th style="border:1px solid #000; padding:6px;">Uraian Pekerjaan</th>
                            <th style="border:1px solid #000; padding:6px;">Sat</th>
                            <th style="border:1px solid #000; padding:6px;">Vol</th>
                            <th style="border:1px solid #000; padding:6px;">Harga Satuan</th>
                            <th style="border:1px solid #000; padding:6px;">Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml || '<tr><td colspan="7" style="border:1px solid #000; padding:8px; text-align:center;">Rincian BoQ belum diisi</td></tr>'}
                    </tbody>
                    <tfoot>
                        <tr>
                            <th colspan="6" style="border:1px solid #000; padding:6px; text-align:right;">TOTAL NILAI SPK</th>
                            <th style="border:1px solid #000; padding:6px; text-align:right;">${window.Utils.formatRupiah(totalSub)}</th>
                        </tr>
                    </tfoot>
                </table>
                <p style="font-size:12px; margin-top:10px;"><em>Terbilang: ${window.Utils.terbilang(totalSub)} Rupiah</em></p>
                <div style="display:flex; justify-content:space-between; margin-top:50px; font-size:13px; text-align:center;">
                    <div style="width:200px;">
                        <p>Pemberi Tugas,<br><strong>PT Artha Cipta Mandiri</strong></p>
                        <br><br><br>
                        <p>( ____________________ )<br>Project Manager</p>
                    </div>
                    <div style="width:200px;">
                        <p>Penerima Tugas,<br><strong>${sub.nama || 'Mitra Pelaksana'}</strong></p>
                        <br><br><br>
                        <p>( ${sub.pic || '____________________'} )<br>Direktur / PIC</p>
                    </div>
                </div>
            </div>
        `;
        window.print();
    }
};
