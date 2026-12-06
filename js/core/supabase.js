/* =========================================================
   ACM ERP - Sinkronisasi Cloud Supabase (Snapshot & Real-time)
   Simpan di: acm-erp/js/core/supabase.js
   Mode: Global Script (window.CloudSync)
   ========================================================= */
window.CloudSync = (function () {
  const CFG_KEY = "ACM_ERP_SUPABASE_CFG";
  let _client = null;
  let _channel = null;
  let _pushTimer = null;

  function getConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      return raw ? JSON.parse(raw) : { url: "", anonKey: "", workspaceId: "acm-pusat", enabled: false };
    } catch (e) {
      return { url: "", anonKey: "", workspaceId: "acm-pusat", enabled: false };
    }
  }

  function saveConfig(cfg) {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    connect();
  }

  function _updateBadge(text, statusClass) {
    const badge = document.getElementById("cloud-sync-badge");
    if (!badge) return;
    badge.textContent = text;
    badge.className = "sync-badge " + (statusClass || "offline");
  }

  function connect() {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
      _client = null;
      _updateBadge("Mode Lokal (Offline)", "offline");
      return false;
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      _updateBadge("SDK Supabase Belum Dimuat", "error");
      return false;
    }

    try {
      _client = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      _updateBadge("Cloud Terhubung (" + cfg.workspaceId + ")", "online");
      subscribeRealtime(cfg.workspaceId);
      pullFromCloud();
      return true;
    } catch (err) {
      console.error("Supabase init error:", err);
      _updateBadge("Koneksi Cloud Gagal", "error");
      return false;
    }
  }

  function subscribeRealtime(workspaceId) {
    if (!_client) return;
    if (_channel) {
      try { _client.removeChannel(_channel); } catch (e) {}
    }
    _channel = _client
      .channel("erp-sync-" + workspaceId)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "erp_state_snapshots", filter: "workspace_id=eq." + workspaceId },
        function (payload) {
          if (payload && payload.new && payload.new.payload) {
            window.AppState.replaceAll(payload.new.payload, true);
            _updateBadge("Tersinkron Otomatis", "online");
          }
        }
      )
      .subscribe();
  }

  async function pullFromCloud() {
    const cfg = getConfig();
    if (!_client || !cfg.enabled) return false;
    try {
      _updateBadge("Menarik Data Cloud...", "syncing");
      const res = await _client
        .from("erp_state_snapshots")
        .select("payload")
        .eq("workspace_id", cfg.workspaceId)
        .maybeSingle();

      if (res.error) throw res.error;
      if (res.data && res.data.payload) {
        window.AppState.replaceAll(res.data.payload, true);
      }
      _updateBadge("Cloud Aktif (" + cfg.workspaceId + ")", "online");
      return true;
    } catch (err) {
      console.error("Pull cloud error:", err);
      _updateBadge("Gagal Tarik Data", "error");
      return false;
    }
  }

  async function pushToCloud(stateObj) {
    const cfg = getConfig();
    if (!_client || !cfg.enabled) return false;
    try {
      _updateBadge("Menyimpan ke Cloud...", "syncing");
      const res = await _client
        .from("erp_state_snapshots")
        .upsert(
          {
            workspace_id: cfg.workspaceId,
            payload: stateObj || window.AppState.get(),
            updated_at: new Date().toISOString()
          },
          { onConflict: "workspace_id" }
        );

      if (res.error) throw res.error;
      _updateBadge("Cloud Aktif (" + cfg.workspaceId + ")", "online");
      return true;
    } catch (err) {
      console.error("Push cloud error:", err);
      _updateBadge("Gagal Kirim Cloud", "error");
      return false;
    }
  }

  function pushAuto(stateObj) {
    const cfg = getConfig();
    if (!cfg.enabled || !_client) return;
    clearTimeout(_pushTimer);
    _pushTimer = setTimeout(function () {
      pushToCloud(stateObj);
    }, 800);
  }

  function openSettingsModal() {
    const cfg = getConfig();
    const html =
      '<div class="form-grid">' +
      '  <div class="form-group full">' +
      '    <label class="checkbox-inline"><input type="checkbox" id="sb-enabled" ' + (cfg.enabled ? "checked" : "") + '> Aktifkan Sinkronisasi Cloud Supabase</label>' +
      '  </div>' +
      '  <div class="form-group full">' +
      '    <label>Supabase Project URL</label>' +
      '    <input type="text" id="sb-url" class="form-control" placeholder="https://xxxx.supabase.co" value="' + window.Utils.escapeHtml(cfg.url) + '">' +
      '  </div>' +
      '  <div class="form-group full">' +
      '    <label>Supabase Anon Public Key</label>' +
      '    <input type="password" id="sb-key" class="form-control" placeholder="eyJhbGciOi..." value="' + window.Utils.escapeHtml(cfg.anonKey) + '">' +
      '  </div>' +
      '  <div class="form-group full">' +
      '    <label>Workspace ID (Kode Perusahaan/Cabang)</label>' +
      '    <input type="text" id="sb-workspace" class="form-control" placeholder="acm-pusat" value="' + window.Utils.escapeHtml(cfg.workspaceId || "acm-pusat") + '">' +
      '  </div>' +
      '</div>' +
      '<div class="modal-actions-between">' +
      '  <div class="btn-group">' +
      '    <button type="button" class="btn btn-secondary btn-sm" id="btn-sb-pull">Tarik dari Cloud</button>' +
      '    <button type="button" class="btn btn-secondary btn-sm" id="btn-sb-push">Upload Data Lokal</button>' +
      '  </div>' +
      '  <button type="button" class="btn btn-primary" id="btn-sb-save">Simpan Konfigurasi</button>' +
      '</div>';

    window.App.openModal("Pengaturan Cloud Sync (Supabase)", html);

    document.getElementById("btn-sb-save").onclick = function () {
      saveConfig({
        enabled: document.getElementById("sb-enabled").checked,
        url: document.getElementById("sb-url").value.trim(),
        anonKey: document.getElementById("sb-key").value.trim(),
        workspaceId: document.getElementById("sb-workspace").value.trim() || "acm-pusat"
      });
      window.App.closeModal();
      window.App.showToast("Konfigurasi Supabase berhasil disimpan.");
    };

    document.getElementById("btn-sb-pull").onclick = async function () {
      const ok = await pullFromCloud();
      window.App.showToast(ok ? "Data berhasil ditarik dari Supabase." : "Pastikan koneksi cloud aktif.");
    };

    document.getElementById("btn-sb-push").onclick = async function () {
      const ok = await pushToCloud(window.AppState.get());
      window.App.showToast(ok ? "Data lokal berhasil diunggah ke Supabase." : "Pastikan koneksi cloud aktif.");
    };
  }

  return {
    getConfig: getConfig,
    saveConfig: saveConfig,
    connect: connect,
    pullFromCloud: pullFromCloud,
    pushToCloud: pushToCloud,
    pushAuto: pushAuto,
    openSettingsModal: openSettingsModal
  };
})();
