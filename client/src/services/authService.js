import api, { unwrapResponse } from './api';

const authService = {
  async login(email, password) {
    const response = await api.post('/auth/login', { email, password });
    return unwrapResponse(response);
  },

  async register(userData) {
    const response = await api.post('/auth/register', userData);
    return unwrapResponse(response);
  },

  async listUsers() {
    const response = await api.get('/auth/users');
    return unwrapResponse(response);
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return unwrapResponse(response);
  },

  async logout() {
    try {
      const response = await api.post('/auth/logout');
      return unwrapResponse(response);
    } catch {
      return { success: true };
    }
  },
};

export default authService;
