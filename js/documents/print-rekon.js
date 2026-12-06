(function () {
  const COMPANY = {
    name: "PT ARTHA CITRA MANDIRI (ACM)",
    sub: "Outside Plant (OSP) Fiber Optic & FTTH Infrastructure Contractor",
    address: "Jl. Jenderal Sudirman No. 188, Pekanbaru, Riau 28282",
    contact: "Telp: (0761) 889-412 | Email: ops@acm-infra.co.id",
    pmName: "Rizky Pratama, S.T.",
    pmTitle: "Project Manager"
  };

  function generate(reconId) {
    const recon = AppState.getById("recons", reconId);
    if (!recon) {
      App.toast("Data Berita Acara Rekon tidak ditemukan", "error");
      return;
    }

    const project = AppState.getById("projects", recon.projectId) || {
      name: "-",
      poNo: "-",
      spkNo: "-",
      area: "-",
      subcontId: ""
    };

    const subcont = AppState.getById("subconts", project.subcontId) || {
      name: "Mitra Pelaksana",
      pic: "-"
    };

    const boqItems = (AppState.get().boqItems || []).filter(b => b.projectId === project.id);
    const items = Array.isArray(recon.items) && recon.items.length > 0
      ? recon.items
      : boqItems.map(b => ({
          code: b.code,
          desc: b.desc,
          unit: b.unit,
          spkVol: Number(b.vol) || 0,
          actualVol: Number(b.vol) || 0,
          subPrice: Number(b.subPrice) || 0
        }));

    let totalSpkVal = 0;
    let totalActualVal = 0;

    const rowsHtml = items.length > 0
      ? items.map((it, idx) => {
          const spkVol = Number(it.spkVol) || 0;
          const actVol = Number(it.actualVol) || 0;
          const diffVol = actVol - spkVol;
          const price = Number(it.subPrice) || 0;
          const actTotal = actVol * price;

          totalSpkVal += spkVol * price;
          totalActualVal += actTotal;

          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${Utils.escapeHtml(it.code || "-")}</td>
              <td>${Utils.escapeHtml(it.desc || "-")}</td>
              <td style="text-align:center;">${Utils.escapeHtml(it.unit || "-")}</td>
              <td style="text-align:right;">${spkVol.toLocaleString("id-ID")}</td>
              <td style="text-align:right; font-weight:600;">${actVol.toLocaleString("id-ID")}</td>
              <td style="text-align:right;">${diffVol > 0 ? "+" + diffVol.toLocaleString("id-ID") : diffVol.toLocaleString("id-ID")}</td>
              <td style="text-align:right;">${Utils.formatCurrency(price)}</td>
              <td style="text-align:right; font-weight:600;">${Utils.formatCurrency(actTotal)}</td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="9" style="text-align:center; padding:14px;">Tidak ada rincian volume opname pada BA Rekon ini.</td></tr>`;

    const finalAmount = Number(recon.verifiedAmount) > 0 ? Number(recon.verifiedAmount) : totalActualVal;

    const html = `
      <div class="doc-sheet">
        <div class="doc-kop">
          <div>
            <div class="doc-company">${COMPANY.name}</div>
            <div class="doc-sub">${COMPANY.sub}</div>
            <div class="doc-meta">${COMPANY.address}<br>${COMPANY.contact}</div>
          </div>
          <div class="doc-badge">OPNAME LAPANGAN<br>${Utils.escapeHtml((recon.status || "VERIFIED").toUpperCase())}</div>
        </div>

        <div class="doc-title">
          <h2>BERITA ACARA REKONSILIASI PEKERJAAN (BA REKON)</h2>
          <p>Nomor BA: ${Utils.escapeHtml(recon.baNo || recon.id)}</p>
        </div>

        <table class="doc-info-grid">
          <tr>
            <td width="18%"><strong>Nama Project</strong></td>
            <td width="34%">: ${Utils.escapeHtml(project.name)}</td>
            <td width="18%"><strong>Tanggal Opname</strong></td>
            <td width="30%">: ${Utils.formatDate(recon.date)}</td>
          </tr>
          <tr>
            <td><strong>Nomor SPK / PO</strong></td>
            <td>: ${Utils.escapeHtml(project.spkNo || "-")} / ${Utils.escapeHtml(project.poNo || "-")}</td>
            <td><strong>Petugas Waspang</strong></td>
            <td>: ${Utils.escapeHtml(recon.waspangName || "Tim Waspang ACM")}</td>
          </tr>
          <tr>
            <td><strong>Mitra Subcont</strong></td>
            <td>: <strong>${Utils.escapeHtml(subcont.name)}</strong></td>
            <td><strong>Status Validasi</strong></td>
            <td>: <strong>${Utils.escapeHtml(recon.status || "Approved")}</strong></td>
          </tr>
        </table>

        <p style="font-size:12px; margin:12px 0;">
          Pada hari ini, telah dilakukan pemeriksaan bersama (Joint Opname) atas hasil pekerjaan fisik di lapangan dengan rincian perbandingan volume kontrak SPK dan realisasi terpasang sebagai berikut:
        </p>

        <table class="doc-table">
          <thead>
            <tr>
              <th width="4%">No</th>
              <th width="11%">Kode</th>
              <th width="28%">Uraian Pekerjaan</th>
              <th width="6%">Sat</th>
              <th width="9%">Vol SPK</th>
              <th width="9%">Vol Opname</th>
              <th width="8%">Selisih</th>
              <th width="12%">Harga Sat</th>
              <th width="13%">Nilai Opname</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="8" style="text-align:right; font-weight:700;">TOTAL NILAI REALISASI OPNAME DIAKUI</td>
              <td style="text-align:right; font-weight:700; font-size:13px;">${Utils.formatCurrency(finalAmount)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="doc-terbilang">
          <strong>Terbilang:</strong> <em># ${Utils.terbilang(finalAmount)} #</em>
        </div>

        <div class="doc-notes">
          <strong>Catatan Lapangan Waspang:</strong>
          <p style="margin:4px 0 0;">${Utils.escapeHtml(recon.notes || "Seluruh titik terminasi, jalur kabel, dan hasil ukur OPM/OTDR telah sesuai standar kualitas.")}</p>
        </div>

        <div class="doc-sign-grid" style="grid-template-columns: repeat(3, 1fr);">
          <div class="doc-sign-box">
            <div>Diperiksa Oleh,</div>
            <div><strong>Waspang Lapangan</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${Utils.escapeHtml(recon.waspangName || "Koord. Waspang")}</u></strong></div>
            <div>Pengawas Lapangan</div>
          </div>
          <div class="doc-sign-box">
            <div>Disetujui Oleh,</div>
            <div><strong>${COMPANY.name}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${COMPANY.pmName}</u></strong></div>
            <div>${COMPANY.pmTitle}</div>
          </div>
          <div class="doc-sign-box">
            <div>Diterima Oleh,</div>
            <div><strong>${Utils.escapeHtml(subcont.name)}</strong></div>
            <div class="doc-sign-space"></div>
            <div><strong><u>${Utils.escapeHtml(subcont.pic)}</u></strong></div>
            <div>Pelaksana Subcont</div>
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

  window.PrintRekon = { generate };
})();
