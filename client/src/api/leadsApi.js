const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api`;

const SESSION_DURATION_MS = 4 * 60 * 60 * 1000; // 4 hours
const TOKEN_KEY = 'bda_token';
const EXPIRES_KEY = 'bda_token_expires_at';
const USER_KEY = 'bda_user';

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const prefix = `${name}=`;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return '';
}

function writeCookie(name, value, maxAgeSeconds) {
  if (typeof document === 'undefined') return;
  const secure = window.location?.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAgeSeconds}; path=/; SameSite=Lax${secure}`;
}

function parseJwtExpMs(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function getStoredToken() {
  let token = '';
  let expiresAt = 0;

  try {
    token = localStorage.getItem(TOKEN_KEY) || '';
    expiresAt = Number(localStorage.getItem(EXPIRES_KEY) || 0);
  } catch {
    // Safari private mode / restricted storage fallback
  }

  if (!token) {
    try {
      token = sessionStorage.getItem(TOKEN_KEY) || '';
      expiresAt = Number(sessionStorage.getItem(EXPIRES_KEY) || 0);
    } catch {
      // ignore
    }
  }

  if (!token) {
    token = readCookie(TOKEN_KEY);
  }

  if (!token) return '';

  const jwtExp = parseJwtExpMs(token);
  const effectiveExp = expiresAt || jwtExp;
  if (effectiveExp && Date.now() >= effectiveExp) {
    clearSession();
    return '';
  }

  return token;
}

export function getStoredUser() {
  let raw = '';
  try {
    raw = localStorage.getItem(USER_KEY) || '';
  } catch {
    // ignore
  }
  if (!raw) {
    try {
      raw = sessionStorage.getItem(USER_KEY) || '';
    } catch {
      // ignore
    }
  }
  if (!raw) {
    raw = readCookie(USER_KEY);
  }
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token, user = null) {
  if (!token) {
    clearSession();
    return;
  }

  const expiresAt = String(Date.now() + SESSION_DURATION_MS);
  const maxAgeSeconds = Math.floor(SESSION_DURATION_MS / 1000);
  const userJson = user ? JSON.stringify(user) : '';

  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(EXPIRES_KEY, expiresAt);
    if (userJson) localStorage.setItem(USER_KEY, userJson);
  } catch {
    // ignore
  }

  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(EXPIRES_KEY, expiresAt);
    if (userJson) sessionStorage.setItem(USER_KEY, userJson);
  } catch {
    // ignore
  }

  writeCookie(TOKEN_KEY, token, maxAgeSeconds);
  if (userJson) writeCookie(USER_KEY, userJson, maxAgeSeconds);
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(EXPIRES_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
  writeCookie(TOKEN_KEY, '', 0);
  writeCookie(USER_KEY, '', 0);
}

function authHeaders(extra = {}) {
  const token = getStoredToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`, { cache: 'no-store' });
  return handleResponse(res);
}

export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse(res);
}

export async function fetchCurrentUser() {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: authHeaders(),
    cache: 'no-store',
  });
  return handleResponse(res);
}

export async function fetchMeta() {
  const res = await fetch(`${API_BASE}/leads/meta`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function fetchLeads({ filter = 'all', status = '', search = '', bda = '' } = {}) {
  const params = new URLSearchParams();
  if (filter) params.set('filter', filter);
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  if (bda) params.set('bda', bda);
  const res = await fetch(`${API_BASE}/leads?${params.toString()}`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function createLead(payload) {
  const res = await fetch(`${API_BASE}/leads`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function logFollowUp(id, payload) {
  const res = await fetch(`${API_BASE}/leads/${id}/followup`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function deleteLead(id) {
  const res = await fetch(`${API_BASE}/leads/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleResponse(res);
}

// Admin APIs
export async function fetchAdminOverview() {
  const res = await fetch(`${API_BASE}/admin/overview`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function fetchAdminEmployeeData(employeeName) {
  const res = await fetch(
    `${API_BASE}/admin/employees/${encodeURIComponent(employeeName)}`,
    { headers: authHeaders() }
  );
  return handleResponse(res);
}

export async function fetchAdminUsers() {
  const res = await fetch(`${API_BASE}/admin/users`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function createAdminUser(payload) {
  const res = await fetch(`${API_BASE}/admin/users`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function toggleAdminUser(id) {
  const res = await fetch(`${API_BASE}/admin/users/${id}/toggle`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function reassignLead(id, bdaName) {
  const res = await fetch(`${API_BASE}/admin/leads/${id}/reassign`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ bdaName }),
  });
  return handleResponse(res);
}
