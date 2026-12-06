// Modul Invoice & Pembayaran Subcont (acm-erp/js/modules/invoice-subcont.js)
const InvoiceSubcontModule = {
  render() {
    const state = StateManager.getState();
    const container = document.getElementById('module-content');
    if (!container) return;

    const invoices = state.invoices || [];
    const rows = invoices.map((inv, idx) => {
      const project = (state.projects || []).find(p => p.id === inv.projectId) || { poNumber: '-', name: '-' };
      const subcont = (state.subconts || []).find(s => s.id === inv.subcontId) || { name: '-', bankAccount: '-' };
      const badgeClass = inv.status === 'Lunas' ? 'badge-success' : 'badge-warning';

      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${inv.invoiceNumber}</strong></td>
          <td>${project.poNumber} - ${project.name}</td>
          <td>${subcont.name}<br><small class="text-muted">${subcont.bankAccount || '-'}</small></td>
          <td>${inv.termin || 'Termin 100%'}</td>
          <td class="text-right"><strong>${Utils.formatRupiah(inv.amount)}</strong></td>
          <td><span class="badge ${badgeClass}">${inv.status}</span></td>
          <td>
            ${inv.status !== 'Lunas'
              ? `<button class="btn btn-sm btn-success" onclick="InvoiceSubcontModule.markPaid('${inv.id}')">Bayar Lunas</button>`
              : `<button class="btn btn-sm btn-secondary" onclick="InvoiceSubcontModule.printReceipt('${inv.id}')">Cetak Kwitansi</button>`
            }
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="card">
        <div class="card-header flex-between">
          <div>
            <h3>Invoice & Pencairan Termin Subcont</h3>
            <p class="text-muted">Verifikasi tagihan mitra subcont berdasarkan BA Rekon dan penerbitan Kwitansi Lunas.</p>
          </div>
          <button class="btn btn-primary" onclick="InvoiceSubcontModule.openCreateModal()">+ Buat Tagihan / Termin</button>
        </div>
        <div class="card-body">
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>No. Invoice</th>
                  <th>Project / PO</th>
                  <th>Mitra Subcont & Rekening</th>
                  <th>Keterangan Termin</th>
                  <th class="text-right">Nominal Tagihan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${rows || '<tr><td colspan="8" class="text-center">Belum ada data tagihan subcont.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  openCreateModal() {
    const state = StateManager.getState();
    const projects = state.projects || [];
    if (!projects.length) {
      alert('Belum ada data project.');
      return;
    }

    const projectOptions = projects.map(p => `<option value="${p.id}">${p.poNumber} - ${p.name}</option>`).join('');
    const modalBody = document.getElementById('modal-body');
    const modalTitle = document.getElementById('modal-title');
    if (!modalBody || !modalTitle) return;

    modalTitle.textContent = 'Buat Tagihan Termin Subcont';
    modalBody.innerHTML = `
      <form id="form-create-invoice" onsubmit="InvoiceSubcontModule.saveInvoice(event)">
        <div class="form-group">
          <label>Pilih Project</label>
          <select id="inv-project" class="form-control" required onchange="InvoiceSubcontModule.prefillAmount(this.value)">
            <option value="">-- Pilih Project --</option>
            ${projectOptions}
          </select>
        </div>
        <div class="form-group">
          <label>Nomor Invoice Subcont</label>
          <input type="text" id="inv-number" class="form-control" value="INV/${Date.now().toString().slice(-6)}" required>
        </div>
        <div class="form-group">
          <label>Keterangan Termin</label>
          <input type="text" id="inv-termin" class="form-control" value="Termin 100% (BA Rekon)" required>
        </div>
        <div class="form-group">
          <label>Nominal Tagihan (Rp)</label>
          <input type="number" id="inv-amount" class="form-control" required>
        </div>
        <div class="flex-end flex-gap" style="margin-top:1rem;">
          <button type="button" class="btn btn-secondary" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Tagihan</button>
        </div>
      </form>
    `;
    App.openModal();
  },

  prefillAmount(projectId) {
    const state = StateManager.getState();
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project) return;

    let total = 0;
    (project.boq || []).forEach(item => {
      const khs = (state.khs || []).find(k => k.id === item.khsId) || { subcontPrice: 0 };
      const vol = item.opnameVolume !== undefined ? Number(item.opnameVolume) : Number(item.volume || 0);
      total += vol * khs.subcontPrice;
    });

    const amountInput = document.getElementById('inv-amount');
    if (amountInput) amountInput.value = total;
  },

  saveInvoice(e) {
    e.preventDefault();
    const state = StateManager.getState();
    const projectId = document.getElementById('inv-project').value;
    const project = (state.projects || []).find(p => p.id === projectId);
    if (!project) return;

    const newInv = {
      id: Utils.generateId('INV'),
      projectId,
      subcontId: project.subcontId,
      invoiceNumber: document.getElementById('inv-number').value.trim(),
      termin: document.getElementById('inv-termin').value.trim(),
      amount: parseFloat(document.getElementById('inv-amount').value) || 0,
      status: 'Menunggu Pembayaran',
      createdAt: new Date().toISOString().split('T')[0]
    };

    state.invoices = state.invoices || [];
    state.invoices.push(newInv);
    StateManager.saveState(state);
    App.closeModal();
    this.render();
  },

  markPaid(invoiceId) {
    const state = StateManager.getState();
    const inv = (state.invoices || []).find(i => i.id === invoiceId);
    if (!inv) return;

    inv.status = 'Lunas';
    inv.paidDate = new Date().toISOString().split('T')[0];
    StateManager.saveState(state);
    this.render();
  },

  printReceipt(invoiceId) {
    const state = StateManager.getState();
    const inv = (state.invoices || []).find(i => i.id === invoiceId);
    if (!inv) return;

    const project = (state.projects || []).find(p => p.id === inv.projectId) || { poNumber: '-', name: '-' };
    const subcont = (state.subconts || []).find(s => s.id === inv.subcontId) || { name: '-', pic: '-', bankAccount: '-' };

    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.innerHTML = `
        <div class="print-doc" style="border:2px solid #000; padding:24px;">
          <h2 style="text-align:center; margin-bottom:4px;">KWITANSI PEMBAYARAN SUBCONT</h2>
          <p style="text-align:center; margin-top:0;">No. Referensi: ${inv.invoiceNumber}</p>
          <hr>
          <table style="width:100%; line-height:1.8;">
            <tr><td width="180">Sudah Terima Dari</td><td>: <strong>PT. Adhi Cipta Mandiri (ACM)</strong></td></tr>
            <tr><td>Dibayarkan Kepada</td><td>: <strong>${subcont.name}</strong> (${subcont.bankAccount || '-'})</td></tr>
            <tr><td>Uang Sejumlah</td><td>: <em># ${Utils.terbilang(inv.amount)} Rupiah #</em></td></tr>
            <tr><td>Untuk Pembayaran</td><td>: ${inv.termin} - Project ${project.name} (PO: ${project.poNumber})</td></tr>
            <tr><td>Tanggal Lunas</td><td>: ${inv.paidDate || new Date().toISOString().split('T')[0]}</td></tr>
          </table>
          <div style="margin-top:24px; padding:12px; background:#f4f4f4; border:1px solid #ccc; display:inline-block;">
            <strong>NOMINAL: ${Utils.formatRupiah(inv.amount)}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; margin-top:48px; text-align:center;">
            <div>Finance / Accounting ACM<br><br><br><br>( ____________________ )</div>
            <div>Penerima (${subcont.name})<br><br><br><br>( ${subcont.pic} )</div>
          </div>
        </div>
      `;
      window.print();
    }
  }
};
