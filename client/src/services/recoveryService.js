import api, { unwrapResponse } from './api';

const recoveryService = {
  async getSummary(params = {}) {
    const response = await api.get('/recovery/summary', { params });
    return unwrapResponse(response);
  },

  async getCampaigns(params = {}) {
    const response = await api.get('/recovery/campaigns', { params });
    return unwrapResponse(response);
  },

  async getInterventions(params = {}) {
    const response = await api.get('/recovery/interventions', { params });
    return unwrapResponse(response);
  },

  async getStorePerformance(params = {}) {
    const response = await api.get('/recovery/store-performance', { params });
    return unwrapResponse(response);
  },

  async getControlVsTreatment(params = {}) {
    const response = await api.get('/recovery/control-vs-treatment', { params });
    return unwrapResponse(response);
  },
};

export default recoveryService;
