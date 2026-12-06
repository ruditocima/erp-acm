import { pushStateToCloud, pullStateFromCloud } from '../config/supabase.js';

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
    { id: 'SUB-01', name: 'CV Mitra Fiber Riau', area: 'Pekanbaru' },
    { id: 'SUB-02', name: 'PT Sinar Mandiri Sumbar', area: 'Padang' }
  ],
  projects: [],
  waspangLogs: [],
  subcontInvoices: [],
  clientInvoices: [],
  adendumLogs: []
};

class Store {
  constructor() {
    const saved = localStorage.getItem(LOCAL_STATE_KEY);
    this.state = saved ? { ...defaultState, ...JSON.parse(saved) } : structuredClone(defaultState);
    this.listeners = [];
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
    await pushStateToCloud(this.state, actor);
  }

  async syncFromCloud() {
    const remote = await pullStateFromCloud();
    if (remote && remote.payload) {
      this.state = { ...defaultState, ...remote.payload };
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(this.state));
      this.notify();
      return true;
    }
    return false;
  }
}

export const store = new Store();
