/* =========================================================
   ACM ERP - Manajemen State Terpusat & Anti-Loop Sync
   Simpan di: acm-erp/js/core/state.js
   Mode: Global Script (window.AppState)
   ========================================================= */
window.AppState = (function () {
  const STORAGE_KEY = "ACM_ERP_STATE_V3";
  let _data = null;
  let _listeners = [];
  let _isSyncingFromCloud = false;
  let _lastHash = "";

  function _clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function _computeHash(obj) {
    try {
      return JSON.stringify(obj);
    } catch (e) {
      return "";
    }
  }

  function init() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        _data = JSON.parse(raw);
      } catch (e) {
        _data = _clone(window.SeedData || {});
      }
    } else {
      _data = _clone(window.SeedData || {});
      _saveLocal();
    }
    _lastHash = _computeHash(_data);
    return _data;
  }

  function _saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_data));
    } catch (e) {
      console.error("Gagal menyimpan ke localStorage:", e);
    }
  }

  function get() {
    if (!_data) init();
    return _data;
  }

  function subscribe(fn) {
    if (typeof fn === "function") {
      _listeners.push(fn);
    }
  }

  function _notify(skipCloudPush) {
    _listeners.forEach(function (fn) {
      try {
        fn(_data);
      } catch (err) {
        console.error("Listener error:", err);
      }
    });
    if (!skipCloudPush && !_isSyncingFromCloud && window.CloudSync && typeof window.CloudSync.pushAuto === "function") {
      window.CloudSync.pushAuto(_data);
    }
  }

  function commit(mutatorFn) {
    if (!_data) init();
    if (typeof mutatorFn === "function") {
      mutatorFn(_data);
    }
    _saveLocal();
    _lastHash = _computeHash(_data);
    _notify(false);
  }

  function replaceAll(newState, fromCloud) {
    if (!newState || typeof newState !== "object") return;
    const incomingHash = _computeHash(newState);
    if (incomingHash && incomingHash === _lastHash) {
      return;
    }
    _isSyncingFromCloud = Boolean(fromCloud);
    try {
      _data = _clone(newState);
      _saveLocal();
      _lastHash = incomingHash;
      _notify(Boolean(fromCloud));
    } finally {
      _isSyncingFromCloud = false;
    }
  }

  function resetToSeed() {
    _data = _clone(window.SeedData || {});
    _saveLocal();
    _lastHash = _computeHash(_data);
    _notify(false);
  }

  return {
    init: init,
    get: get,
    commit: commit,
    replaceAll: replaceAll,
    resetToSeed: resetToSeed,
    subscribe: subscribe,
    isSyncing: function () { return _isSyncingFromCloud; }
  };
})();
