const SESSION_KEY = 'acm_erp_session';

export const DEFAULT_USERS = [
  { username: 'admin', password: 'admin123', name: 'Rudi Batubara (Super Admin)', role: 'superadmin' },
  { username: 'pm', password: 'pm123', name: 'Project Manager ACM', role: 'project' },
  { username: 'waspang', password: 'waspang123', name: 'Tim Waspang Lapangan', role: 'waspang' },
  { username: 'warehouse', password: 'warehouse123', name: 'Admin Gudang / Logistik', role: 'warehouse' },
  { username: 'accounting', password: 'acc123', name: 'Finance & Accounting', role: 'accounting' }
];

export const ROLE_MENUS = {
  superadmin: ['dashboard', 'master', 'project', 'subcont', 'waspang', 'warehouse', 'accounting'],
  project: ['dashboard', 'master', 'project', 'subcont'],
  waspang: ['waspang'],
  warehouse: ['warehouse'],
  accounting: ['dashboard', 'accounting']
};

export function getAllowedMenus(role) {
  return ROLE_MENUS[role] || ['dashboard'];
}

export function canAccessModule(role, moduleKey) {
  const allowed = getAllowedMenus(role);
  if (moduleKey === 'master' || moduleKey === 'project') {
    return allowed.includes('master') || allowed.includes('project');
  }
  return allowed.includes(moduleKey);
}

export function getDefaultModule(role) {
  const allowed = getAllowedMenus(role);
  return allowed[0] || 'dashboard';
}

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
