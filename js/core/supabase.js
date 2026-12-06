/**
 * ACM ERP - Relational Cloud Sync Engine (Supabase)
 * Membaca & menulis langsung ke 9 tabel relasional Supabase
 * serta mendukung sinkronisasi Real-time antar divisi.
 */

const CloudSync = (() => {
  const CFG_KEY = 'acm_erp_supabase_cfg_v2';
  let client = null;
  let realtimeChannel = null;
  let isPulling = false;
  let pushTimer = null;

  const TABLES = [
    'erp_users',
    'master_khs',
    'master_subcont',
    'projects',
    'project_boq_items',
    'project_addendum_logs',
    'waspang_reconciliations',
    'subcont_invoices',
    'document_controls'
  ];

  function getConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      return raw ? JSON.parse(raw) : { url: '', anonKey: '', workspaceId: 'acm-pusat', autoSync: true };
    } catch (e) {
      return { url: '', anonKey: '', workspaceId: 'acm-pusat', autoSync: true };
    }
  }

  function saveConfig(cfg) {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  }

  function updateBadge(status, text) {
    const badge = document.getElementById('cloud-sync-badge');
    if (!badge) return;
    badge.className = `sync-badge sync-${status}`;
    badge.innerHTML = `<span class="dot"></span> ${text}`;
  }

  function initClient() {
    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey || typeof window.supabase === 'undefined') {
      client = null;
      updateBadge('offline', 'Offline (Local Mode)');
      return false;
    }
    try {
      client = window.supabase.createClient(cfg.url.trim(), cfg.anonKey.trim());
      return true;
    } catch (err) {
      console.error('[ACM-ERP] Gagal inisialisasi Supabase:', err);
      updateBadge('error', 'Config Error');
      return false;
    }
  }

  // Mapping dari baris tabel relasional Supabase ke struktur State aplikasi
  function mapRowsToState(data) {
    const khs = (data.master_khs || []).map(r => ({
      id: r.id,
      kode: r.kode_item || r.kode || '',
      uraian: r.uraian_pekerjaan || r.uraian || '',
      satuan: r.satuan || 'm',
      hargaOwner: Number(r.harga_owner || 0),
      hargaSubcont: Number(r.harga_subcont || 0),
      kategori: r.kategori || 'OSP'
    }));

    const subcont = (data.master_subcont || []).map(r => ({
      id: r.id,
      nama: r.nama_perusahaan || r.nama || '',
      pic: r.nama_pic || r.pic || '',
      telp: r.no_telepon || r.telp || '',
      npwp: r.npwp || '',
      bank: r.nama_bank || r.bank || '',
      norek: r.no_rekening || r.norek || '',
      atasNama: r.atas_nama_rekening || r.atas_nama || '',
      status: r.status || 'Aktif'
    }));

    const boqByProject = {};
    (data.project_boq_items || []).forEach(b => {
      if (!boqByProject[b.project_id]) boqByProject[b.project_id] = [];
      boqByProject[b.project_id].push({
        id: b.id,
        khsId: b.khs_id || '',
        kode: b.kode_item || '',
        uraian: b.uraian_pekerjaan || '',
        satuan: b.satuan || 'm',
        volKontrak: Number(b.volume_kontrak || 0),
        volOpname: Number(b.volume_opname ?? b.volume_kontrak ?? 0),
        hargaOwner: Number(b.harga_owner || 0),
        hargaSubcont: Number(b.harga_subcont || 0)
      });
    });

    const docsByProject = {};
    (data.document_controls || []).forEach(d => {
      docsByProject[d.project_id] = {
        id: d.id,
        spkSigned: Boolean(d.spk_signed),
        boqFinal: Boolean(d.boq_final),
        baRekon: Boolean(d.ba_rekon),
        atpCleared: Boolean(d.atp_cleared),
        bastOwner: Boolean(d.bast_owner),
        catatan: d.catatan || ''
      };
    });

    const projects = (data.projects || []).map(p => ({
      id: p.id,
      noPo: p.no_po_owner || p.no_po || '',
      noSpk: p.no_spk || '',
      namaProject: p.nama_project || '',
      owner: p.nama_owner || 'PT YOFC / Moratel',
      wilayah: p.wilayah || '',
      subcontId: p.subcont_id || '',
      tglMulai: p.tanggal_mulai || '',
      targetRfs: p.target_rfs || '',
      status: p.status_project || 'Berjalan',
      boq: boqByProject[p.id] || [],
      docs: docsByProject[p.id] || {
        spkSigned: false,
        boqFinal: false,
        baRekon: false,
        atpCleared: false,
        bastOwner: false,
        catatan: ''
      }
    }));

    const addendumLogs = (data.project_addendum_logs || []).map(l => ({
      id: l.id,
      projectId: l.project_id,
      tanggal: l.created_at || l.tanggal || new Date().toISOString(),
      user: l.dibuat_oleh || 'Admin',
      keterangan: l.keterangan || '',
      selisihNilai: Number(l.selisih_nilai || 0)
    }));

    const rekonList = (data.waspang_reconciliations || []).map(w => ({
      id: w.id,
      noBa: w.no_ba_rekon || '',
      projectId: w.project_id,
      tanggal: w.tanggal_rekon || '',
      waspang: w.nama_waspang || '',
      status: w.status_rekon || 'Draft',
      catatan: w.catatan || ''
    }));

    const invoices = (data.subcont_invoices || []).map(inv => ({
      id: inv.id,
      noInvoice: inv.no_invoice || '',
      noKwitansi: inv.no_kwitansi || '',
      projectId: inv.project_id,
      subcontId: inv.subcont_id,
      termin: inv.termin || 'Termin 1',
      nominal: Number(inv.nominal_tagihan || 0),
      potongan: Number(inv.potongan || 0),
      nominalBayar: Number(inv.nominal_dibayar || inv.nominal_tagihan || 0),
      tanggalTagih: inv.tanggal_tagih || '',
      tanggalBayar: inv.tanggal_bayar || '',
      status: inv.status_pembayaran || 'Pending'
    }));

    return {
      khs,
      subcont,
      projects,
      addendumLogs,
      rekonList,
      invoices,
      users: data.erp_users || []
    };
  }

  // Mengambil seluruh data dari 9 tabel relasional Supabase
  async function pullFromCloud() {
    if (!client) return false;
    isPulling = true;
    updateBadge('syncing', 'Menarik Data Tabel...');
    try {
      const results = await Promise.all(
        TABLES.map(tbl => client.from(tbl).select('*'))
      );

      const payload = {};
      for (let i = 0; i < TABLES.length; i++) {
        if (results[i].error) {
          throw new Error(`Tabel ${TABLES[i]}: ${results[i].error.message}`);
        }
        payload[TABLES[i]] = results[i].data || [];
      }

      const hasCloudData =
        payload.master_khs.length > 0 ||
        payload.master_subcont.length > 0 ||
        payload.projects.length > 0;

      if (hasCloudData && typeof AppState !== 'undefined') {
        const mapped = mapRowsToState(payload);
        AppState.replaceAll(mapped, { skipCloudPush: true });
        if (typeof App !== 'undefined' && typeof App.refreshCurrentView === 'function') {
          App.refreshCurrentView();
        }
      }

      updateBadge('online', 'Terhubung (Relasional)');
      return true;
    } catch (err) {
      console.error('[ACM-ERP] Pull Relasional Gagal:', err);
      updateBadge('error', 'Sync Error');
      return false;
    } finally {
      isPulling = false;
    }
  }

  // Menyimpan (Upsert) seluruh State lokal ke tabel relasional Supabase
  async function pushToCloud(stateObj) {
    if (!client || isPulling || !stateObj) return;
    updateBadge('syncing', 'Menyimpan ke Tabel...');

    try {
      const state = stateObj || (typeof AppState !== 'undefined' ? AppState.get() : null);
      if (!state) return;

      // 1. Master KHS
      if (state.khs && state.khs.length > 0) {
        const khsRows = state.khs.map(k => ({
          id: k.id,
          kode_item: k.kode,
          uraian_pekerjaan: k.uraian,
          satuan: k.satuan,
          harga_owner: Number(k.hargaOwner || 0),
          harga_subcont: Number(k.hargaSubcont || 0),
          kategori: k.kategori || 'OSP'
        }));
        const { error } = await client.from('master_khs').upsert(khsRows, { onConflict: 'id' });
        if (error) throw error;
      }

      // 2. Master Subcont
      if (state.subcont && state.subcont.length > 0) {
        const subRows = state.subcont.map(s => ({
          id: s.id,
          nama_perusahaan: s.nama,
          nama_pic: s.pic,
          no_telepon: s.telp,
          npwp: s.npwp,
          nama_bank: s.bank,
          no_rekening: s.norek,
          atas_nama_rekening: s.atasNama || s.pic,
          status: s.status || 'Aktif'
        }));
        const { error } = await client.from('master_subcont').upsert(subRows, { onConflict: 'id' });
        if (error) throw error;
      }

      // 3. Projects, BoQ Items, & Document Controls
      if (state.projects && state.projects.length > 0) {
        const projRows = state.projects.map(p => ({
          id: p.id,
          no_po_owner: p.noPo,
          no_spk: p.noSpk,
          nama_project: p.namaProject,
          nama_owner: p.owner || 'PT YOFC / Moratel',
          wilayah: p.wilayah || '',
          subcont_id: p.subcontId || null,
          tanggal_mulai: p.tglMulai || null,
          target_rfs: p.targetRfs || null,
          status_project: p.status || 'Berjalan'
        }));
        const { error: pErr } = await client.from('projects').upsert(projRows, { onConflict: 'id' });
        if (pErr) throw pErr;

        const allBoqRows = [];
        const allDocRows = [];

        state.projects.forEach(p => {
          (p.boq || []).forEach(b => {
            allBoqRows.push({
              id: b.id,
              project_id: p.id,
              khs_id: b.khsId || null,
              kode_item: b.kode,
              uraian_pekerjaan: b.uraian,
              satuan: b.satuan,
              volume_kontrak: Number(b.volKontrak || 0),
              volume_opname: Number(b.volOpname ?? b.volKontrak ?? 0),
              harga_owner: Number(b.hargaOwner || 0),
              harga_subcont: Number(b.hargaSubcont || 0)
            });
          });

          if (p.docs) {
            allDocRows.push({
              id: p.docs.id || `DOC-${p.id}`,
              project_id: p.id,
              spk_signed: Boolean(p.docs.spkSigned),
              boq_final: Boolean(p.docs.boqFinal),
              ba_rekon: Boolean(p.docs.baRekon),
              atp_cleared: Boolean(p.docs.atpCleared),
              bast_owner: Boolean(p.docs.bastOwner),
              catatan: p.docs.catatan || ''
            });
          }
        });

        if (allBoqRows.length > 0) {
          const { error: bErr } = await client.from('project_boq_items').upsert(allBoqRows, { onConflict: 'id' });
          if (bErr) throw bErr;
        }
        if (allDocRows.length > 0) {
          const { error: dErr } = await client.from('document_controls').upsert(allDocRows, { onConflict: 'id' });
          if (dErr) throw dErr;
        }
      }

      // 4. Addendum Logs
      if (state.addendumLogs && state.addendumLogs.length > 0) {
        const logRows = state.addendumLogs.map(l => ({
          id: l.id,
          project_id: l.projectId,
          dibuat_oleh: l.user || 'Admin',
          keterangan: l.keterangan,
          selisih_nilai: Number(l.selisihNilai || 0)
        }));
        const { error } = await client.from('project_addendum_logs').upsert(logRows, { onConflict: 'id' });
        if (error) throw error;
      }

      // 5. Waspang Reconciliations
      if (state.rekonList && state.rekonList.length > 0) {
        const rekonRows = state.rekonList.map(w => ({
          id: w.id,
          no_ba_rekon: w.noBa,
          project_id: w.projectId,
          tanggal_rekon: w.tanggal || null,
          nama_waspang: w.waspang,
          status_rekon: w.status || 'Draft',
          catatan: w.catatan || ''
        }));
        const { error } = await client.from('waspang_reconciliations').upsert(rekonRows, { onConflict: 'id' });
        if (error) throw error;
      }

      // 6. Subcont Invoices
      if (state.invoices && state.invoices.length > 0) {
        const invRows = state.invoices.map(inv => ({
          id: inv.id,
          no_invoice: inv.noInvoice,
          no_kwitansi: inv.noKwitansi || '',
          project_id: inv.projectId,
          subcont_id: inv.subcontId,
          termin: inv.termin || 'Termin 1',
          nominal_tagihan: Number(inv.nominal || 0),
          potongan: Number(inv.potongan || 0),
          nominal_dibayar: Number(inv.nominalBayar || inv.nominal || 0),
          tanggal_tagih: inv.tanggalTagih || null,
          tanggal_bayar: inv.tanggalBayar || null,
          status_pembayaran: inv.status || 'Pending'
        }));
        const { error } = await client.from('subcont_invoices').upsert(invRows, { onConflict: 'id' });
        if (error) throw error;
      }

      updateBadge('online', 'Tersinkron (Relasional)');
    } catch (err) {
      console.error('[ACM-ERP] Push Relasional Gagal:', err);
      updateBadge('error', 'Gagal Simpan Cloud');
    }
  }

  // Debounce push agar tidak membebani API saat edit cepat
  function schedulePush(stateObj) {
    const cfg = getConfig();
    if (!client || !cfg.autoSync || isPulling) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushToCloud(stateObj);
    }, 800);
  }

  // Subscribe Realtime perubahan pada seluruh tabel relasional
  function subscribeRealtime() {
    if (!client) return;
    if (realtimeChannel) {
      client.removeChannel(realtimeChannel);
    }

    realtimeChannel = client.channel('acm-erp-relational-sync');
    TABLES.forEach(tableName => {
      realtimeChannel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: tableName },
        () => {
          if (!isPulling) {
            pullFromCloud();
          }
        }
      );
    });
    realtimeChannel.subscribe();
  }

  // Modal Pengaturan Koneksi Supabase
  function openSettingsModal() {
    const cfg = getConfig();
    const html = `
      <div class="modal-header">
        <h3>Pengaturan Database Relasional Supabase</h3>
        <button class="btn-close" onclick="App.closeModal()">&times;</button>
      </div>
      <div class="modal-body">
        <p class="text-muted" style="margin-bottom:12px;">
          Terhubung langsung ke 9 tabel relasional (<code>master_khs</code>, <code>projects</code>, <code>project_boq_items</code>, <code>waspang_reconciliations</code>, <code>subcont_invoices</code>, dll).
        </p>
        <div class="form-group">
          <label>Supabase Project URL</label>
          <input type="text" id="sb-url" class="form-control" placeholder="https://xyzcompany.supabase.co" value="${cfg.url || ''}">
        </div>
        <div class="form-group">
          <label>Supabase Anon Public Key</label>
          <textarea id="sb-key" class="form-control" rows="3" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6...">${cfg.anonKey || ''}</textarea>
        </div>
        <div class="form-group" style="display:flex;align-items:center;gap:8px;">
          <input type="checkbox" id="sb-autosync" ${cfg.autoSync !== false ? 'checked' : ''}>
          <label for="sb-autosync" style="margin:0;">Otomatis sinkronisasi perubahan ke tabel Supabase</label>
        </div>
      </div>
      <div class="modal-footer" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div>
          <button type="button" class="btn btn-secondary" onclick="CloudSync.manualPull()">Tarik Data Cloud</button>
          <button type="button" class="btn btn-secondary" onclick="CloudSync.manualPush()">Upload Data Lokal</button>
        </div>
        <div>
          <button type="button" class="btn btn-light" onclick="App.closeModal()">Batal</button>
          <button type="button" class="btn btn-primary" onclick="CloudSync.applySettings()">Simpan & Hubungkan</button>
        </div>
      </div>
    `;
    if (typeof App !== 'undefined' && typeof App.openModal === 'function') {
      App.openModal(html);
    }
  }

  async function applySettings() {
    const url = (document.getElementById('sb-url')?.value || '').trim();
    const anonKey = (document.getElementById('sb-key')?.value || '').trim();
    const autoSync = Boolean(document.getElementById('sb-autosync')?.checked);

    saveConfig({ url, anonKey, autoSync });
    if (typeof App !== 'undefined' && typeof App.closeModal === 'function') {
      App.closeModal();
    }

    if (initClient()) {
      await pullFromCloud();
      subscribeRealtime();
    }
  }

  async function manualPull() {
    if (!client && !initClient()) {
      alert('Isi URL dan Anon Key Supabase terlebih dahulu.');
      return;
    }
    const ok = await pullFromCloud();
    alert(ok ? 'Data berhasil ditarik dari tabel relasional Supabase.' : 'Gagal menarik data. Periksa console atau skema tabel.');
  }

  async function manualPush() {
    if (!client && !initClient()) {
      alert('Isi URL dan Anon Key Supabase terlebih dahulu.');
      return;
    }
    await pushToCloud();
    alert('Seluruh data lokal berhasil diunggah ke tabel relasional Supabase.');
  }

  async function init() {
    if (initClient()) {
      await pullFromCloud();
      subscribeRealtime();
    }
  }

  return {
    init,
    schedulePush,
    pushToCloud,
    pullFromCloud,
    openSettingsModal,
    applySettings,
    manualPull,
    manualPush
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  CloudSync.init();
});
