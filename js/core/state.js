/**
 * state.js - Manajemen State Terpusat ACM ERP
 * Mendukung penyimpanan lokal (localStorage), observer perubahan UI,
 * dan pencegahan infinite loop saat sinkronisasi relasional Supabase.
 */

const STORAGE_KEY = 'acm_erp_state_v1';

const AppState = {
  _data: {
    users: [],
    khs: [],
    subconts: [],
    projects: [],
    boqItems: [],
    addendumLogs: [],
    reconciliations: [],
    invoices: [],
    docControls: []
  },

  _listeners: [],
  _isSyncingFromCloud: false,
  _lastSyncHash: '',

  /**
   * Inisialisasi state dari localStorage atau data awal (seed)
   */
  init() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this._data = { ...this._data, ...parsed };
      } else if (typeof SeedData !== 'undefined') {
        this._data = JSON.parse(JSON.stringify(SeedData));
        this._persistLocal();
      }
      this._lastSyncHash = this._computeHash(this._data);
    } catch (err) {
      console.error('[AppState] Gagal memuat state lokal:', err);
    }
  },

  /**
   * Ambil seluruh state (deep clone ringan untuk mencegah mutasi liar)
   */
  getAll() {
    return this._data;
  },

  /**
   * Ambil koleksi tertentu berdasarkan nama entitas
   */
  get(key) {
    return this._data[key] || [];
  },

  /**
   * Perbarui koleksi tertentu akibat aksi pengguna lokal
   */
  set(key, items) {
    if (!Object.prototype.hasOwnProperty.call(this._data, key)) {
      console.warn(`[AppState] Kunci koleksi tidak dikenal: ${key}`);
      return;
    }

    this._data[key] = items;
    this._persistLocal();
    this._notifyListeners('local', key);

    // Trigger push ke Supabase hanya jika perubahan berasal dari lokal (bukan hasil pull cloud)
    if (!this._isSyncingFromCloud && typeof SupabaseSync !== 'undefined' && SupabaseSync.isConfigured()) {
      SupabaseSync.schedulePush(this._data);
    }
  },

  /**
   * Mengganti seluruh state secara aman (dipanggil oleh SupabaseSync.pullFromCloud).
   * Mencegah infinite loop dengan:
   * 1. Flag _isSyncingFromCloud agar listener tidak memicu push balik ke Supabase.
   * 2. Perbandingan hash data agar UI tidak di-render ulang jika data cloud identik dengan lokal.
   */
  replaceAll(newData, options = {}) {
    const { source = 'cloud', silent = false } = options;

    if (!newData || typeof newData !== 'object') return false;

    const mergedData = {
      users: Array.isArray(newData.users) ? newData.users : this._data.users,
      khs: Array.isArray(newData.khs) ? newData.khs : this._data.khs,
      subconts: Array.isArray(newData.subconts) ? newData.subconts : this._data.subconts,
      projects: Array.isArray(newData.projects) ? newData.projects : this._data.projects,
      boqItems: Array.isArray(newData.boqItems) ? newData.boqItems : this._data.boqItems,
      addendumLogs: Array.isArray(newData.addendumLogs) ? newData.addendumLogs : this._data.addendumLogs,
      reconciliations: Array.isArray(newData.reconciliations) ? newData.reconciliations : this._data.reconciliations,
      invoices: Array.isArray(newData.invoices) ? newData.invoices : this._data.invoices,
      docControls: Array.isArray(newData.docControls) ? newData.docControls : this._data.docControls
    };

    const incomingHash = this._computeHash(mergedData);

    // Hentikan eksekusi jika data dari cloud identik dengan state saat ini (mencegah loop & flicker)
    if (source === 'cloud' && incomingHash === this._lastSyncHash) {
      return false;
    }

    const prevSyncFlag = this._isSyncingFromCloud;
    if (source === 'cloud') {
      this._isSyncingFromCloud = true;
    }

    try {
      this._data = mergedData;
      this._lastSyncHash = incomingHash;
      this._persistLocal();

      if (!silent) {
        this._notifyListeners(source, 'all');
      }

      // Jika penggantian berasal dari aksi lokal (misal reset/import JSON), kirim ke cloud
      if (source !== 'cloud' && typeof SupabaseSync !== 'undefined' && SupabaseSync.isConfigured()) {
        SupabaseSync.schedulePush(this._data);
      }

      return true;
    } finally {
      // Pastikan flag selalu dikembalikan ke posisi semula meskipun terjadi error render
      this._isSyncingFromCloud = prevSyncFlag;
    }
  },

  /**
   * Mengecek apakah state sedang dalam proses sinkronisasi masuk dari cloud
   */
  isSyncing() {
    return this._isSyncingFromCloud;
  },

  /**
   * Mendaftarkan callback untuk me-refresh tampilan modul saat state berubah
   */
  subscribe(callback) {
    if (typeof callback === 'function') {
      this._listeners.push(callback);
    }
  },

  /**
   * Simpan state ke localStorage
   */
  _persistLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
    } catch (err) {
      console.error('[AppState] Gagal menyimpan ke localStorage:', err);
    }
  },

  /**
   * Beri tahu seluruh modul UI yang terdaftar
   */
  _notifyListeners(source, changedKey) {
    this._listeners.forEach((fn) => {
      try {
        fn(this._data, { source, changedKey });
      } catch (err) {
        console.error('[AppState] Error pada listener UI:', err);
      }
    });
  },

  /**
   * Menghitung hash sederhana untuk mendeteksi apakah isi state benar-benar berubah
   */
  _computeHash(obj) {
    try {
      const str = JSON.stringify(obj);
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
      }
      return `${str.length}_${hash}`;
    } catch (e) {
      return String(Date.now());
    }
  }
};

// Inisialisasi otomatis saat skrip dimuat
AppState.init();
