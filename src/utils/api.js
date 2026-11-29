const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim();
const isLocalApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredApiUrl);
const defaultApiUrl = import.meta.env.DEV
  ? 'http://localhost/tripti-api'
  : 'https://tripti-api.onrender.com';
const BASE_URL = (import.meta.env.PROD && isLocalApiUrl ? defaultApiUrl : configuredApiUrl || defaultApiUrl).replace(/\/$/, '');
const TOKEN_KEY = 'tripti_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  // Bodyless GETs do not need a JSON content type. Sending one makes browsers
  // preflight otherwise simple catalog requests, which can fail on CORS.
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Could not connect to the API at ${BASE_URL}. Check the backend URL and service status.`);
  }

  if (response.status === 401) setToken(null);
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const detail = response.ok
      ? 'The API returned an invalid JSON response.'
      : `Request failed (${response.status}) with a non-JSON response.`;
    throw new Error(detail);
  }
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  requestSignupOtp: (email) => request('/auth/request-signup-otp.php', { method: 'POST', body: { email }, auth: false }),
  verifySignupOtp: (email, otp) => request('/auth/verify-signup-otp.php', { method: 'POST', body: { email, otp }, auth: false }),
  signup: (payload) => request('/auth/signup.php', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login.php', { method: 'POST', body: payload }),
  googleLogin: (payload) => request('/auth/google-login.php', { method: 'POST', body: payload }),
  me: () => request('/auth/me.php'),
  logout: () => request('/auth/logout.php', { method: 'POST' }),
  catalog: async () => {
    const data = await request('/catalog.php', { auth: false });
    if (!Array.isArray(data.foods) || !Array.isArray(data.restaurants)) {
      throw new Error('The API returned an invalid menu response. Check the backend API response and logs.');
    }
    return data;
  },
  addFood: (payload) => request('/foods.php', { method: 'POST', body: payload }),
  updateFood: (payload) => request('/foods.php', { method: 'PATCH', body: payload }),
  deleteFood: (id) => request(`/foods.php?id=${id}`, { method: 'DELETE' }),
  setOpen: (isOpen) => request('/restaurant.php', { method: 'PATCH', body: { isOpen } }),
  adminRequests: () => request('/admin.php'),
  adminDashboard: (section = 'overview', params = {}) => {
    const query = new URLSearchParams({ section, ...params });
    return request(`/admin.php?${query.toString()}`);
  },
  reviewRequest: (type, id, status) => request('/admin.php', { method: 'PATCH', body: { type, id, status } }),
  setFoodAvailability: (id, available) => request('/admin.php', { method: 'PATCH', body: { type: 'food', id, available } }),
  orders: (params = {}) => request(`/orders.php${Object.keys(params).length ? `?${new URLSearchParams(params)}` : ''}`),
  placeOrder: (payload) => request('/orders.php', { method: 'POST', body: payload }),
  setOrderStatus: (code, status) => request('/orders.php', { method: 'PATCH', body: { code, status } }),
};

export const API_BASE_URL = BASE_URL;
