// Data Awal (Seed Data) ERP ACM (acm-erp/js/data/seed.js)
const SeedData = {
  getInitialState() {
    return {
      khs: [
        {
          id: 'KHS-001',
          code: 'FO-TRENCH-01',
          name: 'Galian Tanah & Tanam Pipa HDPE 40mm (Kedalaman 1.2m)',
          unit: 'Meter',
          ownerPrice: 85000,
          subcontPrice: 55000
        },
        {
          id: 'KHS-002',
          code: 'FO-PULL-24C',
          name: 'Penarikan Kabel Fiber Optik Duct 24 Core',
          unit: 'Meter',
          ownerPrice: 18000,
          subcontPrice: 11000
        },
        {
          id: 'KHS-003',
          code: 'FO-SPLICE-01',
          name: 'Terminasi & Splicing Core Fiber Optik + OTDR Test',
          unit: 'Core',
          ownerPrice: 150000,
          subcontPrice: 90000
        },
        {
          id: 'KHS-004',
          code: 'FO-HH-80',
          name: 'Pembuatan Handhole Beton Precast 80x80x100 cm',
          unit: 'Unit',
          ownerPrice: 2450000,
          subcontPrice: 1750000
        }
      ],
      subconts: [
        {
          id: 'SUB-001',
          name: 'CV. Cahaya Infra Nusantara',
          pic: 'Budi Santoso',
          phone: '0812-7788-9900',
          npwp: '02.451.889.1-216.000',
          bankAccount: 'Mandiri 108-00-9876543-2 a.n CV Cahaya Infra',
          status: 'Aktif'
        },
        {
          id: 'SUB-002',
          name: 'PT. Mitra Jaringan Riau',
          pic: 'Hendra Wijaya',
          phone: '0813-6543-2100',
          npwp: '03.112.445.8-211.000',
          bankAccount: 'BCA 034-8877665 a.n PT Mitra Jaringan Riau',
          status: 'Aktif'
        }
      ],
      projects: [
        {
          id: 'PRJ-001',
          poNumber: 'PO/2026/TEL-089',
          name: 'Pembangunan Backbone FO Ruas Pekanbaru - Kampar',
          owner: 'PT. Telkom Akses Regional',
          subcontId: 'SUB-001',
          startDate: '2026-11-01',
          endDate: '2026-12-20',
          status: 'On Progress',
          rekonStatus: 'Draft Opname',
          boq: [
            { khsId: 'KHS-001', volume: 1200, opnameVolume: 1200 },
            { khsId: 'KHS-002', volume: 1350, opnameVolume: 1350 },
            { khsId: 'KHS-003', volume: 48, opnameVolume: 48 },
            { khsId: 'KHS-004', volume: 6, opnameVolume: 6 }
          ],
          documents: { spk: true, boq: true, baRekon: false, bast: false }
        }
      ],
      invoices: [
        {
          id: 'INV-001',
          projectId: 'PRJ-001',
          subcontId: 'SUB-001',
          invoiceNumber: 'INV/CIN/2026/014',
          termin: 'DP 30% Mobilisasi Lapangan',
          amount: 28701000,
          status: 'Lunas',
          createdAt: '2026-11-05',
          paidDate: '2026-11-07'
        }
      ],
      addendumLogs: []
    };
  }
};
