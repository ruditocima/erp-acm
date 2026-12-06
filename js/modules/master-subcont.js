/* =========================================================
 * ACM ERP - Modul Master Mitra Subcont (Mode Global Script)
 * Lokasi File: acm-erp/js/modules/master-subcont.js
 * ========================================================= */

window.MasterSubcontModule = (function () {
  function getDom() {
    return {
      tbody: document.getElementById('subcont-tbody'),
      searchInput: document.getElementById('subcont-search'),
      btnAdd: document.getElementById('btn-add-subcont')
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
  }

  function render() {
    const dom = getDom();
    if (!dom.tbody) return;

    const state = window.AppState.get();
    const list = state.subconts || [];
    const keyword = (dom.searchInput && dom.searchInput.value ? dom.searchInput.value : '').toLowerCase().trim();

    const filtered = list.filter(function (s) {
      return (
        (s.code || '').toLowerCase().includes(keyword) ||
        (s.name || '').toLowerCase().includes(keyword) ||
        (s.pic || '').toLowerCase().includes(keyword) ||
        (s.specialty || '').toLowerCase().includes(keyword)
      );
    });

    if (filtered.length === 0) {
      dom.tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">Data mitra subcont tidak ditemukan.</td></tr>';
      return;
    }

    dom.tbody.innerHTML = filtered.map(function (s) {
      const isAktif = s.status === 'Aktif';
      const statusBadge = isAktif ? 'badge-success' : 'badge-danger';

      return `
        <tr>
          <td><strong class="text-primary">${window.Utils.escapeHtml(s.code)}</strong></td>
          <td>
            <div style="font-weight:600;">${window.Utils.escapeHtml(s.name)}</div>
            <div class="text-muted" style="font-size:12px;">NPWP: ${window.Utils.escapeHtml(s.npwp || '-')}</div>
          </td>
          <td>
            <div>${window.Utils.escapeHtml(s.pic)}</div>
            <div class="text-muted" style="font-size:12px;">${window.Utils.escapeHtml(s.phone || '-')}</div>
          </td>
          <td><span class="badge badge-info">${window.Utils.escapeHtml(s.specialty || 'OSP FTTH')}</span></td>
          <td>
            <div style="font-weight:600;">${window.Utils.escapeHtml(s.bankName || '-')}</div>
            <div class="font-mono" style="font-size:12px;">${window.Utils.escapeHtml(s.bankAccount || '-')}</div>
          </td>
          <td class="text-center"><span class="badge ${statusBadge}">${window.Utils.escapeHtml(s.status || 'Aktif')}</span></td>
          <td class="text-center">
            <div style="display:flex; gap:6px; justify-content:center;">
              <button class="btn btn-sm btn-secondary" onclick="window.MasterSubcontModule.openModal('${s.id}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="window.MasterSubcontModule.deleteItem('${s.id}')">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openModal(id) {
    const state = window.AppState.get();
    const existing = id ? (state.subconts || []).find(function (x) { return x.id === id; }) : null;

    const html = `
      <form id="form-subcont" onsubmit="window.MasterSubcontModule.saveItem(event, '${existing ? existing.id : ''}')">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Kode Mitra *</label>
            <input type="text" class="form-control" name="code" required placeholder="Contoh: SUB-004" value="${existing ? window.Utils.escapeHtml(existing.code) : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Status Kemitraan *</label>
            <select class="form-control" name="status">
              <option value="Aktif" ${!existing || existing.status === 'Aktif' ? 'selected' : ''}>Aktif</option>
              <option value="Non-Aktif" ${existing && existing.status === 'Non-Aktif' ? 'selected' : ''}>Non-Aktif / Blacklist</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Nama Perusahaan / CV / Mandor Mitra *</label>
          <input type="text" class="form-control" name="name" required placeholder="Contoh: CV Riau Fiber Nusantara" value="${existing ? window.Utils.escapeHtml(existing.name) : ''}">
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Nama PIC / Direktur *</label>
            <input type="text" class="form-control" name="pic" required placeholder="Nama Penanggung Jawab" value="${existing ? window.Utils.escapeHtml(existing.pic) : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">No. Telepon / WhatsApp *</label>
            <input type="text" class="form-control" name="phone" required placeholder="0812-xxxx-xxxx" value="${existing ? window.Utils.escapeHtml(existing.phone || '') : ''}">
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Spesialisasi Pekerjaan</label>
            <input type="text" class="form-control" name="specialty" placeholder="Contoh: Civil Work, Penarikan Kabel & Splicing" value="${existing ? window.Utils.escapeHtml(existing.specialty || '') : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">NPWP</label>
            <input type="text" class="form-control" name="npwp" placeholder="00.000.000.0-000.000" value="${existing ? window.Utils.escapeHtml(existing.npwp || '') : ''}">
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Nama Bank Pencairan *</label>
            <input type="text" class="form-control" name="bankName" required placeholder="Contoh: Bank Mandiri / BCA / BRI" value="${existing ? window.Utils.escapeHtml(existing.bankName || '') : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Nomor Rekening & Atas Nama *</label>
            <input type="text" class="form-control" name="bankAccount" required placeholder="1080012345678 a.n CV Riau Fiber" value="${existing ? window.Utils.escapeHtml(existing.bankAccount || '') : ''}">
          </div>
        </div>
        <div class="modal-footer" style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border-color); display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Simpan Perubahan' : 'Simpan Mitra Subcont'}</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Edit Data Mitra Subcont' : 'Registrasi Mitra Subcont Baru', html);
  }

  function saveItem(event, id) {
    event.preventDefault();
    const form = event.target;
    const payload = {
      code: form.code.value.trim().toUpperCase(),
      name: form.name.value.trim(),
      pic: form.pic.value.trim(),
      phone: form.phone.value.trim(),
      specialty: form.specialty.value.trim() || 'OSP FTTH',
      npwp: form.npwp.value.trim() || '-',
      bankName: form.bankName.value.trim(),
      bankAccount: form.bankAccount.value.trim(),
      status: form.status.value
    };

    const state = window.AppState.get();
    const list = state.subconts ? state.subconts.slice() : [];

    if (id) {
      const idx = list.findIndex(function (x) { return x.id === id; });
      if (idx !== -1) {
        list[idx] = Object.assign({}, list[idx], payload);
      }
      window.App.showToast('Data mitra subcont berhasil diperbarui.', 'success');
    } else {
      list.push(Object.assign({ id: window.Utils.generateId('SUB') }, payload));
      window.App.showToast('Mitra subcont baru berhasil didaftarkan.', 'success');
    }

    window.AppState.update({ subconts: list });
    window.App.closeModal();
  }

  function deleteItem(id) {
    if (!confirm('Hapus mitra subcont ini dari master data?')) return;
    const state = window.AppState.get();
    const list = (state.subconts || []).filter(function (x) { return x.id !== id; });
    window.AppState.update({ subconts: list });
    window.App.showToast('Mitra subcont telah dihapus.', 'info');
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
