window.AcmInitialData = {
    clients: [
        { id: 'CLI-YOFC', name: 'PT YOFC Indonesia', code: 'YOFC' },
        { id: 'CLI-TA', name: 'PT Telkom Akses', code: 'TA' }
    ],
    khsVersions: [
        { id: 'KHSV-YOFC-2025', clientId: 'CLI-YOFC', versionName: 'KHS 2025', isDefault: false },
        { id: 'KHSV-YOFC-2026', clientId: 'CLI-YOFC', versionName: 'KHS 2026', isDefault: true },
        { id: 'KHSV-TA-2026', clientId: 'CLI-TA', versionName: 'KHS 2026 TA', isDefault: true }
    ],
    subconts: [
        { id: 'SUB-01', name: 'CV Mitra Fiber Sumatera', area: 'Sumsel' },
        { id: 'SUB-02', name: 'CV Sriwijaya Cahaya Optik', area: 'Sumbar' }
    ],
    masterBarang: [
        { kategori: 'Kabel', jenis: 'ADSS 24C', kodeBarang: 'ADSS-024-YOFC', namaBarang: 'Kabel Fiber Optic ADSS 24 Core (YOFC Free-Issue)', isClientSupplied: true, sat: 'Meter' },
        { kategori: 'Tiang', jenis: 'Tiang Besi', kodeBarang: 'TNG-7M-ACM', namaBarang: 'Tiang Besi 7 Meter 2.5 Inch', isClientSupplied: false, sat: 'Batang' },
        { kategori: 'ODP', jenis: 'ODP Solid', kodeBarang: 'ODP-16C-YOFC', namaBarang: 'ODP Solid 16 Core Lengkap Splitter (YOFC)', isClientSupplied: true, sat: 'Unit' }
    ]
};