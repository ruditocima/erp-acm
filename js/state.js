window.ACM_State = {
                isLoggedIn: false,
                isLoading: false,
                supabaseReady: !!supabaseClient,
                supabaseSyncStatus: supabaseClient ? 'Connected' : 'Local Only',
                isSyncingSupabase: false,
                lastSupabaseSync: '',
                supabaseRealtimeChannel: null,
                supabasePushTimer: null,
                supaConfigForm: {
                    url: (!SUPABASE_URL.includes('YOUR_PROJECT_ID') ? SUPABASE_URL : (localStorage.getItem('acm_supabase_url') || '')),
                    anonKey: (SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' ? SUPABASE_ANON_KEY : (localStorage.getItem('acm_supabase_anon_key') || '')),
                    workspaceId: localStorage.getItem('acm_supabase_workspace') || SUPABASE_WORKSPACE_ID
                },
                currentUser: '',
                currentRole: 'Super Admin',
                currentTab: 'dashboard',
                mobileMenuOpen: false,
                subcontMenuOpen: true,
                activeModal: '',
                modalTitle: '',
                printMode: '',
                toast: { show: false, message: '' },

                loginForm: { email: 'admin@acerocetha.co.id', password: 'password123', demoRole: 'Super Admin' },

                // --- 1. DATA MASTER KLIEN, MULTI-VERSI KHS & MULTI-SUBCONT ---
                clients: [
                    { id: 'CLI-YOFC', name: 'PT YOFC Indonesia', code: 'YOFC' },
                    { id: 'CLI-TA', name: 'PT Telkom Akses', code: 'TA' }
                ],
                selectedKhsClient: 'CLI-YOFC',
                selectedKhsVersionId: 'KHSV-YOFC-2026',

                khsVersions: [
                    { id: 'KHSV-YOFC-2025', clientId: 'CLI-YOFC', versionName: 'KHS 2025', isDefault: false },
                    { id: 'KHSV-YOFC-2026', clientId: 'CLI-YOFC', versionName: 'KHS 2026', isDefault: true },
                    { id: 'KHSV-TA-2026', clientId: 'CLI-TA', versionName: 'KHS 2026 TA', isDefault: true }
                ],

                khsItems: [
                    { id: 'KHS-00', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2025', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core (Tarif KHS 2025)', satuan: 'Meter', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 4200 },
                    { id: 'KHS-01', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core (Material Klien)', satuan: 'Meter', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 4800 },
                    { id: 'KHS-02', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', designator: 'AC-TIANG-7M', namaPekerjaan: 'Pengadaan & Tanam Tiang Besi 7 Meter', satuan: 'Batang', isClientMaterial: false, hargaMaterial: 850000, hargaJasa: 250000 },
                    { id: 'KHS-03', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', designator: 'AC-ODP-16C', namaPekerjaan: 'Instalasi & Terminasi ODP 16 Core (Material Klien)', satuan: 'Unit', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 350000 },
                    { id: 'KHS-04', clientId: 'CLI-TA', khsVersionId: 'KHSV-TA-2026', designator: 'PU-AS-SC-01', namaPekerjaan: 'Penarikan Kabel Dropcore 1 Core + Aksesoris', satuan: 'Meter', isClientMaterial: false, hargaMaterial: 1800, hargaJasa: 2700 }
                ],

                subconts: [
                    { id: 'SUB-01', name: 'CV Mitra Fiber Sumatera', area: 'Sumsel' },
                    { id: 'SUB-02', name: 'CV Sriwijaya Cahaya Optik', area: 'Sumbar' }
                ],
                selectedSubcontId: 'SUB-01',
                subcontRates: [
                    { id: 'SR-01', subcontId: 'SUB-01', khsItemId: 'KHS-01', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core', satuan: 'Meter', hargaSubcont: 2400 },
                    { id: 'SR-02', subcontId: 'SUB-01', khsItemId: 'KHS-02', designator: 'AC-TIANG-7M', namaPekerjaan: 'Tanam Tiang Besi 7 Meter', satuan: 'Batang', hargaSubcont: 120000 },
                    { id: 'SR-03', subcontId: 'SUB-01', khsItemId: 'KHS-03', designator: 'AC-ODP-16C', namaPekerjaan: 'Instalasi & Terminasi ODP 16 Core', satuan: 'Unit', hargaSubcont: 175000 },
                    { id: 'SR-04', subcontId: 'SUB-02', khsItemId: 'KHS-01', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core', satuan: 'Meter', hargaSubcont: 2350 },
                    { id: 'SR-05', subcontId: 'SUB-03', khsItemId: 'KHS-02', designator: 'AC-TIANG-7M', namaPekerjaan: 'Tanam Tiang Besi 7 Meter', satuan: 'Batang', hargaSubcont: 115000 }
                ],

                // --- KONFIGURASI SYNC SPREADSHEET YOFC DATABASE (TAB PROJECT01) ---
                
                lastCsvImport: '',

                // --- 2. DATA PROJECT & MULTI-SUBCONT BOQ ---
                masterProject: [
                    { kodeProject: 'PRJ-PLB-01', noPO: 'PO-YOFC-2026-011', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', region: 'Palembang', projectName: 'FTTH Rollout Cluster Jakabaring Selatan', subcontIds: ['SUB-01', 'SUB-03'] },
                    { kodeProject: 'PRJ-JMB-02', noPO: 'PO-YOFC-2026-019', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', region: 'Jambi', projectName: 'Backbone FO Feeder Jambi Kota', subcontIds: ['SUB-02'] }
                ],
                selectedBoqProject: 'PRJ-PLB-01',
                selectedBoqSubcontFilter: 'ALL',
                boqMode: 'awal',

                projectBoqLines: [
                    { id: 'BOQ-1', kodeProject: 'PRJ-PLB-01', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core (Material Klien)', satuan: 'Meter', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 4800, volAwal: 5000, volAkhir: 3200 },
                    { id: 'BOQ-2', kodeProject: 'PRJ-PLB-01', designator: 'AC-TIANG-7M', namaPekerjaan: 'Pengadaan & Tanam Tiang Besi 7 Meter', satuan: 'Batang', isClientMaterial: false, hargaMaterial: 850000, hargaJasa: 250000, volAwal: 40, volAkhir: 30 },
                    { id: 'BOQ-3', kodeProject: 'PRJ-PLB-01', designator: 'AC-ODP-16C', namaPekerjaan: 'Instalasi & Terminasi ODP 16 Core (Material Klien)', satuan: 'Unit', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 350000, volAwal: 20, volAkhir: 14 },
                    { id: 'BOQ-4', kodeProject: 'PRJ-JMB-02', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core (Material Klien)', satuan: 'Meter', isClientMaterial: true, hargaMaterial: 0, hargaJasa: 4800, volAwal: 8000, volAkhir: 4000 }
                ],

                subcontBoqLines: [
                    { id: 'SBOQ-1', kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-01', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core', satuan: 'Meter', hargaSubcont: 2400, volAwal: 3500, volAkhir: 2200 },
                    { id: 'SBOQ-2', kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-01', designator: 'AC-ODP-16C', namaPekerjaan: 'Instalasi & Terminasi ODP 16 Core', satuan: 'Unit', hargaSubcont: 175000, volAwal: 20, volAkhir: 14 },
                    { id: 'SBOQ-3', kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-03', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core (Sektor Timur)', satuan: 'Meter', hargaSubcont: 2300, volAwal: 1500, volAkhir: 1000 },
                    { id: 'SBOQ-4', kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-03', designator: 'AC-TIANG-7M', namaPekerjaan: 'Tanam Tiang Besi 7 Meter', satuan: 'Batang', hargaSubcont: 115000, volAwal: 40, volAkhir: 30 },
                    { id: 'SBOQ-5', kodeProject: 'PRJ-JMB-02', subcontId: 'SUB-02', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core', satuan: 'Meter', hargaSubcont: 2350, volAwal: 8000, volAkhir: 4000 }
                ],

                // --- LOG RIWAYAT REVISI / ADENDUM KONTRAK ---
                adendumLogs: [
                    { id: 'REV-01', kodeProject: 'PRJ-PLB-01', designator: 'AC-OF-SM-24C', oldVolAwal: 4500, newVolAwal: 5000, oldHargaMaterial: 0, newHargaMaterial: 0, oldHargaJasa: 4800, newHargaJasa: 4800, alasan: 'BA Adendum 01 - Perluasan Homepass Blok C', timestamp: '2026-03-14 14:20', user: 'Project Manager' }
                ],
                openEditProjectModal(prj) {
    this.modalTitle = 'Edit Kode Project & No PO (' + prj.kodeProject + ')';
    this.formEditProject = {
        oldKodeProject: prj.kodeProject,
        oldNoPO: prj.noPO || '',
        kodeProject: prj.kodeProject,
        noPO: prj.noPO || '',
        region: prj.region || '',
        projectName: prj.projectName || ''
    };
    this.activeModal = 'edit-project';
    this.$nextTick(() => lucide.createIcons());
},

saveEditProject() {
    const oldCode = this.formEditProject.oldKodeProject;
    const newCode = (this.formEditProject.kodeProject || '').trim();
    const oldPO = this.formEditProject.oldNoPO;
    const newPO = (this.formEditProject.noPO || '').trim();
    const newRegion = (this.formEditProject.region || '').trim();
    const newName = (this.formEditProject.projectName || '').trim();

    if (!newCode) {
        this.showToast('Kode Project tidak boleh kosong.');
        return;
    }

    // Cek duplikasi jika Kode Project berubah
    if (newCode !== oldCode && this.masterProject.some(p => p.kodeProject === newCode)) {
        this.showToast('Kode Project "' + newCode + '" sudah digunakan project lain!');
        return;
    }

    // 1. Update data utama di masterProject
    const prj = this.masterProject.find(p => p.kodeProject === oldCode);
    if (!prj) return;
    prj.kodeProject = newCode;
    prj.noPO = newPO;
    prj.region = newRegion;
    prj.projectName = newName;

    // 2. Sinkronkan relasi jika Kode Project berubah
    if (newCode !== oldCode) {
        this.projectBoqLines.forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
        this.subcontBoqLines.forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
        this.adendumLogs.forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
        this.rekonMaterials.forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });
        this.waspangLogs.forEach(x => {
            if (x.kodeProject === oldCode) {
                x.kodeProject = newCode;
                x.projectName = newName;
            }
        });
        this.subcontInvoices.forEach(x => {
            if (x.kodeProject === oldCode) {
                x.kodeProject = newCode;
                x.projectName = newName;
            }
        });
        this.projectDocStatus.forEach(x => { if (x.kodeProject === oldCode) x.kodeProject = newCode; });

        if (this.selectedBoqProject === oldCode) this.selectedBoqProject = newCode;
        if (this.selectedRekonProject === oldCode) this.selectedRekonProject = newCode;
        if (this.waspangForm.kodeProject === oldCode) this.waspangForm.kodeProject = newCode;
    }

    // 3. Sinkronkan No PO & Nama Project di Invoice Klien (Accounting)
    if (oldPO && newPO !== oldPO) {
        this.clientInvoices.forEach(inv => {
            if (inv.noPO === oldPO) {
                inv.noPO = newPO;
                inv.lokasiPekerjaan = newName;
                inv.area = newRegion;
            }
        });
    }

    this.saveLocalState();
    this.activeModal = '';
    this.showToast('Data Project & No PO berhasil diperbarui!');
    this.$nextTick(() => lucide.createIcons());
},

                // --- SPK DRAFT UNTUK PREVIEW & CETAK PDF ---
                spkDraft: {
                    kodeProject: '',
                    projectName: '',
                    noPO: '',
                    region: '',
                    subcontId: '',
                    subcontName: '',
                    subcontArea: '',
                    noSpk: '',
                    tanggal: new Date().toISOString().split('T')[0],
                    durasiKerja: '30 Hari Kalender',
                    items: [],
                    totalNilai: 0
                },

                // --- REKON PDF DRAFT UNTUK PREVIEW & CETAK PDF BERITA ACARA REKONSILIASI ---
                rekonPdfDraft: {
                    kodeProject: '',
                    projectName: '',
                    noPO: '',
                    region: '',
                    subcontId: '',
                    subcontName: '',
                    subcontArea: '',
                    noBaRekon: '',
                    noSpk: '',
                    tanggal: new Date().toISOString().split('T')[0],
                    waspangName: 'Rudi (Waspang Area)',
                    jasaRows: [],
                    materialRows: [],
                    summary: {
                        nilaiKontrakAwal: 0,
                        nilaiTambah: 0,
                        nilaiKurang: 0,
                        nilaiTambahKurang: 0,
                        totalJasaRekon: 0,
                        potonganMaterial: 0,
                        totalSudahDitagih: 0,
                        sisaTagihanSubcont: 0
                    }
                },

                // --- STATE REKON SUBCONT & SISA TAGIHAN ---
                selectedRekonProject: 'PRJ-PLB-01',
                selectedRekonSubcont: 'ALL',
                rekonMaterials: [
                    { id: 'RMAT-01', kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-01', kodeBarang: 'ADSS-024-YOFC', namaBarang: 'Kabel Fiber Optic ADSS 24 Core', satuan: 'Meter', qtyAmbil: 2300, qtyTerpasang: 2200, qtyReturn: 60, hargaSatuan: 6500, keterangan: 'Selisih potong 40m (toleransi 20m, klaim 20m)' }
                ],
                formRekonAdjust: { subcontId: '', mode: 'existing', subcontBoqLineId: '', designator: '', namaPekerjaan: '', satuan: 'Meter', volAwalRef: 0, volRekonBaru: 0, hargaSubcont: 0 },
                formRekonMat: { subcontId: '', kodeBarang: '', qtyAmbil: 0, qtyTerpasang: 0, qtyReturn: 0, hargaSatuan: 0, keterangan: '' },

                // --- 3. DATA WASPANG HARIAN ---
                waspangForm: { tanggal: new Date().toISOString().split('T')[0], kodeProject: 'PRJ-PLB-01', subcontId: 'SUB-01', subcontBoqLineId: '', volume: '', attachmentUrl: '', attachmentName: '' },
                waspangLogs: [
                    { id: 'WSP-01', tanggal: '2026-03-18', kodeProject: 'PRJ-PLB-01', projectName: 'FTTH Rollout Cluster Jakabaring Selatan', subcontId: 'SUB-01', subcontName: 'CV Mitra Fiber Sumatera', designator: 'AC-OF-SM-24C', namaPekerjaan: 'Penarikan Kabel ADSS 24 Core', volume: 1200, waspangName: 'Rudi (Waspang)', attachmentUrl: 'https://placehold.co/800x500/0f172a/38bdf8?text=Dokumentasi+Penarikan+ADSS+24C+-+Jakabaring', attachmentName: 'foto-penarikan-jakabaring.jpg' }
                ],

                // --- 4. DATA WAREHOUSE ---
                masterBarang: [
                    { kategori: 'Kabel', jenis: 'ADSS 24C', kodeBarang: 'ADSS-024-YOFC', namaBarang: 'Kabel Fiber Optic ADSS 24 Core (YOFC Free-Issue)', isClientSupplied: true, sat: 'Meter' },
                    { kategori: 'Tiang', jenis: 'Tiang Besi', kodeBarang: 'TNG-7M-ACM', namaBarang: 'Tiang Besi 7 Meter 2.5 Inch', isClientSupplied: false, sat: 'Batang' },
                    { kategori: 'ODP', jenis: 'ODP Solid', kodeBarang: 'ODP-16C-YOFC', namaBarang: 'ODP Solid 16 Core Lengkap Splitter (YOFC)', isClientSupplied: true, sat: 'Unit' }
                ],
                // --- 5. DATA ACCOUNTING & NOTIFIKASI REAL-TIME ---
                notifications: [
                    { id: 'NTF-01', type: 'SUBCONT_INV', title: 'Tagihan Baru dari CV Mitra Fiber Sumatera (PRJ-PLB-01)', nominal: 5500000, detail: 'INV-SUB-001 • Termin 1 (50% Progress)', timestamp: 'Hari ini, 10:15 WIB', isRead: false },
                    { id: 'NTF-02', type: 'NEW_PROJECT', title: 'Project Baru Diinput: FTTH Rollout Cluster Jakabaring Selatan', nominal: 61500000, detail: 'Kode: PRJ-PLB-01 • No PO: PO-YOFC-2026-011 (2 Subcont)', timestamp: 'Kemarin, 16:40 WIB', isRead: false }
                ],

                subcontInvoices: [
                    {
                        id: 'SINV-00',
                        noInvoice: 'INV-SUB-000',
                        tanggal: '2026-03-12',
                        kodeProject: 'PRJ-PLB-01',
                        projectName: 'FTTH Rollout Cluster Jakabaring Selatan',
                        subcontId: 'SUB-01',
                        subcontName: 'CV Mitra Fiber Sumatera',
                        termin: 'DP / Termin 1 (30% Mobilisasi & Penarikan Awal)',
                        nominal: 3500000,
                        status: 'Paid',
                        tanggalBayar: '2026-03-18',
                        noKwitansi: 'KWT/ACM/2026/001',
                        paidBy: 'FINANCE ACC',
                        catatanBayar: 'Transfer Mandiri Ref #20260318-091',
                        attachmentUrl: 'https://placehold.co/800x500/0f172a/10b981?text=Bukti+Transfer+Accounting+%26+BAP+INV-SUB-000',
                        attachmentName: 'bukti-cair-inv-sub-000.jpg'
                    },
                    {
                        id: 'SINV-00B',
                        noInvoice: 'INV-SUB-SRW-01',
                        tanggal: '2026-03-14',
                        kodeProject: 'PRJ-PLB-01',
                        projectName: 'FTTH Rollout Cluster Jakabaring Selatan',
                        subcontId: 'SUB-03',
                        subcontName: 'CV Sriwijaya Cahaya Optik',
                        termin: 'Termin 1 (Tanam Tiang 30 Batang)',
                        nominal: 3450000,
                        status: 'Paid',
                        tanggalBayar: '2026-03-19',
                        noKwitansi: 'KWT/ACM/2026/002',
                        paidBy: 'FINANCE ACC',
                        catatanBayar: 'Transfer BCA Ref #884120',
                        attachmentUrl: 'https://placehold.co/800x500/0f172a/10b981?text=Bukti+Transfer+Accounting+INV-SUB-SRW-01',
                        attachmentName: 'bukti-cair-srw-01.jpg'
                    },
                    {
                        id: 'SINV-01',
                        noInvoice: 'INV-SUB-001',
                        tanggal: '2026-03-19',
                        kodeProject: 'PRJ-PLB-01',
                        projectName: 'FTTH Rollout Cluster Jakabaring Selatan',
                        subcontId: 'SUB-01',
                        subcontName: 'CV Mitra Fiber Sumatera',
                        termin: 'Termin 2 (Progress Penarikan 63%)',
                        nominal: 5500000,
                        status: 'Pending',
                        tanggalBayar: '',
                        catatanBayar: '',
                        attachmentUrl: 'https://placehold.co/800x500/0f172a/34d399?text=BAP+Opname+Termin+2+-+INV-SUB-001',
                        attachmentName: 'bap-opname-inv-sub-001.jpg'
                    }
                ],

                // --- DATA STATUS DOKUMEN PROJECT (DIVISI DOCUMENT CONTROL) ---
                docStatusOptions: ['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING', 'UPLOAD', 'RFSC', 'RECON ACM-YOFC', 'VERIF PUSAT', 'PAC | BAST I', 'FAC | BAST FINAL', 'CLOSED DC'],
                projectDocStatus: [
                    { kodeProject: 'PRJ-PLB-01', status: 'ONGOING', updatedBy: 'DOC CONTROL', updatedAt: '2026-03-18 10:00' },
                    { kodeProject: 'PRJ-JMB-02', status: 'IMPLEMENTASI', updatedBy: 'DOC CONTROL', updatedAt: '2026-03-15 09:30' }
                ],

                // Filter & State Modal Rincian Pembayaran Subcont untuk Divisi Project
                subcontInvProjectFilter: 'ALL',
                subcontInvStatusFilter: 'ALL',
                selectedProjectPayModal: { kodeProject: '', projectName: '', noPO: '', subcontIds: [] },
                selectedProjectPaySubcontFilter: 'ALL',
                paySubcontDraft: { id: '', noInvoice: '', subcontName: '', projectName: '', termin: '', nominal: 0, tanggalBayar: new Date().toISOString().split('T')[0], catatanBayar: '' },
                kwitansiPrintData: {},

                clientInvoices: [
                    { id: 'CINV-01', area: 'Palembang', noPO: 'PO-YOFC-2026-011', lokasiPekerjaan: 'FTTH Rollout Cluster Jakabaring Selatan', termInv: 'Term 1 (30% DP)', noInvoice: 'INV/ACM/2026/001', tglInvoice: '2026-03-05', noFakturPajak: '010.008-26.00000011', nilaiDpp: 20000000, pph175: 350000, ppn11: 2200000, nettTerima: 21850000, tglCb: '2026-03-16', statusPembayaran: 'LUNAS' },
                    { id: 'CINV-02', area: 'Palembang', noPO: 'PO-YOFC-2026-011', lokasiPekerjaan: 'FTTH Rollout Cluster Jakabaring Selatan', termInv: 'Term 2 (40% Progress)', noInvoice: 'INV/ACM/2026/008', tglInvoice: '2026-03-19', noFakturPajak: '010.008-26.00000018', nilaiDpp: 25000000, pph175: 437500, ppn11: 2750000, nettTerima: 27312500, tglCb: '', statusPembayaran: 'OUTSTANDING' },
                    { id: 'CINV-03', area: 'Jambi', noPO: 'PO-YOFC-2026-019', lokasiPekerjaan: 'Backbone FO Feeder Jambi Kota', termInv: 'Term 1 (50%)', noInvoice: '', tglInvoice: '', noFakturPajak: '', nilaiDpp: 19200000, pph175: 336000, ppn11: 2112000, nettTerima: 20976000, tglCb: '', statusPembayaran: 'BELUM DITAGIHKAN' }
                ],

                // Forms Modal
                formClient: { name: '', code: '' },
                formKhsVersion: { clientId: 'CLI-YOFC', versionName: '', isDefault: false },
                formKhs: { khsVersionId: 'KHSV-YOFC-2026', designator: '', namaPekerjaan: '', satuan: 'Meter', isClientMaterial: false, hargaMaterial: 0, hargaJasa: 0 },
                formSubcont: { name: '', area: '' },
                formSubcontRate: { khsItemId: '', hargaSubcont: 0 },
                formProject: { kodeProject: '', noPO: '', clientId: 'CLI-YOFC', khsVersionId: 'KHSV-YOFC-2026', region: 'Palembang', projectName: '', subcontIds: ['SUB-01'] },
                formEditProject: { oldKodeProject: '', oldNoPO: '', kodeProject: '', noPO: '', region: '', projectName: '' },
                manageSubcontProject: { kodeProject: '', projectName: '', subcontIds: [] },
                formBoqKhs: { khsItemId: '', volAwal: 0 },
                formAdendum: { id: '', designator: '', namaPekerjaan: '', isClientMaterial: false, volAwal: 0, hargaMaterial: 0, hargaJasa: 0, alasan: '' },
                formSubcontBoq: { subcontId: '', boqLineId: '', volAwal: 0, hargaSubcont: 0 },
                formSubcontInv: { kodeProject: '', subcontId: '', noInvoice: '', termin: '', nominal: 0, attachmentUrl: '', attachmentName: '' },
                formClientInv: { area: '', noPO: '', lokasiPekerjaan: '', termInv: '', noInvoice: '', tglInvoice: '', noFakturPajak: '', nilaiDpp: 0, statusPembayaran: 'OUTSTANDING', tglCb: '' },
                previewAttachment: { url: '', name: '' },

};
