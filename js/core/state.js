const LOCAL_STATE_KEY = 'acm_erp_local_state_v4';

const defaultState = {
  clients: [
    { id: 'CL-01', code: 'YOFC', name: 'PT YOFC International Indonesia' },
    { id: 'CL-02', code: 'MORATEL', name: 'PT Mora Telematika Indonesia' }
  ],
  khsVersions: [
    { id: 'KHS-2026-A', clientId: 'CL-01', name: 'KHS EMR FTTH 2026', isDefault: true }
  ],
  khsItems: [
    { id: 'ITM-01', khsId: 'KHS-2026-A', designator: 'SC-OF-SM-24', name: 'Pengadaan & Penarikan Kabel FO 24 Core', unit: 'Meter', freeIssue: true, matPrice: 0, jasaPrice: 4500 },
    { id: 'ITM-02', khsId: 'KHS-2026-A', designator: 'TIANG-7M', name: 'Pemasangan Tiang Besi 7 Meter', unit: 'Batang', freeIssue: false, matPrice: 850000, jasaPrice: 150000 }
  ],
  subconts: [
    { id: 'SUB-01', name: 'CV Mitra Fiber Riau', area: 'Pekanbaru', pic: 'Budi Santoso', bankName: 'Mandiri', bankAccount: '1080012345678' },
    { id: 'SUB-02', name: 'PT Sinar Mandiri Sumbar', area: 'Padang', pic: 'Andi Wijaya', bankName: 'BCA', bankAccount: '0321987654' }
  ],
  projects: [],
  waspangLogs: [],
  warehouseItems: [
    { id: 'MAT-01', code: 'FO-24C-ADSS', name: 'Kabel Fiber Optic 24 Core ADSS', unit: 'Meter', stock: 12000, minStock: 2000, unitPrice: 8500 },
    { id: 'MAT-02', code: 'ODP-16C-SOLID', name: 'ODP Solid 16 Core Lengkap Splitter', unit: 'Unit', stock: 45, minStock: 10, unitPrice: 425000 }
  ],
  warehouseLogs: [],
  subcontInvoices: [],
  clientInvoices: [],
  adendumLogs: []
};

class Store {
  constructor() {
    let parsed = {};
    try {
      const saved = localStorage.getItem(LOCAL_STATE_KEY);
      if (saved) parsed = JSON.parse(saved);
    } catch (e) {
      console.warn('Reset state lokal karena corrupt:', e);
    }
    this.state = { ...structuredClone(defaultState), ...parsed };
    this.listeners = [];
    this.cloudModule = null;
  }

  async init() {
    try {
      this.cloudModule = await import('../config/supabase.js');
      await this.syncFromCloud();
    } catch (err) {
      console.info('Berjalan dalam mode penyimpanan lokal (Supabase offline/belum dikonfigurasi).');
    }
  }

  get() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.push(fn);
  }

  notify() {
    this.listeners.forEach(fn => fn(this.state));
  }

  async commit(mutatorFn, actor = 'System') {
    mutatorFn(this.state);
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(this.state));
    this.notify();
    if (this.cloudModule && typeof this.cloudModule.pushStateToCloud === 'function') {
      try {
        await this.cloudModule.pushStateToCloud(this.state, actor);
      } catch (err) {
        console.warn('Gagal sinkronisasi ke cloud:', err);
      }
    }
  }

  async syncFromCloud() {
    if (this.cloudModule && typeof this.cloudModule.pullStateFromCloud === 'function') {
      try {
        const remote = await this.cloudModule.pullStateFromCloud();
        if (remote && remote.payload) {
          this.state = { ...structuredClone(defaultState), ...remote.payload };
          localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(this.state));
          this.notify();
          return true;
        }
      } catch (err) {
        console.warn('Gagal tarik data dari cloud:', err);
      }
    }
    return false;
  }
}

export const store = new Store();
