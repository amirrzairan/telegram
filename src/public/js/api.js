/* API client */
const API = (() => {
  const KEY = 'teligram_token';
  // BASE_PATH allows serving the panel under a sub-path (e.g. /telegram) behind a reverse proxy.
  // It is injected by the server as window.__BASE_PATH__ ("" or "/telegram").
  const BASE = (typeof window !== 'undefined' && window.__BASE_PATH__) || '';
  const getToken = () => localStorage.getItem(KEY) || '';
  const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

  async function request(path, { method = 'GET', body = null, raw = false } = {}) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== null && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      body: body === null ? undefined : (body instanceof FormData ? body : JSON.stringify(body)),
    });
    if (raw) return res;
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    if (res.status === 401) {
      setToken('');
      if (window.App?.onUnauthorized) window.App.onUnauthorized();
      throw new Error(data?.error || 'احراز هویت لازم است');
    }
    if (!res.ok) throw new Error(data?.error || `خطا (${res.status})`);
    return data;
  }

  return {
    base: BASE,
    url: (p) => `${BASE}${p}`,
    getToken, setToken,
    get: (p) => request(p),
    post: (p, body) => request(p, { method: 'POST', body }),
    put: (p, body) => request(p, { method: 'PUT', body }),
    patch: (p, body) => request(p, { method: 'PATCH', body }),
    del: (p) => request(p, { method: 'DELETE' }),
    raw: (p) => request(p, { raw: true }),
  };
})();
