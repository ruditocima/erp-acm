/* =========================================================
 * ACM ERP - Modul Master Harga Satuan KHS (Mode Global Script)
 * Lokasi File: acm-erp/js/modules/master-khs.js
 * ========================================================= */

window.MasterKHSModule = (function () {
  function getDom() {
    return {
      tbody: document.getElementById('khs-tbody'),
      searchInput: document.getElementById('khs-search'),
      btnAdd: document.getElementById('btn-add-khs'),
      btnExport: document.getElementById('btn-export-khs')
    };
  }

  function bindEvents() {
    const dom = getDom();
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', function () {
        render();
      });
    }
    if (dom.btnAdd) {
      dom.btnAdd.addEventListener('click', function () {
        openModal();
      });
    }
    if (dom.btnExport) {
      dom.btnExport.addEventListener('click', function () {
        exportData();
      });
    }
  }

  function render() {
    const dom = getDom();
    if (!dom.tbody) return;

    const state = window.AppState.get();
    const list = state.khs || [];
    const keyword = (dom.searchInput && dom.searchInput.value ? dom.searchInput.value : '').toLowerCase().trim();

    const filtered = list.filter(function (item) {
      return (
        (item.code || '').toLowerCase().includes(keyword) ||
        (item.name || '').toLowerCase().includes(keyword) ||
        (item.unit || '').toLowerCase().includes(keyword)
      );
    });

    if (filtered.length === 0) {
      dom.tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">Data item KHS tidak ditemukan.</td></tr>';
      return;
    }

    dom.tbody.innerHTML = filtered.map(function (item) {
      const ownerPrice = Number(item.ownerPrice) || 0;
      const subcontPrice = Number(item.subcontPrice) || 0;
      const margin = ownerPrice - subcontPrice;
      const marginPct = ownerPrice > 0 ? ((margin / ownerPrice) * 100).toFixed(1) : '0.0';
      const badgeClass = Number(marginPct) >= 20 ? 'badge-success' : (Number(marginPct) >= 10 ? 'badge-warning' : 'badge-danger');

      return `
        <tr>
          <td><strong class="text-primary">${window.Utils.escapeHtml(item.code)}</strong></td>
          <td>${window.Utils.escapeHtml(item.name)}</td>
          <td><span class="badge badge-neutral">${window.Utils.escapeHtml(item.unit)}</span></td>
          <td class="text-right font-mono">${window.Utils.formatCurrency(ownerPrice)}</td>
          <td class="text-right font-mono">${window.Utils.formatCurrency(subcontPrice)}</td>
          <td class="text-right">
            <div class="font-mono" style="font-weight:600;">${window.Utils.formatCurrency(margin)}</div>
            <span class="badge ${badgeClass}">${marginPct}%</span>
          </td>
          <td class="text-center">
            <div style="display:flex; gap:6px; justify-content:center;">
              <button class="btn btn-sm btn-secondary" onclick="window.MasterKHSModule.openModal('${item.id}')" title="Edit Item">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="window.MasterKHSModule.deleteItem('${item.id}')" title="Hapus Item">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openModal(id) {
    const state = window.AppState.get();
    const existing = id ? (state.khs || []).find(function (x) { return x.id === id; }) : null;

    const html = `
      <form id="form-khs" onsubmit="window.MasterKHSModule.saveItem(event, '${existing ? existing.id : ''}')">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Kode Item KHS *</label>
            <input type="text" class="form-control" name="code" required placeholder="Contoh: FO-KBL-24C" value="${existing ? window.Utils.escapeHtml(existing.code) : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Satuan *</label>
            <select class="form-control" name="unit" required>
              <option value="Meter" ${existing && existing.unit === 'Meter' ? 'selected' : ''}>Meter</option>
              <option value="Batang" ${existing && existing.unit === 'Batang' ? 'selected' : ''}>Batang</option>
              <option value="Unit" ${existing && existing.unit === 'Unit' ? 'selected' : ''}>Unit</option>
              <option value="Core" ${existing && existing.unit === 'Core' ? 'selected' : ''}>Core</option>
              <option value="Titik" ${existing && existing.unit === 'Titik' ? 'selected' : ''}>Titik</option>
              <option value="Ls" ${existing && existing.unit === 'Ls' ? 'selected' : ''}>Ls (Lump Sum)</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Uraian Pekerjaan / Material KHS *</label>
          <input type="text" class="form-control" name="name" required placeholder="Contoh: Penarikan Kabel ADSS 24 Core Aerial" value="${existing ? window.Utils.escapeHtml(existing.name) : ''}">
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Harga Satuan Kontrak Owner (Rp) *</label>
            <input type="number" class="form-control" name="ownerPrice" required min="0" step="100" value="${existing ? existing.ownerPrice : 0}">
          </div>
          <div class="form-group">
            <label class="form-label">Pagu Harga Satuan Subcont (Rp) *</label>
            <input type="number" class="form-control" name="subcontPrice" required min="0" step="100" value="${existing ? existing.subcontPrice : 0}">
          </div>
        </div>
        <div class="modal-footer" style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-color); display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Simpan Perubahan' : 'Tambah Item KHS'}</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Edit Item Master KHS' : 'Tambah Item Master KHS Baru', html);
  }

  function saveItem(event, id) {
    event.preventDefault();
    const form = event.target;
    const code = form.code.value.trim().toUpperCase();
    const name = form.name.value.trim();
    const unit = form.unit.value;
    const ownerPrice = Number(form.ownerPrice.value) || 0;
    const subcontPrice = Number(form.subcontPrice.value) || 0;

    if (!code || !name) {
      window.App.showToast('Kode dan Uraian KHS wajib diisi.', 'error');
      return;
    }

    const state = window.AppState.get();
    const list = state.khs ? state.khs.slice() : [];

    if (id) {
      const idx = list.findIndex(function (x) { return x.id === id; });
      if (idx !== -1) {
        list[idx] = Object.assign({}, list[idx], {
          code: code,
          name: name,
          unit: unit,
          ownerPrice: ownerPrice,
          subcontPrice: subcontPrice
        });
      }
      window.App.showToast('Item KHS berhasil diperbarui.', 'success');
    } else {
      const duplicate = list.some(function (x) { return x.code.toUpperCase() === code; });
      if (duplicate) {
        window.App.showToast('Kode KHS sudah terdaftar di database.', 'error');
        return;
      }
      list.push({
        id: window.Utils.generateId('KHS'),
        code: code,
        name: name,
        unit: unit,
        ownerPrice: ownerPrice,
        subcontPrice: subcontPrice
      });
      window.App.showToast('Item KHS baru berhasil ditambahkan.', 'success');
    }

    window.AppState.update({ khs: list });
    window.App.closeModal();
  }

  function deleteItem(id) {
    if (!confirm('Hapus item KHS ini dari master data?')) return;
    const state = window.AppState.get();
    const list = (state.khs || []).filter(function (x) { return x.id !== id; });
    window.AppState.update({ khs: list });
    window.App.showToast('Item KHS telah dihapus.', 'info');
  }

  function exportData() {
    const state = window.AppState.get();
    const list = state.khs || [];
    if (list.length === 0) {
      window.App.showToast('Tidak ada data KHS untuk diekspor.', 'warning');
      return;
    }

    const rows = [
      ['Kode KHS', 'Uraian Pekerjaan', 'Satuan', 'Harga Owner (Rp)', 'Harga Subcont (Rp)', 'Estimasi Margin (Rp)']
    ];
    list.forEach(function (item) {
      const margin = (Number(item.ownerPrice) || 0) - (Number(item.subcontPrice) || 0);
      rows.push([item.code, item.name, item.unit, item.ownerPrice, item.subcontPrice, margin]);
    });

    window.Utils.exportCsv('Master_KHS_ACM_ERP.csv', rows);
    window.App.showToast('File CSV Master KHS berhasil diunduh.', 'success');
  }

  return {
    init: function () {
      bindEvents();
      render();
    },
    render: render,
    openModal: openModal,
    saveItem: saveItem,
    deleteItem: deleteItem,
    exportData: exportData
  };
})();
