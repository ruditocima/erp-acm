const SESSION_KEY = 'acm_erp_session';

export const ROLE_MENUS = {
  superadmin: [
    { id: 'dashboard', label: 'Dashboard Utama', section: 'RINGKASAN' },
    { id: 'project', label: 'Master KHS & Project', section: '1. PROJECT PM / OPS' },
    { id: 'subcont', label: 'BoQ, SPK & Rekon Subcont', section: '1. PROJECT PM / OPS' },
    { id: 'waspang', label: 'Update Waspang Lapangan', section: '1. PROJECT PM / OPS' },
    { id: 'accounting', label: 'Invoice & Pencairan', section: '2. ACCOUNTING' },
    { id: 'doccontrol', label: 'Status Dokumen Project', section: '3. DOCUMENT CONTROL' }
  ],
  project: [
    { id: 'dashboard', label: 'Dashboard Project', section: 'RINGKASAN' },
    { id: 'project', label: 'Master KHS & Project', section: 'PROJECT PM / OPS' },
    { id: 'subcont', label: 'BoQ, SPK & Rekon Subcont', section: 'PROJECT PM / OPS' }
  ],
  accounting: [
    { id: 'dashboard', label: 'Dashboard Keuangan', section: 'RINGKASAN' },
    { id: 'accounting', label: 'Invoice Klien & Subcont', section: 'ACCOUNTING' }
  ],
  waspang: [
    { id: 'waspang', label: 'Input Volume Harian', section: 'LAPANGAN / WASPANG' }
  ],
  doccontrol: [
    { id: 'doccontrol', label: 'Update Status Dokumen', section: 'DOCUMENT CONTROL' }
  ]
};

export function getSession() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  return saved ? JSON.parse(saved) : null;
}

export function setSession(user, role) {
  const session = { user, role, loginAt: new Date().toISOString() };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}
