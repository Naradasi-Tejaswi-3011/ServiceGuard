import api, { unwrapResponse } from './api';

const modelService = {
  async runModel(payload = {}) {
    const response = await api.post('/model/run', payload);
    return unwrapResponse(response);
  },

  async getLatest() {
    const response = await api.get('/model/latest');
    return unwrapResponse(response);
  },

  async getHistory() {
    const response = await api.get('/model/history');
    return unwrapResponse(response);
  },

  async getFeatureImportance() {
    const response = await api.get('/model/feature-importance');
    return unwrapResponse(response);
  },

  async getPerformance() {
    const response = await api.get('/model/performance');
    return unwrapResponse(response);
  },
};

export default modelService;
