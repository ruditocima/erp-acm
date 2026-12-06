/* =========================================================
   ACM ERP - Data Awal (Seed Data)
   Simpan di: acm-erp/js/data/seed.js
   Mode: Global Script (window.SeedData)
   ========================================================= */
window.SeedData = {
  users: [
    { id: "USR-01", username: "admin", password: "123", name: "Super Admin ACM", role: "SUPER_ADMIN", division: "Manajemen Pusat" },
    { id: "USR-02", username: "pm", password: "123", name: "Budi Santoso, S.T.", role: "PROJECT", division: "Project Manager" },
    { id: "USR-03", username: "waspang", password: "123", name: "Rizky Pratama", role: "WASPANG", division: "Waspang & Opname" },
    { id: "USR-04", username: "finance", password: "123", name: "Siti Rahmawati, S.E.", role: "ACCOUNTING", division: "Finance & Accounting" },
    { id: "USR-05", username: "doc", password: "123", name: "Dina Oktaviani", role: "DOC_CONTROL", division: "Document Control" }
  ],
  khs: [
    { id: "KHS-01", code: "OSP-FO-001", name: "Pengadaan & Penarikan Kabel ADSS 24 Core", unit: "Meter", ownerPrice: 18500, subcontPrice: 12000, category: "Kabel Udara" },
    { id: "KHS-02", code: "OSP-FO-002", name: "Pengadaan & Penarikan Kabel ADSS 48 Core", unit: "Meter", ownerPrice: 24500, subcontPrice: 16000, category: "Kabel Udara" },
    { id: "KHS-03", code: "OSP-PL-001", name: "Pengadaan & Penanaman Tiang Besi 7 Meter 2.5 Inch", unit: "Batang", ownerPrice: 1450000, subcontPrice: 1050000, category: "Tiang & Aksesoris" },
    { id: "KHS-04", code: "OSP-PL-002", name: "Pengadaan & Penanaman Tiang Besi 9 Meter 3 Inch", unit: "Batang", ownerPrice: 1950000, subcontPrice: 1420000, category: "Tiang & Aksesoris" },
    { id: "KHS-05", code: "FTTH-ODP-01", name: "Pengadaan & Pemasangan ODP Solid 16 Core + Splitter", unit: "Unit", ownerPrice: 1650000, subcontPrice: 1150000, category: "Perangkat FTTH" },
    { id: "KHS-06", code: "FTTH-JNT-01", name: "Terminasi & Splicing Core Fiber Optik (Fusion)", unit: "Core", ownerPrice: 45000, subcontPrice: 25000, category: "Jointer & Terminasi" }
  ],
  subconts: [
    { id: "SUB-01", name: "CV. Riau Fiber Mandiri", pic: "Hendra Wijaya", phone: "0812-7540-1122", area: "Pekanbaru & Kampar", npwp: "02.451.889.1-216.000", bank: "Bank Mandiri - 1080012345678 a.n CV Riau Fiber Mandiri", status: "Aktif" },
    { id: "SUB-02", name: "PT. Andalas Mitra Jaringan", pic: "Fadli Rahman", phone: "0813-6321-8890", area: "Padang & Bukittinggi", npwp: "31.782.441.9-201.000", bank: "Bank BCA - 8210987654 a.n PT Andalas Mitra Jaringan", status: "Aktif" },
    { id: "SUB-03", name: "CV. Sriwijaya Optik Utama", pic: "Dedi Kurniawan", phone: "0852-6811-4430", area: "Palembang & Lampung", npwp: "03.112.904.5-306.000", bank: "Bank BRI - 005901002345561 a.n CV Sriwijaya Optik Utama", status: "Aktif" }
  ],
  projects: [
    {
      id: "PRJ-2026-001",
      poNumber: "PO/MYR/Riau/2026/0814",
      spkNumber: "SPK/ACM/2026/001",
      name: "Pembangunan Feeder & Distribusi FTTH Cluster Panam",
      owner: "PT. MyRepublic Indonesia",
      area: "Pekanbaru - Riau",
      subcontId: "SUB-01",
      startDate: "2026-11-01",
      endDate: "2026-12-20",
      status: "On Progress",
      progress: 75
    },
    {
      id: "PRJ-2026-002",
      poNumber: "PO/MORA/SBG/2026/0392",
      spkNumber: "SPK/ACM/2026/002",
      name: "Rollout ODP & Sub-Feeder Area Kuranji Padang",
      owner: "PT. Mora Telematika Indonesia",
      area: "Padang - Sumatera Barat",
      subcontId: "SUB-02",
      startDate: "2026-11-10",
      endDate: "2026-12-30",
      status: "Rekonsiliasi",
      progress: 95
    }
  ],
  boqItems: [
    { id: "BOQ-01", projectId: "PRJ-2026-001", khsId: "KHS-01", volume: 3500 },
    { id: "BOQ-02", projectId: "PRJ-2026-001", khsId: "KHS-03", volume: 45 },
    { id: "BOQ-03", projectId: "PRJ-2026-001", khsId: "KHS-05", volume: 18 },
    { id: "BOQ-04", projectId: "PRJ-2026-001", khsId: "KHS-06", volume: 288 },
    { id: "BOQ-05", projectId: "PRJ-2026-002", khsId: "KHS-02", volume: 2400 },
    { id: "BOQ-06", projectId: "PRJ-2026-002", khsId: "KHS-04", volume: 30 },
    { id: "BOQ-07", projectId: "PRJ-2026-002", khsId: "KHS-05", volume: 14 }
  ],
  addendumLogs: [
    {
      id: "ADD-01",
      projectId: "PRJ-2026-001",
      date: "2026-11-18",
      itemName: "Pengadaan & Penarikan Kabel ADSS 24 Core",
      oldVol: 3200,
      newVol: 3500,
      reason: "Penyesuaian jalur tiang eksisting di Jl. HR Soebrantas",
      updatedBy: "Budi Santoso, S.T."
    }
  ],
  reconciliations: [
    {
      id: "REK-01",
      baNumber: "BA-REK/ACM/2026/001",
      projectId: "PRJ-2026-002",
      date: "2026-12-02",
      waspangName: "Rizky Pratama",
      status: "Disetujui",
      notes: "Opname lapangan selesai 100%, hasil OTDR & redaman sesuai standar.",
      items: [
        { khsId: "KHS-02", spkVol: 2400, actualVol: 2450 },
        { khsId: "KHS-04", spkVol: 30, actualVol: 30 },
        { khsId: "KHS-05", spkVol: 14, actualVol: 14 }
      ]
    }
  ],
  invoices: [
    {
      id: "INV-01",
      invoiceNumber: "INV/RFM/2026/1104",
      kwitansiNumber: "KWT/ACM/2026/001",
      projectId: "PRJ-2026-001",
      subcontId: "SUB-01",
      term: "Termin 1 (DP 30%)",
      amount: 39150000,
      date: "2026-11-05",
      paidDate: "2026-11-07",
      status: "Lunas",
      notes: "Transfer Bank Mandiri sesuai SPK/ACM/2026/001"
    },
    {
      id: "INV-02",
      invoiceNumber: "INV/AMJ/2026/1201",
      kwitansiNumber: "KWT/ACM/2026/002",
      projectId: "PRJ-2026-002",
      subcontId: "SUB-02",
      term: "Termin Pelunasan (100% BA Rekon)",
      amount: 97900000,
      date: "2026-12-04",
      paidDate: "",
      status: "Menunggu Pembayaran",
      notes: "Menunggu verifikasi BAST Owner"
    }
  ],
  docControls: [
    {
      id: "DOC-01",
      projectId: "PRJ-2026-001",
      spkSigned: true,
      boqApproved: true,
      redlineAsBuilt: true,
      otdrReport: false,
      baRekon: false,
      bastOwner: false,
      notes: "Proses pengujian OTDR 18 ODP oleh tim Jointer."
    },
    {
      id: "DOC-02",
      projectId: "PRJ-2026-002",
      spkSigned: true,
      boqApproved: true,
      redlineAsBuilt: true,
      otdrReport: true,
      baRekon: true,
      bastOwner: false,
      notes: "Berkas lengkap, tinggal tanda tangan BAST dari PM Owner."
    }
  ]
};
