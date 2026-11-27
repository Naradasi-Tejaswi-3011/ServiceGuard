import api, { unwrapResponse } from './api';

const analyticsService = {
  async getOverview(params = {}) {
    const response = await api.get('/analytics/overview', { params });
    return unwrapResponse(response);
  },

  async getRetention(params = {}) {
    const response = await api.get('/analytics/retention', { params });
    return unwrapResponse(response);
  },

  async getRevenue(params = {}) {
    const response = await api.get('/analytics/revenue', { params });
    return unwrapResponse(response);
  },

  async getCampaigns(params = {}) {
    const response = await api.get('/analytics/campaigns', { params });
    return unwrapResponse(response);
  },

  async getModel() {
    const response = await api.get('/analytics/model');
    return unwrapResponse(response);
  },
};

export default analyticsService;
