const CONFIG_KEY = 'acm_erp_supabase_cfg';

export function getSupabaseConfig() {
  const saved = localStorage.getItem(CONFIG_KEY);
  return saved ? JSON.parse(saved) : { url: '', anonKey: '', workspaceId: 'acm-sumatera-prod' };
}

export function saveSupabaseConfig(url, anonKey, workspaceId) {
  const cfg = {
    url: url.trim(),
    anonKey: anonKey.trim(),
    workspaceId: workspaceId.trim() || 'acm-sumatera-prod'
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  return cfg;
}

export function initSupabase() {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

export async function pushStateToCloud(payload, updatedBy) {
  const { url, anonKey, workspaceId } = getSupabaseConfig();
  if (!url || !anonKey) return { ok: false, reason: 'Belum terhubung ke Supabase' };

  try {
    const endpoint = `${url.replace(/\/$/, '')}/rest/v1/erp_state_snapshots`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        workspace_id: workspaceId,
        payload,
        updated_by: updatedBy,
        updated_at: new Date().toISOString()
      })
    });
    if (!res.ok) return { ok: false, reason: await res.text() };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

export async function pullStateFromCloud() {
  const { url, anonKey, workspaceId } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  try {
    const endpoint = `${url.replace(/\/$/, '')}/rest/v1/erp_state_snapshots?workspace_id=eq.${encodeURIComponent(workspaceId)}&select=payload,updated_at,updated_by`;
    const res = await fetch(endpoint, {
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows.length > 0 ? rows[0] : null;
  } catch (err) {
    return null;
  }
}
