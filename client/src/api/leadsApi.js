const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export function getStoredToken() {
  return localStorage.getItem('bda_token') || '';
}

export function setStoredToken(token) {
  if (token) localStorage.setItem('bda_token', token);
  else localStorage.removeItem('bda_token');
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
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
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
