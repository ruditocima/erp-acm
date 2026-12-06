/* =========================================================
 * ACM ERP - Modul Project PO Owner & SPK Subcont (Mode Global Script)
 * Lokasi File: acm-erp/js/modules/project.js
 * ========================================================= */

window.ProjectModule = (function () {
  function getDom() {
    return {
      tbody: document.getElementById('project-tbody'),
      searchInput: document.getElementById('project-search'),
      filterStatus: document.getElementById('project-filter-status'),
      btnAdd: document.getElementById('btn-add-project')
    };
  }

  function bindEvents() {
    const dom = getDom();
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', function () {
        render();
      });
    }
    if (dom.filterStatus) {
      dom.filterStatus.addEventListener('change', function () {
        render();
      });
    }
    if (dom.btnAdd) {
      dom.btnAdd.addEventListener('click', function () {
        openModal();
      });
    }
  }

  function calculateProjectTotals(projectId, boqList) {
    const items = (boqList || []).filter(function (b) { return b.projectId === projectId; });
    let ownerTotal = 0;
    let subcontTotal = 0;
    items.forEach(function (item) {
      const vol = Number(item.volume) || 0;
      ownerTotal += vol * (Number(item.ownerPrice) || 0);
      subcontTotal += vol * (Number(item.subcontPrice) || 0);
    });
    return { ownerTotal: ownerTotal, subcontTotal: subcontTotal, itemCount: items.length };
  }

  function render() {
    const dom = getDom();
    if (!dom.tbody) return;

    const state = window.AppState.get();
    const projects = state.projects || [];
    const subconts = state.subconts || [];
    const boqs = state.boq || [];

    const keyword = (dom.searchInput && dom.searchInput.value ? dom.searchInput.value : '').toLowerCase().trim();
    const statusFilter = dom.filterStatus ? dom.filterStatus.value : 'ALL';

    const filtered = projects.filter(function (p) {
      const sub = subconts.find(function (s) { return s.id === p.subcontId; });
      const subName = sub ? sub.name.toLowerCase() : '';
      const matchKeyword =
        (p.poNumber || '').toLowerCase().includes(keyword) ||
        (p.spkNumber || '').toLowerCase().includes(keyword) ||
        (p.name || '').toLowerCase().includes(keyword) ||
        (p.owner || '').toLowerCase().includes(keyword) ||
        subName.includes(keyword);
      const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
      return matchKeyword && matchStatus;
    });

    if (filtered.length === 0) {
      dom.tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">Data project tidak ditemukan.</td></tr>';
      return;
    }

    dom.tbody.innerHTML = filtered.map(function (p) {
      const sub = subconts.find(function (s) { return s.id === p.subcontId; });
      const totals = calculateProjectTotals(p.id, boqs);

      let statusBadge = 'badge-info';
      if (p.status === 'Selesai') statusBadge = 'badge-success';
      else if (p.status === 'Rekonsiliasi') statusBadge = 'badge-warning';
      else if (p.status === 'Pending') statusBadge = 'badge-danger';

      return `
        <tr>
          <td>
            <div style="font-weight:700; color:var(--primary-color);">${window.Utils.escapeHtml(p.poNumber)}</div>
            <div class="text-muted" style="font-size:12px;">SPK: ${window.Utils.escapeHtml(p.spkNumber || '-')}</div>
          </td>
          <td>
            <div style="font-weight:600;">${window.Utils.escapeHtml(p.name)}</div>
            <div class="text-muted" style="font-size:12px;">Owner: ${window.Utils.escapeHtml(p.owner)} | Area: ${window.Utils.escapeHtml(p.area || '-')}</div>
          </td>
          <td>
            <div style="font-weight:600;">${sub ? window.Utils.escapeHtml(sub.name) : '<span class="text-danger">Belum Ditunjuk</span>'}</div>
            <div class="text-muted" style="font-size:12px;">Target: ${window.Utils.formatDate(p.endDate)}</div>
          </td>
          <td class="text-right font-mono">${window.Utils.formatCurrency(totals.ownerTotal)}</td>
          <td class="text-right font-mono">${window.Utils.formatCurrency(totals.subcontTotal)}</td>
          <td class="text-center"><span class="badge ${statusBadge}">${window.Utils.escapeHtml(p.status)}</span></td>
          <td class="text-center">
            <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
              <button class="btn btn-sm btn-primary" onclick="window.PrintSPK && window.PrintSPK.generate('${p.id}')" title="Cetak Dokumen SPK">Cetak SPK</button>
              <button class="btn btn-sm btn-secondary" onclick="window.ProjectModule.openModal('${p.id}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="window.ProjectModule.deleteItem('${p.id}')">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openModal(id) {
    const state = window.AppState.get();
    const existing = id ? (state.projects || []).find(function (x) { return x.id === id; }) : null;
    const subconts = state.subconts || [];

    const subcontOptions = subconts.map(function (s) {
      const selected = existing && existing.subcontId === s.id ? 'selected' : '';
      return `<option value="${s.id}" ${selected}>${window.Utils.escapeHtml(s.name)} (${window.Utils.escapeHtml(s.code)})</option>`;
    }).join('');

    const html = `
      <form id="form-project" onsubmit="window.ProjectModule.saveItem(event, '${existing ? existing.id : ''}')">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Nomor PO Owner *</label>
            <input type="text" class="form-control" name="poNumber" required placeholder="Contoh: PO/MYR/2026/089" value="${existing ? window.Utils.escapeHtml(existing.poNumber) : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Nomor SPK Subcont *</label>
            <input type="text" class="form-control" name="spkNumber" required placeholder="Contoh: SPK/ACM/2026/089" value="${existing ? window.Utils.escapeHtml(existing.spkNumber || '') : ''}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Nama Project / Cluster FTTH *</label>
          <input type="text" class="form-control" name="name" required placeholder="Contoh: Pembangunan Jaringan OSP FTTH Cluster Panam" value="${existing ? window.Utils.escapeHtml(existing.name) : ''}">
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Client / Owner *</label>
            <input type="text" class="form-control" name="owner" required placeholder="Contoh: PT Eka Mas Republik (MyRepublic)" value="${existing ? window.Utils.escapeHtml(existing.owner || 'PT Eka Mas Republik (MyRepublic)') : 'PT Eka Mas Republik (MyRepublic)'}">
          </div>
          <div class="form-group">
            <label class="form-label">Wilayah / Kota *</label>
            <input type="text" class="form-control" name="area" required placeholder="Contoh: Pekanbaru, Riau" value="${existing ? window.Utils.escapeHtml(existing.area || '') : ''}">
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Mitra Subcont Pelaksana *</label>
            <select class="form-control" name="subcontId" required>
              <option value="">-- Pilih Mitra Subcont --</option>
              ${subcontOptions}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Status Pelaksanaan *</label>
            <select class="form-control" name="status">
              <option value="Berjalan" ${!existing || existing.status === 'Berjalan' ? 'selected' : ''}>Berjalan</option>
              <option value="Rekonsiliasi" ${existing && existing.status === 'Rekonsiliasi' ? 'selected' : ''}>Rekonsiliasi</option>
              <option value="Selesai" ${existing && existing.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
              <option value="Pending" ${existing && existing.status === 'Pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Tanggal Mulai SPK *</label>
            <input type="date" class="form-control" name="startDate" required value="${existing ? existing.startDate : new Date().toISOString().slice(0, 10)}">
          </div>
          <div class="form-group">
            <label class="form-label">Target Selesai (RFS) *</label>
            <input type="date" class="form-control" name="endDate" required value="${existing ? existing.endDate : new Date().toISOString().slice(0, 10)}">
          </div>
        </div>
        <div class="modal-footer" style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-color); display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Simpan Perubahan' : 'Terbitkan Project & SPK'}</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Edit Data Project & SPK' : 'Registrasi Project Baru & Penerbitan SPK', html);
  }

  function saveItem(event, id) {
    event.preventDefault();
    const form = event.target;
    const payload = {
      poNumber: form.poNumber.value.trim(),
      spkNumber: form.spkNumber.value.trim(),
      name: form.name.value.trim(),
      owner: form.owner.value.trim(),
      area: form.area.value.trim(),
      subcontId: form.subcontId.value,
      status: form.status.value,
      startDate: form.startDate.value,
      endDate: form.endDate.value
    };

    const state = window.AppState.get();
    const projects = state.projects ? state.projects.slice() : [];
    const docControls = state.docControls ? state.docControls.slice() : [];

    if (id) {
      const idx = projects.findIndex(function (x) { return x.id === id; });
      if (idx !== -1) {
        projects[idx] = Object.assign({}, projects[idx], payload);
      }
      window.App.showToast('Data project berhasil diperbarui.', 'success');
    } else {
      const newProjectId = window.Utils.generateId('PRJ');
      projects.push(Object.assign({ id: newProjectId }, payload));
      docControls.push({
        id: window.Utils.generateId('DOC'),
        projectId: newProjectId,
        spkSigned: true,
        boqApproved: false,
        baRekonSigned: false,
        bastOwnerSigned: false,
        notes: 'Menunggu penyelesaian BoQ & BA Rekon lapangan'
      });
      window.App.showToast('Project & SPK baru berhasil diterbitkan.', 'success');
    }

    window.AppState.update({ projects: projects, docControls: docControls });
    window.App.closeModal();
  }

  function deleteItem(id) {
    if (!confirm('Hapus project ini beserta seluruh rincian BoQ terkait?')) return;
    const state = window.AppState.get();
    const projects = (state.projects || []).filter(function (x) { return x.id !== id; });
    const boq = (state.boq || []).filter(function (b) { return b.projectId !== id; });
    const docControls = (state.docControls || []).filter(function (d) { return d.projectId !== id; });

    window.AppState.update({ projects: projects, boq: boq, docControls: docControls });
    window.App.showToast('Project telah dihapus.', 'info');
  }

  return {
    init: function () {
      bindEvents();
      render();
    },
    render: render,
    openModal: openModal,
    saveItem: saveItem,
    deleteItem: deleteItem
  };
})();
