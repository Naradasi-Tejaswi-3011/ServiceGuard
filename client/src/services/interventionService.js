import api, { unwrapResponse } from './api';

const interventionService = {
  async generateRecommendations(payload = {}) {
    const response = await api.post('/interventions/generate', payload);
    return unwrapResponse(response);
  },

  async getRecommendations(params = {}) {
    const response = await api.get('/interventions', { params });
    return unwrapResponse(response);
  },

  async getRecommendation(id) {
    const response = await api.get(`/interventions/${id}`);
    return unwrapResponse(response);
  },

  async approve(id, payload = {}) {
    const response = await api.post(`/interventions/${id}/approve`, payload);
    return unwrapResponse(response);
  },

  async saveDraft(id, payload = {}) {
    const response = await api.post(`/interventions/${id}/draft`, payload);
    return unwrapResponse(response);
  },

  async send(id, payload = {}) {
    const response = await api.post(`/interventions/${id}/send`, payload);
    return unwrapResponse(response);
  },

  async suppress(id, payload = {}) {
    const response = await api.post(`/interventions/${id}/suppress`, payload);
    return unwrapResponse(response);
  },
};

export default interventionService;
