import api, { unwrapResponse } from './api';

const campaignService = {
  async getCampaigns(params = {}) {
    const response = await api.get('/campaigns', { params });
    return unwrapResponse(response);
  },

  async createCampaign(payload) {
    const response = await api.post('/campaigns', payload);
    return unwrapResponse(response);
  },

  async previewAudience(params = {}) {
    const response = await api.get('/campaigns/preview', { params });
    return unwrapResponse(response);
  },

  async getCampaign(id) {
    const response = await api.get(`/campaigns/${id}`);
    return unwrapResponse(response);
  },

  async launchCampaign(id, payload = {}) {
    const response = await api.post(`/campaigns/${id}/launch`, payload);
    return unwrapResponse(response);
  },

  async getPerformance(id) {
    const response = await api.get(`/campaigns/${id}/performance`);
    return unwrapResponse(response);
  },

  async getResponses(id, params = {}) {
    const response = await api.get(`/campaigns/${id}/responses`, { params });
    return unwrapResponse(response);
  },
};

export default campaignService;
