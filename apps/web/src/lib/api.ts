import axios from 'axios';

export const api = axios.create({
  baseURL: (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001') + '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    // Read from zustand persisted storage
    try {
      const raw = localStorage.getItem('devtaskhub-auth');
      const state = raw ? JSON.parse(raw) : null;
      const token = state?.state?.accessToken;
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {}
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthEndpoint = (original.url ?? '').includes('/auth/');
    if (error.response?.status === 401 && !original._retry && !isAuthEndpoint) {
      original._retry = true;
      try {
        const raw = localStorage.getItem('devtaskhub-auth');
        const state = raw ? JSON.parse(raw) : null;
        const refresh = state?.state?.refreshToken;
        if (!refresh) throw new Error('no refresh token');

        const { data } = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/v1/auth/refresh`,
          { refreshToken: refresh },
        );

        // Update zustand store
        const stored = JSON.parse(localStorage.getItem('devtaskhub-auth') ?? '{}');
        stored.state.accessToken = data.data.accessToken;
        stored.state.refreshToken = data.data.refreshToken;
        localStorage.setItem('devtaskhub-auth', JSON.stringify(stored));

        original.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(original);
      } catch {
        localStorage.removeItem('devtaskhub-auth');
        window.location.href = '/auth/login';
      }
    }
    return Promise.reject(error);
  },
);
