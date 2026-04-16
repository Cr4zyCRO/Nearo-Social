import { makeAutoObservable, runInAction } from 'mobx';
import jwtDecode from 'jwt-decode';
import api, { setUnauthorizedHandler } from '../utils/api';

class AuthStore {
  user = null;
  token = null;
  isLoading = false;
  error = null;

  constructor() {
    makeAutoObservable(this);
    this.initializeAuth();

    setUnauthorizedHandler(() => {
      runInAction(() => this.clearAuth());
      window.location.href = '/auth';
    });
  }

  // Check if user was logged in before (page refresh)
  initializeAuth() {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');

    if (!token || !user) return;

    try {
      const { exp } = jwtDecode(token);
      if (exp * 1000 < Date.now()) {
        this.clearAuth();
        return;
      }
      this.token = token;
      this.user  = JSON.parse(user);
    } catch {
      this.clearAuth();
    }
  }

  clearAuth() {
    this.user  = null;
    this.token = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  // Login with email/password
  async login(email, password) {
    this.isLoading = true;
    this.error = null;

    try {
      const response = await api.post('/auth/login', { email, password });

      runInAction(() => {
        this.user = response.data.user;
        this.token = response.data.token;
        this.isLoading = false;

        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
      });

      return true;
    } catch (error) {
      runInAction(() => {
        this.error = error.response?.data?.error || 'Login failed';
        this.isLoading = false;
      });
      return false;
    }
  }

  // Register new user
  async register(userData) {
    this.isLoading = true;
    this.error = null;

    try {
      await api.post('/auth/register', userData);

      runInAction(() => {
        this.isLoading = false;
      });

      return true;
    } catch (error) {
      runInAction(() => {
        this.error = error.response?.data?.error || 'Registration failed';
        this.isLoading = false;
      });
      return false;
    }
  }

  // Login with Google
  async loginWithGoogle(credential) {
    this.isLoading = true;
    this.error = null;

    try {
      const response = await api.post('/auth/google', { token: credential });

      runInAction(() => {
        this.user = response.data.user;
        this.token = response.data.token;
        this.isLoading = false;

        localStorage.setItem('token', this.token);
        localStorage.setItem('user', JSON.stringify(this.user));
      });

      return true;
    } catch (error) {
      console.error('Google Login Error:', error);
      runInAction(() => {
        this.error = error.response?.data?.error || 'Google login failed';
        this.isLoading = false;
      });
      return false;
    }
  }

  // Logout user
  logout() {
    this.clearAuth();
  }

  // Check if user is authenticated
  get isAuthenticated() {
    return !!this.token && !!this.user;
  }
}

export default new AuthStore();
