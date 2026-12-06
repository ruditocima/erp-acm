const STORAGE_KEY = 'ACM_ERP_STATE_V42';

export const defaultState = {
  clients: [],
  khsVersions: [],
  khsItems: [],
  subconts: [],
  subcontRates: [],
  projects: [],
  waspangLogs: [],
  clientInvoices: [],
  subcontInvoices: [],
  notifications: [],
  auditLogs: [],
  supabaseConfig: {
    url: '',
    anonKey: '',
    workspaceId: 'ACM-SUMATERA-01'
  }
};

export let state = structuredClone(defaultState);

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        ...structuredClone(defaultState),
        ...parsed,
        supabaseConfig: {
          ...defaultState.supabaseConfig,
          ...(parsed.supabaseConfig || {})
        }
      };
    }
  } catch (err) {
    console.error('Gagal memuat state lokal:', err);
  }
  return state;
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Gagal menyimpan state lokal:', err);
  }
}

export function replaceState(newPayload) {
  if (!newPayload || typeof newPayload !== 'object') return;
  state = {
    ...structuredClone(defaultState),
    ...newPayload,
    supabaseConfig: {
      ...state.supabaseConfig,
      ...(newPayload.supabaseConfig || {})
    }
  };
  saveState();
}

export function resetState() {
  state = structuredClone(defaultState);
  saveState();
}
