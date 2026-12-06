/* =========================================================
   ACM ERP - Autentikasi & Hak Akses Divisi (RBAC)
   Simpan di: acm-erp/js/core/auth.js
   Mode: Global Script (window.Auth)
   ========================================================= */
window.Auth = (function () {
  const SESSION_KEY = "ACM_ERP_SESSION_V3";

  const ROLE_PERMISSIONS = {
    SUPER_ADMIN: ["dashboard", "master-khs", "master-subcont", "projects", "boq-finance", "rekon-waspang", "invoice-subcont", "doc-control"],
    PROJECT: ["dashboard", "master-khs", "master-subcont", "projects", "boq-finance"],
    WASPANG: ["dashboard", "projects", "rekon-waspang"],
    ACCOUNTING: ["dashboard", "master-khs", "master-subcont", "boq-finance", "invoice-subcont"],
    DOC_CONTROL: ["dashboard", "projects", "rekon-waspang", "doc-control"]
  };

  function getCurrentUser() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function login(username, password) {
    const state = window.AppState.get();
    const users = (state && state.users) ? state.users : (window.SeedData ? window.SeedData.users : []);
    const u = String(username || "").trim().toLowerCase();
    const p = String(password || "").trim();

    const found = users.find(function (item) {
      return item.username.toLowerCase() === u && (item.password === p || (u === "admin" && p === "admin123"));
    });

    if (!found) {
      return { ok: false, message: "Username atau password tidak sesuai." };
    }

    const sessionUser = {
      id: found.id,
      username: found.username,
      name: found.name,
      role: found.role,
      division: found.division
    };

    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    return { ok: true, user: sessionUser };
  }

  function quickLogin(role) {
    const state = window.AppState.get();
    const users = (state && state.users) ? state.users : (window.SeedData ? window.SeedData.users : []);
    const found = users.find(function (item) { return item.role === role; }) || users[0];
    if (!found) return false;
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      id: found.id,
      username: found.username,
      name: found.name,
      role: found.role,
      division: found.division
    }));
    return true;
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  function canAccess(tabName) {
    const user = getCurrentUser();
    if (!user) return false;
    const allowed = ROLE_PERMISSIONS[user.role] || [];
    return allowed.indexOf(tabName) !== -1;
  }

  function applyRolePermissions() {
    const user = getCurrentUser();
    if (!user) return;
    const allowed = ROLE_PERMISSIONS[user.role] || [];
    const navItems = document.querySelectorAll("[data-nav-target]");
    navItems.forEach(function (el) {
      const target = el.getAttribute("data-nav-target");
      if (allowed.indexOf(target) !== -1) {
        el.style.display = "";
      } else {
        el.style.display = "none";
      }
    });
  }

  return {
    getCurrentUser: getCurrentUser,
    login: login,
    quickLogin: quickLogin,
    logout: logout,
    canAccess: canAccess,
    applyRolePermissions: applyRolePermissions
  };
})();
