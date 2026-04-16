// src/utils/api.js
import axios from 'axios';

// Create axios instance with base URL
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

let _unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  _unauthorizedHandler = fn;
};

// Automatically add token to all requests
api.interceptors.request.use(
  (config) => {
    // FIX: Read from localStorage directly to avoid circular dependency with authStore
    const token = localStorage.getItem('token');

    if (token) {
      // FIX: Removed backslash escape characters (\) before ${token}
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Handle auth errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (_unauthorizedHandler) {
        _unauthorizedHandler(); // lets the store clean itself up
      } else {
        // Fallback if store hasn't registered yet (e.g. very early request)
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/auth';
      }
    }
    return Promise.reject(error);
  },
);

export default api;
