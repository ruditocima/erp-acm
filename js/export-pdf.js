window._acmJsPdfPromise = null;

window.ACM_ExportPdf = {
    async ensureJsPdfLoaded() {
        if (window.jspdf && window.jspdf.jsPDF) return true;
        if (window._acmJsPdfPromise) return await window._acmJsPdfPromise;

        window._acmJsPdfPromise = new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'js/vendor/jspdf.umd.min.js?v=2.5.1';
            script.async = true;
            script.onload = () => resolve(Boolean(window.jspdf && window.jspdf.jsPDF));
            script.onerror = () => {
                const cdn = document.createElement('script');
                cdn.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                cdn.async = true;
                cdn.onload = () => resolve(Boolean(window.jspdf && window.jspdf.jsPDF));
                cdn.onerror = () => {
                    window._acmJsPdfPromise = null;
                    resolve(false);
                };
                document.head.appendChild(cdn);
            };
            document.head.appendChild(script);
        });
        return await window._acmJsPdfPromise;
    },

    _fallbackPrint(mode, docTitle) {
        if (typeof this._runSafePrint === 'function') {
            this._runSafePrint(mode, docTitle);
            return;
        }
        if (docTitle) {
            document.title = String(docTitle).replace(/[/\\?%*:|"<>]/g, '_');
        }
        this.printMode = mode;
        const cleanup = () => {
            this.printMode = '';
            document.title = 'ACM-ERP | Integrated System';
            window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);
        this.$nextTick(() => {
            setTimeout(() => {
                window.print();
                setTimeout(cleanup, 4000);
            }, 150);
        });
    },

    async downloadSpkPdf(d) {
        if (!d) return;
        const safeBase = String(d.noSpk || 'SPK_Subcont').replace(/[\\/?%*:|"<>]/g, '-');
        const loaded = await this.ensureJsPdfLoaded();

        if (!loaded || !window.jspdf || !window.jspdf.jsPDF) {
            this._fallbackPrint('spk', safeBase);
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 14;
        const contentW = pageW - margin * 2;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42);
        doc.text('PT ACERO CETHA METALINDO', margin, 17);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', margin, 21.5);
        doc.text('Divisi Operasional & Project Management • Sumatera Region', margin, 25.5);

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.5);
        doc.rect(pageW - margin - 62, 12, 62, 7.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text('SURAT PERINTAH KERJA (SPK)', pageW - margin - 31, 17, { align: 'center' });
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.text('No: ' + (d.noSpk || '-'), pageW - margin, 24, { align: 'right' });

        doc.setLineWidth(0.7);
        doc.line(margin, 28, pageW - margin, 28);

        let y = 32;
        if (d.status !== 'Approved') {
            doc.setFillColor(254, 243, 199);
            doc.setDrawColor(180, 83, 9);
            doc.setLineWidth(0.35);
            doc.rect(margin, y, contentW, 6.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.8);
            doc.setTextColor(120, 53, 15);
            doc.text('DOKUMEN DRAFT / BELUM APPROVED RESMI (' + (d.status || 'NEW') + ')', pageW / 2, y + 4.3, { align: 'center' });
            y += 9;
        }

        doc.setFontSize(8.2);
        const drawMeta = (x, rowY, label, val, maxW = 58) => {
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105);
            doc.text(label, x, rowY);
            doc.text(':', x + 26, rowY);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            const lines = doc.splitTextToSize(String(val || '-'), maxW);
            doc.text(lines, x + 28.5, rowY);
            return Math.max(5, lines.length * 3.8 + 1);
        };

        let yL = y;
        yL += drawMeta(margin, yL, 'Kode Project', d.kodeProject);
        yL += drawMeta(margin, yL, 'Nama Project', d.projectName);
        if (d.segmen) yL += drawMeta(margin, yL, 'Segmen', d.segmen);
        yL += drawMeta(margin, yL, 'No. PO Klien', d.noPO || '-');
        yL += drawMeta(margin, yL, 'Area / Region', d.region || '-');

        let yR = y;
        yR += drawMeta(margin + 93, yR, 'Nama Subcont', d.subcontName);
        yR += drawMeta(margin + 93, yR, 'Area Kerja', d.subcontArea || '-');
        yR += drawMeta(margin + 93, yR, 'Tanggal SPK', d.tanggal || '-');
        yR += drawMeta(margin + 93, yR, 'Jangka Waktu', d.durasiKerja || '30 Hari Kalender');

        y = Math.max(yL, yR) + 4;

        const cols = [
            { label: 'No', w: 9, align: 'center' },
            { label: 'Designator', w: 30, align: 'left' },
            { label: 'Uraian Pekerjaan', w: 61, align: 'left' },
            { label: 'Sat', w: 14, align: 'center' },
            { label: 'Vol', w: 18, align: 'right' },
            { label: 'Harga Satuan', w: 24, align: 'right' },
            { label: 'Jumlah Harga', w: 26, align: 'right' }
        ];

        const drawHeader = (sy) => {
            let cx = margin;
            cols.forEach(c => {
                doc.setFillColor(226, 232, 240);
                doc.setDrawColor(15, 23, 42);
                doc.setLineWidth(0.25);
                doc.rect(cx, sy, c.w, 6.8, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.5);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(c.label, tx, sy + 4.5, { align: c.align });
                cx += c.w;
            });
            return sy + 6.8;
        };

        y = drawHeader(y);

        const sortedSpkItems = typeof this.sortBoqItemsByKhsId === 'function'
            ? this.sortBoqItemsByKhsId(d.items || [], d.kodeProject)
            : (d.items || []);
        sortedSpkItems.forEach((it, idx) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            const descLines = doc.splitTextToSize(String(it.namaPekerjaan || '-'), cols[2].w - 3);
            const rowH = Math.max(6, descLines.length * 3.5 + 2.5);
            if (y + rowH > pageH - 52) {
                doc.addPage();
                y = drawHeader(16);
            }
            const vals = [
                String(idx + 1),
                String(it.designator || '-'),
                descLines,
                String(it.satuan || '-'),
                (Number(it.volAwal) || 0).toLocaleString('id-ID'),
                this.formatRupiah(it.hargaSubcont),
                this.formatRupiah((Number(it.volAwal) || 0) * (Number(it.hargaSubcont) || 0))
            ];
            let cx = margin;
            cols.forEach((c, ci) => {
                doc.setDrawColor(100, 116, 139);
                doc.setLineWidth(0.2);
                doc.rect(cx, y, c.w, rowH);
                doc.setTextColor(15, 23, 42);
                doc.setFont((ci === 1 || ci >= 4) ? 'courier' : 'helvetica', ci === 6 ? 'bold' : 'normal');
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(vals[ci], tx, y + 4, { align: c.align });
                cx += c.w;
            });
            y += rowH;
        });

        if (y + 20 > pageH - 42) {
            doc.addPage();
            y = 18;
        }
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(15, 23, 42);
        doc.rect(margin, y, contentW - 26, 7, 'FD');
        doc.rect(margin + contentW - 26, y, 26, 7, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('TOTAL NILAI SPK (EXCL. PPN)', margin + contentW - 28, y + 4.7, { align: 'right' });
        doc.setFont('courier', 'bold');
        doc.text(this.formatRupiah(d.totalNilai), pageW - margin - 1.5, y + 4.7, { align: 'right' });
        y += 9;

        const terb = 'Terbilang: ' + this.terbilangRupiah(d.totalNilai);
        const terbLines = doc.splitTextToSize(terb, contentW - 4);
        const terbH = Math.max(6.5, terbLines.length * 3.8 + 2.5);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(148, 163, 184);
        doc.rect(margin, y, contentW, terbH, 'FD');
        doc.setFont('helvetica', 'bolditalic');
        doc.setFontSize(7.8);
        doc.text(terbLines, margin + 2, y + 4.3);
        y += terbH + 8;

        if (y + 42 > pageH - 12) {
            doc.addPage();
            y = 20;
        }

        const formatSigTimestamp = (raw, fallbackDate = '') => {
            const str = String(raw || '').trim();
            if (str) {
                if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(str)) {
                    const dt = new Date(str);
                    if (!isNaN(dt.getTime())) {
                        const dd = String(dt.getDate()).padStart(2, '0');
                        const mm = String(dt.getMonth() + 1).padStart(2, '0');
                        const yyyy = dt.getFullYear();
                        const hh = String(dt.getHours()).padStart(2, '0');
                        const mi = String(dt.getMinutes()).padStart(2, '0');
                        return `${dd}/${mm}/${yyyy} ${hh}.${mi}`;
                    }
                }
                return str;
            }
            return fallbackDate ? String(fallbackDate).trim() : '';
        };

        const isSubmitted = d.status === 'Pending Approval' || d.status === 'Approved';
        const sigW = contentW / 3;
        const centers = [margin + sigW * 0.5, margin + sigW * 1.5, margin + sigW * 2.5];
        const headers = [
            ['Dibuat Oleh,', 'Creator / Operasional'],
            ['Disetujui Oleh,', 'PT ACERO CETHA METALINDO'],
            ['Pihak Kedua,', 'Subcont/Pelaksana']
        ];
        const names = [
            d.createdBy || this.currentUser || 'Project',
            d.approvedBy || '( Menunggu Approval )',
            d.subcontName || '( .................................... )'
        ];
        const timestamps = [
            isSubmitted ? formatSigTimestamp(d.createdAt, d.tanggal) : '',
            d.status === 'Approved' ? formatSigTimestamp(d.approvedAt) : '',
            ''
        ];

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        const wrappedNames = names.map(n => doc.splitTextToSize(String(n || '-'), sigW - 4));
        const maxNameLines = Math.max(...wrappedNames.map(l => l.length));
        const lineY = y + 24 + (maxNameLines - 1) * 3.5 + 1.5;
        const tsY = lineY + 4;

        centers.forEach((sx, si) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text(headers[si][0], sx, y, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text(doc.splitTextToSize(headers[si][1], sigW - 4), sx, y + 4.2, { align: 'center' });

            if (si === 0 && isSubmitted) {
                doc.setDrawColor(14, 116, 144);
                doc.setTextColor(14, 116, 144);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.rect(sx - 12, y + 11, 24, 5.5);
                doc.text('SUBMIT', sx, y + 14.8, { align: 'center' });
            } else if (si === 1 && d.status === 'Approved') {
                doc.setDrawColor(4, 120, 87);
                doc.setTextColor(4, 120, 87);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.rect(sx - 12, y + 11, 24, 5.5);
                doc.text('APPROVED', sx, y + 14.8, { align: 'center' });
            }

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text(wrappedNames[si], sx, y + 24, { align: 'center' });
            doc.setDrawColor(100, 116, 139);
            doc.line(sx - 22, lineY, sx + 22, lineY);

            if (timestamps[si]) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(6.8);
                doc.setTextColor(71, 85, 105);
                doc.text(timestamps[si], sx, tsY, { align: 'center' });
            }
        });

        doc.save(safeBase + '.pdf');
        this.showToast('SPK PDF "' + safeBase + '.pdf" berhasil diunduh.');
    },

    async downloadBaRekonPdf(d) {
        if (!d) return;
        const safeBase = String(d.noBaRekon || 'BA_Rekon').replace(/[\\/?%*:|"<>]/g, '-');
        const loaded = await this.ensureJsPdfLoaded();

        if (!loaded || !window.jspdf || !window.jspdf.jsPDF) {
            this._fallbackPrint('rekon', safeBase);
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 13;
        const contentW = pageW - margin * 2;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(15, 23, 42);
        doc.text('PT ACERO CETHA METALINDO', margin, 16);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', margin, 20.5);

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.5);
        doc.rect(pageW - margin - 64, 11.5, 64, 7.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text('BERITA ACARA REKONSILIASI', pageW - margin - 32, 16.5, { align: 'center' });
        doc.setFont('courier', 'bold');
        doc.setFontSize(8);
        doc.text('No: ' + (d.noBaRekon || '-'), pageW - margin, 23, { align: 'right' });

        doc.setLineWidth(0.7);
        doc.line(margin, 26, pageW - margin, 26);

        let y = 29.5;
        if (d.status !== 'Approved') {
            doc.setFillColor(254, 243, 199);
            doc.setDrawColor(180, 83, 9);
            doc.rect(margin, y, contentW, 6, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(120, 53, 15);
            doc.text('DOKUMEN DRAFT / PROSES APPROVAL (' + (d.status || 'NEW') + ')', pageW / 2, y + 4.1, { align: 'center' });
            y += 8.5;
        }

        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'normal');
        doc.text('Kode Project: ' + (d.kodeProject || '-') + (d.segmen ? '  [' + d.segmen + ']' : ''), margin, y);
        doc.text('Nama Subcont: ' + (d.subcontName || '-'), margin + 94, y);
        y += 4.5;
        doc.text('Nama Project: ' + (d.projectName || '-'), margin, y);
        doc.text('Tanggal / SPK: ' + (d.tanggal || '-') + ' • ' + (d.noSpk || '-'), margin + 94, y);
        y += 6.5;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.text('A. REKAPITULASI OPNAME JASA & PEKERJAAN TAMBAH / KURANG', margin, y);
        y += 2;

        const jCols = [
            { label: 'No', w: 8, align: 'center' },
            { label: 'Designator & Uraian', w: 66, align: 'left' },
            { label: 'Vol SPK', w: 18, align: 'right' },
            { label: '(+)', w: 15, align: 'right' },
            { label: '(-)', w: 15, align: 'right' },
            { label: 'Rekon', w: 18, align: 'right' },
            { label: 'Hrg Sat', w: 21, align: 'right' },
            { label: 'Nilai Rekon', w: 23, align: 'right' }
        ];

        const drawJHeader = (sy) => {
            let cx = margin;
            jCols.forEach(c => {
                doc.setFillColor(226, 232, 240);
                doc.setDrawColor(15, 23, 42);
                doc.setLineWidth(0.2);
                doc.rect(cx, sy, c.w, 6, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1 : cx + 1);
                doc.text(c.label, tx, sy + 4.1, { align: c.align });
                cx += c.w;
            });
            return sy + 6;
        };

        y = drawJHeader(y);
        (d.jasaRows || []).forEach((r, idx) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            const lines = doc.splitTextToSize((r.designator || '') + ' - ' + (r.namaPekerjaan || ''), jCols[1].w - 2);
            const rowH = Math.max(5.5, lines.length * 3.3 + 2);
            if (y + rowH > pageH - 40) {
                doc.addPage();
                y = drawJHeader(15);
            }
            const vals = [
                String(idx + 1),
                lines,
                Number(r.volAwal || 0).toLocaleString('id-ID'),
                r.volTambah > 0 ? '+' + Number(r.volTambah).toLocaleString('id-ID') : '0',
                r.volKurang > 0 ? '-' + Number(r.volKurang).toLocaleString('id-ID') : '0',
                Number(r.volRekon || 0).toLocaleString('id-ID'),
                this.formatRupiah(r.hargaSubcont),
                this.formatRupiah(r.nilaiRekon)
            ];
            let cx = margin;
            jCols.forEach((c, ci) => {
                doc.setDrawColor(100, 116, 139);
                doc.rect(cx, y, c.w, rowH);
                doc.setFont(ci >= 2 ? 'courier' : 'helvetica', ci === 7 ? 'bold' : 'normal');
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1 : cx + 1);
                doc.text(vals[ci], tx, y + 3.8, { align: c.align });
                cx += c.w;
            });
            y += rowH;
        });

        const sum = d.summary || {};
        y += 5;
        if (y + 42 > pageH - 35) {
            doc.addPage();
            y = 16;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.text('B. RINGKASAN NILAI AKHIR & SISA HAK TAGIHAN SUBCONT', margin, y);
        y += 2.5;

        const summaryRows = [
            ['1. Nilai Kontrak SPK Awal', this.formatRupiah(sum.nilaiKontrakAwal)],
            ['2. Nett Pekerjaan Tambah / Kurang', (sum.nilaiTambahKurang >= 0 ? '+' : '') + this.formatRupiah(sum.nilaiTambahKurang)],
            ['3. Total Nilai Jasa Hasil Rekon (1 + 2)', this.formatRupiah(sum.totalJasaRekon)],
            ['4. Dikurangi: Potongan Selisih Material Gudang', '-' + this.formatRupiah(sum.potonganMaterial)],
            ['5. Dikurangi: Invoice / Termin Sudah Diajukan/Dibayar', '-' + this.formatRupiah(sum.totalSudahDitagih)],
            ['6. SISA HAK TAGIHAN BERSIH SUBCONT', this.formatRupiah(sum.sisaTagihanSubcont)]
        ];
        summaryRows.forEach((sr, idx) => {
            const isFinal = idx === summaryRows.length - 1;
            doc.setFillColor(isFinal ? 226 : 248, isFinal ? 232 : 250, isFinal ? 240 : 252);
            doc.setDrawColor(15, 23, 42);
            doc.rect(margin, y, contentW - 42, 6, isFinal ? 'FD' : 'D');
            doc.rect(margin + contentW - 42, y, 42, 6, isFinal ? 'FD' : 'D');
            doc.setFont('helvetica', isFinal ? 'bold' : 'normal');
            doc.setFontSize(7.8);
            doc.text(sr[0], margin + 2, y + 4.2);
            doc.setFont('courier', isFinal ? 'bold' : 'normal');
            doc.text(sr[1], pageW - margin - 2, y + 4.2, { align: 'right' });
            y += 6;
        });

        y += 8;
        if (y + 34 > pageH - 12) {
            doc.addPage();
            y = 20;
        }
        const sigW = contentW / 4;
        const sigTitles = [
            ['Opname / Pembuat,', 'Waspang / Logistik', d.createdBy || d.waspangName || '( ............ )'],
            ['Approval L1,', 'Project Manager', d.approvedL1By || '( Menunggu PM )'],
            ['Approval Final,', 'Accounting / BOD', d.approvedL2By || '( Menunggu Final )'],
            ['Pihak Kedua,', d.subcontName || 'Subcont', '( ............ )']
        ];
        sigTitles.forEach((st, idx) => {
            const sx = margin + sigW * (idx + 0.5);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.text(st[0], sx, y, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text(doc.splitTextToSize(st[1], sigW - 3), sx, y + 3.8, { align: 'center' });
            doc.text(st[2], sx, y + 21, { align: 'center' });
            doc.line(sx - 18, y + 22, sx + 18, y + 22);
        });

        doc.save(safeBase + '.pdf');
        this.showToast('BA Rekon PDF "' + safeBase + '.pdf" berhasil diunduh.');
    },

    async downloadClientRekonPdf(d) {
        if (!d) return;
        const safeBase = String(d.noBaRekonKlien || 'BA_Rekon_Klien').replace(/[\\/?%*:|"<>]/g, '-');
        const loaded = await this.ensureJsPdfLoaded();

        if (!loaded || !window.jspdf || !window.jspdf.jsPDF) {
            this._fallbackPrint('client-rekon', safeBase);
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 12;
        const contentW = pageW - margin * 2;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(15, 23, 42);
        doc.text('PT ACERO CETHA METALINDO', margin, 16);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text('Berita Acara Rekonsiliasi Akhir Project & Pekerjaan Tambah / Kurang (Klien)', margin, 20.5);

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.5);
        doc.rect(pageW - margin - 66, 11.5, 66, 7.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text('BA REKON KLIEN (FINAL PROJECT)', pageW - margin - 33, 16.5, { align: 'center' });
        doc.setFont('courier', 'bold');
        doc.setFontSize(8);
        doc.text('No: ' + (d.noBaRekonKlien || '-'), pageW - margin, 23, { align: 'right' });

        doc.setLineWidth(0.7);
        doc.line(margin, 26, pageW - margin, 26);

        let y = 29;
        if (d.status && d.status !== 'Approved') {
            doc.setFillColor(254, 243, 199);
            doc.setDrawColor(180, 83, 9);
            doc.rect(margin, y, contentW, 5.8, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.4);
            doc.setTextColor(120, 53, 15);
            doc.text('DOKUMEN DRAFT / MENUNGGU PERSETUJUAN PM (' + d.status + ')', pageW / 2, y + 4, { align: 'center' });
            y += 8;
        }
        doc.setFontSize(8);
        const drawMeta = (x, rowY, label, val, maxW = 65) => {
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105);
            doc.text(label, x, rowY);
            doc.text(':', x + 22, rowY);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            const lines = doc.splitTextToSize(String(val || '-'), maxW);
            doc.text(lines, x + 24.5, rowY);
            return Math.max(4.6, lines.length * 3.8 + 1);
        };

        let yL = y;
        yL += drawMeta(margin, yL, 'Kode Project', d.kodeProject, 68);
        yL += drawMeta(margin, yL, 'Nama Project', d.projectName, 68);
        yL += drawMeta(margin, yL, 'Area / Region', d.region, 68);

        let yR = y;
        yR += drawMeta(margin + 98, yR, 'Klien', d.clientName, 62);
        yR += drawMeta(margin + 98, yR, 'No. PO Klien', d.noPO, 62);
        yR += drawMeta(margin + 98, yR, 'Tanggal BA', d.tanggal, 62);

        y = Math.max(yL, yR) + 4;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.text('A. RINCIAN VOLUME AKHIR KLIEN & PEKERJAAN TAMBAH / KURANG', margin, y);
        y += 2.2;

        const cols = [
            { label: 'No', w: 8, align: 'center' },
            { label: 'Designator & Uraian', w: 60, align: 'left' },
            { label: 'Awal', w: 17, align: 'right' },
            { label: '(+)', w: 14, align: 'right' },
            { label: '(-)', w: 14, align: 'right' },
            { label: 'Akhir', w: 17, align: 'right' },
            { label: 'Hrg Satuan', w: 26, align: 'right' },
            { label: 'Nilai Akhir', w: 30, align: 'right' }
        ];

        const drawHeader = (sy) => {
            let cx = margin;
            cols.forEach(c => {
                doc.setFillColor(226, 232, 240);
                doc.setDrawColor(15, 23, 42);
                doc.setLineWidth(0.2);
                doc.rect(cx, sy, c.w, 6, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1 : cx + 1);
                doc.text(c.label, tx, sy + 4.1, { align: c.align });
                cx += c.w;
            });
            return sy + 6;
        };

        y = drawHeader(y);
        (d.rows || []).forEach((r, idx) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            const lines = doc.splitTextToSize((r.designator || '') + ' - ' + (r.namaPekerjaan || ''), cols[1].w - 2);
            const rowH = Math.max(5.5, lines.length * 3.3 + 2);
            if (y + rowH > pageH - 42) {
                doc.addPage();
                y = drawHeader(15);
            }
            const vals = [
                String(idx + 1),
                lines,
                Number(r.volAwal || 0).toLocaleString('id-ID'),
                r.volTambah > 0 ? '+' + Number(r.volTambah).toLocaleString('id-ID') : '0',
                r.volKurang > 0 ? '-' + Number(r.volKurang).toLocaleString('id-ID') : '0',
                Number(r.volAkhir || 0).toLocaleString('id-ID'),
                this.formatRupiah(r.hargaSatuan),
                this.formatRupiah(r.nilaiAkhir)
            ];
            let cx = margin;
            cols.forEach((c, ci) => {
                doc.setDrawColor(100, 116, 139);
                doc.rect(cx, y, c.w, rowH);
                doc.setFont(ci >= 2 ? 'courier' : 'helvetica', ci === 7 ? 'bold' : 'normal');
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1 : cx + 1);
                doc.text(vals[ci], tx, y + 3.8, { align: c.align });
                cx += c.w;
            });
            y += rowH;
        });

        const sum = d.summary || {};
        y += 5;
        if (y + 42 > pageH - 34) {
            doc.addPage();
            y = 16;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.text('B. REKAPITULASI NILAI AKHIR PROJECT (KLIEN)', margin, y);
        y += 2.5;

        const summaryRows = [
            ['1. Nilai Kontrak Awal (PO)', this.formatRupiah(sum.nilaiKontrakAwal)],
            ['2. Pekerjaan Tambah (+)', '+' + this.formatRupiah(sum.nilaiTambah)],
            ['3. Pekerjaan Kurang (-)', '-' + this.formatRupiah(sum.nilaiKurang)],
            ['4. NILAI AKHIR PROJECT HASIL REKON KLIEN (Excl. PPN)', this.formatRupiah(sum.totalNilaiAkhirKlien)],
            ['5. Sudah Ditagihkan ke Klien (DPP Invoice)', '-' + this.formatRupiah(sum.totalSudahDitagihDpp)],
            ['6. SISA NILAI PROJECT BELUM DITAGIHKAN (DPP)', this.formatRupiah(sum.sisaBelumDitagihDpp)]
        ];
        summaryRows.forEach((sr, idx) => {
            const isHi = idx === 3 || idx === 5;
            doc.setFillColor(isHi ? 226 : 248, isHi ? 232 : 250, isHi ? 240 : 252);
            doc.setDrawColor(15, 23, 42);
            doc.rect(margin, y, contentW - 44, 6, isHi ? 'FD' : 'D');
            doc.rect(margin + contentW - 44, y, 44, 6, isHi ? 'FD' : 'D');
            doc.setFont('helvetica', isHi ? 'bold' : 'normal');
            doc.setFontSize(7.8);
            doc.text(sr[0], margin + 2, y + 4.2);
            doc.setFont('courier', isHi ? 'bold' : 'normal');
            doc.text(sr[1], pageW - margin - 2, y + 4.2, { align: 'right' });
            y += 6;
        });

        y += 4;
        const terb = 'Terbilang Nilai Akhir Project: ' + this.terbilangRupiah(sum.totalNilaiAkhirKlien);
        const terbLines = doc.splitTextToSize(terb, contentW - 4);
        doc.setFont('helvetica', 'bolditalic');
        doc.setFontSize(7.6);
        doc.text(terbLines, margin + 1, y);
        y += terbLines.length * 4 + 8;

        if (y + 32 > pageH - 12) {
            doc.addPage();
            y = 20;
        }
        const isSubmitted = d.status === 'Pending Approval' || d.status === 'Approved';
        const sigW = contentW / 3;
        [
            ['Diajukan Oleh,', 'Operasional / Site', d.createdBy || d.picAcm || '( ........................ )', isSubmitted ? 'SUBMIT' : '', d.createdAt || ''],
            ['Disetujui Oleh,', 'Project Manager', d.status === 'Approved' ? (d.approvedBy || 'PM') : '( Menunggu PM )', d.status === 'Approved' ? 'APPROVED' : '', d.approvedAt || ''],
            ['Disetujui Pihak Klien,', d.clientName || 'Klien', d.picKlien || '( ........................ )', '', '']
        ].forEach((st, idx) => {
            const sx = margin + sigW * (idx + 0.5);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            doc.setTextColor(15, 23, 42);
            doc.text(st[0], sx, y, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text(doc.splitTextToSize(st[1], sigW - 4), sx, y + 4, { align: 'center' });
            if (st[3]) {
                const isApp = st[3] === 'APPROVED';
                doc.setDrawColor(isApp ? 4 : 14, isApp ? 120 : 116, isApp ? 87 : 144);
                doc.setTextColor(isApp ? 4 : 14, isApp ? 120 : 116, isApp ? 87 : 144);
                doc.setFontSize(6.8);
                doc.rect(sx - 12, y + 9.5, 24, 5);
                doc.text(st[3], sx, y + 13, { align: 'center' });
            }
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.8);
            doc.setTextColor(15, 23, 42);
            doc.text(doc.splitTextToSize(st[2], sigW - 4), sx, y + 21, { align: 'center' });
            doc.setDrawColor(100, 116, 139);
            doc.line(sx - 21, y + 22.5, sx + 21, y + 22.5);
            if (st[4]) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(6.6);
                doc.setTextColor(71, 85, 105);
                doc.text(String(st[4]), sx, y + 26, { align: 'center' });
            }
        });

        doc.save(safeBase + '.pdf');
        this.showToast('BA Rekon Klien PDF "' + safeBase + '.pdf" berhasil diunduh.');
    },

    buildBastDocumentPayload(txOrDocNo) {
        let docNo = '';
        let seedTx = null;
        if (typeof txOrDocNo === 'string') {
            docNo = txOrDocNo.trim();
        } else if (txOrDocNo && typeof txOrDocNo === 'object') {
            seedTx = txOrDocNo;
            docNo = (txOrDocNo.noDokumen || '').trim();
        }

        let items = [];
        if (docNo) {
            items = (this.warehouseTransactions || [])
                .filter(t => t && (t.noDokumen || '').trim() === docNo)
                .sort((a, b) => (a.id || '').localeCompare(b.id || ''));
            if (items.length === 0) {
                items = (this.warehouseTransactions || []).filter(t => t && t.id === docNo);
            }
        }
        if (items.length === 0 && seedTx) {
            items = [seedTx];
        }
        if (items.length === 0) return null;

        const head = items[0];
        const titleMap = {
            'KELUAR_SUBCONT': 'BERITA ACARA SERAH TERIMA (BAST) MATERIAL',
            'RETURN_SUBCONT': 'BERITA ACARA PENGEMBALIAN (RETURN) MATERIAL',
            'TRANSFER': 'BERITA ACARA TRANSFER ANTAR GUDANG',
            'MASUK': 'BUKTI PENERIMAAN BARANG (INBOUND WAREHOUSE)',
            'STOK_AWAL': 'BERITA ACARA STOK AWAL GUDANG',
            'PENYESUAIAN_KURANG': 'BERITA ACARA PENYESUAIAN STOK GUDANG'
        };

        const prj = head.kodeProject ? this.getProjectByCode(head.kodeProject) : null;
        const totalQty = items.reduce((s, x) => s + (Number(x.qty) || 0), 0);
        const resolvedSubId = head.subcontId || (head.jenisTx === 'KELUAR_SUBCONT' ? 'Other Subcont' : '');

        return {
            noDokumen: docNo || head.id,
            tanggal: head.tanggal || '-',
            jenisTx: head.jenisTx,
            jenisLabel: this.getWarehouseTxLabel(head.jenisTx),
            docTitle: titleMap[head.jenisTx] || 'BERITA ACARA SERAH TERIMA BARANG',
            gudangLabel: this.getWarehouseName(head.gudangId) + ' (' + this.getWarehouseRegion(head.gudangId) + ')',
            targetGudangLabel: head.targetGudangId
                ? (this.getWarehouseName(head.targetGudangId) + ' (' + this.getWarehouseRegion(head.targetGudangId) + ')')
                : '',
            kodeProject: head.kodeProject || '',
            projectName: prj ? prj.projectName : (head.kodeProject || ''),
            subcontName: resolvedSubId ? this.getSubcontName(resolvedSubId) : '',
            keterangan: head.keterangan || '-',
            createdBy: head.createdBy || 'Warehouse / Logistik',
            createdAt: head.createdAt || '',
            status: (head.status || '').trim() || 'Approved',
            approvedBy: head.approvedBy || '',
            approvedByJabatan: head.approvedByJabatan || head.approvedByRole || '',
            approvedAt: head.approvedAt || '',
            rejectedBy: head.rejectedBy || '',
            rejectedReason: head.rejectedReason || '',
            attachmentUrl: head.attachmentUrl || '',
            attachmentName: head.attachmentName || '',
            items,
            totalQty
        };
    },

    async buildBastBarangPdfDoc(txOrDocNo) {
        const payload = this.buildBastDocumentPayload(txOrDocNo);
        if (!payload) return null;

        const safeBase = 'BAST_' + String(payload.noDokumen || 'Material').replace(/[\\/?%*:|"<>]/g, '-');
        const loaded = await this.ensureJsPdfLoaded();
        if (!loaded || !window.jspdf || !window.jspdf.jsPDF) {
            return { doc: null, payload, safeBase };
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 14;
        const contentW = pageW - margin * 2;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(15, 23, 42);
        doc.text('PT ACERO CETHA METALINDO', margin, 14);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', margin, 18);
        doc.text('Divisi Warehouse & Logistik • Sumatera Region', margin, 21.5);

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(15, 23, 42);
        doc.text('No: ' + payload.noDokumen, pageW - margin, 15, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.text('Tanggal: ' + payload.tanggal, pageW - margin, 19.5, { align: 'right' });

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.65);
        doc.line(margin, 24.5, pageW - margin, 24.5);

        let yOffset = 27;
        if (payload.status !== 'Approved') {
            doc.setFillColor(254, 243, 199);
            doc.setDrawColor(180, 83, 9);
            doc.setLineWidth(0.4);
            doc.rect(margin, yOffset, contentW, 5.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(120, 53, 15);
            const bannerText = payload.status === 'Rejected'
                ? 'DOKUMEN DITOLAK — STOK TIDAK BERUBAH'
                : 'STATUS: MENUNGGU APPROVAL — STOK BELUM TERUPDATE';
            doc.text(bannerText, pageW / 2, yOffset + 3.8, { align: 'center' });
            yOffset += 7;
        }

        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.35);
        doc.rect(margin, yOffset, contentW, 7.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(payload.docTitle, pageW / 2, yOffset + 5, { align: 'center' });

        let y = yOffset + 11;
        doc.setFontSize(8);
        const leftX = margin;
        const rightX = margin + 93;

        const drawMeta = (x, rowY, label, val, maxW = 60) => {
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105);
            doc.text(label, x, rowY);
            doc.text(':', x + 27, rowY);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            const lines = doc.splitTextToSize(String(val || '-'), maxW);
            doc.text(lines, x + 29.5, rowY);
            return Math.max(4.4, lines.length * 3.6 + 0.8);
        };

        let yL = y;
        yL += drawMeta(leftX, yL, 'Jenis Transaksi', payload.jenisLabel, 60);
        yL += drawMeta(leftX, yL, 'Gudang Asal', payload.gudangLabel, 60);
        if (payload.targetGudangLabel) {
            yL += drawMeta(leftX, yL, 'Gudang Tujuan', payload.targetGudangLabel, 60);
        }
        yL += drawMeta(leftX, yL, 'Dicatat Oleh', payload.createdBy, 60);
        if (payload.subcontName) {
            yL += drawMeta(leftX, yL, 'Tim Subcont', payload.subcontName, 59);
        }
        yL += drawMeta(leftX, yL, 'Status Approval', payload.status, 59);

        let yR = y;
        if (payload.kodeProject) {
            yR += drawMeta(rightX, yR, 'Kode Project', payload.kodeProject, 59);
            yR += drawMeta(rightX, yR, 'Nama Project', payload.projectName, 59);
        }
        yR += drawMeta(rightX, yR, 'Keterangan', payload.keterangan, 59);

        y = Math.max(yL, yR) + 2;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        const introText = payload.jenisTx === 'KELUAR_SUBCONT'
            ? 'Pada hari ini dilakukan penyerahan material proyek dari Gudang PT Acero Cetha Metalindo kepada Tim Subcont pelaksana dengan rincian material sebagai berikut:'
            : payload.jenisTx === 'RETURN_SUBCONT'
            ? 'Pada hari ini dilakukan pengembalian (return) sisa material proyek dari Tim Subcont ke Gudang PT Acero Cetha Metalindo dengan rincian sebagai berikut:'
            : payload.jenisTx === 'TRANSFER'
            ? 'Pada hari ini dilakukan pengiriman/transfer material antar gudang PT Acero Cetha Metalindo dengan rincian sebagai berikut:'
            : 'Berikut adalah rincian catatan material pada transaksi gudang PT Acero Cetha Metalindo:';
        const introLines = doc.splitTextToSize(introText, contentW);
        doc.text(introLines, margin, y);
        y += introLines.length * 3.6 + 2;

        const cols = [
            { label: 'No', w: 10, align: 'center' },
            { label: 'Kode Barang', w: 32, align: 'left' },
            { label: 'Nama Material', w: 68, align: 'left' },
            { label: 'ID Drum', w: 24, align: 'center' },
            { label: 'Satuan', w: 18, align: 'center' },
            { label: 'Qty', w: 30, align: 'right' }
        ];

        const drawTableHeader = (startY) => {
            doc.setLineWidth(0.3);
            let cx = margin;
            cols.forEach(c => {
                doc.setFillColor(226, 232, 240);
                doc.setDrawColor(15, 23, 42);
                doc.rect(cx, startY, c.w, 6, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.8);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 2 : cx + 2);
                doc.text(c.label, tx, startY + 4.2, { align: c.align });
                cx += c.w;
            });
            return startY + 6;
        };

        y = drawTableHeader(y);

        payload.items.forEach((it, idx) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            const nameLines = doc.splitTextToSize(String(it.namaBarang || '-'), cols[2].w - 4);
            const rowH = Math.max(5.5, nameLines.length * 3.5 + 2);

            if (y + rowH > pageH - 46) {
                doc.addPage();
                y = drawTableHeader(14);
            }

            const vals = [
                String(idx + 1),
                String(it.kodeBarang || '-'),
                nameLines,
                String(it.drumId || '-'),
                String(it.satuan || '-'),
                (Number(it.qty) || 0).toLocaleString('id-ID')
            ];

            let cx = margin;
            cols.forEach((c, ci) => {
                doc.setDrawColor(100, 116, 139);
                doc.setLineWidth(0.2);
                doc.rect(cx, y, c.w, rowH);
                doc.setTextColor(15, 23, 42);
                if (ci === 1 || ci === 3 || ci === 5) doc.setFont('courier', ci === 5 ? 'bold' : 'normal');
                else doc.setFont('helvetica', 'normal');

                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 2 : cx + 2);
                doc.text(vals[ci], tx, y + 3.8, { align: c.align });
                cx += c.w;
            });
            y += rowH;
        });

        y += 4.5;
        if (y + 38 > pageH - 10) {
            doc.addPage();
            y = 16;
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(51, 65, 85);
        const closing = 'Demikian Berita Acara ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya. Material yang telah diserahterimakan menjadi tanggung jawab pihak penerima.';
        const closingLines = doc.splitTextToSize(closing, contentW);
        doc.text(closingLines, margin, y);
        y += closingLines.length * 3.6 + 4.5;

        const formatBastTimestamp = (raw, fallbackDate = '') => {
            const str = String(raw || '').trim();
            if (str) {
                if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(str)) {
                    const dt = new Date(str);
                    if (!isNaN(dt.getTime())) {
                        const dd = String(dt.getDate()).padStart(2, '0');
                        const mm = String(dt.getMonth() + 1).padStart(2, '0');
                        const yyyy = dt.getFullYear();
                        const hh = String(dt.getHours()).padStart(2, '0');
                        const mi = String(dt.getMinutes()).padStart(2, '0');
                        return `${dd}/${mm}/${yyyy}, ${hh}.${mi}`;
                    }
                }
                return str;
            }
            return fallbackDate ? String(fallbackDate).trim() : '';
        };

        const sigW = contentW / 3;
        const sigCenters = [margin + sigW * 0.5, margin + sigW * 1.5, margin + sigW * 2.5];
        const isInboundOrReturn = payload.jenisTx === 'MASUK' || payload.jenisTx === 'RETURN_SUBCONT';
        const submitterIdx = isInboundOrReturn ? 2 : 0;

        const giverRole = payload.jenisTx === 'RETURN_SUBCONT'
            ? (payload.subcontName || 'Subcont / Pelaksana')
            : 'Supplier / Pengirim';
        const receiverRole = payload.jenisTx === 'KELUAR_SUBCONT'
            ? (payload.subcontName || 'Other Subcont')
            : payload.jenisTx === 'TRANSFER'
            ? 'Kepala Gudang Tujuan'
            : 'Kepala Gudang / Logistik';

        const pmApproverName = payload.status === 'Approved'
            ? (payload.approvedBy || 'Project Manager')
            : '(Menunggu Approval)';

        const sigHeaders = isInboundOrReturn
            ? [
                ['Diserahkan Oleh,', giverRole],
                ['Mengetahui / Menyetujui,', 'Project Manager'],
                ['Diterima Oleh,', 'Adm Gudang / PIC Area']
            ]
            : [
                ['Diserahkan Oleh,', 'Adm Gudang / PIC Area'],
                ['Mengetahui / Menyetujui,', 'Project Manager'],
                ['Diterima Oleh,', receiverRole]
            ];
        const sigNames = isInboundOrReturn
            ? [
                '( ........................................ )',
                pmApproverName,
                payload.createdBy || 'Warehouse / Logistik'
            ]
            : [
                payload.createdBy || 'Warehouse / Logistik',
                pmApproverName,
                '( ........................................ )'
            ];

        const submitTs = formatBastTimestamp(payload.createdAt, payload.tanggal !== '-' ? payload.tanggal : '');
        const approveTs = payload.status === 'Approved' ? formatBastTimestamp(payload.approvedAt) : '';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        const wrappedHeaderRoles = sigHeaders.map(h => doc.splitTextToSize(String(h[1] || '-'), sigW - 4));
        const maxHeaderLines = Math.max(...wrappedHeaderRoles.map(l => l.length));
        const wrappedSigNames = sigNames.map(n => doc.splitTextToSize(String(n || '-'), sigW - 4));
        const maxSigNameLines = Math.max(...wrappedSigNames.map(l => l.length));

        const stampY = y + 3.8 + (maxHeaderLines - 1) * 3.4 + 3.2;
        const nameY = stampY + 5.2 + 5.0;
        const lineY = nameY + (maxSigNameLines - 1) * 3.5 + 1.2;
        const tsY = lineY + 3.5;

        const renderSignatures = (deltaY) => {
            sigCenters.forEach((sx, si) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.setTextColor(15, 23, 42);
                doc.text(sigHeaders[si][0], sx, y + deltaY, { align: 'center' });
                doc.setFont('helvetica', 'bold');
                doc.text(wrappedHeaderRoles[si], sx, y + 3.8 + deltaY, { align: 'center' });

                if (si === submitterIdx) {
                    doc.setDrawColor(14, 116, 144);
                    doc.setTextColor(14, 116, 144);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(6.8);
                    doc.rect(sx - 13, stampY + deltaY, 26, 5.2, 'D');
                    doc.text('SUBMIT', sx, stampY + deltaY + 3.7, { align: 'center' });
                } else if (si === 1 && payload.status === 'Approved') {
                    doc.setDrawColor(4, 120, 87);
                    doc.setTextColor(4, 120, 87);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(6.8);
                    doc.rect(sx - 13, stampY + deltaY, 26, 5.2, 'D');
                    doc.text('APPROVED', sx, stampY + deltaY + 3.7, { align: 'center' });
                }

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8);
                doc.setTextColor(15, 23, 42);
                doc.text(wrappedSigNames[si], sx, nameY + deltaY, { align: 'center' });
                doc.setDrawColor(100, 116, 139);
                doc.line(sx - 22, lineY + deltaY, sx + 22, lineY + deltaY);

                const tsText = si === submitterIdx
                    ? submitTs
                    : (si === 1 && payload.status === 'Approved' ? approveTs : '');
                if (tsText) {
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(6.8);
                    doc.setTextColor(71, 85, 105);
                    doc.text(tsText, sx, tsY + deltaY, { align: 'center' });
                }
            });
        };

        if (tsY + 4 > pageH - 10) {
            doc.addPage();
            const newY = 18;
            renderSignatures(newY - y);
        } else {
            renderSignatures(0);
        }

        return { doc, payload, safeBase };
    },

    async downloadBastBarangPdf(txOrDocNo) {
        const res = await this.buildBastBarangPdfDoc(txOrDocNo);
        if (!res) {
            this.showToast('Data dokumen BAST Barang tidak ditemukan.');
            return;
        }
        if (res.doc) {
            res.doc.save(res.safeBase + '.pdf');
            this.showToast('BAST PDF "' + res.safeBase + '.pdf" berhasil diunduh.');
        } else {
            this.bastPrintData = res.payload;
            this._fallbackPrint('bast', res.safeBase);
        }
    },

    async sendBastPdfToTelegram(txOrDocNo, stage = 'SUBMITTED') {
        if (!supabaseClient) return false;
        try {
            const res = await this.buildBastBarangPdfDoc(txOrDocNo);
            if (!res || !res.doc || !res.payload) {
                this.showToast('BAST tersimpan, namun gagal membuat PDF untuk Telegram.');
                return false;
            }

            const bytes = new Uint8Array(res.doc.output('arraybuffer'));
            let binary = '';
            const chunkSize = 0x8000;
            for (let i = 0; i < bytes.length; i += chunkSize) {
                binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
            }
            const pdfBase64 = btoa(binary);

            const p = res.payload;
            const esc = (v) => String(v ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const clip = (v, max = 160) => {
                const s = String(v ?? '-').trim();
                return s.length > max ? (s.slice(0, max - 3) + '...') : s;
            };
            const isApproved = stage === 'APPROVED' || p.status === 'Approved';
            const suffix = isApproved ? '_APPROVED' : '_PENDING';
            const fileName = res.safeBase + suffix + '.pdf';
            const jenisUpper = String(p.jenisLabel || 'Mutasi Material').toUpperCase();

            const captionLines = [
                isApproved
                    ? `✅ <b>BAST MUTASI MATERIAL APPROVED (${esc(jenisUpper)})</b>`
                    : `📦 <b>PENGAJUAN BAST MUTASI MATERIAL (${esc(jenisUpper)})</b>`,
                '',
                `• <b>No Dokumen:</b> <code>${esc(p.noDokumen)}</code>`,
                `• <b>Tanggal:</b> ${esc(p.tanggal)}`,
                `• <b>Jenis Mutasi:</b> ${esc(p.jenisLabel)}`,
                `• <b>Gudang Asal:</b> ${esc(clip(p.gudangLabel, 100))}`,
                p.targetGudangLabel ? `• <b>Gudang Tujuan:</b> ${esc(clip(p.targetGudangLabel, 100))}` : '',
                p.kodeProject ? `• <b>Project:</b> <code>${esc(p.kodeProject)}</code> — ${esc(clip(p.projectName, 120))}` : '',
                p.subcontName ? `• <b>Tim Subcont:</b> ${esc(clip(p.subcontName, 80))}` : '',
                `• <b>Jumlah Material:</b> ${p.items.length} Baris (Total Qty: ${Number(p.totalQty || 0).toLocaleString('id-ID')})`,
                `• <b>Dicatat Oleh:</b> ${esc(p.createdBy)}`,
                isApproved
                    ? `• <b>Disetujui PM:</b> ${esc(p.approvedBy || '-')} (${esc(p.approvedAt || '-')})`
                    : '• <b>Status:</b> Pending Approval PM (Stok belum terupdate)',
                p.keterangan && p.keterangan !== '-' ? `• <b>Keterangan:</b> ${esc(clip(p.keterangan, 180))}` : ''
            ].filter(Boolean).join('\n');

            const { data, error } = await supabaseClient.functions.invoke('send-telegram-bast-pdf', {
                body: {
                    fileName,
                    pdfBase64,
                    caption: captionLines
                }
            });

            if (error || (data && data.ok === false)) {
                throw new Error(error?.message || data?.error || 'Gagal mengirim ke Edge Function');
            }
            this.showToast('BAST PDF "' + fileName + '" terkirim ke Telegram!');
            return true;
        } catch (err) {
            console.warn('sendBastPdfToTelegram error:', err);
            this.showToast('BAST tersimpan, namun gagal kirim PDF ke Telegram: ' + (err.message || err));
            return false;
        }
    },

    async sendSubcontPaidTelegramNotif(inv) {
        if (!supabaseClient || !inv) return false;
        try {
            const esc = (v) => String(v ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const clip = (v, max = 160) => {
                const s = String(v ?? '-').trim();
                return s.length > max ? (s.slice(0, max - 3) + '...') : s;
            };
            const prj = typeof this.getProjectByCode === 'function' ? this.getProjectByCode(inv.kodeProject) : null;
            const spk = typeof this.resolveSpkForSubcontInvoice === 'function' ? this.resolveSpkForSubcontInvoice(inv) : null;
            const noSpk = spk?.noSpk || ((inv.noInvoice || '').match(/^INV-(.+)-(\d+)$/i)?.[1]) || '';

            const messageLines = [
                '💰 <b>INVOICE SUBCONT LUNAS / DICAIRKAN</b>',
                '',
                `• <b>No. Kwitansi:</b> <code>${esc(inv.noKwitansi || '-')}</code>`,
                `• <b>No. Invoice:</b> <code>${esc(inv.noInvoice || '-')}</code>`,
                noSpk ? `• <b>Ref. SPK:</b> <code>${esc(noSpk)}</code>` : '',
                `• <b>Subcont:</b> ${esc(clip(inv.subcontName || '-', 100))}`,
                `• <b>Project:</b> <code>${esc(inv.kodeProject || '-')}</code> — ${esc(clip(inv.projectName || '-', 140))}`,
                prj?.region ? `• <b>Area / Region:</b> ${esc(prj.region)}` : '',
                inv.segmen ? `• <b>Segmen:</b> ${esc(inv.segmen)}` : '',
                `• <b>Termin:</b> ${esc(clip(inv.termin || '-', 100))}`,
                `• <b>Nominal Cair:</b> <b>${esc(this.formatRupiah(inv.nominal))}</b>`,
                `• <b>Tanggal Cair:</b> ${esc(inv.tanggalBayar || '-')}`,
                inv.catatanBayar ? `• <b>Ref. Transfer / Catatan:</b> ${esc(clip(inv.catatanBayar, 180))}` : '',
                `• <b>Diproses Oleh:</b> ${esc(inv.paidBy || this.currentUser || 'Finance & Accounting')}`,
                '• <b>Status:</b> ✅ LUNAS (PAID)'
            ].filter(Boolean).join('\n');

            const { data, error } = await supabaseClient.functions.invoke('send-telegram-bast-pdf', {
                body: {
                    type: 'SUBCONT_PAID',
                    message: messageLines,
                    parseMode: 'HTML'
                }
            });

            if (error || (data && data.ok === false)) {
                throw new Error(error?.message || data?.error || 'Gagal mengirim ke Edge Function');
            }
            this.showToast('Notifikasi pelunasan "' + (inv.noInvoice || '-') + '" terkirim ke Telegram!');
            return true;
        } catch (err) {
            console.warn('sendSubcontPaidTelegramNotif error:', err);
            this.showToast('Pembayaran tersimpan, namun gagal kirim notif ke Telegram: ' + (err.message || err));
            return false;
        }
    },

    async sendClientPaymentEstimateTelegram(combo, meta = {}) {
        if (!supabaseClient) {
            this.showToast('Koneksi Supabase belum aktif untuk mengirim notifikasi Telegram.');
            return false;
        }
        if (!combo || !Array.isArray(combo.items) || combo.items.length === 0) return false;

        try {
            const esc = (v) => String(v ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const clip = (v, max = 90) => {
                const s = String(v ?? '-').trim();
                return s.length > max ? (s.slice(0, max - 3) + '...') : s;
            };

            const targetAmt = Number(meta.targetAmount) || 0;
            const diffSigned = Number(combo.signedDiff) || 0;
            const diffAbs = Math.abs(diffSigned);
            const statusLabel = combo.isExact
                ? '✅ Cocok Persis (Selisih Rp 0)'
                : (diffSigned > 0
                    ? `⚠️ Mendekati (Lebih Bayar ${esc(this.formatRupiah(diffAbs))})`
                    : `⚠️ Mendekati (Kurang Bayar ${esc(this.formatRupiah(diffAbs))})`);

            const headerLines = [
                '💳 <b>ESTIMASI PEMBAYARAN INVOICE KLIEN (NET CB)</b>',
                '',
                `• <b>Pembayaran Masuk:</b> <b>${esc(this.formatRupiah(targetAmt))}</b>`,
                `• <b>Total Net CB Terpilih:</b> <b>${esc(this.formatRupiah(combo.totalNetCb))}</b>`,
                `• <b>Pola / Kelompok:</b> <b>${esc(combo.groupBadge || '-')}</b> — ${esc(combo.groupDetail || '-')}`,
                `• <b>Status Analisa:</b> ${statusLabel} (${combo.accuracyPct}%)`,
                `• <b>Tanggal CB / Analisa:</b> ${esc(meta.tglCb || '-')}`,
                meta.notes ? `• <b>Catatan:</b> ${esc(clip(meta.notes, 160))}` : '',
                `• <b>Dianalisa Oleh:</b> ${esc(this.currentUser || 'Finance & Accounting')}`,
                '',
                `📋 <b>LIST OUTSTANDING ESTIMASI TERBAYAR (${combo.items.length} Invoice):</b>`,
                '<i>No - Lokasi/Project - Term - Net CB</i>'
            ].filter(Boolean);

            const itemLines = combo.items.map((inv, idx) => {
                const no = idx + 1;
                const lokasi = esc(clip(inv.lokasiPekerjaan || '-', 80));
                const term = esc(inv.termInv || '-');
                const netCb = esc(this.formatRupiah(inv.nettTerima));
                const subMeta = [
                    inv.noInvoice ? `Inv: <code>${esc(inv.noInvoice)}</code>` : '',
                    inv.noPO ? `PO: <code>${esc(inv.noPO)}</code>` : '',
                    inv.area ? esc(inv.area) : ''
                ].filter(Boolean).join(' | ');
                return `${no}. ${lokasi} - ${term} - <b>${netCb}</b>` + (subMeta ? `\n   └ <i>${subMeta}</i>` : '');
            });

            const footerLines = [
                '',
                `📊 <b>Sisa Invoice Outstanding Lainnya:</b> ${Number(meta.remainingCount) || 0} Invoice (${esc(this.formatRupiah(meta.remainingTotalNetCb || 0))})`
            ];

            let messageText = [...headerLines, ...itemLines, ...footerLines].join('\n');

            if (messageText.length > 3950) {
                const compactItems = combo.items.map((inv, idx) =>
                    `${idx + 1}. ${esc(clip(inv.lokasiPekerjaan || '-', 55))} - ${esc(inv.termInv || '-')} - <b>${esc(this.formatRupiah(inv.nettTerima))}</b>`
                );
                messageText = [...headerLines, ...compactItems, ...footerLines].join('\n');
                if (messageText.length > 3950) {
                    messageText = messageText.slice(0, 3920) + '\n... (terpotong batas pesan Telegram)';
                }
            }

            const { data, error } = await supabaseClient.functions.invoke('notify-telegram-lunas', {
                body: {
                    type: 'CLIENT_PAYMENT_ESTIMATE',
                    message: messageText,
                    parseMode: 'HTML',
                    estimate: {
                        targetAmount: targetAmt,
                        totalNetCb: Number(combo.totalNetCb) || 0,
                        signedDiff: diffSigned,
                        accuracyPct: combo.accuracyPct,
                        isExact: Boolean(combo.isExact),
                        groupBadge: combo.groupBadge || '',
                        groupDetail: combo.groupDetail || '',
                        tglCb: meta.tglCb || '',
                        notes: meta.notes || '',
                        analyzedBy: this.currentUser || '',
                        remainingCount: Number(meta.remainingCount) || 0,
                        remainingTotalNetCb: Number(meta.remainingTotalNetCb) || 0,
                        items: combo.items.map((inv, idx) => ({
                            no: idx + 1,
                            id: inv.id,
                            lokasi: inv.lokasiPekerjaan || '-',
                            term: inv.termInv || '-',
                            netCb: Number(inv.nettTerima) || 0,
                            noInvoice: inv.noInvoice || '',
                            noPO: inv.noPO || '',
                            area: inv.area || ''
                        }))
                    }
                }
            });

            if (error || (data && data.ok === false)) {
                throw new Error(error?.message || data?.error || 'Gagal memanggil notify-telegram-lunas');
            }
            this.showToast('Notifikasi estimasi (' + combo.items.length + ' invoice) terkirim ke Telegram!');
            return true;
        } catch (err) {
            console.warn('sendClientPaymentEstimateTelegram error:', err);
            this.showToast('Gagal kirim notifikasi ke Telegram: ' + (err.message || err));
            return false;
        }
    },

    async downloadSubcontInvSubmissionPdf(inv, isAuto = false) {
        if (!inv) return;

        const safeBase = 'Bukti_Pengajuan_' + String(inv.noInvoice || inv.id || 'Subcont').replace(/[\\/?%*:|"<>]/g, '-');
        const prj = typeof this.getProjectByCode === 'function' ? this.getProjectByCode(inv.kodeProject) : null;
        const sub = (this.subconts || []).find(s => s.id === inv.subcontId) || null;
        const spk = typeof this.resolveSpkForSubcontInvoice === 'function' ? this.resolveSpkForSubcontInvoice(inv) : null;

        const noSpkDisplay = spk?.noSpk || ((inv.noInvoice || '').match(/^INV-(.+)-(\d+)$/i)?.[1]) || '-';
        const nilaiSpk = spk && typeof this.getSpkTotalNilai === 'function' ? this.getSpkTotalNilai(spk) : 0;
        const progressSpk = spk && typeof this.getSpkPhysicalProgress === 'function'
            ? this.getSpkPhysicalProgress(spk)
            : (typeof this.getSubcontPhysicalProgress === 'function'
                ? this.getSubcontPhysicalProgress(inv.kodeProject, inv.subcontId, inv.segmen || null)
                : 0);
        const totalPaidBefore = (this.subcontInvoices || [])
            .filter(i => i.id !== inv.id && i.status === 'Paid' && i.kodeProject === inv.kodeProject && i.subcontId === inv.subcontId && (i.segmen || '') === (inv.segmen || ''))
            .reduce((s, i) => s + (Number(i.nominal) || 0), 0);

        const loaded = await this.ensureJsPdfLoaded();
        if (loaded && window.jspdf && window.jspdf.jsPDF) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const margin = 14;
            const contentW = pageW - margin * 2;

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(13);
            doc.setTextColor(15, 23, 42);
            doc.text('PT ACERO CETHA METALINDO', margin, 17);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(71, 85, 105);
            doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', margin, 21.5);
            doc.text('Divisi Project & Operasional • ' + (prj?.region || this.userRegion() || 'Sumatera Region'), margin, 25.5);

            doc.setFillColor(239, 246, 255);
            doc.setDrawColor(14, 116, 144);
            doc.setLineWidth(0.5);
            doc.roundedRect(pageW - margin - 68, 11.5, 68, 9, 1.5, 1.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.8);
            doc.setTextColor(14, 116, 144);
            doc.text('BUKTI PENGAJUAN TAGIHAN', pageW - margin - 34, 17.2, { align: 'center' });

            doc.setFont('courier', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text('No: ' + (inv.noInvoice || '-'), pageW - margin, 25, { align: 'right' });

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.7);
            doc.line(margin, 28.5, pageW - margin, 28.5);

            let y = 32;
            const isPaid = inv.status === 'Paid';
            const isVerified = inv.status === 'Verified';
            if (isPaid) {
                doc.setFillColor(236, 253, 245);
                doc.setDrawColor(4, 120, 87);
                doc.setTextColor(4, 120, 87);
            } else if (isVerified) {
                doc.setFillColor(236, 254, 255);
                doc.setDrawColor(14, 116, 144);
                doc.setTextColor(14, 116, 144);
            } else {
                doc.setFillColor(254, 243, 199);
                doc.setDrawColor(180, 83, 9);
                doc.setTextColor(120, 53, 15);
            }
            doc.setLineWidth(0.35);
            doc.rect(margin, y, contentW, 7, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            const statusText = isPaid
                ? ('STATUS: SUDAH DICAIRKAN / LUNAS' + (inv.noKwitansi ? ' (' + inv.noKwitansi + ')' : ''))
                : isVerified
                ? 'STATUS: TERVERIFIKASI ACCOUNTING — MENUNGGU PENCAIRAN'
                : 'STATUS: TELAH DIAJUKAN KE ACCOUNTING (PENDING VERIFIKASI)';
            doc.text(statusText, pageW / 2, y + 4.7, { align: 'center' });
            y += 11;

            doc.setFontSize(8.2);
            const drawMeta = (x, rowY, label, val, maxW = 58) => {
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(71, 85, 105);
                doc.text(label, x, rowY);
                doc.text(':', x + 27, rowY);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(15, 23, 42);
                const lines = doc.splitTextToSize(String(val || '-'), maxW);
                doc.text(lines, x + 29.5, rowY);
                return Math.max(5.2, lines.length * 4 + 1.2);
            };

            let yL = y;
            yL += drawMeta(margin, yL, 'Kode Project', inv.kodeProject);
            yL += drawMeta(margin, yL, 'Nama Project', inv.projectName);
            yL += drawMeta(margin, yL, 'No. PO Klien', prj?.noPO || '-');
            yL += drawMeta(margin, yL, 'Area / Region', prj?.region || '-');
            yL += drawMeta(margin, yL, 'Ref. No. SPK', noSpkDisplay);

            let yR = y;
            yR += drawMeta(margin + 93, yR, 'Subcont Penagih', inv.subcontName);
            yR += drawMeta(margin + 93, yR, 'Area Subcont', sub?.area || prj?.region || '-');
            yR += drawMeta(margin + 93, yR, 'Titik / Segmen', inv.segmen || '-');
            yR += drawMeta(margin + 93, yR, 'Tgl Pengajuan', inv.tanggal || '-');
            yR += drawMeta(margin + 93, yR, 'Termin / Tagihan', inv.termin || '-');

            y = Math.max(yL, yR) + 4;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(30, 41, 59);
            const intro = 'Dengan ini diterbitkan bukti pencatatan bahwa tagihan / invoice pekerjaan Subcont telah resmi diajukan ke Divisi Finance & Accounting PT Acero Cetha Metalindo dengan rincian sebagai berikut:';
            const introLines = doc.splitTextToSize(intro, contentW);
            doc.text(introLines, margin, y);
            y += introLines.length * 4 + 3;

            const cols = [
                { label: 'No', w: 8, align: 'center' },
                { label: 'No. Tagihan / Invoice', w: 64, align: 'left' },
                { label: 'Uraian Termin / Progress', w: 43, align: 'left' },
                { label: 'Segmen', w: 22, align: 'center' },
                { label: 'Lampiran', w: 16, align: 'center' },
                { label: 'Nominal (Rp)', w: 29, align: 'right' }
            ];

            let cx = margin;
            cols.forEach(c => {
                doc.setFillColor(226, 232, 240);
                doc.setDrawColor(15, 23, 42);
                doc.setLineWidth(0.25);
                doc.rect(cx, y, c.w, 7, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.6);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(c.label, tx, y + 4.6, { align: c.align });
                cx += c.w;
            });
            y += 7;

            const invFontSize = 7.4;
            doc.setFont('courier', 'normal');
            doc.setFontSize(invFontSize);
            const invLines = doc.splitTextToSize(String(inv.noInvoice || '-'), cols[1].w - 3);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            const termLines = doc.splitTextToSize(String(inv.termin || '-'), cols[2].w - 3);
            const segLines = doc.splitTextToSize(String(inv.segmen || '-'), cols[3].w - 2);

            const maxLines = Math.max(invLines.length, termLines.length, segLines.length);
            const rowH = Math.max(8, maxLines * 3.8 + 3);
            const rowVals = [
                '1',
                invLines,
                termLines,
                segLines,
                inv.attachmentUrl ? 'Ada' : '-',
                this.formatRupiah(inv.nominal)
            ];
            cx = margin;
            cols.forEach((c, ci) => {
                doc.setDrawColor(100, 116, 139);
                doc.setLineWidth(0.2);
                doc.rect(cx, y, c.w, rowH);
                doc.setTextColor(15, 23, 42);
                if (ci === 1) {
                    doc.setFont('courier', 'normal');
                    doc.setFontSize(invFontSize);
                } else if (ci === 5) {
                    doc.setFont('courier', 'bold');
                    doc.setFontSize(7.8);
                } else {
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(7.8);
                }
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(rowVals[ci], tx, y + 4.5, { align: c.align });
                cx += c.w;
            });
            y += rowH;

            const nomColW = cols[5].w;
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(15, 23, 42);
            doc.rect(margin, y, contentW - nomColW, 7.5, 'FD');
            doc.rect(margin + contentW - nomColW, y, nomColW, 7.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.2);
            doc.text('TOTAL NOMINAL TAGIHAN DIAJUKAN', margin + contentW - nomColW - 2, y + 5, { align: 'right' });
            doc.setFont('courier', 'bold');
            doc.text(this.formatRupiah(inv.nominal), pageW - margin - 1.5, y + 5, { align: 'right' });
            y += 10;

            const terbStr = this.terbilangRupiah(inv.nominal);
            const terbLines = doc.splitTextToSize('Terbilang: ' + terbStr.charAt(0).toUpperCase() + terbStr.slice(1), contentW - 4);
            const terbH = Math.max(7, terbLines.length * 4 + 2.8);
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(148, 163, 184);
            doc.rect(margin, y, contentW, terbH, 'FD');
            doc.setFont('helvetica', 'bolditalic');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text(terbLines, margin + 2, y + 4.6);
            y += terbH + 6;

            if (spk) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8.2);
                doc.setTextColor(15, 23, 42);
                doc.text('REFERENSI KONTRAK SPK & RIWAYAT PENGAJUAN', margin, y);
                y += 2.5;

                const refRows = [
                    ['Nilai Kontrak SPK (' + noSpkDisplay + ')', this.formatRupiah(nilaiSpk)],
                    ['Progress Fisik SPK Tercatat', progressSpk + ' %'],
                    ['Total Pembayaran Cair Sebelumnya (Paid)', this.formatRupiah(totalPaidBefore)],
                    ['Nominal Tagihan Yang Diajukan Saat Ini', this.formatRupiah(inv.nominal)]
                ];
                refRows.forEach((rr, idx) => {
                    const isLast = idx === refRows.length - 1;
                    doc.setFillColor(isLast ? 239 : 248, isLast ? 246 : 250, isLast ? 255 : 252);
                    doc.setDrawColor(148, 163, 184);
                    doc.rect(margin, y, contentW - 46, 6, isLast ? 'FD' : 'D');
                    doc.rect(margin + contentW - 46, y, 46, 6, isLast ? 'FD' : 'D');
                    doc.setFont('helvetica', isLast ? 'bold' : 'normal');
                    doc.setFontSize(7.8);
                    doc.setTextColor(15, 23, 42);
                    doc.text(rr[0], margin + 2, y + 4.2);
                    doc.setFont('courier', isLast ? 'bold' : 'normal');
                    doc.text(rr[1], pageW - margin - 2, y + 4.2, { align: 'right' });
                    y += 6;
                });
                y += 6;
            }

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            doc.setTextColor(71, 85, 105);
            const lampInfo = inv.attachmentName
                ? ('Lampiran Dokumen Pendukung (BAP/Kwitansi): ' + inv.attachmentName)
                : (inv.attachmentUrl ? 'Lampiran Dokumen Pendukung: Terlampir (Link URL)' : 'Lampiran Dokumen Pendukung: Tidak ada lampiran file');
            doc.text(lampInfo, margin, y);
            y += 5;
            doc.text('Catatan: Bukti pengajuan ini menjadi arsip resmi pengajuan tagihan ke Divisi Accounting hingga proses verifikasi & pencairan selesai.', margin, y);
            y += 10;

            const sigW = contentW / 3;
            const centers = [margin + sigW * 0.5, margin + sigW * 1.5, margin + sigW * 2.5];
            const headers = [
                ['Diajukan Oleh,', 'Project / Operasional'],
                ['Pihak Subcont,', 'Pelaksana'],
                ['Diterima Oleh,', 'Finance & Accounting']
            ];
            const names = [
                inv.submittedBy || this.currentUser || 'Admin Project',
                inv.subcontName || '( Subcont )',
                inv.paidBy || '( Menunggu Verifikasi )'
            ];

            centers.forEach((sx, si) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.setTextColor(15, 23, 42);
                doc.text(headers[si][0], sx, y, { align: 'center' });
                doc.setFont('helvetica', 'bold');
                doc.text(doc.splitTextToSize(headers[si][1], sigW - 4), sx, y + 4.2, { align: 'center' });

                if (si === 0) {
                    doc.setDrawColor(14, 116, 144);
                    doc.setTextColor(14, 116, 144);
                    doc.setFontSize(6.8);
                    doc.rect(sx - 15, y + 11, 30, 5.5);
                    doc.text('SUBMITTED', sx, y + 14.7, { align: 'center' });
                } else if (si === 2 && isPaid) {
                    doc.setDrawColor(4, 120, 87);
                    doc.setTextColor(4, 120, 87);
                    doc.setFontSize(6.8);
                    doc.rect(sx - 15, y + 11, 30, 5.5);
                    doc.text('LUNAS / PAID', sx, y + 14.7, { align: 'center' });
                }

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8);
                doc.setTextColor(15, 23, 42);
                doc.text(doc.splitTextToSize(names[si], sigW - 4), sx, y + 24, { align: 'center' });
                doc.setDrawColor(100, 116, 139);
                doc.line(sx - 22, y + 25.5, sx + 22, y + 25.5);
            });

            const stampTime = inv.submittedAt || new Date().toLocaleString('id-ID');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            doc.setTextColor(100, 116, 139);
            doc.text('Ref ID: ' + (inv.id || '-') + '  •  Dicetak dari ACM-ERP pada ' + stampTime, margin, 285);

            doc.save(safeBase + '.pdf');
            if (!isAuto) {
                this.showToast('Bukti Pengajuan PDF "' + safeBase + '.pdf" berhasil diunduh.');
            }
        } else {
            this.subcontInvPrintData = {
                ...inv,
                noPO: prj?.noPO || '-',
                region: prj?.region || '-',
                noSpk: noSpkDisplay,
                terbilang: this.terbilangRupiah(inv.nominal)
            };
            this._fallbackPrint('subcont-inv', safeBase);
        }
    },

    async downloadKwitansiPdf(inv, isAuto = false, shouldSave = true) {
        if (!inv) return;
        const hadNoKwitansi = Boolean(inv.noKwitansi);
        if (typeof this.ensureKwitansiMetadataAsync === 'function') {
            await this.ensureKwitansiMetadataAsync(inv);
        } else {
            this.ensureKwitansiMetadata(inv);
        }

        if ((shouldSave || !hadNoKwitansi) && supabaseClient && this.canPerm('accounting_main', 'U')) {
            this.upsertRows('subcont_invoices', [this.mapSubcontInvToDb(inv)], 'id').catch(() => {});
        }

        const rawKwitansiNo = (inv.noKwitansi || inv.noInvoice || 'Subcont').trim();
        const safeBaseName = rawKwitansiNo.replace(/[\\/?%*:|"<>]/g, '-');

        const loaded = await this.ensureJsPdfLoaded();
        if (loaded && window.jspdf && window.jspdf.jsPDF) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
            const w = doc.internal.pageSize.getWidth();
            const h = doc.internal.pageSize.getHeight();

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.7);
            doc.rect(7, 7, w - 14, h - 14);
            doc.setLineWidth(0.25);
            doc.rect(8.5, 8.5, w - 17, h - 17);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(15, 23, 42);
            doc.text('PT ACERO CETHA METALINDO', 13, 16.5);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Telecommunication Infrastructure, FTTH Rollout & Engineering Services', 13, 20.5);
            doc.text('Divisi Finance & Accounting • Sumatera Region', 13, 24);

            doc.setDrawColor(4, 120, 87);
            doc.setFillColor(236, 253, 245);
            doc.setLineWidth(0.5);
            doc.roundedRect(w - 69, 11.5, 56, 8.5, 1.5, 1.5, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(4, 120, 87);
            doc.text('KWITANSI PEMBAYARAN', w - 41, 17, { align: 'center' });

            doc.setFont('courier', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            doc.text('No: ' + inv.noKwitansi, w - 13, 24.5, { align: 'right' });

            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.5);
            doc.line(13, 27.5, w - 13, 27.5);

            const labelX = 13;
            const colonX = 63;
            const valX = 66;
            const maxValW = w - valX - 13;
            let y = 34.5;

            const drawRow = (label, value, isBold = false) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8.5);
                doc.setTextColor(71, 85, 105);
                doc.text(label, labelX, y);
                doc.text(':', colonX, y);

                doc.setFont('helvetica', isBold ? 'bold' : 'normal');
                doc.setTextColor(15, 23, 42);
                const wrapped = doc.splitTextToSize(String(value || '-'), maxValW);
                doc.text(wrapped, valX, y);
                y += Math.max(6.2, wrapped.length * 4.5 + 1.8);
            };

            drawRow('Sudah Dibayarkan Kepada', inv.subcontName, true);

            const terbilangStr = this.terbilangRupiah(inv.nominal);
            const terbilangLines = doc.splitTextToSize(terbilangStr.charAt(0).toUpperCase() + terbilangStr.slice(1), maxValW - 4);
            const boxH = Math.max(7.5, terbilangLines.length * 4.5 + 3);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Uang Sejumlah (Terbilang)', labelX, y);
            doc.text(':', colonX, y);
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.25);
            doc.rect(valX, y - 4, maxValW, boxH, 'FD');
            doc.setFont('helvetica', 'bolditalic');
            doc.setTextColor(15, 23, 42);
            doc.text(terbilangLines, valX + 2, y);
            y += boxH + 2.5;

            const segTxt = (inv.segmen || '').trim() ? (' [' + inv.segmen.trim() + ']') : '';
            drawRow('Untuk Pembayaran', (inv.termin || '-') + ' — Project ' + (inv.kodeProject || '-') + segTxt + ' (' + (inv.projectName || '-') + ')', false);
            drawRow('Ref. Invoice Subcont', (inv.noInvoice || '-') + '  |  Tgl Pengajuan: ' + (inv.tanggal || '-'), false);
            drawRow('Tanggal Pencairan / Lunas', inv.tanggalBayar || '-', true);
            drawRow('Referensi Transfer / Catatan', inv.catatanBayar || 'Transfer Bank Lunas', false);

            const footerY = Math.max(y + 3, 98);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.3);
            doc.line(13, footerY - 2, w - 13, footerY - 2);

            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.6);
            doc.rect(13, footerY + 3, 82, 19, 'FD');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('JUMLAH PEMBAYARAN BERSIH', 17, footerY + 8.5);
            doc.setFont('courier', 'bold');
            doc.setFontSize(13);
            doc.setTextColor(4, 120, 87);
            doc.text(this.formatRupiah(inv.nominal), 17, footerY + 16.5);

            doc.setDrawColor(4, 120, 87);
            doc.setLineWidth(0.6);
            doc.roundedRect(13, footerY + 25, 42, 7.5, 1, 1, 'D');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(4, 120, 87);
            doc.text('STATUS: LUNAS / PAID', 34, footerY + 29.8, { align: 'center' });

            const sigCenterX = w - 45;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(15, 23, 42);
            doc.text('Diterbitkan tanggal: ' + (inv.tanggalBayar || '-'), sigCenterX, footerY + 5, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text('PT ACERO CETHA METALINDO', sigCenterX, footerY + 9.5, { align: 'center' });

            doc.setDrawColor(16, 185, 129);
            doc.setTextColor(4, 120, 87);
            doc.setFontSize(7);
            doc.rect(sigCenterX - 18, footerY + 13, 36, 6.5, 'D');
            doc.text('VERIFIED BY ACCOUNTING', sigCenterX, footerY + 17.2, { align: 'center' });

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            doc.text(inv.paidBy || 'Finance & Accounting', sigCenterX, footerY + 26.5, { align: 'center' });
            doc.line(sigCenterX - 24, footerY + 27.5, sigCenterX + 24, footerY + 27.5);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Divisi Finance & Accounting', sigCenterX, footerY + 31.2, { align: 'center' });

            const safeFileName = safeBaseName + '.pdf';
            doc.save(safeFileName);
            if (!isAuto) {
                this.showToast('Kwitansi PDF "' + safeFileName + '" berhasil diunduh.');
            }
        } else {
            this.kwitansiPrintData = { ...inv };
            this._fallbackPrint('kwitansi', safeBaseName);
        }
    },

    downloadCSV(filename, headers, rows) {
        const escapeCell = (val) => {
            const str = (val === null || val === undefined) ? '' : String(val);
            return '"' + str.replace(/"/g, '""') + '"';
        };
        const csvContent = '\uFEFF' + [
            headers.map(escapeCell).join(','),
            ...rows.map(r => r.map(escapeCell).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        this.showToast('File "' + filename + '" berhasil diunduh.');
    },

    downloadProjectTemplateCSV() {
        const headers = ['Masa', 'Start', 'Finish', 'Tipe', 'Kode Project', 'No PO', 'Klien', 'Region', 'Nama Project'];
        const sampleRows = [
            ['2026-03-01', '2026-03-05', '2026-04-30', 'Distribusi', 'PRJ-PLB-001', 'PO-2026-0001', 'YOFC', 'Palembang', 'FTTH Rollout Cluster Sukarami']
        ];
        this.downloadCSV('Template_Import_Master_Project_ACM.csv', headers, sampleRows);
    },

    exportProjectsCSV() {
        const headers = [
            'Masa Efektif', 'Masa Input', 'Tipe', 'Kode Project', 'No PO Klien', 'Klien', 'Region', 'Nama Project',
            'Tim Subcont', 'Titik / Segmen', 'Status Inv', 'Status Permit', 'Status SND', 'Status Doc', 'Status PO', 'Start', 'Finish',
            'BoQ Klien Awal', 'BoQ Klien Akhir (Rekon Klien)', 'Total BoQ Subcont Awal',
            'Progress Fisik (%)', 'Cair Klien', 'Bayar Subcont Cair'
        ];
        const rows = (this.masterProject || []).map(p => [
            this.getProjectEffectiveMasa(p) || '-',
            p.masa || '-',
            p.tipe || '-',
            p.kodeProject,
            p.noPO || '-',
            this.getClientName(p.clientId),
            p.region,
            p.projectName,
            (p.subcontIds || []).map(id => this.getSubcontName(id)).join(' | '),
            this.getProjectSegments(p.kodeProject).join(' | ') || '-',
            this.getProjectStatusInv(p),
            this.getProjectStatusPermit(p),
            this.getProjectStatusSnd(p),
            this.getProjectStatusDoc(p.kodeProject),
            this.getProjectStatusPo(p.kodeProject),
			p.startDate || '-',
            p.finishDate || '-',
            this.getProjectBoqTotal(p.kodeProject, 'awal'),
            this.getProjectBoqTotal(p.kodeProject, 'akhir'),
            this.getAllSubcontsProjectBoqTotal(p.kodeProject, 'awal'),
            this.getProjectPhysicalProgress(p.kodeProject),
            this.getProjectClientPaid(p.noPO),
            this.getProjectSubcontPaid(p.kodeProject)
        ]);
        this.downloadCSV('ACM_Data_Project_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportProjectSubcontPaymentsCSV() {
        const kodeProject = this.selectedProjectPayModal.kodeProject;
        const invs = this.getProjectPayModalInvoices();
        const headers = ['Kode Project', 'Nama Project', 'No Invoice Subcont', 'Tanggal Pengajuan', 'Tim Subcont', 'Titik / Segmen', 'Termin / Progress', 'Nominal Pembayaran (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan', 'Catatan Transfer'];
        const rows = invs.map(i => [
            i.kodeProject,
            i.projectName,
            i.noInvoice,
            i.tanggal,
            i.subcontName,
            i.segmen || '-',
            i.termin,
            i.nominal,
            i.status === 'Paid' ? (i.tanggalBayar || '-') : 'Belum Cair',
            i.status === 'Paid' ? 'Lunas Dicairkan' : i.status,
            i.catatanBayar || '-'
        ]);
        this.downloadCSV('Rincian_Bayar_Subcont_' + kodeProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportSubcontInvoicesCSV() {
        const invs = this.getFilteredSubcontInvoicesList();
        const headers = ['No Invoice Subcont', 'Tanggal Pengajuan', 'Kode Project', 'Nama Project', 'Nama Tim Subcont', 'Titik / Segmen', 'Termin / Progress', 'Nominal (Rp)', 'Tanggal Dicairkan Accounting', 'Status Pencairan'];
        const rows = invs.map(i => [
            i.noInvoice,
            i.tanggal,
            i.kodeProject,
            i.projectName,
            i.subcontName,
            i.segmen || '-',
            i.termin,
            i.nominal,
            i.status === 'Paid' ? (i.tanggalBayar || '-') : 'Belum Cair',
            i.status === 'Paid' ? 'Lunas Dicairkan' : i.status
        ]);
        this.downloadCSV('ACM_Invoice_Pembayaran_Subcont_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportBoqCSV() {
        if (!this.selectedBoqProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const headers = ['Tipe BoQ', 'Kode Project', 'Subcont', 'Titik / Segmen', 'Designator', 'Nama Pekerjaan', 'Satuan', 'Vol Awal', 'Vol Akhir', 'Harga Satuan Material', 'Harga Satuan Jasa/Subcont', 'Total Nilai Awal'];
        const clientRows = this.getProjectBoqLines(this.selectedBoqProject).map(l => [
            'BoQ Klien',
            l.kodeProject,
            'Klien Utama',
            '-',
            l.designator,
            l.namaPekerjaan,
            l.satuan || '',
            l.volAwal,
            l.volAkhir,
            l.isClientMaterial ? 0 : l.hargaMaterial,
            l.hargaJasa,
            this.calcBoqLineClientTotal(l, 'awal')
        ]);
        const subRows = this.getFilteredSubcontBoqLines().map(s => [
            'SPK Subcont',
            s.kodeProject,
            this.getSubcontName(s.subcontId),
            s.segmen || '-',
            s.designator,
            s.namaPekerjaan,
            s.satuan || '',
            s.volAwal,
            s.volAkhir,
            0,
            s.hargaSubcont,
            (Number(s.volAwal) || 0) * (Number(s.hargaSubcont) || 0)
        ]);
        this.downloadCSV('BoQ_' + this.selectedBoqProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...clientRows, ...subRows]);
    },

    exportRekonSubcontCSV() {
        if (!this.selectedRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const summary = this.getRekonSummary();
        const headers = ['Kategori', 'Kode Project', 'Subcont', 'Titik / Segmen', 'Kode / Designator', 'Uraian', 'Satuan', 'Vol Awal / Ambil', 'Vol Tambah / Terpasang', 'Vol Kurang / Return', 'Vol Rekon / Selisih', 'Harga Satuan', 'Total Nilai (Rp)'];
        const jasaRows = this.getRekonJasaRows().map(r => [
            'Rekon Jasa',
            r.kodeProject,
            this.getSubcontName(r.subcontId),
            r.segmen || '-',
            r.designator,
            r.namaPekerjaan,
            r.satuan,
            r.volAwal,
            r.volTambah,
            r.volKurang,
            r.volRekon,
            r.hargaSubcont,
            r.nilaiRekon
        ]);
        const matRows = this.getFilteredRekonMaterials().map(m => [
            'Potongan Material',
            m.kodeProject,
            this.getSubcontName(m.subcontId),
            m.segmen || '-',
            m.kodeBarang,
            m.namaBarang,
            m.satuan,
            m.qtyAmbil,
            m.qtyTerpasang,
            m.qtyReturn,
            this.calcMaterialSelisih(m),
            m.hargaSatuan,
            -this.calcMaterialPotongan(m)
        ]);
        const summaryRows = [
            ['RINGKASAN', this.selectedRekonProject, this.selectedRekonSubcont === 'ALL' ? 'Semua Subcont' : this.getSubcontName(this.selectedRekonSubcont), this.selectedRekonSegmen === 'ALL' ? 'Semua Segmen' : this.selectedRekonSegmen, '-', 'Total Hak Jasa Hasil Rekon', '-', '-', '-', '-', '-', '-', summary.totalJasaRekon],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Potongan Selisih Material', '-', '-', '-', '-', '-', '-', -summary.potonganMaterial],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Sudah Dicairkan Accounting (Paid)', '-', '-', '-', '-', '-', '-', -summary.totalSudahDicairkan],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'Tagihan Masih Proses (Pending)', '-', '-', '-', '-', '-', '-', -summary.totalMasihProses],
            ['RINGKASAN', this.selectedRekonProject, '-', '-', '-', 'TOTAL SISA HAK TAGIHAN SUBCONT', '-', '-', '-', '-', '-', '-', summary.sisaTagihanSubcont]
        ];
        this.downloadCSV('Hasil_Rekon_Subcont_' + this.selectedRekonProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...jasaRows, ...matRows, ...summaryRows]);
    },

    exportClientRekonCSV() {
        if (!this.selectedClientRekonProject) {
            this.showToast('Pilih Project terlebih dahulu.');
            return;
        }
        const sum = this.getClientRekonSummary();
        const headers = ['Kategori', 'Kode Project', 'Designator', 'Uraian Pekerjaan', 'Satuan', 'Vol Awal (PO)', 'Vol Tambah (+)', 'Vol Kurang (-)', 'Vol Akhir (Rekon Klien)', 'Ref. Lapangan', 'Hrg Material', 'Hrg Jasa', 'Nilai Awal', 'Nilai Akhir Rekon Klien'];
        const rows = this.getClientRekonRows().map(r => [
            r.isExtraWork ? 'Kerja Tambah Baru' : 'Item Kontrak Klien',
            r.kodeProject,
            r.designator,
            r.namaPekerjaan,
            r.satuan || '',
            r.volAwal,
            r.volTambah,
            r.volKurang,
            r.volAkhir,
            r.fieldRef,
            r.hargaMat,
            r.hargaJasa,
            r.nilaiAwal,
            r.nilaiAkhir
        ]);
        const summaryRows = [
            ['RINGKASAN', this.selectedClientRekonProject, '-', 'Nilai Kontrak Awal (PO)', '-', '-', '-', '-', '-', '-', '-', '-', sum.nilaiKontrakAwal, '-'],
            ['RINGKASAN', this.selectedClientRekonProject, '-', 'Nett Pekerjaan Tambah / Kurang', '-', '-', '-', '-', '-', '-', '-', '-', '-', sum.nilaiTambahKurang],
            ['RINGKASAN', this.selectedClientRekonProject, '-', 'TOTAL NILAI AKHIR PROJECT (REKON KLIEN)', '-', '-', '-', '-', '-', '-', '-', '-', '-', sum.totalNilaiAkhirKlien],
            ['RINGKASAN', this.selectedClientRekonProject, '-', 'Sudah Ditagihkan (DPP Invoice Klien)', '-', '-', '-', '-', '-', '-', '-', '-', '-', -sum.totalSudahDitagihDpp],
            ['RINGKASAN', this.selectedClientRekonProject, '-', 'SISA NILAI BELUM DITAGIHKAN (DPP)', '-', '-', '-', '-', '-', '-', '-', '-', '-', sum.sisaBelumDitagihDpp]
        ];
        this.downloadCSV('Rekon_Klien_' + this.selectedClientRekonProject + '_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...rows, ...summaryRows]);
    },

    exportClientInvoicesCSV() {
        const headers = ['No', 'Area', 'No PO', 'Lokasi Pekerjaan', 'Term Inv', 'No Invoice', 'Tgl Invoice', 'No Faktur Pajak', 'Nilai DPP', 'PPh 1.75%', 'PPN 11%', 'Nett Terima CB', 'Tgl CB', 'Status Pembayaran'];
        const rows = this.getFilteredClientInvoicesList().map((inv, i) => [
            i + 1,
            inv.area,
            inv.noPO,
            inv.lokasiPekerjaan,
            inv.termInv,
            inv.noInvoice || '-',
            inv.tglInvoice || '-',
            inv.noFakturPajak || '-',
            inv.nilaiDpp,
            inv.pph175,
            inv.ppn11,
            inv.nettTerima,
            inv.tglCb || '-',
            inv.statusPembayaran
        ]);
        this.downloadCSV('ACM_Rekap_Invoice_Klien_CB_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportFinanceTransactionsCSV() {
        const sum = this.getFinanceTurnoverSummary();
        const rowsData = this.getFilteredFinanceEntries(false);
        const headers = ['Tanggal', 'Sumber', 'Jenis', 'Kategori', 'Kewajiban', 'Area / Wilayah', 'Kode Project', 'Nama Project', 'No Referensi', 'Metode Bayar', 'Nominal (Rp)', 'Keterangan', 'Dicatat Oleh'];
        const rows = rowsData.map(e => [
            e.tanggal || '-',
            e.sourceLabel,
            e.jenis,
            e.kategori,
            e.kewajiban || '-',
            e.wilayah || 'PUSAT',
            e.kodeProject || '-',
            e.projectName || '-',
            e.noReferensi || '-',
            e.metodeBayar || '-',
            e.jenis === 'MASUK' ? e.nominal : -e.nominal,
            e.keterangan || '-',
            e.createdBy || '-'
        ]);
        const summaryRows = [
            ['RINGKASAN', '-', '-', 'Total Perputaran Keuangan (Masuk + Keluar)', '-', '-', '-', '-', '-', '-', sum.totalTurnover, '-', '-'],
            ['RINGKASAN', '-', 'MASUK', 'Total Pemasukan (Cash In)', '-', '-', '-', '-', '-', '-', sum.totalCashIn, '-', '-'],
            ['RINGKASAN', '-', 'KELUAR', 'Total Pengeluaran (Cash Out)', '-', '-', '-', '-', '-', '-', -sum.totalCashOut, '-', '-'],
            ['RINGKASAN', '-', '-', 'Keuntungan Bersih Kas (Net Cash Profit)', '-', '-', '-', '-', '-', '-', sum.netCashProfit, 'Margin Kas: ' + sum.netCashMarginPct + '%', '-'],
            ['RINGKASAN', '-', '-', 'Estimasi Keuntungan Bersih Project (Kontrak - SPK - Mat ACM - Ops)', '-', '-', '-', '-', '-', '-', sum.projectedProjectProfit, 'Margin Kontrak: ' + sum.projectedMarginPct + '%', '-']
        ];
        this.downloadCSV('ACM_Transaksi_Keuangan_' + new Date().toISOString().split('T')[0] + '.csv', headers, [...rows, ...summaryRows]);
    },

    exportWarehouseStockCSV() {
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const scopeName = this.warehouseGudangFilter !== 'ALL'
            ? this.getWarehouseName(this.warehouseGudangFilter)
            : (this.warehouseRegionFilter !== 'ALL' ? ('Regional ' + this.warehouseRegionFilter) : 'Semua Gudang');
        const gdgFilter = this.warehouseGudangFilter || 'ALL';
        const regFilter = this.warehouseRegionFilter || 'ALL';
        const headers = ['Lingkup Gudang', 'Kode Barang', 'Nama Barang', 'Kategori', 'Kepemilikan', 'Satuan', 'Total Masuk', 'Transfer Masuk', 'Keluar Subcont', 'Transfer Keluar', 'Total Return', 'Stok Tersedia', 'Rincian Drum Aktif'];
        if (canSeePrice) {
            headers.push('Harga Satuan (Rp)', 'Nilai Stok ACM (Rp)');
        }
        const rows = this.getFilteredWarehouseBarangWithStats().map(b => {
            const drums = b.isAdss
                ? this.getBarangDrumStats(b.kodeBarang, gdgFilter, regFilter, false).filter(d => d.stokTersedia > 0)
                : [];
            const base = [
                scopeName,
                b.kodeBarang,
                b.namaBarang,
                b.kategori,
                b.isClientSupplied ? 'Material Klien (Free-Issue)' : 'Material ACM',
                b.sat,
                b.stats.masuk,
                b.stats.transferIn || 0,
                b.stats.keluar,
                b.stats.transferOut || 0,
                b.stats.returnQty,
                b.stats.stokTersedia,
                drums.length ? drums.map(d => d.drumId + ':' + d.stokTersedia).join(' | ') : '-'
            ];
            if (canSeePrice) {
                base.push(b.hargaSatuan || 0, b.nilaiStok || 0);
            }
            return base;
        });
        this.downloadCSV('ACM_Warehouse_Stok_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseMutasiCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Status Approval', 'Approved By (PM)', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan (Transfer)', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'ID Drum', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getFilteredWarehouseTransactions().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            tx.status || 'Approved',
            tx.approvedBy || '-',
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.drumId || '-',
            tx.qty,
            tx.satuan,
            tx.kodeProject || '-',
            tx.subcontId ? this.getSubcontName(tx.subcontId) : (tx.jenisTx === 'KELUAR_SUBCONT' ? 'Other Subcont' : '-'),
            tx.keterangan || '-',
            tx.createdBy || '-'
        ]);
        this.downloadCSV('ACM_Warehouse_Mutasi_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseRekapTxCSV() {
        const headers = ['No Dokumen', 'Tanggal', 'Jenis Mutasi', 'Status Approval', 'Gudang Asal', 'Regional Asal', 'Gudang Tujuan', 'Regional Tujuan', 'Kode Barang', 'Nama Barang', 'ID Drum', 'Qty', 'Satuan', 'Kode Project', 'Tim Subcont', 'Keterangan', 'Dicatat Oleh'];
        const rows = this.getWhRekapTxFilteredList().map(tx => [
            tx.noDokumen,
            tx.tanggal,
            this.getWarehouseTxLabel(tx.jenisTx),
            tx.status || 'Approved',
            this.getWarehouseName(tx.gudangId),
            this.getWarehouseRegion(tx.gudangId),
            tx.targetGudangId ? this.getWarehouseName(tx.targetGudangId) : '-',
            tx.targetGudangId ? this.getWarehouseRegion(tx.targetGudangId) : '-',
            tx.kodeBarang,
            tx.namaBarang,
            tx.drumId || '-',
            tx.qty,
            tx.satuan,
            tx.kodeProject || '-',
            tx.subcontId ? this.getSubcontName(tx.subcontId) : (tx.jenisTx === 'KELUAR_SUBCONT' ? 'Other Subcont' : '-'),
            tx.keterangan || '-',
            tx.createdBy || '-'
        ]);
        this.downloadCSV('ACM_Warehouse_Rekap_Transaksi_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportWarehouseRekapPrjCSV() {
        if (!this.whRekapPrjFilter?.kodeProject || this.whRekapPrjFilter.kodeProject === 'ALL') {
            this.showToast('Pilih Proyek terlebih dahulu.');
            return;
        }
        const canSeePrice = typeof this.canViewWarehousePrice === 'function' && this.canViewWarehousePrice();
        const headers = ['Kode Proyek', 'Nama Proyek', 'Area Proyek', 'Tim Subcont', 'Gudang Asal', 'Kode Barang', 'Nama Barang', 'Satuan', 'Qty Ambil (BAST)', 'Qty Return Gudang', 'Qty Terpasang (Rekon)', 'Sisa Belum Rekon', 'Potongan Klaim (Rp)'];
        if (canSeePrice) {
            headers.push('Harga Satuan (Rp)', 'Biaya Material ACM (Rp)');
        }
        const rows = this.getWhRekapPrjDetailRows().map(r => {
            const base = [
                r.kodeProject,
                r.projectName,
                r.projectRegion,
                r.subcontName,
                r.gudangLabel,
                r.kodeBarang,
                r.namaBarang,
                r.satuan,
                r.qtyAmbil,
                r.qtyReturn,
                r.qtyTerpasangRekon,
                r.sisaBelumRekon,
                r.potonganKlaim
            ];
            if (canSeePrice) {
                base.push(r.hargaSatuan || 0, r.biayaMaterialAcm || 0);
            }
            return base;
        });
        this.downloadCSV('ACM_Warehouse_Rekap_Per_Proyek_' + new Date().toISOString().split('T')[0] + '.csv', headers, rows);
    },

    exportDcReportPNG() {
        if (typeof this.getDashboardDcReport !== 'function') {
            this.showToast('Data laporan Document Control belum siap.');
            return;
        }
        const rep = this.getDashboardDcReport();
        if (!rep) return;

        const f = this.dcReportFilter || {};
        const monthMap = {
            '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
            '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
            '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
        };
        const regLabel = (f.region && f.region !== 'ALL') ? f.region : 'Semua';
        const monLabel = (f.month && f.month !== 'ALL') ? (monthMap[f.month] || f.month) : 'Semua';
        const yrLabel = (f.year && f.year !== 'ALL') ? f.year : 'Semua';

        const now = new Date();
        const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        const printedStr = `Dicetak: ${now.getDate()} ${shortMonths[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;

        const fmtNum = (v, zeroDash = false) => {
            const n = Number(v) || 0;
            if (n === 0) return zeroDash ? '-' : '';
            return Math.round(n).toLocaleString('id-ID');
        };
        const fmtPct = (v, hasVal) => {
            if (!hasVal) return '';
            return (Number(v) || 0).toFixed(1).replace('.', ',') + '%';
        };

        const rows = [];
        rows.push({ type: 'section', no: 'A.', label: 'STATUS ADMINISTRASI' });
        (rep.adminRows || []).forEach(r => {
            rows.push({
                type: 'data',
                no: r.no,
                label: r.label,
                pCnt: fmtNum(r.prev?.count, true),
                pVal: fmtNum(r.prev?.boqFinal, true),
                cCnt: fmtNum(r.curr?.count, true),
                cVal: fmtNum(r.curr?.boqFinal, true),
                piutang: '',
                pct: '',
                linkCurr: true
            });
        });
        rows.push({
            type: 'total',
            no: '',
            label: 'TOTAL ORDER / PO',
            pCnt: fmtNum(rep.totalOrderPrev?.count, true),
            pVal: fmtNum(rep.totalOrderPrev?.boqFinal, true),
            cCnt: fmtNum(rep.totalOrderCurr?.count, true),
            cVal: fmtNum(rep.totalOrderCurr?.boqFinal, true),
            piutang: '',
            pct: '',
            linkCurr: true
        });
        rows.push({
            type: 'subtotal',
            no: '',
            label: 'PIUTANG',
            pCnt: fmtNum(rep.piutangPrev?.count, true),
            pVal: fmtNum(rep.piutangPrev?.boqFinal, true),
            cCnt: fmtNum(rep.piutangCurr?.count, true),
            cVal: fmtNum(rep.piutangCurr?.boqFinal, true),
            piutang: '',
            pct: '',
            linkCurr: true
        });

        rows.push({
            type: 'section',
            no: 'B.',
            label: 'CIVIL WORK & DOCUMENT CONTROL (SISA PIUTANG)',
            pCnt: fmtNum(rep.cwTotalPrev?.count, false),
            pVal: fmtNum(rep.cwTotalPrev?.boqFinal, false),
            cCnt: fmtNum(rep.cwTotalCurr?.count, false),
            cVal: fmtNum(rep.cwTotalCurr?.boqFinal, false),
            piutang: fmtNum(rep.cwTotalPiutang, false),
            pct: fmtPct(rep.cwTotalPctPiutang, (Number(rep.cwTotalPiutang) || 0) > 0),
            linkCurr: true
        });
        (rep.cwRows || []).forEach(r => {
            if (this.dcSectionCollapse?.B && r.rowKind === 'unclosed_detail') return;
            rows.push({
                type: r.rowKind === 'unclosed_total' ? 'subtotal' : 'data',
                no: '',
                label: r.rowKind === 'unclosed_detail' ? ('   • ' + r.label) : r.label,
                pCnt: fmtNum(r.prev?.count, false),
                pVal: fmtNum(r.prev?.boqFinal, false),
                cCnt: fmtNum(r.curr?.count, false),
                cVal: fmtNum(r.curr?.boqFinal, false),
                piutang: fmtNum(r.piutang, false),
                pct: fmtPct(r.pctPiutang, (Number(r.piutang) || 0) > 0),
                linkCurr: true
            });
        });

        rows.push({
            type: 'section',
            no: 'C.',
            label: 'PERMIT / SND ORDER (SISA PIUTANG)',
            pCnt: fmtNum(rep.permitSndTotalPrev?.count, false),
            pVal: fmtNum(rep.permitSndTotalPrev?.boqFinal, false),
            cCnt: fmtNum(rep.permitSndTotalCurr?.count, false),
            cVal: fmtNum(rep.permitSndTotalCurr?.boqFinal, false),
            piutang: fmtNum(rep.permitSndTotalPiutang, false),
            pct: fmtPct(rep.permitSndTotalPctPiutang, (Number(rep.permitSndTotalPiutang) || 0) > 0),
            linkCurr: true
        });
        if (!this.dcSectionCollapse?.C) {
            (rep.permitSndRows || []).forEach(r => {
                rows.push({
                    type: 'data',
                    no: '',
                    label: r.label,
                    pCnt: fmtNum(r.prev?.count, false),
                    pVal: fmtNum(r.prev?.boqFinal, false),
                    cCnt: fmtNum(r.curr?.count, false),
                    cVal: fmtNum(r.curr?.boqFinal, false),
                    piutang: fmtNum(r.piutang, false),
                    pct: fmtPct(r.pctPiutang, (Number(r.piutang) || 0) > 0),
                    linkCurr: true
                });
            });
        }

        rows.push({
            type: 'section',
            no: 'D.',
            label: 'PLAN PROJECT (DI LUAR TOTAL ORDER)',
            pCnt: fmtNum(rep.planTotalPrev?.count, false),
            pVal: fmtNum(rep.planTotalPrev?.boqFinal, false),
            cCnt: fmtNum(rep.planTotalCurr?.count, false),
            cVal: fmtNum(rep.planTotalCurr?.boqFinal, false),
            piutang: '',
            pct: '',
            linkCurr: true
        });
        if (!this.dcSectionCollapse?.D) {
            (rep.planRows || []).forEach(r => {
                rows.push({
                    type: 'data',
                    no: '',
                    label: r.label,
                    pCnt: fmtNum(r.prev?.count, false),
                    pVal: fmtNum(r.prev?.boqFinal, false),
                    cCnt: fmtNum(r.curr?.count, false),
                    cVal: fmtNum(r.curr?.boqFinal, false),
                    piutang: '',
                    pct: '',
                    linkCurr: true
                });
            });
        }

        const scale = 2;
        const pageW = 1120;
        const padX = 28;
        const tableW = pageW - padX * 2;
        const bannerH = 66;
        const subTitleH = 38;
        const thH = 52;
        const rowH = 30;
        const padBottom = 26;
        const pageH = 22 + bannerH + subTitleH + thH + rows.length * rowH + padBottom;

        const canvas = document.createElement('canvas');
        canvas.width = pageW * scale;
        canvas.height = pageH * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        const drawRoundRect = (x, y, w, h, r) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        // Background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageW, pageH);

        // Banner Header
        let curY = 22;
        ctx.fillStyle = '#0f172a';
        drawRoundRect(padX, curY, tableW, bannerH, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('DASHBOARD YOFC PROJECT — II. STATUS DOCUMENT CONTROL (DC)', padX + 18, curY + 24);

        ctx.fillStyle = '#93c5fd';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.fillText(`Filter: Wilayah (${regLabel}) | Bulan (${monLabel}) | Tahun (${yrLabel})`, padX + 18, curY + 46);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(printedStr, padX + tableW - 18, curY + 34);

        curY += bannerH + 14;

        // Section title
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`II. STATUS DOCUMENT CONTROL (DC)  •  Minggu Lalu (s.d. Sabtu ${rep.lastFridayLabel || '-'}) vs Minggu Ini`, padX, curY + 6);
        curY += 24;

        // Columns (total = 1064)
        const cols = [
            { w: 48, align: 'center' },
            { w: 296, align: 'left' },
            { w: 84, align: 'right' },
            { w: 162, align: 'right' },
            { w: 84, align: 'right' },
            { w: 162, align: 'right' },
            { w: 136, align: 'right' },
            { w: 92, align: 'right' }
        ];
        const colX = [];
        let accX = padX;
        cols.forEach(c => {
            colX.push(accX);
            accX += c.w;
        });

        // Table Header (2 rows)
        ctx.fillStyle = '#162238';
        ctx.fillRect(padX, curY, tableW, thH);

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        const halfH = thH / 2;

        // Vertical grid lines in header
        for (let i = 0; i <= cols.length; i++) {
            const x = i < cols.length ? colX[i] : padX + tableW;
            const topY = (i === 3 || i === 5) ? (curY + halfH) : curY;
            ctx.beginPath();
            ctx.moveTo(x, topY);
            ctx.lineTo(x, curY + thH);
            ctx.stroke();
        }
        // Horizontal line between header row 1 and 2 for Minggu Lalu & Minggu Ini
        ctx.beginPath();
        ctx.moveTo(colX[2], curY + halfH);
        ctx.lineTo(colX[6], curY + halfH);
        ctx.moveTo(padX, curY);
        ctx.lineTo(padX + tableW, curY);
        ctx.moveTo(padX, curY + thH);
        ctx.lineTo(padX + tableW, curY + thH);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'middle';

        ctx.textAlign = 'center';
        ctx.fillText('NO', colX[0] + cols[0].w / 2, curY + thH / 2);
        ctx.textAlign = 'left';
        ctx.fillText('URAIAN', colX[1] + 10, curY + thH / 2);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fcd34d';
        ctx.fillText('MINGGU LALU', colX[2] + (cols[2].w + cols[3].w) / 2, curY + halfH / 2);
        ctx.fillStyle = '#67e8f9';
        ctx.fillText('MINGGU INI', colX[4] + (cols[4].w + cols[5].w) / 2, curY + halfH / 2);

        ctx.fillStyle = '#ffffff';
        ctx.fillText('PIUTANG', colX[6] + cols[6].w / 2, curY + thH / 2);
        ctx.fillText('% PIUTANG', colX[7] + cols[7].w / 2, curY + thH / 2);

        ctx.font = 'bold 10.5px Inter, system-ui, sans-serif';
        ctx.fillText('JML PO', colX[2] + cols[2].w / 2, curY + halfH + halfH / 2);
        ctx.fillText('TOTAL BOQ FINAL', colX[3] + cols[3].w / 2, curY + halfH + halfH / 2);
        ctx.fillText('JML PO', colX[4] + cols[4].w / 2, curY + halfH + halfH / 2);
        ctx.fillText('TOTAL BOQ FINAL', colX[5] + cols[5].w / 2, curY + halfH + halfH / 2);

        curY += thH;

        // Data Rows
        rows.forEach((r) => {
            let bg = '#ffffff';
            if (r.type === 'section') bg = '#dbeafe';
            else if (r.type === 'total') bg = '#f1f5f9';
            else if (r.type === 'subtotal') bg = '#f8fafc';

            ctx.fillStyle = bg;
            ctx.fillRect(padX, curY, tableW, rowH);

            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(padX, curY + rowH);
            ctx.lineTo(padX + tableW, curY + rowH);
            for (let i = 0; i <= cols.length; i++) {
                const x = i < cols.length ? colX[i] : padX + tableW;
                ctx.moveTo(x, curY);
                ctx.lineTo(x, curY + rowH);
            }
            ctx.stroke();

            const isBold = r.type === 'section' || r.type === 'total' || r.type === 'subtotal';
            ctx.font = (isBold ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';
            ctx.fillStyle = '#0f172a';
            const midY = curY + rowH / 2;

            if (r.no) {
                ctx.textAlign = 'center';
                ctx.fillText(r.no, colX[0] + cols[0].w / 2, midY);
            }
            if (r.label) {
                ctx.textAlign = 'left';
                ctx.fillText(r.label, colX[1] + 10, midY);
            }

            const vals = [null, null, r.pCnt, r.pVal, r.cCnt, r.cVal, r.piutang, r.pct];
            for (let ci = 2; ci < cols.length; ci++) {
                const txt = vals[ci];
                if (!txt) continue;
                const isBlueLink = r.linkCurr && (ci === 4 || ci === 5) && txt !== '-';
                ctx.fillStyle = isBlueLink ? '#1d4ed8' : '#0f172a';
                ctx.textAlign = 'right';
                const tx = colX[ci] + cols[ci].w - 10;
                ctx.fillText(txt, tx, midY);

                if (isBlueLink) {
                    const tw = ctx.measureText(txt).width;
                    ctx.strokeStyle = '#1d4ed8';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.moveTo(tx - tw, midY + 6);
                    ctx.lineTo(tx, midY + 6);
                    ctx.stroke();
                }
            }

            curY += rowH;
        });

        const safeReg = regLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Status_Document_Control_DC_${safeReg}_${now.toISOString().split('T')[0]}.png`;

        const triggerDownload = (href, revokeLater = false) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (revokeLater) {
                setTimeout(() => URL.revokeObjectURL(href), 1500);
            }
            this.showToast('PNG "' + filename + '" berhasil diunduh.');
        };

        if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
                if (blob) {
                    triggerDownload(URL.createObjectURL(blob), true);
                } else {
                    triggerDownload(canvas.toDataURL('image/png'), false);
                }
            }, 'image/png');
        } else {
            triggerDownload(canvas.toDataURL('image/png'), false);
        }
    },

    exportDashboardKpiPNG() {
        if (typeof this.getDashboardKpiStats !== 'function') {
            this.showToast('Data KPI Dashboard belum siap.');
            return;
        }
        const kpi = this.getDashboardKpiStats();
        const f = this.dashKpiFilter || {};
        const monthMap = {
            '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
            '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
            '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
        };
        const regLabel = (f.region && f.region !== 'ALL') ? f.region : 'Semua';
        const monLabel = (f.month && f.month !== 'ALL') ? (monthMap[f.month] || f.month) : 'Semua';
        const yrLabel = (f.year && f.year !== 'ALL') ? f.year : 'Semua';

        const now = new Date();
        const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        const printedStr = `Dicetak: ${now.getDate()} ${shortMonths[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;

        const scale = 2;
        const pageW = 1120;
        const padX = 28;
        const contentW = pageW - padX * 2;
        const bannerH = 66;
        const row1H = 104;
        const row2H = 108;
        const gap = 14;
        const pageH = 22 + bannerH + 22 + row1H + gap + row2H + 26;

        const canvas = document.createElement('canvas');
        canvas.width = pageW * scale;
        canvas.height = pageH * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        const drawRoundRect = (x, y, w, h, r) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        // Background putih bersih (serasi dengan Export PNG Tabel DC)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageW, pageH);

        // Banner Header
        let curY = 22;
        ctx.fillStyle = '#0f172a';
        drawRoundRect(padX, curY, contentW, bannerH, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('DASHBOARD YOFC PROJECT — I. RINGKASAN KPI PROJECT & PENAGIHAN', padX + 18, curY + 24);

        ctx.fillStyle = '#93c5fd';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.fillText(`Filter: Wilayah (${regLabel}) | Bulan (${monLabel}) | Tahun (${yrLabel})`, padX + 18, curY + 46);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(printedStr, padX + contentW - 18, curY + 34);

        curY += bannerH + 22;

        const drawKpiCard = (x, y, w, h, card) => {
            ctx.fillStyle = card.bg || '#f8fafc';
            drawRoundRect(x, y, w, h, 8);
            ctx.fill();
            ctx.strokeStyle = card.border || '#cbd5e1';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Accent bar atas
            ctx.fillStyle = card.accent || '#0284c7';
            drawRoundRect(x, y, w, 4, 2);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = card.titleColor || '#475569';
            ctx.font = 'bold 10.5px Inter, system-ui, sans-serif';
            ctx.fillText(card.title, x + 14, y + 22);

            ctx.fillStyle = card.valueColor || '#0f172a';
            ctx.font = 'bold 18px "JetBrains Mono", Inter, monospace';
            ctx.fillText(card.value, x + 14, y + 52);

            if (card.progress !== undefined) {
                const barX = x + 14;
                const barY = y + 78;
                const barW = w - 28;
                ctx.fillStyle = '#e2e8f0';
                drawRoundRect(barX, barY, barW, 8, 4);
                ctx.fill();
                const fillW = Math.max(0, Math.min(barW, (barW * (Number(card.progress) || 0)) / 100));
                if (fillW > 0) {
                    ctx.fillStyle = '#059669';
                    drawRoundRect(barX, barY, fillW, 8, 4);
                    ctx.fill();
                }
            } else {
                ctx.fillStyle = '#64748b';
                ctx.font = '500 10.5px Inter, system-ui, sans-serif';
                ctx.fillText(card.sub || '', x + 14, y + 82);
            }
        };

        // Baris 1 (4 Kartu)
        const row1Cards = [
            { title: 'TOTAL SITE', value: String(kpi.totalSite), sub: `${kpi.sudahPoCount} Sudah PO`, accent: '#0284c7', titleColor: '#475569', valueColor: '#0f172a' },
            { title: 'TOTAL PO AWAL', value: this.formatRupiah(kpi.totalPoAwal), sub: 'Nilai Kontrak Awal', accent: '#0284c7', titleColor: '#475569', valueColor: '#0f172a' },
            { title: 'TOTAL PO AKHIR', value: this.formatRupiah(kpi.totalPoAkhir), sub: `${kpi.rekonDoneCount} Site Sudah Rekon`, accent: '#0891b2', titleColor: '#0e7490', valueColor: '#0e7490' },
            { title: 'SUDAH CAIR', value: this.formatRupiah(kpi.sudahCairDpp), sub: `Net CB: ${this.formatRupiah(kpi.sudahCair)}`, accent: '#059669', titleColor: '#047857', valueColor: '#047857', bg: '#ecfdf5', border: '#6ee7b7' }
        ];
        const w1 = (contentW - gap * 3) / 4;
        row1Cards.forEach((c, i) => drawKpiCard(padX + i * (w1 + gap), curY, w1, row1H, c));

        curY += row1H + gap;

        // Baris 2 (5 Kartu)
        const row2Cards = [
            { title: 'SUDAH FAKTUR', value: this.formatRupiah(kpi.sudahFaktur), sub: `${kpi.sudahFakturCount} Invoice Outstanding`, accent: '#0284c7', titleColor: '#0369a1', valueColor: '#0369a1' },
            { title: 'BELUM FAKTUR', value: this.formatRupiah(kpi.belumFaktur), sub: `${kpi.belumFakturCount} Data Non Faktur`, accent: '#d97706', titleColor: '#b45309', valueColor: '#b45309' },
            { title: 'PERSIAPAN INV', value: this.formatRupiah(kpi.persiapanInv), sub: `${kpi.persiapanInvCount} Data Doc Inv`, accent: '#4f46e5', titleColor: '#4338ca', valueColor: '#4338ca' },
            { title: 'SISA PIUTANG', value: this.formatRupiah(kpi.sisaPiutang), sub: `Outst: ${this.formatRupiah(kpi.outstandingNett)}`, accent: '#e11d48', titleColor: '#be123c', valueColor: '#be123c' },
            { title: '% CAIR', value: `${kpi.persenCair}%`, progress: kpi.persenCair, accent: '#059669', titleColor: '#047857', valueColor: '#047857', bg: '#ecfdf5', border: '#6ee7b7' }
        ];
        const w2 = (contentW - gap * 4) / 5;
        row2Cards.forEach((c, i) => drawKpiCard(padX + i * (w2 + gap), curY, w2, row2H, c));

        const safeReg = regLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Dashboard_KPI_Project_${safeReg}_${now.toISOString().split('T')[0]}.png`;

        const triggerDownload = (href, revokeLater = false) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (revokeLater) setTimeout(() => URL.revokeObjectURL(href), 1500);
            this.showToast('PNG "' + filename + '" berhasil diunduh.');
        };

       if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
                if (blob) triggerDownload(URL.createObjectURL(blob), true);
                else triggerDownload(canvas.toDataURL('image/png'), false);
            }, 'image/png');
        } else {
            triggerDownload(canvas.toDataURL('image/png'), false);
        }
    },

    exportProjectFinanceSummaryPNG() {
        if (typeof this.getProjectFinanceSummaryReport !== 'function') {
            this.showToast('Data Rekapitulasi Keuangan belum siap.');
            return;
        }
        const rep = this.getProjectFinanceSummaryReport();
        if (!rep) return;

        const f = this.finSummaryFilter || {};
        const monthMap = {
            '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
            '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
            '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
        };
        const regLabel = (f.region && f.region !== 'ALL') ? f.region : 'Semua';
        const monLabel = (f.month && f.month !== 'ALL') ? (monthMap[f.month] || f.month) : 'Semua';
        const yrLabel = (f.year && f.year !== 'ALL') ? f.year : 'Semua';

        const now = new Date();
        const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        const printedStr = `Dicetak: ${now.getDate()} ${shortMonths[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;

        const fmtNum = (v, blankIfZero = true) => {
            const n = Math.round(Number(v) || 0);
            if (blankIfZero && n === 0) return '';
            return n.toLocaleString('id-ID');
        };
        const fmtPct = (v, show = true) => {
            if (!show || v === null || v === undefined) return '';
            return (Number(v) || 0).toFixed(1).replace('.', ',') + '%';
        };

        const t = rep.totals;
        const t1Rows = [
            ...rep.regionRows.map(r => ({
                type: 'data',
                wilayah: r.wilayah,
                site: fmtNum(r.totalSite, true),
                poAwal: fmtNum(r.poAwal, true),
                boqFinal: fmtNum(r.boqFinal, true),
                cair: fmtNum(r.sudahCair, true),
                piutang: fmtNum(r.sisaPiutang, true),
                subcont: fmtNum(r.subcont, true),
                kantor: fmtNum(r.kantor, true),
                gaji: fmtNum(r.gaji, true),
                totalBiaya: fmtNum(r.totalBiaya, true),
                profit: fmtNum(r.profit, r.boqFinal === 0 && r.totalBiaya === 0),
                profitNeg: r.profit < 0,
                pctProfit: fmtPct(r.pctProfit, r.pctProfit !== null)
            })),
            {
                type: 'total',
                wilayah: 'TOTAL KESELURUHAN',
                site: fmtNum(t.totalSite, false),
                poAwal: fmtNum(t.poAwal, false),
                boqFinal: fmtNum(t.boqFinal, false),
                cair: fmtNum(t.sudahCair, false),
                piutang: fmtNum(t.sisaPiutang, false),
                subcont: fmtNum(t.subcont, false),
                kantor: fmtNum(t.kantor, false),
                gaji: fmtNum(t.gaji, false),
                totalBiaya: fmtNum(t.totalBiaya, false),
                profit: fmtNum(t.profit, false),
                profitNeg: t.profit < 0,
                pctProfit: fmtPct(t.pctProfit, true)
            }
        ];

        const t2Rows = rep.cashflowRows;

        const scale = 2;
        const pageW = 1360;
        const padX = 28;
        const contentW = pageW - padX * 2;
        const bannerH = 66;
        const kpiH = 82;
        const secTitleH = 34;
        const thH = 34;
        const rowH = 30;
        const gap = 20;

        const pageH = 22 + bannerH + 18 + kpiH + 22
            + secTitleH + thH + t1Rows.length * rowH + gap
            + secTitleH + thH + t2Rows.length * rowH + 26;

        const canvas = document.createElement('canvas');
        canvas.width = pageW * scale;
        canvas.height = pageH * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        const drawRoundRect = (x, y, w, h, r) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        const drawBlueLink = (txt, rightX, midY, fontStr) => {
            ctx.font = fontStr;
            ctx.fillStyle = '#1d4ed8';
            ctx.textAlign = 'right';
            ctx.fillText(txt, rightX, midY);
            const tw = ctx.measureText(txt).width;
            ctx.strokeStyle = '#1d4ed8';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(rightX - tw, midY + 6.5);
            ctx.lineTo(rightX, midY + 6.5);
            ctx.stroke();
        };

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageW, pageH);

        let curY = 22;
        ctx.fillStyle = '#0f172a';
        drawRoundRect(padX, curY, contentW, bannerH, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('DASHBOARD KEUANGAN YOFC — RINGKASAN & REKAPITULASI KEUANGAN', padX + 18, curY + 24);

        ctx.fillStyle = '#93c5fd';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.fillText(`Filter: Wilayah (${regLabel}) | Bulan (${monLabel}) | Tahun (${yrLabel})`, padX + 18, curY + 46);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(printedStr, padX + contentW - 18, curY + 34);

        curY += bannerH + 18;

        const kpiGap = 14;
        const kpiW = (contentW - kpiGap * 5) / 6;
        const kpiCards = [
            { title: 'TOTAL SITE (UNIK)', val: fmtNum(t.totalSite, false), accent: '#f59e0b', valColor: '#1d4ed8' },
            { title: 'TOTAL BOQ FINAL', val: fmtNum(t.boqFinal, false), accent: '#f59e0b', valColor: '#0f172a' },
            { title: 'SUDAH CAIR (CB)', val: fmtNum(t.sudahCair, false), accent: '#2563eb', valColor: '#1d4ed8' },
            { title: 'SISA PIUTANG', val: fmtNum(t.sisaPiutang, false), accent: '#2563eb', valColor: '#1d4ed8' },
            { title: 'TOTAL BIAYA (SUB+KNT+GAJI)', val: fmtNum(t.totalBiaya, false), accent: '#2563eb', valColor: '#1d4ed8' },
            { title: `PROFIT (${fmtPct(t.pctProfit, true)})`, val: fmtNum(t.profit, false), accent: t.profit >= 0 ? '#10b981' : '#e11d48', valColor: t.profit >= 0 ? '#047857' : '#be123c' }
        ];

        kpiCards.forEach((c, i) => {
            const x = padX + i * (kpiW + kpiGap);
            ctx.fillStyle = '#f8fafc';
            drawRoundRect(x, curY, kpiW, kpiH, 8);
            ctx.fill();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = c.accent;
            drawRoundRect(x, curY, kpiW, 4, 2);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = '#475569';
            ctx.font = 'bold 10px Inter, system-ui, sans-serif';
            ctx.fillText(c.title, x + 14, curY + 26);

            ctx.fillStyle = c.valColor;
            ctx.font = 'bold 17px "JetBrains Mono", Inter, monospace';
            ctx.fillText(c.val, x + 14, curY + 55);
        });

        curY += kpiH + 22;

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 13.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('I. REKAPITULASI KEUANGAN PER WILAYAH', padX, curY + 12);
        curY += secTitleH;

        const t1Cols = [
            { label: 'Wilayah', w: 152, align: 'left' },
            { label: 'Total Site', w: 72, align: 'right' },
            { label: 'PO Awal', w: 118, align: 'right' },
            { label: 'BOQ Final', w: 118, align: 'right' },
            { label: 'Sudah Cair', w: 118, align: 'right' },
            { label: 'Sisa Piutang', w: 118, align: 'right' },
            { label: 'Subcont', w: 110, align: 'right' },
            { label: 'Kantor', w: 110, align: 'right' },
            { label: 'Gaji', w: 106, align: 'right' },
            { label: 'Total Biaya', w: 112, align: 'right' },
            { label: 'Profit', w: 108, align: 'right' },
            { label: '% Profit', w: 62, align: 'right' }
        ];

        const t1ColX = [];
        let acc1 = padX;
        t1Cols.forEach(c => { t1ColX.push(acc1); acc1 += c.w; });

        ctx.fillStyle = '#162238';
        ctx.fillRect(padX, curY, contentW, thH);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        for (let i = 0; i <= t1Cols.length; i++) {
            const x = i < t1Cols.length ? t1ColX[i] : padX + contentW;
            ctx.beginPath();
            ctx.moveTo(x, curY);
            ctx.lineTo(x, curY + thH);
            ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        t1Cols.forEach((c, ci) => {
            ctx.textAlign = c.align;
            const tx = c.align === 'left' ? t1ColX[ci] + 10 : t1ColX[ci] + c.w - 10;
            ctx.fillText(c.label, tx, curY + thH / 2);
        });
        curY += thH;

        const linkColsT1 = new Set([1, 3, 4, 5, 6, 7, 8, 9]);
        t1Rows.forEach(r => {
            const isTotal = r.type === 'total';
            ctx.fillStyle = isTotal ? '#f1f5f9' : '#ffffff';
            ctx.fillRect(padX, curY, contentW, rowH);

            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(padX, curY + rowH);
            ctx.lineTo(padX + contentW, curY + rowH);
            for (let i = 0; i <= t1Cols.length; i++) {
                const x = i < t1Cols.length ? t1ColX[i] : padX + contentW;
                ctx.moveTo(x, curY);
                ctx.lineTo(x, curY + rowH);
            }
            ctx.stroke();

            const midY = curY + rowH / 2;
            const fontStr = (isTotal ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';
            const vals = [r.wilayah, r.site, r.poAwal, r.boqFinal, r.cair, r.piutang, r.subcont, r.kantor, r.gaji, r.totalBiaya, r.profit, r.pctProfit];

            vals.forEach((val, ci) => {
                if (!val) return;
                if (ci === 0) {
                    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#0f172a';
                    ctx.textAlign = 'left';
                    ctx.fillText(val, t1ColX[0] + 10, midY);
                    return;
                }
                const rightX = t1ColX[ci] + t1Cols[ci].w - 10;
                if (linkColsT1.has(ci)) {
                    drawBlueLink(val, rightX, midY, fontStr);
                } else {
                    ctx.font = fontStr;
                    ctx.fillStyle = (ci === 10 && r.profitNeg) ? '#dc2626' : '#0f172a';
                    ctx.textAlign = 'right';
                    ctx.fillText(val, rightX, midY);
                }
            });

            curY += rowH;
        });

        curY += gap;

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 13.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('II. RINGKASAN ARUS KAS & BIAYA PROJECT', padX, curY + 12);
        curY += secTitleH;

        const t2Cols = [
            { label: 'NO', w: 68, align: 'left' },
            { label: 'URAIAN', w: 646, align: 'left' },
            { label: 'JML SITE / ITEM', w: 210, align: 'right' },
            { label: 'NILAI (RP)', w: 230, align: 'right' },
            { label: '% DARI BOQ', w: 150, align: 'right' }
        ];

        const t2ColX = [];
        let acc2 = padX;
        t2Cols.forEach(c => { t2ColX.push(acc2); acc2 += c.w; });

        ctx.fillStyle = '#162238';
        ctx.fillRect(padX, curY, contentW, thH);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        for (let i = 0; i <= t2Cols.length; i++) {
            const x = i < t2Cols.length ? t2ColX[i] : padX + contentW;
            ctx.beginPath();
            ctx.moveTo(x, curY);
            ctx.lineTo(x, curY + thH);
            ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        t2Cols.forEach((c, ci) => {
            ctx.textAlign = c.align;
            const tx = c.align === 'left' ? t2ColX[ci] + 10 : t2ColX[ci] + c.w - 10;
            ctx.fillText(c.label, tx, curY + thH / 2);
        });
        curY += thH;

        t2Rows.forEach(r => {
            let bg = '#ffffff';
            if (r.type === 'section') bg = '#dbeafe';
            else if (r.type === 'subtotal') bg = '#f1f5f9';
            else if (r.type === 'highlight') bg = '#fef9c3';

            ctx.fillStyle = bg;
            ctx.fillRect(padX, curY, contentW, rowH);

            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(padX, curY + rowH);
            ctx.lineTo(padX + contentW, curY + rowH);
            for (let i = 0; i <= t2Cols.length; i++) {
                const x = i < t2Cols.length ? t2ColX[i] : padX + contentW;
                ctx.moveTo(x, curY);
                ctx.lineTo(x, curY + rowH);
            }
            ctx.stroke();

            const midY = curY + rowH / 2;
            const isBoldRow = r.type !== 'data';
            const fontStr = (isBoldRow ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';

            if (r.no) {
                ctx.font = 'bold 11px Inter, system-ui, sans-serif';
                ctx.fillStyle = '#0f172a';
                ctx.textAlign = 'left';
                ctx.fillText(r.no, t2ColX[0] + 10, midY);
            }
            if (r.label) {
                ctx.font = (isBoldRow ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';
                ctx.fillStyle = '#0f172a';
                ctx.textAlign = 'left';
                ctx.fillText(r.label, t2ColX[1] + 10, midY);
            }

            if (r.type !== 'section') {
                const cntTxt = fmtNum(r.count, false);
                const valTxt = fmtNum(r.value, false);
                const pctTxt = fmtPct(r.pct, true);

                if (r.clickable) {
                    drawBlueLink(cntTxt, t2ColX[2] + t2Cols[2].w - 10, midY, fontStr);
                    drawBlueLink(valTxt, t2ColX[3] + t2Cols[3].w - 10, midY, fontStr);
                } else {
                    ctx.font = fontStr;
                    ctx.fillStyle = '#0f172a';
                    ctx.textAlign = 'right';
                    ctx.fillText(cntTxt, t2ColX[2] + t2Cols[2].w - 10, midY);
                    ctx.fillStyle = r.value < 0 ? '#dc2626' : '#0f172a';
                    ctx.fillText(valTxt, t2ColX[3] + t2Cols[3].w - 10, midY);
                }

                ctx.font = fontStr;
                ctx.fillStyle = '#0f172a';
                ctx.textAlign = 'right';
                ctx.fillText(pctTxt, t2ColX[4] + t2Cols[4].w - 10, midY);
            }

            curY += rowH;
        });

        const safeReg = regLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Dashboard_Keuangan_Project_${safeReg}_${now.toISOString().split('T')[0]}.png`;

        const triggerDownload = (href, revokeLater = false) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (revokeLater) setTimeout(() => URL.revokeObjectURL(href), 1500);
            this.showToast('PNG "' + filename + '" berhasil diunduh.');
        };

        if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
                if (blob) triggerDownload(URL.createObjectURL(blob), true);
                else triggerDownload(canvas.toDataURL('image/png'), false);
            }, 'image/png');
        } else {
            triggerDownload(canvas.toDataURL('image/png'), false);
        }
    },

    async exportProjectMonthlyDetailPNG() {
        if (typeof this.getProjectMonthlyDetailReport !== 'function') {
            this.showToast('Data Rekapitulasi Bulanan belum siap.');
            return;
        }
        const rep = this.getProjectMonthlyDetailReport();
        if (!rep) return;

        const f = this.finMonthlyFilter || {};
        const regLabel = (f.region && f.region !== 'ALL') ? f.region : 'SEMUA AREA';
        const now = new Date();
        const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        const printedStr = `Dicetak: ${now.getDate()} ${shortMonths[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;

        const fmtNum = (v, blankIfZero = false) => {
            const n = Math.round(Number(v) || 0);
            if (blankIfZero && n === 0) return '';
            return n.toLocaleString('id-ID');
        };
        const fmtPct = (v, show = true) => {
            if (!show || v === null || v === undefined) return '';
            return (Number(v) || 0).toFixed(1).replace('.', ',') + '%';
        };

        const flatRows = [];
        (rep.areas || []).forEach(area => {
            flatRows.push({
                type: 'area',
                no: area.letter + '.',
                nama: area.wilayah
            });
            (area.projects || []).forEach(p => {
                flatRows.push({
                    type: 'project',
                    no: String(p.no),
                    nama: p.namaPekerjaan,
                    boqFinal: fmtNum(p.boqFinal, false),
                    subcont: fmtNum(p.subcont, false),
                    kantor: fmtNum(p.kantor, false),
                    sisa: fmtNum(p.sisa, false),
                    sisaNeg: p.sisa < 0,
                    pct: fmtPct(p.pctSisa, p.boqFinal > 0),
                    statusDoc: p.statusDokumen || '-',
                    cashBank: p.cashBankNett > 0 ? fmtNum(p.cashBankNett, false) : '-'
                });
            });
            flatRows.push({
                type: 'subtotal',
                no: '',
                nama: 'SUB TOTAL OMSET ' + area.wilayah,
                boqFinal: fmtNum(area.subTotalBoq, false),
                subcont: fmtNum(area.subTotalSubcont, false),
                kantor: fmtNum(area.subTotalKantor, false),
                sisa: fmtNum(area.subTotalSisa, false),
                sisaNeg: area.subTotalSisa < 0,
                pct: fmtPct(area.subTotalPct, area.subTotalBoq > 0),
                statusDoc: '',
                cashBank: area.subTotalCashBankNett > 0 ? fmtNum(area.subTotalCashBankNett, false) : '-'
            });
            if (area.nonPrjTotal > 0) {
                flatRows.push({
                    type: 'expense',
                    no: '',
                    nama: 'BEBAN KANTOR / SUBCONT NON-PROJECT',
                    boqFinal: '',
                    subcont: area.nonPrjSubcont > 0 ? fmtNum(area.nonPrjSubcont, false) : '',
                    kantor: area.nonPrjKantor > 0 ? fmtNum(area.nonPrjKantor, false) : '',
                    sisa: fmtNum(area.nonPrjTotal, false),
                    sisaNeg: false,
                    pct: '',
                    statusDoc: '',
                    cashBank: ''
                });
            }
            flatRows.push({
                type: 'expense',
                no: '',
                nama: 'BEBAN BULANAN KARYAWAN (GAJI)',
                boqFinal: '',
                subcont: '',
                kantor: '',
                sisa: fmtNum(area.bebanGaji, false),
                sisaNeg: false,
                pct: '',
                statusDoc: '',
                cashBank: ''
            });
            flatRows.push({
                type: 'area_total',
                no: '',
                nama: 'SISA OMSET ' + area.wilayah,
                boqFinal: '',
                subcont: '',
                kantor: '',
                sisa: fmtNum(area.sisaOmsetArea, false),
                sisaNeg: area.sisaOmsetArea < 0,
                pct: fmtPct(area.pctArea, area.subTotalBoq > 0),
                statusDoc: '',
                cashBank: ''
            });
        });

        const k = rep.kpi;
        flatRows.push({
            type: 'grand',
            no: '',
            nama: 'TOTAL KESELURUHAN',
            boqFinal: fmtNum(k.totalBoqFinal, false),
            subcont: fmtNum(k.totalSubcont, false),
            kantor: fmtNum(k.totalKantor, false),
            sisa: fmtNum(k.totalProfit, false),
            sisaNeg: k.totalProfit < 0,
            pct: fmtPct(k.pctProfit, k.totalBoqFinal > 0),
            statusDoc: 'Gaji: ' + fmtNum(k.totalGaji, false),
            cashBank: fmtNum(k.grandCashBankNett, false)
        });

        const scale = 2;
        const pageW = 1360;
        const padX = 28;
        const contentW = pageW - padX * 2; // 1304
        const bannerH = 68;
        const kpiH = 82;
        const thH = 50;

        const cols = [
            { label: 'NO', w: 48, align: 'center' },
            { label: 'NAMA PEKERJAAN', w: 346, align: 'left' },
            { label: 'BOQ FINAL', w: 128, align: 'right' },
            { label: 'SUBCONT', w: 122, align: 'right' },
            { label: 'KANTOR', w: 122, align: 'right' },
            { label: 'SISA', w: 130, align: 'right' },
            { label: '%', w: 68, align: 'right' },
            { label: 'STATUS DOKUMEN', w: 200, align: 'center' },
            { label: 'CASH & BANK', w: 140, align: 'right' }
        ];
        const colX = [];
        let accX = padX;
        cols.forEach(c => { colX.push(accX); accX += c.w; });

        // Pre-measure text wrapping untuk tinggi baris dinamis
        const mCanvas = document.createElement('canvas');
        const mCtx = mCanvas.getContext('2d');
        const wrapLines = (text, maxW, fontStr) => {
            mCtx.font = fontStr;
            const words = String(text || '-').split(/\s+/);
            const lines = [];
            let cur = '';
            for (const w of words) {
                const test = cur ? (cur + ' ' + w) : w;
                if (mCtx.measureText(test).width > maxW && cur) {
                    lines.push(cur);
                    cur = w;
                } else {
                    cur = test;
                }
            }
            if (cur) lines.push(cur);
            return lines.length ? lines : ['-'];
        };

        let totalRowsH = 0;
        flatRows.forEach(r => {
            const isBold = r.type !== 'project';
            const fontStr = (isBold ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';
            r._lines = r.type === 'area' ? [r.nama] : wrapLines(r.nama, cols[1].w - 18, fontStr);
            r._h = Math.max(30, r._lines.length * 15 + 14);
            totalRowsH += r._h;
        });

        const pageH = 22 + bannerH + 16 + kpiH + 18 + thH + totalRowsH + 28;
        const maxSafeCanvasPx = 15000;
        let effectiveScale = scale;
        if (pageH * effectiveScale > maxSafeCanvasPx) {
            effectiveScale = 1;
        }
        if (pageH > maxSafeCanvasPx) {
            const okPdf = await this.exportProjectMonthlyDetailPdfFallback(rep, flatRows, regLabel, printedStr);
            if (okPdf) return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = pageW * effectiveScale;
        canvas.height = pageH * effectiveScale;
        const ctx = canvas.getContext('2d');
        ctx.scale(effectiveScale, effectiveScale);

        const drawRoundRect = (x, y, w, h, r) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageW, pageH);

        // Banner
        let curY = 22;
        ctx.fillStyle = '#0f172a';
        drawRoundRect(padX, curY, contentW, bannerH, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('REKAPITULASI PEKERJAAN YOFC — DETAIL BULANAN PER AREA', padX + 18, curY + 24);

        ctx.fillStyle = '#fcd34d';
        ctx.font = 'bold 11.5px Inter, system-ui, sans-serif';
        ctx.fillText(`PERIODE : ${rep.periodeLabel}   •   WILAYAH : ${regLabel}`, padX + 18, curY + 46);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(printedStr, padX + contentW - 18, curY + 34);

        curY += bannerH + 16;

        // 6 KPI Cards Ringkas
        const kpiGap = 12;
        const kpiW = (contentW - kpiGap * 5) / 6;
        const kpiCards = [
            { title: `TOTAL SITE (${k.sudahPoCount} PO)`, val: String(k.totalSite), accent: '#0284c7', valColor: '#0f172a' },
            { title: 'TOTAL BOQ FINAL', val: fmtNum(k.totalBoqFinal, false), accent: '#f59e0b', valColor: '#0f172a' },
            { title: `SUDAH CAIR (${k.persenCair}%)`, val: fmtNum(k.sudahCairDpp, false), accent: '#059669', valColor: '#047857' },
            { title: 'SISA PIUTANG', val: fmtNum(k.sisaPiutang, false), accent: '#e11d48', valColor: '#be123c' },
            { title: 'BIAYA (SUB+KNT+GAJI)', val: fmtNum(k.totalBiaya, false), accent: '#2563eb', valColor: '#1d4ed8' },
            { title: `PROFIT (${fmtPct(k.pctProfit, true)})`, val: fmtNum(k.totalProfit, false), accent: k.totalProfit >= 0 ? '#10b981' : '#e11d48', valColor: k.totalProfit >= 0 ? '#047857' : '#be123c' }
        ];

        kpiCards.forEach((c, i) => {
            const x = padX + i * (kpiW + kpiGap);
            ctx.fillStyle = '#f8fafc';
            drawRoundRect(x, curY, kpiW, kpiH, 8);
            ctx.fill();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = c.accent;
            drawRoundRect(x, curY, kpiW, 4, 2);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = '#475569';
            ctx.font = 'bold 10px Inter, system-ui, sans-serif';
            ctx.fillText(c.title, x + 12, curY + 25);

            ctx.fillStyle = c.valColor;
            ctx.font = 'bold 16.5px "JetBrains Mono", Inter, monospace';
            ctx.fillText(c.val, x + 12, curY + 54);
        });

        curY += kpiH + 18;

        // Table Header (2 rows)
        const halfH = thH / 2;
        ctx.fillStyle = '#162238';
        ctx.fillRect(padX, curY, contentW, thH);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        for (let i = 0; i <= cols.length; i++) {
            const x = i < cols.length ? colX[i] : padX + contentW;
            const topY = i === 4 ? (curY + halfH) : curY;
            ctx.beginPath();
            ctx.moveTo(x, topY);
            ctx.lineTo(x, curY + thH);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(colX[3], curY + halfH);
        ctx.lineTo(colX[5], curY + halfH);
        ctx.moveTo(padX, curY);
        ctx.lineTo(padX + contentW, curY);
        ctx.moveTo(padX, curY + thH);
        ctx.lineTo(padX + contentW, curY + thH);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'middle';

        [0, 1, 2, 5, 6, 7, 8].forEach(ci => {
            const c = cols[ci];
            ctx.textAlign = c.align;
            const tx = c.align === 'center' ? colX[ci] + c.w / 2 : (c.align === 'left' ? colX[ci] + 10 : colX[ci] + c.w - 10);
            ctx.fillText(c.label, tx, curY + thH / 2);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fcd34d';
        ctx.fillText('PENGELUARAN', colX[3] + (cols[3].w + cols[4].w) / 2, curY + halfH / 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10.5px Inter, system-ui, sans-serif';
        ctx.fillText('SUBCONT', colX[3] + cols[3].w / 2, curY + halfH + halfH / 2);
        ctx.fillText('KANTOR', colX[4] + cols[4].w / 2, curY + halfH + halfH / 2);

        curY += thH;

        // Data Rows
        flatRows.forEach(r => {
            const rh = r._h;
            let bg = '#ffffff';
            if (r.type === 'area') bg = '#dbeafe';
            else if (r.type === 'subtotal') bg = '#f1f5f9';
            else if (r.type === 'expense') bg = '#fff7ed';
            else if (r.type === 'area_total') bg = '#fef9c3';
            else if (r.type === 'grand') bg = '#0f172a';

            ctx.fillStyle = bg;
            ctx.fillRect(padX, curY, contentW, rh);

            ctx.strokeStyle = r.type === 'grand' ? '#334155' : '#cbd5e1';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(padX, curY + rh);
            ctx.lineTo(padX + contentW, curY + rh);
            if (r.type !== 'area') {
                for (let i = 0; i <= cols.length; i++) {
                    const x = i < cols.length ? colX[i] : padX + contentW;
                    ctx.moveTo(x, curY);
                    ctx.lineTo(x, curY + rh);
                }
            } else {
                ctx.moveTo(padX, curY); ctx.lineTo(padX, curY + rh);
                ctx.moveTo(colX[1], curY); ctx.lineTo(colX[1], curY + rh);
                ctx.moveTo(padX + contentW, curY); ctx.lineTo(padX + contentW, curY + rh);
            }
            ctx.stroke();

            const midY = curY + rh / 2;
            const isBold = r.type !== 'project';
            const textColor = r.type === 'grand' ? '#ffffff' : '#0f172a';
            ctx.font = (isBold ? 'bold ' : '500 ') + '11px Inter, system-ui, sans-serif';
            ctx.fillStyle = textColor;

            if (r.no) {
                ctx.textAlign = 'center';
                ctx.fillText(r.no, colX[0] + cols[0].w / 2, midY);
            }

            ctx.textAlign = 'left';
            const lines = r._lines || [r.nama];
            const startLineY = midY - ((lines.length - 1) * 15) / 2;
            lines.forEach((ln, li) => {
                ctx.fillText(ln, colX[1] + 10, startLineY + li * 15);
            });

            if (r.type !== 'area') {
                const vals = [null, null, r.boqFinal, r.subcont, r.kantor, r.sisa, r.pct, r.statusDoc, r.cashBank];
                for (let ci = 2; ci < cols.length; ci++) {
                    const txt = vals[ci];
                    if (!txt) continue;
                    const c = cols[ci];
                    ctx.textAlign = c.align;
                    if (ci === 5 && r.sisaNeg) {
                        ctx.fillStyle = r.type === 'grand' ? '#fda4af' : '#dc2626';
                    } else if (ci === 5 && (r.type === 'area_total' || r.type === 'grand')) {
                        ctx.fillStyle = r.type === 'grand' ? '#6ee7b7' : '#047857';
                    } else {
                        ctx.fillStyle = textColor;
                    }
                    const tx = c.align === 'center' ? colX[ci] + c.w / 2 : colX[ci] + c.w - 10;
                    ctx.fillText(txt, tx, midY);
                }
            }

            curY += rh;
        });

        const safePer = String(rep.periodeLabel || 'Semua').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeReg = regLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Detail_Bulanan_YOFC_${safeReg}_${safePer}_${now.toISOString().split('T')[0]}.png`;

        const triggerDownload = (href, revokeLater = false) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            if (revokeLater) setTimeout(() => URL.revokeObjectURL(href), 1500);
            this.showToast('PNG "' + filename + '" berhasil diunduh.');
        };

        if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
                if (blob) triggerDownload(URL.createObjectURL(blob), true);
                else triggerDownload(canvas.toDataURL('image/png'), false);
            }, 'image/png');
        } else {
            triggerDownload(canvas.toDataURL('image/png'), false);
        }
    },

    async exportProjectMonthlyDetailPdfFallback(rep, flatRows, regLabel, printedStr) {
        const loaded = await this.ensureJsPdfLoaded();
        if (!loaded || !window.jspdf || !window.jspdf.jsPDF) return false;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 10;
        const cols = [
            { label: 'NO', w: 10, align: 'center' },
            { label: 'NAMA PEKERJAAN', w: 80, align: 'left' },
            { label: 'BOQ FINAL', w: 28, align: 'right' },
            { label: 'SUBCONT', w: 26, align: 'right' },
            { label: 'KANTOR', w: 26, align: 'right' },
            { label: 'SISA', w: 28, align: 'right' },
            { label: '%', w: 14, align: 'right' },
            { label: 'STATUS DOKUMEN', w: 37, align: 'center' },
            { label: 'CASH & BANK', w: 28, align: 'right' }
        ];

        const drawHeader = (sy) => {
            let cx = margin;
            cols.forEach(c => {
                doc.setFillColor(22, 34, 56);
                doc.setDrawColor(51, 65, 85);
                doc.rect(cx, sy, c.w, 6.5, 'FD');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.setTextColor(255, 255, 255);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(c.label, tx, sy + 4.4, { align: c.align });
                cx += c.w;
            });
            return sy + 6.5;
        };

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('REKAPITULASI PEKERJAAN YOFC — DETAIL BULANAN PER AREA', margin, 12);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(`PERIODE: ${rep.periodeLabel}  •  WILAYAH: ${regLabel}  •  ${printedStr}`, margin, 17);

        let y = drawHeader(20);
        flatRows.forEach(r => {
            doc.setFont('helvetica', r.type === 'project' ? 'normal' : 'bold');
            doc.setFontSize(7);
            const lines = doc.splitTextToSize(String(r.nama || '-'), cols[1].w - 3);
            const rh = Math.max(5.5, lines.length * 3.2 + 2);
            if (y + rh > pageH - 10) {
                doc.addPage();
                y = drawHeader(12);
            }
            const vals = [r.no || '', lines, r.boqFinal || '', r.subcont || '', r.kantor || '', r.sisa || '', r.pct || '', r.statusDoc || '', r.cashBank || ''];
            let cx = margin;
            cols.forEach((c, ci) => {
                doc.setDrawColor(203, 213, 225);
                doc.rect(cx, y, c.w, rh);
                doc.setTextColor(15, 23, 42);
                const tx = c.align === 'center' ? cx + c.w / 2 : (c.align === 'right' ? cx + c.w - 1.5 : cx + 1.5);
                doc.text(vals[ci], tx, y + 3.8, { align: c.align });
                cx += c.w;
            });
            y += rh;
        });

        const safePer = String(rep.periodeLabel || 'Semua').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeReg = String(regLabel || 'SEMUA').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `Detail_Bulanan_YOFC_${safeReg}_${safePer}_${new Date().toISOString().split('T')[0]}.pdf`;
        doc.save(filename);
        this.showToast('Data sangat besar: otomatis diexport ke PDF "' + filename + '".');
        return true;
    },

    exportFullSystemBackupJSON() {
        if (this.getNormalizedRoleKey() !== 'SUPER_ADMIN') {
            this.showToast('Akses ditolak: Hanya Super Admin yang dapat mengunduh Full Backup.');
            return;
        }
        const backup = {
            exportedAt: new Date().toISOString(),
            exportedBy: this.currentUser || 'SUPER_ADMIN',
            workspaceId: this.getActiveWorkspaceId(),
            data: {
                clients: this.clients || [],
                khsVersions: this.khsVersions || [],
                khsItems: this.khsItems || [],
                subconts: this.subconts || [],
                subcontRates: this.subcontRates || [],
                masterProject: this.masterProject || [],
                projectDocStatus: this.projectDocStatus || [],
                docLogs: this.docLogs || [],
                permitLogs: this.permitLogs || [],
                sndLogs: this.sndLogs || [],
                projectBoqLines: this.projectBoqLines || [],
                subcontBoqLines: this.subcontBoqLines || [],
                adendumLogs: this.adendumLogs || [],
                waspangLogs: this.waspangLogs || [],
                warehouses: this.allWarehouses || this.warehouses || [],
                masterBarang: this.masterBarang || [],
                warehouseTransactions: this.warehouseTransactions || [],
                spkDocuments: this.spkDocuments || [],
                baRekonDocuments: this.baRekonDocuments || [],
                clientBaRekonDocuments: this.clientBaRekonDocuments || [],
                rekonMaterials: this.rekonMaterials || [],
                subcontInvoices: this.subcontInvoices || [],
                clientInvoices: this.clientInvoices || [],
                financeTransactions: this.financeTransactions || [],
                reimbursements: this.reimbursements || [],
                notifications: this.notifications || []
            }
        };
        const jsonStr = JSON.stringify(backup, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const fname = 'ACM_ERP_FULL_BACKUP_' + new Date().toISOString().split('T')[0] + '.json';
        const a = document.createElement('a');
        a.href = url;
        a.download = fname;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        this.showToast('Full Backup "' + fname + '" berhasil diunduh.');
    },

    showToast(msg) {
        this.toast.message = msg;
        this.toast.show = true;
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { this.toast.show = false; }, 3500);
    }
};
