(function () {
  const COMPANY = {
    name: "PT ARTHA CITRA MANDIRI (ACM)",
    sub: "Outside Plant (OSP) Fiber Optic & FTTH Infrastructure Contractor",
    address: "Jl. Jenderal Sudirman No. 188, Pekanbaru, Riau 28282",
    contact: "Telp: (0761) 889-412 | Email: ops@acm-infra.co.id | NPWP: 09.412.881.5-216.000",
    director: "Ir. Hendra Wijaya",
    directorTitle: "Direktur Utama"
  };

  function generate(projectId) {
    const project = AppState.getById("projects", projectId);
    if (!project) {
      App.toast("Data project tidak ditemukan", "error");
      return;
    }

    const subcont = AppState.getById("subconts", project.subcontId) || {
      name: "Mitra Pelaksana Belum Ditunjuk",
      pic: "-",
      phone: "-",
      address: "-",
      npwp: "-"
    };

    const boqItems = (AppState.get().boqItems || []).filter(b => b.projectId === project.id);
    const totalSubcont = boqItems.reduce((sum, item) => sum + ((Number(item.vol) || 0) * (Number(item.subPrice) || 0)), 0);

    const rowsHtml = boqItems.length > 0
      ? boqItems.map((item, idx) => {
          const subtotal = (Number(item.vol) || 0) * (Number(item.subPrice) || 0);
          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${Utils.escapeHtml(item.code || "-")}</td>
              <td>${Utils.escapeHtml(item.desc || "-")}</td>
              <td style="text-align:center;">${Utils.escapeHtml(item.unit || "-")}</td>
              <td style="text-align:right;">${Number(item.vol || 0).toLocaleString("id-ID")}</td>
              <td style="text-align:right;">${Utils.formatCurrency(item.subPrice)}</td>
              <td style="text-align:right; font-weight:600;">${Utils.formatCurrency(subtotal)}</td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="7" style="text-align:center; padding:14px;">Belum ada rincian item BoQ pada project ini.</td></tr>`;

    const html = `
      <div class="doc-sheet">
        <div class="doc-kop">
          <div>
            <div class="doc-company">${COMPANY.name}</div>
            <div class="doc-sub">${COMPANY.sub}</div>
            <div class="doc-meta">${COMPANY.address}<br>${COMPANY.contact}</div>
          </div>
          <div class="doc-badge">DOKUMEN RESMI<br>SPK KONTRAKTOR</div>
        </div>

        <div class="doc-title">
          <h2>SURAT PERINTAH KERJA (SPK)</h2>
          <p>Nomor: ${Utils.escapeHtml(project.spkNo || project.id)}</p>
        </div>

        <table class="doc-info-grid">
          <tr>
            <td width="18%"><strong>Nama Project</strong></td>
            <td width="34%">: ${Utils.escapeHtml(project.name)}</td>
            <td width="18%"><strong>Tanggal SPK</strong></td>
            <td width="30%">: ${Utils.formatDate(project.startDate || new Date().toISOString().slice(0, 10))}</td>
          </tr>
          <tr>
            <td><strong>Nomor PO Owner</strong></td>
            <td>: ${Utils.escapeHtml(project.poNo || "-")} (${Utils.escapeHtml(project.owner || "Owner")})</td>
            <td><strong>Target Selesai</strong></td>
            <td>: ${Utils.formatDate(project.endDate)}</td>
          </tr>
          <tr>
            <td><strong>Area / Lokasi</strong></td>
            <td>: ${Utils.escapeHtml(project.area || "-")}</td>
            <td><strong>Mitra Subcont</strong></td>
            <td>: <strong>${Utils.escapeHtml(subcont.name)}</strong></td>
          </tr>
          <tr>
            <td><strong>PIC Lapangan</strong></td>
            <td>: ${Utils.escapeHtml(subcont.pic)} (${Utils.escapeHtml(subcont.phone)})</td>
            <td><strong>NPWP Mitra</strong></td>
            <td>: ${Utils.escapeHtml(subcont.npwp)}</td>
          </tr>
        </table>

        <p style="font-size:12px; margin:12px 0;">
          Dengan ini <strong>${COMPANY.name}</strong> memberikan perintah kerja kepada <strong>${Utils.escapeHtml(subcont.name)}</strong> untuk melaksanakan pekerjaan konstruksi jaringan fiber optik sesuai rincian Volume dan Harga Satuan Subcont berikut:
        </p>

        <table class="doc-table">
          <thead>
            <tr>
              <th width="5%">No</th>
              <th width="13%">Kode KHS</th>
              <th width="34%">Uraian Pekerjaan</th>
              <th width="8%">Sat</th>
              <th width="10%">Volume</th>
              <th width="14%">Harga Satuan</th>
              <th width="16%">Jumlah Harga</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="6" style="text-align:right; font-weight:700;">TOTAL NILAI KONTRAK SPK (EXCL. PPN)</td>
              <td style="text-align:right; font-weight:700; font-size:13px;">${Utils.formatCurrency(totalSubcont)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="doc-terbilang">
          <strong>Terbilang:</strong> <em># ${Utils.terbilang(totalSubcont)} #</em>
        </div>

        <div class="doc-notes">
          <strong>Ketentuan Pelaksanaan:</strong>
          <ol>
            <li>Pekerjaan wajib mengikuti standar teknis instalasi OSP/FTTH serta spesifikasi material yang disetujui Waspang.</li>
            <li>Penagihan termin wajib melampirkan Berita Acara Rekonsiliasi (BA Rekon) volume terpasang yang telah disahkan Waspang.</li>
            <li>Keterlambatan penyelesaian melampaui target tanpa adendum tertulis dikenakan denda sesuai ketentuan kontrak induk.</li>
          </ol>
        </div>

        <div class="doc-sign-grid">
          <div class="doc-sign-box">
            <div>Pemberi Tugas,</div>
            <div><strong>${COMPANY.name}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${COMPANY.director}</u></strong></div>
            <div>${COMPANY.directorTitle}</div>
          </div>
          <div class="doc-sign-box">
            <div>Penerima Tugas,</div>
            <div><strong>${Utils.escapeHtml(subcont.name)}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${Utils.escapeHtml(subcont.pic)}</u></strong></div>
            <div>Penanggung Jawab Lapangan</div>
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

  window.PrintSPK = { generate };
})();
