import { state, saveState, replaceState } from './state.js';
import { getSession } from './auth.js';
import { openModal, closeModal } from '../app.js';

const SQL_SETUP_SCRIPT = `create table if not exists public.erp_state_snapshots (
  workspace_id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table public.erp_state_snapshots enable row level security;
create policy "allow_all_anon_snapshots" on public.erp_state_snapshots for all using (true) with check (true);
alter publication supabase_realtime add table public.erp_state_snapshots;`;

export function initSupabase(onRemoteUpdate) {
  const btnOpen = document.getElementById('btn-open-supabase');
  if (btnOpen) {
    btnOpen.addEventListener('click', () => openSupabaseModal(onRemoteUpdate));
  }
  updateSyncIndicator();
}

function updateSyncIndicator(customMsg) {
  const statusEl = document.getElementById('sync-status-text');
  if (!statusEl) return;

  if (customMsg) {
    statusEl.textContent = customMsg;
    return;
  }

  const cfg = state.supabaseConfig || {};
  if (cfg.url && cfg.anonKey) {
    statusEl.textContent = `Cloud Terhubung • Workspace: ${cfg.workspaceId || 'Default'}`;
  } else {
    statusEl.textContent = 'Status Penyimpanan: Lokal (Browser)';
  }
}

function openSupabaseModal(onRemoteUpdate) {
  const cfg = state.supabaseConfig || {};
  const html = `
    <form id="form-supabase-cfg">
      <div class="form-group">
        <label>Supabase Project URL</label>
        <input type="url" id="sb-url" value="${cfg.url || ''}" placeholder="https://xxxx.supabase.co" required />
      </div>
      <div class="form-group">
        <label>Supabase Anon / Publishable Key</label>
        <input type="text" id="sb-key" value="${cfg.anonKey || ''}" placeholder="eyJhbGciOi..." required />
      </div>
      <div class="form-group">
        <label>Workspace ID (Grup Sinkronisasi Antar Divisi)</label>
        <input type="text" id="sb-workspace" value="${cfg.workspaceId || 'ACM-SUMATERA-01'}" required />
      </div>
      <div class="form-group">
        <label>SQL Setup Tabel Supabase (Jalankan 1x di SQL Editor)</label>
        <textarea rows="5" readonly id="sb-sql-text">${SQL_SETUP_SCRIPT}</textarea>
        <button type="button" id="btn-copy-sql" class="btn btn-sm btn-secondary mt-1">Salin Skrip SQL</button>
      </div>
      <div class="btn-group mt-4">
        <button type="button" id="btn-disconnect-sb" class="btn btn-danger">Putuskan Cloud</button>
        <button type="submit" class="btn btn-primary">Simpan & Hubungkan Supabase</button>
      </div>
    </form>
  `;

  openModal('Konfigurasi Cloud Sync (Supabase)', html);

  document.getElementById('btn-copy-sql')?.addEventListener('click', () => {
    const txt = document.getElementById('sb-sql-text');
    txt.select();
    navigator.clipboard?.writeText(txt.value);
    alert('Skrip SQL berhasil disalin!');
  });

  document.getElementById('btn-disconnect-sb')?.addEventListener('click', () => {
    state.supabaseConfig = { url: '', anonKey: '', workspaceId: 'ACM-SUMATERA-01' };
    saveState();
    updateSyncIndicator();
    closeModal();
  });

  document.getElementById('form-supabase-cfg')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.supabaseConfig = {
      url: document.getElementById('sb-url').value.trim().replace(/\/$/, ''),
      anonKey: document.getElementById('sb-key').value.trim(),
      workspaceId: document.getElementById('sb-workspace').value.trim()
    };
    saveState();
    closeModal();
    await pullFromCloud(onRemoteUpdate);
    await syncToCloud(true);
  });
}

export async function syncToCloud(showAlert = false) {
  const cfg = state.supabaseConfig || {};
  if (!cfg.url || !cfg.anonKey || !cfg.workspaceId) {
    if (showAlert) alert('Konfigurasi Supabase belum diisi. Data tersimpan di browser lokal.');
    return;
  }

  try {
    updateSyncIndicator('Menyinkronkan data ke cloud...');
    const session = getSession();
    const payloadToSend = { ...state };
    delete payloadToSend.supabaseConfig;

    const endpoint = `${cfg.url}/rest/v1/erp_state_snapshots`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        workspace_id: cfg.workspaceId,
        payload: payloadToSend,
        updated_by: session?.user || 'ACM-User',
        updated_at: new Date().toISOString()
      })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    updateSyncIndicator(`Tersinkron Cloud (${new Date().toLocaleTimeString('id-ID')})`);
    if (showAlert) alert('Sinkronisasi ke Supabase berhasil!');
  } catch (err) {
    console.error('Supabase sync error:', err);
    updateSyncIndicator('Gagal Sync Cloud (Mode Lokal Aktif)');
    if (showAlert) alert('Gagal terhubung ke Supabase. Periksa URL / Anon Key.');
  }
}

export async function pullFromCloud(onRemoteUpdate) {
  const cfg = state.supabaseConfig || {};
  if (!cfg.url || !cfg.anonKey || !cfg.workspaceId) return;

  try {
    const endpoint = `${cfg.url}/rest/v1/erp_state_snapshots?workspace_id=eq.${encodeURIComponent(cfg.workspaceId)}&select=*`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`
      }
    });
    if (!res.ok) return;
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0 && rows[0].payload) {
      replaceState(rows[0].payload);
      if (typeof onRemoteUpdate === 'function') onRemoteUpdate();
    }
  } catch (err) {
    console.error('Pull cloud error:', err);
  }
}
