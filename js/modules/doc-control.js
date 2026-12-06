// Modul Document Control & Arsip Digital (acm-erp/js/modules/doc-control.js)
const DocControlModule = {
  render() {
    const state = StateManager.getState();
    const container = document.getElementById('module-content');
    if (!container) return;

    const projects = state.projects || [];
    const rows = projects.map((p, idx) => {
      const docs = p.documents || { spk: true, boq: (p.boq && p.boq.length > 0), baRekon: p.rekonStatus === 'Approved', bast: false };
      const count = Object.values(docs).filter(Boolean).length;
      const pct = Math.round((count / 4) * 100);

      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${p.poNumber}</strong><br><small>${p.name}</small></td>
          <td class="text-center">
            <input type="checkbox" ${docs.spk ? 'checked' : ''} onchange="DocControlModule.toggleDoc('${p.id}', 'spk', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${docs.boq ? 'checked' : ''} onchange="DocControlModule.toggleDoc('${p.id}', 'boq', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${docs.baRekon ? 'checked' : ''} onchange="DocControlModule.toggleDoc('${p.id}', 'baRekon', this.checked)">
          </td>
          <td class="text-center">
            <input type="checkbox" ${docs.bast ? 'checked' : ''} onchange="DocControlModule.toggleDoc('${p.id}', 'bast', this.checked)">
          </td>
          <td>
            <div style="background:#e2e8f0; border-radius:4px; height:8px; width:100%; overflow:hidden;">
              <div style="background:${pct === 100 ? '#16a34a' : '#2563eb'}; height:100%; width:${pct}%;"></div>
            </div>
            <small>${pct}% Lengkap</small>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="card">
        <div class="card-header flex-between">
          <div>
            <h3>Document Control & Kelengkapan Berkas Closing</h3>
            <p class="text-muted">Checklist verifikasi dokumen SPK, BoQ Final, BA Rekon, dan BAST sebelum penagihan ke Owner.</p>
          </div>
          <button class="btn btn-secondary" onclick="DocControlModule.exportChecklist()">Ekspor Laporan CSV</button>
        </div>
        <div class="card-body">
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nomor PO & Nama Project</th>
                  <th class="text-center">SPK Subcont</th>
                  <th class="text-center">BoQ / Adendum</th>
                  <th class="text-center">BA Rekon</th>
                  <th class="text-center">BAST Owner</th>
                  <th>Kelengkapan</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="7" class="text-center">Belum ada data project yang terdaftar.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  toggleDoc(projectId, docKey, checked) {
    const state = StateManager.getState();
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project) return;

    if (!project.documents) {
      project.documents = { spk: true, boq: false, baRekon: false, bast: false };
    }
    project.documents[docKey] = checked;
    StateManager.saveState(state);
    this.render();
  },

  exportChecklist() {
    const state = StateManager.getState();
    const rows = [['PO Number', 'Nama Project', 'SPK', 'BoQ', 'BA Rekon', 'BAST']];
    (state.projects || []).forEach(p => {
      const d = p.documents || {};
      rows.push([
        p.poNumber,
        p.name,
        d.spk ? 'Ada' : 'Belum',
        d.boq ? 'Ada' : 'Belum',
        d.baRekon ? 'Ada' : 'Belum',
        d.bast ? 'Ada' : 'Belum'
      ]);
    });
    Utils.exportCSV('checklist-dokumen-acm.csv', rows);
  }
};
