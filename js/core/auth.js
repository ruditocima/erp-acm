const SESSION_KEY = 'acm_erp_session';

export const DEFAULT_USERS = [
  { username: 'admin', password: 'admin123', name: 'Rudi Batubara (Super Admin)', role: 'superadmin' },
  { username: 'pm', password: 'pm123', name: 'Project Manager ACM', role: 'project' },
  { username: 'waspang', password: 'waspang123', name: 'Tim Waspang Lapangan', role: 'waspang' },
  { username: 'warehouse', password: 'warehouse123', name: 'Admin Gudang / Logistik', role: 'warehouse' },
  { username: 'accounting', password: 'acc123', name: 'Finance & Accounting', role: 'accounting' },
  { username: 'doc', password: 'doc123', name: 'Document Control', role: 'doccontrol' }
];

export const ROLE_MENUS = {
  superadmin: [
    { id: 'dashboard', label: 'Dashboard Utama', section: 'RINGKASAN' },
    { id: 'master', label: 'Master KHS & Project', section: '1. PROJECT PM / OPS' },
    { id: 'subcont', label: 'BoQ, SPK & Rekon Subcont', section: '1. PROJECT PM / OPS' },
    { id: 'waspang', label: 'Update Waspang Lapangan', section: '1. PROJECT PM / OPS' },
    { id: 'warehouse', label: 'Logistik & Gudang Material', section: '2. WAREHOUSE' },
    { id: 'accounting', label: 'Invoice & Pencairan', section: '3. ACCOUNTING' }
  ],
  project: [
    { id: 'dashboard', label: 'Dashboard Project', section: 'RINGKASAN' },
    { id: 'master', label: 'Master KHS & Project', section: 'PROJECT PM / OPS' },
    { id: 'subcont', label: 'BoQ, SPK & Rekon Subcont', section: 'PROJECT PM / OPS' }
  ],
  accounting: [
    { id: 'dashboard', label: 'Dashboard Keuangan', section: 'RINGKASAN' },
    { id: 'accounting', label: 'Invoice Klien & Subcont', section: 'ACCOUNTING' }
  ],
  waspang: [
    { id: 'waspang', label: 'Input Volume Harian', section: 'LAPANGAN / WASPANG' }
  ],
  warehouse: [
    { id: 'warehouse', label: 'Logistik & Gudang Material', section: 'WAREHOUSE' }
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

export function login(username, password) {
  const found = DEFAULT_USERS.find(
    u => u.username.toLowerCase() === String(username).trim().toLowerCase() && u.password === String(password).trim()
  );
  if (!found) return null;
  return setSession(found.name, found.role);
}

export function logout() {
  clearSession();
}
