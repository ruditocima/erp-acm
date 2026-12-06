/**
 * ACM ERP - Modul Rekonsiliasi & Opname Lapangan (Waspang)
 * Global Script Mode (window.RekonWaspangModule)
 */
window.RekonWaspangModule = {
  init: function () {
    this.render();
  },

  render: function () {
    const tbody = document.getElementById('rekon-table-body');
    const summaryEl = document.getElementById('rekon-summary-cards');
    if (!tbody) return;

    const state = window.AppState ? window.AppState.get() : {};
    const recons = state.reconciliations || [];
    const projects = state.projects || [];
    const subconts = state.subconts || [];
    const boqItems = state.boqItems || [];

    if (summaryEl) {
      const totalBA = recons.length;
      const verifiedBA = recons.filter(r => r.status === 'Verified').length;
      const draftBA = recons.filter(r => r.status !== 'Verified').length;
      const totalOpnameVal = recons.reduce((acc, r) => acc + this.calcReconTotal(r, boqItems), 0);

      summaryEl.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Total Berita Acara</div>
          <div class="kpi-value">${totalBA} Dokumen</div>
        </div>
        <div class="kpi-card accent-emerald">
          <div class="kpi-label">BA Terverifikasi</div>
          <div class="kpi-value">${verifiedBA} Dokumen</div>
        </div>
        <div class="kpi-card accent-amber">
          <div class="kpi-label">Menunggu Validasi</div>
          <div class="kpi-value">${draftBA} Dokumen</div>
        </div>
        <div class="kpi-card accent-blue">
          <div class="kpi-label">Total Nilai Opname</div>
          <div class="kpi-value">${window.Utils.formatRupiah(totalOpnameVal)}</div>
        </div>
      `;
    }

    if (recons.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Belum ada data Berita Acara Rekonsiliasi. Klik tombol "+ Buat BA Rekon" untuk memulai.</td></tr>`;
      return;
    }

    tbody.innerHTML = recons.map(rec => {
      const proj = projects.find(p => p.id === rec.projectId) || {};
      const sub = subconts.find(s => s.id === proj.subcontId) || {};
      const totalVal = this.calcReconTotal(rec, boqItems);
      const isVerified = rec.status === 'Verified';
      const badgeClass = isVerified ? 'badge-success' : 'badge-warning';
      const statusLabel = isVerified ? 'Terverifikasi' : 'Draft / Opname';

      return `
        <tr>
          <td><strong>${window.Utils.escapeHtml(rec.baNumber || rec.id)}</strong><br><small class="text-muted">${window.Utils.formatDate(rec.date)}</small></td>
          <td><strong>${window.Utils.escapeHtml(proj.poNumber || '-')}</strong><br><small>${window.Utils.escapeHtml(proj.name || 'Project Tidak Ditemukan')}</small></td>
          <td>${window.Utils.escapeHtml(sub.name || '-')}</td>
          <td>${window.Utils.escapeHtml(rec.waspangName || '-')}</td>
          <td class="text-right"><strong>${window.Utils.formatRupiah(totalVal)}</strong></td>
          <td><span class="badge ${badgeClass}">${statusLabel}</span></td>
          <td class="text-right">
            <div class="btn-group">
              <button class="btn btn-sm btn-outline" onclick="window.RekonWaspangModule.openForm('${rec.id}')" title="Input Volume Opname">Opname</button>
              ${!isVerified ? `<button class="btn btn-sm btn-success" onclick="window.RekonWaspangModule.verifyRecon('${rec.id}')" title="Sahkan BA Rekon">Sahkan</button>` : ''}
              <button class="btn btn-sm btn-primary" onclick="window.PrintRekon && window.PrintRekon.generate('${rec.id}')" title="Cetak BA Rekon">Cetak BA</button>
              <button class="btn btn-sm btn-danger" onclick="window.RekonWaspangModule.deleteRecon('${rec.id}')" title="Hapus">×</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  calcReconTotal: function (rec, boqItems) {
    if (!rec.items || !Array.isArray(rec.items)) return 0;
    return rec.items.reduce((sum, item) => {
      const boq = boqItems.find(b => b.id === item.boqItemId) || {};
      const unitPrice = Number(item.subcontPrice || boq.subcontPrice || 0);
      const actualVol = Number(item.actualVolume || 0);
      return sum + (unitPrice * actualVol);
    }, 0);
  },

  openForm: function (reconId) {
    const state = window.AppState.get();
    const projects = state.projects || [];
    const boqItems = state.boqItems || [];
    const existing = reconId ? (state.reconciliations || []).find(r => r.id === reconId) : null;

    if (projects.length === 0) {
      window.App && window.App.showToast('Buat data Project terlebih dahulu sebelum membuat BA Rekon.', 'warning');
      return;
    }

    const selectedProjectId = existing ? existing.projectId : projects[0].id;
    const projectOptions = projects.map(p =>
      `<option value="${p.id}" ${p.id === selectedProjectId ? 'selected' : ''}>${window.Utils.escapeHtml(p.poNumber)} - ${window.Utils.escapeHtml(p.name)}</option>`
    ).join('');

    const html = `
      <form id="form-rekon-waspang" onsubmit="window.RekonWaspangModule.saveForm(event, '${reconId || ''}')">
        <div class="form-grid">
          <div class="form-group">
            <label>Nomor Berita Acara (BA Rekon)</label>
            <input type="text" name="baNumber" class="form-control" required value="${window.Utils.escapeHtml(existing ? existing.baNumber : 'BA-REKON/' + new Date().getFullYear() + '/' + Math.floor(100 + Math.random() * 900))}">
          </div>
          <div class="form-group">
            <label>Tanggal Opname</label>
            <input type="date" name="date" class="form-control" required value="${existing ? existing.date : new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group">
            <label>Pilih Project / PO</label>
            <select name="projectId" id="rekon-project-select" class="form-control" ${existing ? 'disabled' : ''} onchange="window.RekonWaspangModule.renderProjectItems(this.value)">
              ${projectOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Nama Waspang Lapangan</label>
            <input type="text" name="waspangName" class="form-control" required placeholder="Contoh: Budi Santoso" value="${window.Utils.escapeHtml(existing ? existing.waspangName : 'Koordinator Waspang')}">
          </div>
        </div>

        <div class="mt-3">
          <label class="font-semibold mb-2 block">Rincian Volume Kontrak (SPK) vs Realisasi Lapangan (Opname)</label>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Item Pekerjaan</th>
                  <th>Satuan</th>
                  <th class="text-right">Vol. SPK</th>
                  <th class="text-right">Vol. Opname</th>
                  <th class="text-right">Harga Subcont</th>
                </tr>
              </thead>
              <tbody id="rekon-items-tbody"></tbody>
            </table>
          </div>
        </div>

        <div class="form-group mt-3">
          <label>Catatan Lapangan / Kendala</label>
          <textarea name="notes" class="form-control" rows="2" placeholder="Catatan hasil pengecekan fisik lapangan...">${window.Utils.escapeHtml(existing ? (existing.notes || '') : '')}</textarea>
        </div>

        <div class="modal-footer mt-4">
          <button type="button" class="btn btn-outline" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Data Opname</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Input / Edit Opname Lapangan' : 'Buat Berita Acara Rekonsiliasi Baru', html, 'modal-lg');
    this.renderProjectItems(selectedProjectId, existing);
  },

  renderProjectItems: function (projectId, existingRecon) {
    const tbody = document.getElementById('rekon-items-tbody');
    if (!tbody) return;

    const state = window.AppState.get();
    const projectBoq = (state.boqItems || []).filter(b => b.projectId === projectId);

    if (projectBoq.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Project ini belum memiliki rincian BoQ. Tambahkan item di menu BoQ & Finance terlebih dahulu.</td></tr>`;
      return;
    }

    tbody.innerHTML = projectBoq.map(boq => {
      const prevItem = existingRecon && existingRecon.items
        ? existingRecon.items.find(i => i.boqItemId === boq.id)
        : null;
      const actualVol = prevItem ? prevItem.actualVolume : boq.volume;

      return `
        <tr>
          <td>
            <strong>${window.Utils.escapeHtml(boq.itemCode || '')}</strong> ${window.Utils.escapeHtml(boq.description)}
            <input type="hidden" name="boqItemId[]" value="${boq.id}">
            <input type="hidden" name="subcontPrice[]" value="${boq.subcontPrice}">
            <input type="hidden" name="contractVolume[]" value="${boq.volume}">
          </td>
          <td>${window.Utils.escapeHtml(boq.unit || 'm')}</td>
          <td class="text-right">${boq.volume}</td>
          <td class="text-right" style="width: 130px;">
            <input type="number" step="0.01" min="0" name="actualVolume[]" class="form-control text-right" required value="${actualVol}">
          </td>
          <td class="text-right">${window.Utils.formatRupiah(boq.subcontPrice)}</td>
        </tr>
      `;
    }).join('');
  },

  saveForm: function (e, reconId) {
    e.preventDefault();
    const form = e.target;
    const state = window.AppState.get();
    const recons = [...(state.reconciliations || [])];

    const boqIds = Array.from(form.querySelectorAll('input[name="boqItemId[]"]')).map(el => el.value);
    const prices = Array.from(form.querySelectorAll('input[name="subcontPrice[]"]')).map(el => Number(el.value));
    const contractVols = Array.from(form.querySelectorAll('input[name="contractVolume[]"]')).map(el => Number(el.value));
    const actualVols = Array.from(form.querySelectorAll('input[name="actualVolume[]"]')).map(el => Number(el.value));

    const items = boqIds.map((id, idx) => ({
      boqItemId: id,
      contractVolume: contractVols[idx],
      actualVolume: actualVols[idx],
      subcontPrice: prices[idx]
    }));

    const selectEl = document.getElementById('rekon-project-select');
    const projectId = selectEl ? selectEl.value : '';

    if (reconId) {
      const idx = recons.findIndex(r => r.id === reconId);
      if (idx !== -1) {
        recons[idx] = {
          ...recons[idx],
          baNumber: form.baNumber.value.trim(),
          date: form.date.value,
          waspangName: form.waspangName.value.trim(),
          notes: form.notes.value.trim(),
          items: items
        };
      }
    } else {
      recons.unshift({
        id: window.Utils.generateId('REK'),
        baNumber: form.baNumber.value.trim(),
        projectId: projectId,
        date: form.date.value,
        waspangName: form.waspangName.value.trim(),
        notes: form.notes.value.trim(),
        status: 'Draft',
        items: items
      });
    }

    window.AppState.update({ reconciliations: recons });
    window.App.closeModal();
    window.App.showToast('Berita Acara Rekonsiliasi berhasil disimpan.', 'success');
    this.render();
  },

  verifyRecon: function (reconId) {
    if (!confirm('Sahkan Berita Acara Rekonsiliasi ini? Volume opname akan dikunci sebagai dasar penagihan termin.')) return;
    const state = window.AppState.get();
    const recons = (state.reconciliations || []).map(r =>
      r.id === reconId ? { ...r, status: 'Verified', verifiedAt: new Date().toISOString() } : r
    );
    window.AppState.update({ reconciliations: recons });
    window.App.showToast('BA Rekon telah disahkan (Verified).', 'success');
    this.render();
  },

  deleteRecon: function (reconId) {
    if (!confirm('Hapus data Berita Acara Rekonsiliasi ini?')) return;
    const state = window.AppState.get();
    const recons = (state.reconciliations || []).filter(r => r.id !== reconId);
    window.AppState.update({ reconciliations: recons });
    window.App.showToast('Data BA Rekon dihapus.', 'info');
    this.render();
  }
};
