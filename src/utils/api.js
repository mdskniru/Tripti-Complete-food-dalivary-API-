const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim();
const isLocalApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredApiUrl);
const defaultApiUrl = import.meta.env.DEV
  ? 'http://localhost/tripti-api'
  : 'https://tripti-api.onrender.com';
const BASE_URL = (import.meta.env.PROD && isLocalApiUrl ? defaultApiUrl : configuredApiUrl || defaultApiUrl).replace(/\/$/, '');
const TOKEN_KEY = 'tripti_token';
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_RETRIES = 2;

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path, { method = 'GET', body, auth = true, onSlow } = {}) {
  const headers = { Accept: 'application/json' };
  // Bodyless GETs do not need a JSON content type. Sending one makes browsers
  // preflight otherwise simple catalog requests, which can fail on CORS.
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const serializedBody = body === undefined ? undefined : JSON.stringify(body);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    let slowTimer;
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    if (onSlow) slowTimer = setTimeout(onSlow, 2500);
    let response;
    try {
      response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: serializedBody,
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timeout);
      clearTimeout(slowTimer);
      if (attempt < MAX_RETRIES) {
        await wait(500 * (2 ** attempt));
        continue;
      }
      if (error?.name === 'AbortError') {
        throw new Error('The server is taking longer than expected to respond. Please try again.');
      }
      throw new Error(`Could not connect to the API at ${BASE_URL}. Check the backend URL and service status.`);
    }
    if ([502, 503, 504].includes(response.status) && attempt < MAX_RETRIES) {
      clearTimeout(timeout);
      clearTimeout(slowTimer);
      await wait(500 * (2 ** attempt));
      continue;
    }
    if (response.status === 401 && auth && token) setToken(null);
    let data;
    try {
      data = await response.json();
    } catch (error) {
      clearTimeout(timeout);
      clearTimeout(slowTimer);
      if (error?.name === 'AbortError') {
        if (attempt < MAX_RETRIES) {
          await wait(500 * (2 ** attempt));
          continue;
        }
        throw new Error('The server is taking longer than expected to respond. Please try again.');
      }
      data = null;
    }
    clearTimeout(timeout);
    clearTimeout(slowTimer);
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
  throw new Error('Could not connect to the API. Please try again.');
}

export const foodImageUrl = (id) => `${BASE_URL}/image.php?type=food&id=${encodeURIComponent(id)}`;
const restaurantImageUrl = (id) => `${BASE_URL}/image.php?type=restaurant&id=${encodeURIComponent(id)}`;
const absoluteImageUrl = (value, id, type) => value?.startsWith('/')
  ? `${BASE_URL}${value}`
  : value || (type === 'food' ? foodImageUrl(id) : restaurantImageUrl(id));

export const api = {
  requestSignupOtp: (email) => request('/auth/request-signup-otp.php', { method: 'POST', body: { email }, auth: false }),
  verifySignupOtp: (email, otp) => request('/auth/verify-signup-otp.php', { method: 'POST', body: { email, otp }, auth: false }),
  signup: (payload) => request('/auth/signup.php', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login.php', { method: 'POST', body: payload, auth: false }),
  googleLogin: (payload) => request('/auth/google-login.php', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me.php'),
  logout: () => request('/auth/logout.php', { method: 'POST' }),
  catalog: async (options = {}) => {
    const limit = 20;
    let offset = 0;
    let firstPage;
    const foods = [];
    while (true) {
      const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      const page = await request(`/catalog.php?${query}`, { auth: false, onSlow: options.onSlow });
      if (!Array.isArray(page.foods) || !Array.isArray(page.restaurants)) {
        throw new Error('The API returned an invalid menu response. Check the backend API response and logs.');
      }
      if (!firstPage) firstPage = page;
      foods.push(...page.foods.map((food) => ({ ...food, image: absoluteImageUrl(food.image, food.id, 'food') })));
      if (offset === 0) {
        firstPage.restaurants = page.restaurants.map((restaurant) => ({
          ...restaurant,
          logo: restaurant.logo ? absoluteImageUrl(restaurant.logo, restaurant.userId || restaurant.id, 'restaurant') : '',
        }));
      }
      const pagination = page.pagination;
      if (!pagination?.hasMore || page.foods.length === 0) break;
      offset += page.foods.length;
    }
    return {
      ...firstPage,
      foods,
      pagination: firstPage.pagination
        ? { ...firstPage.pagination, offset: 0, hasMore: false, loaded: foods.length }
        : undefined,
    };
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
