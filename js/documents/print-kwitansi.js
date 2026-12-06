(function () {
  const COMPANY = {
    name: "PT ARTHA CITRA MANDIRI (ACM)",
    sub: "Outside Plant (OSP) Fiber Optic & FTTH Infrastructure Contractor",
    address: "Jl. Jenderal Sudirman No. 188, Pekanbaru, Riau 28282",
    contact: "Telp: (0761) 889-412 | Email: finance@acm-infra.co.id",
    financeName: "Siti Rahmawati, S.E.",
    financeTitle: "Finance & Accounting Manager"
  };

  function generate(invoiceId) {
    const inv = AppState.getById("invoices", invoiceId);
    if (!inv) {
      App.toast("Data invoice tidak ditemukan", "error");
      return;
    }

    const project = AppState.getById("projects", inv.projectId) || {
      name: "-",
      poNo: "-",
      spkNo: "-",
      subcontId: ""
    };

    const subcont = AppState.getById("subconts", inv.subcontId || project.subcontId) || {
      name: "Mitra Pelaksana",
      pic: "-",
      bank: "-",
      accountNo: "-",
      accountName: "-"
    };

    const amount = Number(inv.amount) || 0;
    const isPaid = (inv.status || "").toLowerCase() === "paid" || (inv.status || "").toLowerCase() === "lunas";
    const statusLabel = isPaid ? "LUNAS / PAID" : "MENUNGGU PEMBAYARAN";
    const stampColor = isPaid ? "#059669" : "#d97706";

    const html = `
      <div class="doc-sheet">
        <div class="doc-kop">
          <div>
            <div class="doc-company">${COMPANY.name}</div>
            <div class="doc-sub">${COMPANY.sub}</div>
            <div class="doc-meta">${COMPANY.address}<br>${COMPANY.contact}</div>
          </div>
          <div class="doc-badge" style="border-color:${stampColor}; color:${stampColor};">
            BUKTI PEMBAYARAN<br>${statusLabel}
          </div>
        </div>

        <div class="doc-title">
          <h2>KWITANSI PEMBAYARAN TERMIN SUBCONT</h2>
          <p>No. Kwitansi: ${Utils.escapeHtml(inv.invoiceNo || inv.id)}</p>
        </div>

        <table class="doc-info-grid" style="margin-top:16px;">
          <tr>
            <td width="24%"><strong>Sudah Dibayarkan Kepada</strong></td>
            <td width="76%">: <strong>${Utils.escapeHtml(subcont.name)}</strong> (PIC: ${Utils.escapeHtml(subcont.pic)})</td>
          </tr>
          <tr>
            <td><strong>Nomor Rekening Tujuan</strong></td>
            <td>: ${Utils.escapeHtml(subcont.bank || "-")} — No. Rek: <strong>${Utils.escapeHtml(subcont.accountNo || "-")}</strong> (a.n. ${Utils.escapeHtml(subcont.accountName || subcont.name)})</td>
          </tr>
          <tr>
            <td><strong>Untuk Pembayaran</strong></td>
            <td>: ${Utils.escapeHtml(inv.term || "Termin Pekerjaan")} — Project <strong>${Utils.escapeHtml(project.name)}</strong></td>
          </tr>
          <tr>
            <td><strong>Referensi SPK / PO</strong></td>
            <td>: SPK: ${Utils.escapeHtml(project.spkNo || "-")} | PO Owner: ${Utils.escapeHtml(project.poNo || "-")}</td>
          </tr>
          <tr>
            <td><strong>Tanggal Tagihan / Bayar</strong></td>
            <td>: Tagihan: ${Utils.formatDate(inv.date)} | Tgl Bayar: ${Utils.formatDate(inv.paidDate || inv.date)}</td>
          </tr>
        </table>

        <div style="margin:20px 0; padding:16px; border:1.5px solid #1e293b; background:#f8fafc; border-radius:6px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:11px; text-transform:uppercase; color:#475569; letter-spacing:0.5px;">Jumlah Nominal Dibayarkan</div>
            <div style="font-size:22px; font-weight:800; color:#0f172a; margin-top:4px;">${Utils.formatCurrency(amount)}</div>
          </div>
          <div style="border:2px solid ${stampColor}; color:${stampColor}; padding:6px 14px; font-weight:800; font-size:13px; border-radius:4px; transform:rotate(-3deg);">
            ${statusLabel}
          </div>
        </div>

        <div class="doc-terbilang">
          <strong>Terbilang:</strong> <em># ${Utils.terbilang(amount)} #</em>
        </div>

        <div class="doc-notes">
          <strong>Keterangan Tambahan:</strong>
          <p style="margin:4px 0 0;">${Utils.escapeHtml(inv.notes || "Pembayaran termin pekerjaan konstruksi OSP/FTTH sesuai Berita Acara Rekonsiliasi yang telah disahkan.")}</p>
        </div>

        <div class="doc-sign-grid">
          <div class="doc-sign-box">
            <div>Disetujui & Dibayarkan Oleh,</div>
            <div><strong>${COMPANY.name}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${COMPANY.financeName}</u></strong></div>
            <div>${COMPANY.financeTitle}</div>
          </div>
          <div class="doc-sign-box">
            <div>Penerima Pembayaran,</div>
            <div><strong>${Utils.escapeHtml(subcont.name)}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${Utils.escapeHtml(subcont.pic)}</u></strong></div>
            <div>Pihak Mitra / Subcont</div>
          </div>
        </div>
      </div>
    `;

    const printArea = document.getElementById("print-area");
    if (!printArea) {
      App.toast("Kontainer #print-area tidak ditemukan di index.html", "error");
      return;
    }
    printArea.innerHTML = html;
    setTimeout(() => window.print(), 150);
  }

  window.PrintKwitansi = { generate };
})();
