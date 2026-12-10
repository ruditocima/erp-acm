window.ACM_State = {
    isLoggedIn: false,
    isLoading: false,
    _isSavingProject: false,
    loginError: '',
    supabaseReady: !!supabaseClient,
    supabaseSyncStatus: supabaseClient ? 'Connected' : 'Disconnected',
    isSyncingSupabase: false,
    isLocalPushing: false,
    lastSupabaseSync: '',
    supabaseRealtimeChannel: null,
    supabasePushTimer: null,
    supaConfigForm: {
        url: typeof SUPABASE_URL !== 'undefined' && !SUPABASE_URL.includes('YOUR_PROJECT_ID') ? SUPABASE_URL : '',
        anonKey: typeof SUPABASE_ANON_KEY !== 'undefined' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' ? SUPABASE_ANON_KEY : '',
        workspaceId: typeof SUPABASE_WORKSPACE_ID !== 'undefined' ? SUPABASE_WORKSPACE_ID : 'ACM-YOFC-MAIN'
    },
    // Identitas & role diambil langsung dari Supabase
    currentUserId: '',
    currentUser: '',
    userEmail: '',
    userUsername: '',
    currentRole: '',
    userJabatan: '',
    userDivisi: '',
    userRegionName: 'Sumatera Integrated',
    // Form Profil & Pengaturan
    profileSaving: false,
    passwordSaving: false,
    profileForm: {
        fullName: '',
        newPassword: '',
        confirmPassword: ''
    },
    currentTab: 'dashboard',
    mobileMenuOpen: false,
    subcontMenuOpen: true,
    activeModal: '',
    modalTitle: '',
    printMode: '',
    toast: { show: false, message: '' },

    loginForm: { identifier: '', password: '' },

    // --- 1. DATA MASTER KLIEN, MULTI-VERSI KHS & MULTI-SUBCONT ---
    clients: [],
    selectedKhsClient: '',
    selectedKhsVersionId: '',
    khsVersions: [],
    khsItems: [],
    subconts: [],
    selectedSubcontId: '',
    subcontRates: [],
    lastCsvImport: '',

    // --- 2. DATA PROJECT & MULTI-SUBCONT BOQ ---
    masterProject: [],
    masterProjectSearchName: '',     // Filter pencarian Nama Project
    masterProjectFilterMonth: 'ALL',   // 'ALL' atau '01'..'12'
    masterProjectFilterYear: 'ALL',    // 'ALL' atau 'YYYY' (contoh: '2026')
    masterProjectSortMasa: 'NONE',     // 'NONE' | 'ASC' | 'DESC'
    selectedBoqProject: '',
    selectedBoqSubcontFilter: 'ALL',
    boqMode: 'awal',
    projectBoqLines: [],
    subcontBoqLines: [],
    adendumLogs: [],

    spkDraft: {
        kodeProject: '', projectName: '', noPO: '', region: '', subcontId: '', subcontName: '', subcontArea: '',
        noSpk: '', tanggal: new Date().toISOString().split('T')[0], durasiKerja: '30 Hari Kalender', items: [], totalNilai: 0
    },

    rekonPdfDraft: {
        kodeProject: '', projectName: '', noPO: '', region: '', subcontId: '', subcontName: '', subcontArea: '',
        noBaRekon: '', noSpk: '', tanggal: new Date().toISOString().split('T')[0], waspangName: '',
        jasaRows: [], materialRows: [],
        summary: { nilaiKontrakAwal: 0, nilaiTambah: 0, nilaiKurang: 0, nilaiTambahKurang: 0, totalJasaRekon: 0, potonganMaterial: 0, totalSudahDitagih: 0, sisaTagihanSubcont: 0 }
    },

    selectedRekonProject: '',
    selectedRekonSubcont: 'ALL',
    rekonMaterials: [],
    formRekonAdjust: { subcontId: '', mode: 'existing', subcontBoqLineId: '', designator: '', namaPekerjaan: '', satuan: 'Meter', volAwalRef: 0, volRekonBaru: 0, hargaSubcont: 0 },
    formRekonMat: { subcontId: '', kodeBarang: '', qtyAmbil: 0, qtyTerpasang: 0, qtyReturn: 0, hargaSatuan: 0, keterangan: '' },

    waspangForm: { tanggal: new Date().toISOString().split('T')[0], kodeProject: '', subcontId: '', subcontBoqLineId: '', volume: '', attachmentUrl: '', attachmentName: '' },
    waspangLogs: [],
    masterBarang: [],
    notifications: [],
    subcontInvoices: [],

    docStatusOptions: ['IMPLEMENTASI', 'PRA ATP', 'ATP', 'ONGOING', 'UPLOAD', 'RFSC', 'RECON ACM-YOFC', 'VERIF PUSAT', 'PAC | BAST I', 'FAC | BAST FINAL', 'CLOSED DC'],
    projectDocStatus: [],

    subcontInvProjectFilter: 'ALL',
    subcontInvStatusFilter: 'ALL',
    selectedProjectPayModal: { kodeProject: '', projectName: '', noPO: '', subcontIds: [] },
    selectedProjectPaySubcontFilter: 'ALL',
    paySubcontDraft: { id: '', noInvoice: '', subcontName: '', projectName: '', termin: '', nominal: 0, tanggalBayar: new Date().toISOString().split('T')[0], catatanBayar: '' },
    kwitansiPrintData: {},
    clientInvoices: [],

    // Forms Modal
    formClient: { name: '', code: '' },
    formKhsVersion: { clientId: '', versionName: '', isDefault: false },
    formKhs: { khsVersionId: '', designator: '', namaPekerjaan: '', satuan: 'Meter', isClientMaterial: false, hargaMaterial: 0, hargaJasa: 0 },
    formSubcont: { name: '', area: '' },
    formSubcontRate: { khsItemId: '', hargaSubcont: 0 },
    formProject: { masa: '', kodeProject: '', noPO: '', clientId: '', khsVersionId: '', region: '', projectName: '', subcontIds: [] },
    formEditProject: { oldKodeProject: '', oldNoPO: '', masa: '', kodeProject: '', noPO: '', region: '', projectName: '' },
    manageSubcontProject: { kodeProject: '', projectName: '', subcontIds: [] },
    formBoqKhs: { khsItemId: '', volAwal: 0 },
    formAdendum: { id: '', designator: '', namaPekerjaan: '', isClientMaterial: false, volAwal: 0, hargaMaterial: 0, hargaJasa: 0, alasan: '' },
    formSubcontBoq: { subcontId: '', boqLineId: '', volAwal: 0, hargaSubcont: 0 },
    formSubcontInv: { kodeProject: '', subcontId: '', noInvoice: '', termin: '', nominal: 0, attachmentUrl: '', attachmentName: '' },
    formClientInv: { area: '', noPO: '', lokasiPekerjaan: '', termInv: '', noInvoice: '', tglInvoice: '', noFakturPajak: '', nilaiDpp: 0, statusPembayaran: 'OUTSTANDING', tglCb: '' },
    previewAttachment: { url: '', name: '' }
};
