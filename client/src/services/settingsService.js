import api, { unwrapResponse } from './api';

const settingsService = {
  async getSettings() {
    const response = await api.get('/settings');
    return unwrapResponse(response);
  },

  async updateSettings(payload) {
    const response = await api.put('/settings', payload);
    return unwrapResponse(response);
  },

  async seedData(payload = { size: 'medium' }) {
    const response = await api.post('/data/seed', payload, { timeout: 300000 });
    return unwrapResponse(response);
  },

  async resetData() {
    const response = await api.post('/data/reset');
    return unwrapResponse(response);
  },

  async getStatus() {
    const response = await api.get('/data/status');
    return unwrapResponse(response);
  },

  async getDictionary() {
    const response = await api.get('/settings/dictionary');
    return unwrapResponse(response);
  },

  async getAuditLogs(params = { limit: 50 }) {
    const response = await api.get('/settings/audit-logs', { params });
    return unwrapResponse(response);
  },
};

export default settingsService;
