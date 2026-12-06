// Modul Rekonsiliasi & Waspang (acm-erp/js/modules/rekon-waspang.js)
const RekonWaspangModule = {
  render() {
    const state = StateManager.getState();
    const container = document.getElementById('module-content');
    if (!container) return;

    const projects = state.projects || [];
    const selectedProjectId = state.selectedRekonProjectId || (projects[0] ? projects[0].id : '');
    const project = projects.find(p => p.id === selectedProjectId);

    const projectOptions = projects.map(p =>
      `<option value="${p.id}" ${p.id === selectedProjectId ? 'selected' : ''}>${p.poNumber} - ${p.name}</option>`
    ).join('');

    let boqRows = '';
    let totalKontrak = 0;
    let totalOpname = 0;

    if (project && project.boq) {
      project.boq.forEach((item, idx) => {
        const khs = (state.khs || []).find(k => k.id === item.khsId) || { code: '-', name: 'Item Tidak Ditemukan', unit: '-', ownerPrice: 0, subcontPrice: 0 };
        const volKontrak = Number(item.volume || 0);
        const volOpname = item.opnameVolume !== undefined ? Number(item.opnameVolume) : volKontrak;
        const subKontrak = volKontrak * khs.subcontPrice;
        const subOpname = volOpname * khs.subcontPrice;
        const selisih = volOpname - volKontrak;

        totalKontrak += subKontrak;
        totalOpname += subOpname;

        boqRows += `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${khs.code}</strong></td>
            <td>${khs.name}</td>
            <td>${khs.unit}</td>
            <td class="text-right">${volKontrak.toLocaleString('id-ID')}</td>
            <td class="text-right">
              <input type="number" step="0.01" class="form-control input-sm text-right" 
                style="width: 100px; display: inline-block;"
                value="${volOpname}" 
                onchange="RekonWaspangModule.updateOpname('${project.id}', ${idx}, this.value)">
            </td>
            <td class="text-right ${selisih < 0 ? 'text-danger' : (selisih > 0 ? 'text-success' : '')}">
              ${selisih > 0 ? '+' : ''}${selisih.toLocaleString('id-ID')}
            </td>
            <td class="text-right">${Utils.formatRupiah(subOpname)}</td>
          </tr>
        `;
      });
    }

    container.innerHTML = `
      <div class="card">
        <div class="card-header flex-between">
          <div>
            <h3>Rekonsiliasi & Opname Lapangan (Waspang)</h3>
            <p class="text-muted">Validasi realisasi volume pekerjaan lapangan dan penerbitan Berita Acara Rekonsiliasi (BA Rekon).</p>
          </div>
          <div class="flex-gap">
            ${project ? `<button class="btn btn-primary" onclick="RekonWaspangModule.printBARekon('${project.id}')">Cetak BA Rekon (PDF)</button>` : ''}
          </div>
        </div>
        <div class="card-body">
          <div class="form-group" style="max-width: 480px; margin-bottom: 1.5rem;">
            <label>Pilih Project / Nomor PO</label>
            <select class="form-control" onchange="RekonWaspangModule.selectProject(this.value)">
              ${projectOptions || '<option value="">Belum ada data project</option>'}
            </select>
          </div>

          ${project ? `
            <div class="kpi-grid" style="margin-bottom: 1.5rem;">
              <div class="kpi-card">
                <span class="kpi-label">Nilai Awal SPK Subcont</span>
                <strong class="kpi-value">${Utils.formatRupiah(totalKontrak)}</strong>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Nilai Hasil Opname Lapangan</span>
                <strong class="kpi-value text-primary">${Utils.formatRupiah(totalOpname)}</strong>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Status Rekonsiliasi</span>
                <strong class="kpi-value">${project.rekonStatus || 'Draft Opname'}</strong>
              </div>
            </div>

            <div class="table-responsive">
              <table class="table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Kode KHS</th>
                    <th>Uraian Pekerjaan</th>
                    <th>Satuan</th>
                    <th class="text-right">Vol. Kontrak</th>
                    <th class="text-right">Vol. Opname</th>
                    <th class="text-right">Selisih</th>
                    <th class="text-right">Nilai Opname (Subcont)</th>
                  </tr>
                </thead>
                <tbody>
                  ${boqRows || '<tr><td colspan="8" class="text-center">Belum ada rincian item BoQ pada project ini.</td></tr>'}
                </tbody>
              </table>
            </div>

            <div class="flex-between" style="margin-top: 1.5rem;">
              <div>
                <button class="btn btn-success" onclick="RekonWaspangModule.approveRekon('${project.id}')">Sahkan Hasil Opname (Approved)</button>
              </div>
            </div>
          ` : '<p class="text-muted">Silakan buat project terlebih dahulu pada menu Project & SPK.</p>'}
        </div>
      </div>
    `;
  },

  selectProject(projectId) {
    const state = StateManager.getState();
    state.selectedRekonProjectId = projectId;
    StateManager.saveState(state);
    this.render();
  },

  updateOpname(projectId, boqIndex, newVol) {
    const state = StateManager.getState();
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project || !project.boq[boqIndex]) return;

    project.boq[boqIndex].opnameVolume = parseFloat(newVol) || 0;
    StateManager.saveState(state);
    this.render();
  },

  approveRekon(projectId) {
    const state = StateManager.getState();
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project) return;

    project.rekonStatus = 'Approved';
    project.rekonDate = new Date().toISOString().split('T')[0];
    StateManager.saveState(state);
    alert('Berita Acara Rekonsiliasi telah disahkan.');
    this.render();
  },

  printBARekon(projectId) {
    const state = StateManager.getState();
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project) return;

    const subcont = (state.subconts || []).find(s => s.id === project.subcontId) || { name: '-', pic: '-' };
    let rowsHtml = '';
    let totalOpname = 0;

    (project.boq || []).forEach((item, idx) => {
      const khs = (state.khs || []).find(k => k.id === item.khsId) || { code: '-', name: '-', unit: '-', subcontPrice: 0 };
      const volKontrak = Number(item.volume || 0);
      const volOpname = item.opnameVolume !== undefined ? Number(item.opnameVolume) : volKontrak;
      const subtotal = volOpname * khs.subcontPrice;
      totalOpname += subtotal;

      rowsHtml += `
        <tr>
          <td>${idx + 1}</td>
          <td>${khs.code}</td>
          <td>${khs.name}</td>
          <td>${khs.unit}</td>
          <td style="text-align:right">${volKontrak}</td>
          <td style="text-align:right">${volOpname}</td>
          <td style="text-align:right">${Utils.formatRupiah(subtotal)}</td>
        </tr>
      `;
    });

    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.innerHTML = `
        <div class="print-doc">
          <h2 style="text-align:center; margin-bottom:4px;">BERITA ACARA REKONSILIASI (BA REKON)</h2>
          <p style="text-align:center; margin-top:0;">Nomor: BA/${project.poNumber}/${new Date().getFullYear()}</p>
          <hr>
          <table style="width:100%; margin-bottom:16px;">
            <tr><td width="160">Nama Project</td><td>: <strong>${project.name}</strong></td></tr>
            <tr><td>Nomor PO / SPK</td><td>: ${project.poNumber}</td></tr>
            <tr><td>Mitra Pelaksana</td><td>: ${subcont.name} (PIC: ${subcont.pic})</td></tr>
            <tr><td>Tanggal Opname</td><td>: ${project.rekonDate || new Date().toISOString().split('T')[0]}</td></tr>
          </table>
          <table class="print-table" border="1" cellspacing="0" cellpadding="6" style="width:100%; border-collapse:collapse;">
            <thead>
              <tr>
                <th>No</th>
                <th>Kode</th>
                <th>Item Pekerjaan</th>
                <th>Sat</th>
                <th>Vol Kontrak</th>
                <th>Vol Opname</th>
                <th>Total Nilai</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot>
              <tr>
                <th colspan="6" style="text-align:right">TOTAL NILAI REKONSILIASI</th>
                <th style="text-align:right">${Utils.formatRupiah(totalOpname)}</th>
              </tr>
            </tfoot>
          </table>
          <p style="margin-top:12px;"><em>Terbilang: ${Utils.terbilang(totalOpname)} Rupiah</em></p>
          <div style="display:flex; justify-content:space-between; margin-top:48px; text-align:center;">
            <div>Pihak Pertama (Waspang ACM)<br><br><br><br>( ____________________ )</div>
            <div>Pihak Kedua (Mitra Subcont)<br><br><br><br>( ${subcont.pic} )</div>
          </div>
        </div>
      `;
      window.print();
    }
  }
};
