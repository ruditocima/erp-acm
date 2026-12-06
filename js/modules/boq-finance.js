/* =========================================================
 * ACM ERP - Modul BoQ, Gross Margin & Log Adendum (Mode Global Script)
 * Lokasi File: acm-erp/js/modules/boq-finance.js
 * ========================================================= */

window.BoqFinanceModule = (function () {
  let selectedProjectId = '';

  function getDom() {
    return {
      projectSelect: document.getElementById('boq-project-select'),
      tbody: document.getElementById('boq-tbody'),
      addendumTbody: document.getElementById('addendum-tbody'),
      btnAddItem: document.getElementById('btn-add-boq'),
      summaryOwner: document.getElementById('boq-total-owner'),
      summarySubcont: document.getElementById('boq-total-subcont'),
      summaryMargin: document.getElementById('boq-total-margin'),
      summaryPct: document.getElementById('boq-margin-pct')
    };
  }

  function bindEvents() {
    const dom = getDom();
    if (dom.projectSelect) {
      dom.projectSelect.addEventListener('change', function (e) {
        selectedProjectId = e.target.value;
        render();
      });
    }
    if (dom.btnAddItem) {
      dom.btnAddItem.addEventListener('click', function () {
        if (!selectedProjectId) {
          window.App.showToast('Pilih project terlebih dahulu sebelum menambah item BoQ.', 'warning');
          return;
        }
        openModal();
      });
    }
  }

  function populateProjectDropdown() {
    const dom = getDom();
    if (!dom.projectSelect) return;

    const state = window.AppState.get();
    const projects = state.projects || [];

    if (!selectedProjectId && projects.length > 0) {
      selectedProjectId = projects[0].id;
    } else if (projects.length > 0 && !projects.some(function (p) { return p.id === selectedProjectId; })) {
      selectedProjectId = projects[0].id;
    } else if (projects.length === 0) {
      selectedProjectId = '';
    }

    dom.projectSelect.innerHTML = projects.length === 0
      ? '<option value="">-- Belum ada project terdaftar --</option>'
      : projects.map(function (p) {
          const sel = p.id === selectedProjectId ? 'selected' : '';
          return `<option value="${p.id}" ${sel}>${window.Utils.escapeHtml(p.poNumber)} - ${window.Utils.escapeHtml(p.name)}</option>`;
        }).join('');
  }

  function render() {
    populateProjectDropdown();
    const dom = getDom();
    if (!dom.tbody) return;

    const state = window.AppState.get();
    const boqList = (state.boq || []).filter(function (b) { return b.projectId === selectedProjectId; });
    const addendums = (state.addendums || []).filter(function (a) { return a.projectId === selectedProjectId; });

    let totalOwner = 0;
    let totalSubcont = 0;

    if (boqList.length === 0) {
      dom.tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted" style="padding:24px;">Belum ada rincian item BoQ untuk project ini.</td></tr>';
    } else {
      dom.tbody.innerHTML = boqList.map(function (item) {
        const vol = Number(item.volume) || 0;
        const ownerPrice = Number(item.ownerPrice) || 0;
        const subcontPrice = Number(item.subcontPrice) || 0;
        const subTotalOwner = vol * ownerPrice;
        const subTotalSubcont = vol * subcontPrice;
        const margin = subTotalOwner - subTotalSubcont;

        totalOwner += subTotalOwner;
        totalSubcont += subTotalSubcont;

        return `
          <tr>
            <td><strong class="text-primary">${window.Utils.escapeHtml(item.khsCode)}</strong></td>
            <td>${window.Utils.escapeHtml(item.name)}</td>
            <td class="text-center"><span class="badge badge-neutral">${window.Utils.escapeHtml(item.unit)}</span></td>
            <td class="text-right font-mono"><strong>${vol.toLocaleString('id-ID')}</strong></td>
            <td class="text-right font-mono">${window.Utils.formatCurrency(subTotalOwner)}</td>
            <td class="text-right font-mono">${window.Utils.formatCurrency(subTotalSubcont)}</td>
            <td class="text-right font-mono" style="color:var(--success-color); font-weight:600;">${window.Utils.formatCurrency(margin)}</td>
            <td class="text-center">
              <div style="display:flex; gap:6px; justify-content:center;">
                <button class="btn btn-sm btn-secondary" onclick="window.BoqFinanceModule.openModal('${item.id}')">Adendum / Edit</button>
                <button class="btn btn-sm btn-danger" onclick="window.BoqFinanceModule.deleteItem('${item.id}')">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    const totalMargin = totalOwner - totalSubcont;
    const marginPct = totalOwner > 0 ? ((totalMargin / totalOwner) * 100).toFixed(1) : '0.0';

    if (dom.summaryOwner) dom.summaryOwner.textContent = window.Utils.formatCurrency(totalOwner);
    if (dom.summarySubcont) dom.summarySubcont.textContent = window.Utils.formatCurrency(totalSubcont);
    if (dom.summaryMargin) dom.summaryMargin.textContent = window.Utils.formatCurrency(totalMargin);
    if (dom.summaryPct) dom.summaryPct.textContent = marginPct + '%';

    if (dom.addendumTbody) {
      if (addendums.length === 0) {
        dom.addendumTbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted" style="padding:18px;">Belum ada riwayat perubahan volume / adendum pada project ini.</td></tr>';
      } else {
        dom.addendumTbody.innerHTML = addendums.slice().reverse().map(function (log) {
          return `
            <tr>
              <td style="font-size:12px;">${window.Utils.formatDate(log.date)}</td>
              <td><strong>${window.Utils.escapeHtml(log.khsCode)}</strong> - ${window.Utils.escapeHtml(log.itemName)}</td>
              <td class="text-right font-mono">${Number(log.oldVolume).toLocaleString('id-ID')}</td>
              <td class="text-right font-mono"><strong>${Number(log.newVolume).toLocaleString('id-ID')}</strong></td>
              <td>${window.Utils.escapeHtml(log.reason || '-')}</td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  function openModal(boqId) {
    const state = window.AppState.get();
    const khsList = state.khs || [];
    const existing = boqId ? (state.boq || []).find(function (b) { return b.id === boqId; }) : null;

    const khsOptions = khsList.map(function (k) {
      const selected = existing && existing.khsCode === k.code ? 'selected' : '';
      return `<option value="${k.id}" ${selected}>[${window.Utils.escapeHtml(k.code)}] ${window.Utils.escapeHtml(k.name)} (${window.Utils.formatCurrency(k.ownerPrice)})</option>`;
    }).join('');

    const html = `
      <form id="form-boq" onsubmit="window.BoqFinanceModule.saveItem(event, '${existing ? existing.id : ''}')">
        <div class="form-group">
          <label class="form-label">Pilih Item Pekerjaan dari Master KHS *</label>
          <select class="form-control" name="khsId" required ${existing ? 'disabled' : ''}>
            <option value="">-- Pilih Item KHS --</option>
            ${khsOptions}
          </select>
          ${existing ? `<input type="hidden" name="khsCodeHidden" value="${window.Utils.escapeHtml(existing.khsCode)}">` : ''}
        </div>
        <div class="form-group">
          <label class="form-label">Volume Kontrak / Target (${existing ? existing.unit : 'Sesuai Satuan KHS'}) *</label>
          <input type="number" class="form-control" name="volume" required min="0.01" step="any" value="${existing ? existing.volume : 1}">
        </div>
        ${existing ? `
        <div class="form-group">
          <label class="form-label">Alasan Adendum / Perubahan Volume *</label>
          <input type="text" class="form-control" name="reason" required placeholder="Contoh: Penambahan rute kabel sesuai hasil survey lapangan">
        </div>
        ` : ''}
        <div class="modal-footer" style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-color); display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Simpan Adendum BoQ' : 'Tambahkan ke BoQ'}</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Adendum / Revisi Volume BoQ' : 'Tambah Item Pekerjaan ke BoQ Project', html);
  }

  function saveItem(event, boqId) {
    event.preventDefault();
    const form = event.target;
    const state = window.AppState.get();
    const boqList = state.boq ? state.boq.slice() : [];
    const addendums = state.addendums ? state.addendums.slice() : [];
    const volume = Number(form.volume.value) || 0;

    if (boqId) {
      const idx = boqList.findIndex(function (b) { return b.id === boqId; });
      if (idx !== -1) {
        const oldVol = Number(boqList[idx].volume) || 0;
        const reason = form.reason ? form.reason.value.trim() : 'Revisi volume BoQ';
        boqList[idx] = Object.assign({}, boqList[idx], { volume: volume });

        if (oldVol !== volume) {
          addendums.push({
            id: window.Utils.generateId('ADD'),
            projectId: selectedProjectId,
            date: new Date().toISOString().slice(0, 10),
            khsCode: boqList[idx].khsCode,
            itemName: boqList[idx].name,
            oldVolume: oldVol,
            newVolume: volume,
            reason: reason
          });
        }
      }
      window.App.showToast('Volume BoQ diperbarui & dicatat ke Log Adendum.', 'success');
    } else {
      const khsId = form.khsId.value;
      const khsItem = (state.khs || []).find(function (k) { return k.id === khsId; });
      if (!khsItem) {
        window.App.showToast('Item KHS tidak valid.', 'error');
        return;
      }

      const existIdx = boqList.findIndex(function (b) {
        return b.projectId === selectedProjectId && b.khsCode === khsItem.code;
      });

      if (existIdx !== -1) {
        const oldVol = Number(boqList[existIdx].volume) || 0;
        const newVol = oldVol + volume;
        boqList[existIdx] = Object.assign({}, boqList[existIdx], { volume: newVol });
        addendums.push({
          id: window.Utils.generateId('ADD'),
          projectId: selectedProjectId,
          date: new Date().toISOString().slice(0, 10),
          khsCode: khsItem.code,
          itemName: khsItem.name,
          oldVolume: oldVol,
          newVolume: newVol,
          reason: 'Penambahan volume pada item BoQ eksisting'
        });
        window.App.showToast('Volume digabungkan ke item BoQ yang sudah ada.', 'info');
      } else {
        boqList.push({
          id: window.Utils.generateId('BOQ'),
          projectId: selectedProjectId,
          khsCode: khsItem.code,
          name: khsItem.name,
          unit: khsItem.unit,
          volume: volume,
          ownerPrice: Number(khsItem.ownerPrice) || 0,
          subcontPrice: Number(khsItem.subcontPrice) || 0
        });
        window.App.showToast('Item berhasil ditambahkan ke BoQ project.', 'success');
      }
    }

    window.AppState.update({ boq: boqList, addendums: addendums });
    window.App.closeModal();
  }

  function deleteItem(boqId) {
    if (!confirm('Hapus item ini dari rincian BoQ project?')) return;
    const state = window.AppState.get();
    const boqList = (state.boq || []).filter(function (b) { return b.id !== boqId; });
    window.AppState.update({ boq: boqList });
    window.App.showToast('Item BoQ telah dihapus.', 'info');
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
