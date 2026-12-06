/**
 * ACM ERP - Modul Invoice & Pembayaran Termin Subcont (Accounting)
 * Global Script Mode (window.InvoiceSubcontModule)
 */
window.InvoiceSubcontModule = {
  init: function () {
    this.render();
  },

  render: function () {
    const tbody = document.getElementById('invoice-table-body');
    const summaryEl = document.getElementById('invoice-summary-cards');
    if (!tbody) return;

    const state = window.AppState ? window.AppState.get() : {};
    const invoices = state.invoices || [];
    const projects = state.projects || [];
    const subconts = state.subconts || [];

    if (summaryEl) {
      const totalTagihan = invoices.reduce((acc, inv) => acc + Number(inv.amount || 0), 0);
      const totalPaid = invoices.filter(i => i.status === 'Paid').reduce((acc, inv) => acc + Number(inv.amount || 0), 0);
      const totalUnpaid = totalTagihan - totalPaid;

      summaryEl.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Total Tagihan Masuk</div>
          <div class="kpi-value">${window.Utils.formatRupiah(totalTagihan)}</div>
        </div>
        <div class="kpi-card accent-emerald">
          <div class="kpi-label">Sudah Dibayar (Lunas)</div>
          <div class="kpi-value">${window.Utils.formatRupiah(totalPaid)}</div>
        </div>
        <div class="kpi-card accent-amber">
          <div class="kpi-label">Menunggu Pembayaran</div>
          <div class="kpi-value">${window.Utils.formatRupiah(totalUnpaid)}</div>
        </div>
      `;
    }

    if (invoices.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Belum ada data tagihan termin Subcont. Klik "+ Input Tagihan Termin" untuk menambahkan.</td></tr>`;
      return;
    }

    tbody.innerHTML = invoices.map(inv => {
      const proj = projects.find(p => p.id === inv.projectId) || {};
      const sub = subconts.find(s => s.id === (inv.subcontId || proj.subcontId)) || {};
      const isPaid = inv.status === 'Paid';
      const badgeClass = isPaid ? 'badge-success' : 'badge-warning';
      const statusText = isPaid ? 'LUNAS' : 'PENDING';

      return `
        <tr>
          <td><strong>${window.Utils.escapeHtml(inv.invoiceNumber)}</strong><br><small class="text-muted">${window.Utils.formatDate(inv.date)}</small></td>
          <td><strong>${window.Utils.escapeHtml(proj.poNumber || '-')}</strong><br><small>${window.Utils.escapeHtml(proj.name || '-')}</small></td>
          <td>${window.Utils.escapeHtml(sub.name || '-')}</td>
          <td>${window.Utils.escapeHtml(inv.terminLabel || 'Termin 1')}</td>
          <td class="text-right"><strong>${window.Utils.formatRupiah(inv.amount)}</strong></td>
          <td><span class="badge ${badgeClass}">${statusText}</span>${isPaid && inv.paidDate ? `<br><small class="text-muted">${window.Utils.formatDate(inv.paidDate)}</small>` : ''}</td>
          <td class="text-right">
            <div class="btn-group">
              ${!isPaid ? `<button class="btn btn-sm btn-success" onclick="window.InvoiceSubcontModule.markAsPaid('${inv.id}')">Bayar Lunas</button>` : ''}
              <button class="btn btn-sm btn-primary" onclick="window.PrintKwitansi && window.PrintKwitansi.generate('${inv.id}')">Kwitansi</button>
              <button class="btn btn-sm btn-outline" onclick="window.InvoiceSubcontModule.openForm('${inv.id}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="window.InvoiceSubcontModule.deleteInvoice('${inv.id}')">×</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openForm: function (invoiceId) {
    const state = window.AppState.get();
    const projects = state.projects || [];
    const existing = invoiceId ? (state.invoices || []).find(i => i.id === invoiceId) : null;

    if (projects.length === 0) {
      window.App.showToast('Buat data Project terlebih dahulu sebelum mencatat invoice.', 'warning');
      return;
    }

    const projectOptions = projects.map(p =>
      `<option value="${p.id}" ${existing && existing.projectId === p.id ? 'selected' : ''}>${window.Utils.escapeHtml(p.poNumber)} - ${window.Utils.escapeHtml(p.name)}</option>`
    ).join('');

    const html = `
      <form id="form-invoice-subcont" onsubmit="window.InvoiceSubcontModule.saveForm(event, '${invoiceId || ''}')">
        <div class="form-grid">
          <div class="form-group">
            <label>Nomor Invoice / Kwitansi</label>
            <input type="text" name="invoiceNumber" class="form-control" required value="${window.Utils.escapeHtml(existing ? existing.invoiceNumber : 'INV-SUB/' + new Date().getFullYear() + '/' + Math.floor(1000 + Math.random() * 9000))}">
          </div>
          <div class="form-group">
            <label>Tanggal Tagihan</label>
            <input type="date" name="date" class="form-control" required value="${existing ? existing.date : new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group">
            <label>Project Terkait</label>
            <select name="projectId" id="inv-project-select" class="form-control" onchange="window.InvoiceSubcontModule.autoFillAmount(this.value)">
              ${projectOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Keterangan Termin</label>
            <select name="terminLabel" class="form-control">
              <option value="DP / Uang Muka (30%)" ${existing && existing.terminLabel === 'DP / Uang Muka (30%)' ? 'selected' : ''}>DP / Uang Muka (30%)</option>
              <option value="Termin Progres (50%)" ${existing && existing.terminLabel === 'Termin Progres (50%)' ? 'selected' : ''}>Termin Progres (50%)</option>
              <option value="Pelunasan BA Rekon (100%)" ${existing && existing.terminLabel === 'Pelunasan BA Rekon (100%)' ? 'selected' : ''}>Pelunasan BA Rekon (100%)</option>
              <option value="Retensi Pemeliharaan (5%)" ${existing && existing.terminLabel === 'Retensi Pemeliharaan (5%)' ? 'selected' : ''}>Retensi Pemeliharaan (5%)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Nominal Tagihan (Rp)</label>
            <input type="number" name="amount" id="inv-amount-input" class="form-control" required min="1" value="${existing ? existing.amount : ''}">
          </div>
          <div class="form-group">
            <label>Status Pembayaran</label>
            <select name="status" class="form-control">
              <option value="Pending" ${!existing || existing.status === 'Pending' ? 'selected' : ''}>Menunggu Pembayaran (Pending)</option>
              <option value="Paid" ${existing && existing.status === 'Paid' ? 'selected' : ''}>Sudah Dibayar (Lunas)</option>
            </select>
          </div>
        </div>

        <div class="form-group mt-3">
          <label>Catatan Transfer / Referensi Bank</label>
          <input type="text" name="notes" class="form-control" placeholder="Contoh: Transfer via Mandiri Giro ke Rek. Subcont" value="${window.Utils.escapeHtml(existing ? (existing.notes || '') : '')}">
        </div>

        <div class="modal-footer mt-4">
          <button type="button" class="btn btn-outline" onclick="window.App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Invoice</button>
        </div>
      </form>
    `;

    window.App.openModal(existing ? 'Edit Tagihan Termin Subcont' : 'Input Tagihan Termin Subcont', html);
    if (!existing) {
      const sel = document.getElementById('inv-project-select');
      if (sel) this.autoFillAmount(sel.value);
    }
  },

  autoFillAmount: function (projectId) {
    const amountInput = document.getElementById('inv-amount-input');
    if (!amountInput) return;

    const state = window.AppState.get();
    const recons = (state.reconciliations || []).filter(r => r.projectId === projectId && r.status === 'Verified');
    const boqItems = (state.boqItems || []).filter(b => b.projectId === projectId);

    if (recons.length > 0 && window.RekonWaspangModule) {
      const latestRecon = recons[0];
      amountInput.value = Math.round(window.RekonWaspangModule.calcReconTotal(latestRecon, boqItems));
    } else {
      const totalBoqSubcont = boqItems.reduce((sum, b) => sum + (Number(b.volume || 0) * Number(b.subcontPrice || 0)), 0);
      amountInput.value = Math.round(totalBoqSubcont);
    }
  },

  saveForm: function (e, invoiceId) {
    e.preventDefault();
    const form = e.target;
    const state = window.AppState.get();
    const invoices = [...(state.invoices || [])];
    const project = (state.projects || []).find(p => p.id === form.projectId.value) || {};

    const payload = {
      invoiceNumber: form.invoiceNumber.value.trim(),
      date: form.date.value,
      projectId: form.projectId.value,
      subcontId: project.subcontId || '',
      terminLabel: form.terminLabel.value,
      amount: Number(form.amount.value),
      status: form.status.value,
      paidDate: form.status.value === 'Paid' ? new Date().toISOString().split('T')[0] : null,
      notes: form.notes.value.trim()
    };

    if (invoiceId) {
      const idx = invoices.findIndex(i => i.id === invoiceId);
      if (idx !== -1) invoices[idx] = { ...invoices[idx], ...payload };
    } else {
      invoices.unshift({
        id: window.Utils.generateId('INV'),
        ...payload
      });
    }

    window.AppState.update({ invoices: invoices });
    window.App.closeModal();
    window.App.showToast('Data tagihan termin berhasil disimpan.', 'success');
    this.render();
  },

  markAsPaid: function (invoiceId) {
    if (!confirm('Konfirmasi pelunasan pembayaran tagihan ini?')) return;
    const state = window.AppState.get();
    const today = new Date().toISOString().split('T')[0];
    const invoices = (state.invoices || []).map(inv =>
      inv.id === invoiceId ? { ...inv, status: 'Paid', paidDate: today } : inv
    );
    window.AppState.update({ invoices: invoices });
    window.App.showToast('Status pembayaran diperbarui menjadi LUNAS.', 'success');
    this.render();
  },

  deleteInvoice: function (invoiceId) {
    if (!confirm('Hapus data invoice ini?')) return;
    const state = window.AppState.get();
    const invoices = (state.invoices || []).filter(i => i.id !== invoiceId);
    window.AppState.update({ invoices: invoices });
    window.App.showToast('Invoice berhasil dihapus.', 'info');
    this.render();
  }
};
