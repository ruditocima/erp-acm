/**
 * ACM ERP - Modul Document Control & Kelengkapan Closing (ATP / BAST)
 * Global Script Mode (window.DocControlModule)
 */
window.DocControlModule = {
  init: function () {
    this.render();
  },

  render: function () {
    const tbody = document.getElementById('doc-control-table-body');
    const summaryEl = document.getElementById('doc-control-summary');
    if (!tbody) return;

    const state = window.AppState ? window.AppState.get() : {};
    const projects = state.projects || [];
    const docControls = state.docControls || [];

    if (projects.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">Belum ada data Project terdaftar.</td></tr>`;
      return;
    }

    let readyCount = 0;
    let inProgressCount = 0;

    const rowsHtml = projects.map(proj => {
      const doc = docControls.find(d => d.projectId === proj.id) || {
        projectId: proj.id,
        spkSigned: false,
        boqFinal: false,
        baRekon: false,
        atpTest: false,
        bastOwner: false,
        archiveLink: ''
      };

      const checks = [doc.spkSigned, doc.boqFinal, doc.baRekon, doc.atpTest, doc.bastOwner];
      const completed = checks.filter(Boolean).length;
      const pct = Math.round((completed / checks.length) * 100);

      if (pct === 100) readyCount++;
      else inProgressCount++;

      const barColor = pct === 100 ? '#10b981' : pct >= 60 ? '#3b82f6' : '#f59e0b';

      return `
        <tr>
          <td>
            <strong>${window.Utils.escapeHtml(proj.poNumber)}</strong><br>
            <small>${window.Utils.escapeHtml(proj.name)}</small>
          </td>
          <td class="text-center">
            <input type="checkbox" ${doc.spkSigned ? 'checked' : ''} onchange="window.DocControlModule.toggleCheck('${proj.id}', 'spkSigned', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${doc.boqFinal ? 'checked' : ''} onchange="window.DocControlModule.toggleCheck('${proj.id}', 'boqFinal', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${doc.baRekon ? 'checked' : ''} onchange="window.DocControlModule.toggleCheck('${proj.id}', 'baRekon', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${doc.atpTest ? 'checked' : ''} onchange="window.DocControlModule.toggleCheck('${proj.id}', 'atpTest', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${doc.bastOwner ? 'checked' : ''} onchange="window.DocControlModule.toggleCheck('${proj.id}', 'bastOwner', this.checked)">
          </td>
          <td>
            <div style="display:flex; align-items:center; gap:8px;">
              <div style="flex:1; height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
                <div style="width:${pct}%; height:100%; background:${barColor}; transition:width 0.3s;"></div>
              </div>
              <span style="font-size:12px; font-weight:600; min-width:36px;">${pct}%</span>
            </div>
          </td>
          <td class="text-right">
            <button class="btn btn-sm btn-outline" onclick="window.DocControlModule.openArchiveModal('${proj.id}')">Arsip / Catatan</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rowsHtml;

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Total Project Dimonitor</div>
          <div class="kpi-value">${projects.length} Project</div>
        </div>
        <div class="kpi-card accent-emerald">
          <div class="kpi-label">Berkas Lengkap (100% Siap BAST)</div>
          <div class="kpi-value">${readyCount} Project</div>
        </div>
        <div class="kpi-card accent-amber">
          <div class="kpi-label">Dalam Proses Kelengkapan</div>
          <div class="kpi-value">${inProgressCount} Project</div>
        </div>
      `;
    }
  },

  toggleCheck: function (projectId, field, value) {
    const state = window.AppState.get();
    const docControls = [...(state.docControls || [])];
    const idx = docControls.findIndex(d => d.projectId === projectId);

    if (idx !== -1) {
      docControls[idx] = { ...docControls[idx], [field]: value, updatedAt: new Date().toISOString() };
    } else {
      docControls.push({
        id: window.Utils.generateId('DOC'),
        projectId: projectId,
        spkSigned: false,
        boqFinal: false,
        baRekon: false,
        atpTest: false,
        bastOwner: false,
        archiveLink: '',
        notes: '',
        [field]: value,
        updatedAt: new Date().toISOString()
      });
    }

    window.AppState.update({ docControls: docControls });
    window.App.showToast('Status kelengkapan dokumen diperbarui.', 'success');
    this.render();
  },

  openArchiveModal: function (projectId) {
    const state = window.AppState.get();
    const proj = (state.projects || []).find(p => p.id === projectId) || {};
    const doc = (state.docControls || []).find(d => d.projectId === projectId) || {};

    const html = `
      <form onsubmit="window.DocControlModule.saveArchive(event, '${projectId}')">
        <p class="text-muted mb-3">Project: <strong>${window.Utils.escapeHtml(proj.poNumber)} - ${window.Utils.escapeHtml(proj.name)}</strong></p>
        <div class="form-group">
          <label>Tautan Folder Arsip Digital (Google Drive / SharePoint)</label>
          <input type="url" name="archiveLink" class="form-control" placeholder="https://drive.google.com/..." value="${window.Utils.escapeHtml(doc.archiveLink || '')}">
        </div>
        <div class="form-group mt-3">
          <label>Nomor BAST / Catatan Document Control</label>
          <textarea name="notes" class="form-control" rows="3" placeholder="Nomor dokumen BAST Owner, hasil OTDR/OPM, atau kekurangan berkas...">${window.Utils.escapeHtml(doc.notes || '')}</textarea>
        </div>
        <div class="modal-footer mt-4">
          <button type="button" class="btn btn-outline" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Arsip</button>
        </div>
      </form>
    `;

    window.App.openModal('Arsip Digital & Catatan Closing', html);
  },

  saveArchive: function (e, projectId) {
    e.preventDefault();
    const form = e.target;
    const state = window.AppState.get();
    const docControls = [...(state.docControls || [])];
    const idx = docControls.findIndex(d => d.projectId === projectId);

    const payload = {
      archiveLink: form.archiveLink.value.trim(),
      notes: form.notes.value.trim(),
      updatedAt: new Date().toISOString()
    };

    if (idx !== -1) {
      docControls[idx] = { ...docControls[idx], ...payload };
    } else {
      docControls.push({
        id: window.Utils.generateId('DOC'),
        projectId: projectId,
        spkSigned: false,
        boqFinal: false,
        baRekon: false,
        atpTest: false,
        bastOwner: false,
        ...payload
      });
    }

    window.AppState.update({ docControls: docControls });
    window.App.closeModal();
    window.App.showToast('Informasi arsip dokumen berhasil disimpan.', 'success');
    this.render();
  },

  exportCSV: function () {
    const state = window.AppState.get();
    const projects = state.projects || [];
    const docControls = state.docControls || [];

    const rows = projects.map(p => {
      const d = docControls.find(item => item.projectId === p.id) || {};
      return {
        PO_Number: p.poNumber,
        Project_Name: p.name,
        SPK_Signed: d.spkSigned ? 'YA' : 'BELUM',
        BoQ_Final: d.boqFinal ? 'YA' : 'BELUM',
        BA_Rekon: d.baRekon ? 'YA' : 'BELUM',
        ATP_OTDR: d.atpTest ? 'YA' : 'BELUM',
        BAST_Owner: d.bastOwner ? 'YA' : 'BELUM',
        Archive_Link: d.archiveLink || '-'
      };
    });

    window.Utils.exportToCSV('Laporan_Document_Control_ACM.csv', rows);
  }
};
