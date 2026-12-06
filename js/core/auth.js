const SESSION_KEY = 'ACM_ERP_SESSION';

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  project: 'Divisi Project',
  accounting: 'Divisi Accounting',
  waspang: 'Divisi Waspang',
  doc_control: 'Document Control'
};

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function initAuth(onLoginCallback) {
  const loginScreen = document.getElementById('login-screen');
  const appWorkspace = document.getElementById('app-workspace');
  const loginForm = document.getElementById('login-form');
  const btnLogout = document.getElementById('btn-logout');

  const existing = getSession();
  if (existing) {
    showWorkspace(existing, onLoginCallback);
  }

  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const role = document.getElementById('login-role').value;

      const session = {
        user: email || 'Admin ACM',
        role,
        loginAt: new Date().toISOString()
      };

      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      showWorkspace(session, onLoginCallback);
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      if (appWorkspace) appWorkspace.classList.add('hidden');
      if (loginScreen) loginScreen.classList.remove('hidden');
    });
  }
}

function showWorkspace(session, onLoginCallback) {
  const loginScreen = document.getElementById('login-screen');
  const appWorkspace = document.getElementById('app-workspace');
  const roleBadge = document.getElementById('active-role-badge');

  if (loginScreen) loginScreen.classList.add('hidden');
  if (appWorkspace) appWorkspace.classList.remove('hidden');
  if (roleBadge) {
    roleBadge.textContent = ROLE_LABELS[session.role] || session.role;
  }

  applyRolePermissions(session.role);
  if (typeof onLoginCallback === 'function') {
    onLoginCallback(session);
  }
}

export function applyRolePermissions(role) {
  const navGroups = document.querySelectorAll('.nav-group');
  navGroups.forEach((group) => {
    const allowed = (group.getAttribute('data-roles') || '').split(',');
    if (role === 'super_admin' || allowed.includes(role)) {
      group.classList.remove('hidden');
    } else {
      group.classList.add('hidden');
    }
  });
}
